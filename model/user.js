import YAML from 'yaml'
import miHoYoApi from "../model/mys/mihoyoApi.js"
import fs from 'node:fs'
import lodash from 'lodash'
import utils from '../model/mys/utils.js';
import gsCfg from './gsCfg.js';
import {
    Data
} from "../components/index.js";
import moment from 'moment'
// [本地修改] 签到时 ck 失效先用 stoken 刷新重试；汇总结果合并转发
import { refreshCk } from './ckRefresh.js'
import common from '../../../lib/common/common.js'

const _path = process.cwd();
const plugin = "xiaoyao-cvs-plugin"
const nameData = ["原神", "崩坏3", "崩坏2", "未定事件簿"];
const yamlDataUrl = `${_path}/plugins/xiaoyao-cvs-plugin/data/yaml`;
const cloudDataUrl = `${_path}/plugins/xiaoyao-cvs-plugin/data/yunToken/`
let bbsTask = false;
let cloudTask = false;
let mysTask = false;
/** 配置文件 */
export default class user {
    constructor(e) {
        this.e = e;
        this.stokenPath = `./plugins/${plugin}/data/yaml/`
        this.yunPath = `./plugins/${plugin}/data/yunToken/`;
        Data.createDir("", this.yunPath, false)
        this.ForumData = Data.readJSON(`${_path}/plugins/xiaoyao-cvs-plugin/defSet/json`, "mys")
        this.configSign = gsCfg.getfileYaml(`${_path}/plugins/xiaoyao-cvs-plugin/config/`, "config");
        this.configSign.signlist = this.configSign.signlist || "原神|崩坏3|崩坏2|未定事件簿".split("|")
        // [本地修改] 米游社打卡开关：false 时不请求打卡接口，直接提示需要验证码
        this.bbsPunch = this.configSign.isBbsSign === true
        // [本地修改] 外部打码（getToken）已移除，不再读取
        this.getyunToken(this.e)
    }

    // [本地修改] 设备绑定：按 QQ 存 data/device/<qq>.json，形如 {device_id, device_fp}
    getDeviceInfo() {
        try {
            let file = `${_path}/plugins/xiaoyao-cvs-plugin/data/device/${this.e?.user_id}.json`
            return JSON.parse(fs.readFileSync(file, 'utf-8'))
        } catch (error) {
            return {}
        }
    }

    saveDeviceInfo(info) {
        Data.createDir("", `${_path}/plugins/xiaoyao-cvs-plugin/data/device/`, false)
        let file = `${_path}/plugins/xiaoyao-cvs-plugin/data/device/${this.e?.user_id}.json`
        fs.writeFileSync(file, JSON.stringify({
            device_id: info.device_id,
            device_fp: info.device_fp
        }, null, 2), 'utf-8')
    }

    // [本地修改] 解绑设备：删除该 QQ 的设备文件，返回是否真的解绑过
    clearDeviceInfo() {
        let file = `${_path}/plugins/xiaoyao-cvs-plugin/data/device/${this.e?.user_id}.json`
        if (!fs.existsSync(file)) {
            return false
        }
        fs.rmSync(file, { force: true })
        return true
    }


    // [本地修改] 签到查询改为只读文本，只列已绑定内容
    async getSignStatusText() {
        let blocks = [];
        let yunres = await this.cloudSeach();
        if (yunres.retcode === 0) blocks.push(`**云原神**\n${yunres.message}`);
        let mysres = await this.bbsSeachSign();
        if (mysres.retcode === 0) blocks.push(`**米游社**\n${mysres.message}`);
        for (let forum of this.ForumData) {
            if (!this.configSign.signlist.includes(forum.name)) continue;
            let res = await this.getData("userGameInfo", forum, false);
            if (res?.retcode === -100 || !res?.data?.list?.length) continue;
            let block = `**${forum.name}**\n${forum.name}共计${res.data.list.length}个账号`;
            for (let item of res.data.list) {
                let data = Object.assign({}, forum, item);
                let info = await this.getData("isSign", data, false);
                block += `\n${item.nickname}-${item.game_uid}\n${info?.data?.is_sign ? '今日已签到' : '今日未签到'}~累计${info?.data?.total_sign_day ?? 0}天`;
                await utils.sleepAsync(500);
            }
            blocks.push(block);
        }
        return blocks.join('\n\n');
    }

    async getData(type, data = {}, isck = true) {
        if (isck) {
            await this.cookie(this.e)
        }
        this.miHoYoApi = new miHoYoApi(this.e);
        let res = await this.miHoYoApi.getData(type, data)
        return res
    }

    async multiSign(forumData, isCk = false) {
        let upData = [],
            blocks = [];
        this.ckRefreshTried = false
        if (isCk) {
            await this.cookie(this.e)
        }
        for (let forum of forumData) {
            // [本地修改] 单游戏指令（forceSign）不受 signlist 限制，白名单只约束「全部签到」
            if (!this.forceSign && !(this.configSign.signlist.includes(forum.name))) {
                continue;
            }
            // [本地修改] 逐社区日志，便于定位卡在哪个游戏
            Bot.logger.mark(`[多社区签到] 处理 ${forum.name}（user:${this.e.user_id}）`);
            let res
            let block = ''
            try {
                res = await this.getData("userGameInfo", forum, false)
                await utils.sleepAsync(3000) //等几毫秒免得请求太频繁了
                if (res.retcode === -100) {
                    // [本地修改] ck 失效先刷新一次并重试，仍失效则记录并跳过该用户剩余游戏
                    if (!this.ckRefreshTried) {
                        this.ckRefreshTried = true
                        let ltuid = /(?:ltuid|stuid)=(\d+)/.exec(this.e?.cookie || '')?.[1]
                        let newCk = await refreshCk(this.e, ltuid, this.e?.uid)
                        if (newCk) {
                            this.e.cookie = newCk
                            Bot.logger.mark(`[签到][ck刷新] user:${this.e.user_id} 刷新成功，重试 ${forum.name}`)
                            res = await this.getData("userGameInfo", forum, false)
                        }
                    }
                    if (res?.retcode === -100) {
                        blocks.push(`**${forum.name}**\n用户：${this.e.user_id}：cookie失效`)
                        break;
                    }
                }
                if (res?.data?.list?.length === 0 || !res?.data?.list) {
                    // [本地修改] skipUnbind 时未绑定该游戏直接跳过，不输出任何内容
                    if (this.allSign) {
                        this.allSign[forum.name].bindGame++;
                    }
                    if (!this.skipUnbind) {
                        blocks.push(`**${forum.name}**\n未绑定${forum.name}信息`)
                    }
                    await utils.randomSleepAsync()
                    continue;
                }
                // [本地修改] 输出格式与 #签到查询 保持一致：块间空行，昵称与状态分两行
                block += `**${forum.name}**\n${forum.name}共计${res?.data?.list.length}个账号`;

                for (let item of res?.data?.list) {
                    let data = Object.assign({}, forum, item)
                    item.is_sign = true;
                    item.upName = forum.name
                    res = await this.getData("isSign", data, false)
                    await utils.sleepAsync(500)
                    item.total_sign_day = res?.data?.total_sign_day ?? 0
                    block += `\n${item.nickname}-${item.game_uid}`;
                    if (res?.data?.is_sign) {
                        if (this.allSign) {
                            this.allSign[forum.name].isSign++;
                        }
                        block += `\n今日已签到${item.total_sign_day > 0 ? `~累计${item.total_sign_day}天` : ''}`;
                    } else {
                        let signMsg = '';
                        for (let i = 0; i < 2; i++) { //循环请求
                            await utils.sleepAsync(2000)
                            res = await this.getData("sign", data, false)
                            if (res?.data?.gt) {
                                // [本地修改] 外部打码已移除，出现验证码直接标记失败，不再尝试绕过
                                if (this.allSign) {
                                    this.allSign[forum.name].error++;
                                }
                                item.is_sign = false;
                                signMsg = `\n签到出现验证码，请稍后重试或手动签到`;
                                break;
                            }
                            // [本地修改] 只有 retcode=0 才算成功，避免接口没回 message 时显示 undefined
                            if (res?.retcode !== 0 && res?.message !== "OK") {
                                if (this.allSign) {
                                    this.allSign[forum.name].error++;
                                }
                                item.is_sign = false;
                                signMsg = `\n签到失败：${res?.message || `retcode ${res?.retcode ?? '未知'}`}`;
                                break;
                            }
                            if (this.allSign) {
                                this.allSign[forum.name].sign++;
                            }
                            item.total_sign_day++;
                            signMsg = `\n签到成功${item.total_sign_day > 0 ? `~累计${item.total_sign_day}天` : ''}`;
                            break;
                        }
                        block += signMsg
                    }
                    //获取签到信息和奖励信息
                    const SignInfo = await this.getData("home", data, false)
                    if (SignInfo?.data?.awards && item.total_sign_day > 0) {
                        let awards = SignInfo.data.awards[item.total_sign_day - 1];
                        item.awards = awards?.name + "*" + awards?.cnt
                    }
                    upData.push(item)
                    await utils.randomSleepAsync()
                }
            } catch (e) {
                if (this.allSign) {
                    this.allSign[forum.name].error++;
                }
                Bot.logger.error(`${forum.name} 签到失败 [${res?.message}]`);
                block += `\n签到失败: [${res?.message}]`;
            }
            if (block) blocks.push(block)
        }
        return {
            message: blocks.join('\n\n'),
            upData
        }
    }

    async docHelp(type) {
        return this.configSign[type.includes("云") ? "cloudDoc" : "cookiesDoc"]
    }

    async cloudSign() {
        await this.cloudSeach()
        let res = await this.getData("cloudReward")
        Bot.logger.mark(`\n云原神签到用户:${this.e.user_id}:[接口返回]${res.message}\n`)
        if (res?.data?.list?.length == 0 || !res?.data?.list) {
            res.message = `您今天的奖励已经领取了~`
        } else {
            let sendMsg = ``
            for (let item of res?.data?.list) {
                let reward_id = item.id;
                let reward_msg = item.msg;
                res = await this.getData("cloudGamer", {
                    reward_id
                })
                // let row=JSON.parse(reward_msg);
                sendMsg += (sendMsg ? '\n' : '') + `领取奖励,ID:${reward_id},Msg:${reward_msg}`
            }
            res.message = sendMsg;
        }
        Bot.logger.mark(`\n云原神签到用户:${this.e.user_id}:${res.message}\n`)
        return res
    }

    async cloudSeach() {
        let res = await this.getData("cloudGet")
        if (res?.retcode == -100) {
            res.message = "云原神token失效/防沉迷"
            res.isOk = false;
        } else {
            res.isOk = true;
            if (res?.data?.total_time) {
                res.message =
                    `米云币:${res?.data?.coin?.coin_num},免费时长:${res?.data?.free_time?.free_time}分钟,总时长:${res?.data?.total_time}分钟`;
            }
        }
        return res;
    }

    async bbsSeachSign() {
        let res = await this.getData("bbsisSign", {
            name: "原神"
        })
        if (!res?.data) {
            res.message = `登录Stoken失效请重新获取cookies或stoken保存~`;
            res.isOk = false;
            this.delSytk(yamlDataUrl, this.e)
        } else {
            res.message = `当前米游币数量为：${res.data.total_points}\n今日剩余可获取：${res.data.can_get_points}`
            res.isOk = true;
        }
        return res;
    }

    // [本地修改] 米游币浏览/点赞/分享任务已被官方下线，只剩打卡，这里只做社区签到（打卡）
    async getbbsSign(forumData) {
        let message = '',
            res;
        try {
            res = await this.bbsSeachSign()
            if (res?.data?.can_get_points == 0) {
                return {
                    message: `今日打卡已完成，无需重复打卡`
                }
            }
            // [本地修改] 打卡开关（config.yaml 的 isBbsSign）关闭时，直接返回失败原因，不请求打卡接口
            if (!this.bbsPunch) {
                return {
                    message: `打卡失败：米游社返回验证码（retcode=1034），请到米游社 App 里手动打卡\n${res?.message || ''}`.trim()
                }
            }
            let device = this.getDeviceInfo();
            for (let forum of forumData) {
                message += (message ? '\n' : '') + `**${forum.name}**\n`
                res = await this.getData("bbsSign", forum, false)
                if (res?.retcode == -100) {
                    return {
                        message: '登录失效'
                    }
                }
                if (res?.retcode == 1034) {
                    // [本地修改] 遇到验证码时用已绑定的设备指纹重试，不再依赖外部打码
                    if (device?.device_id && device?.device_fp) {
                        forum["headers"] = {
                            'x-rpc-device_id': device.device_id,
                            'x-rpc-device_fp': device.device_fp
                        }
                        res = await this.getData("bbsSign", forum, false)
                        message += `打卡: ${res?.retcode == 0 ? '成功' : res?.retcode == 1034 ? '需要验证码' : res?.message}\n`
                    } else {
                        message += `打卡: 需要验证码（可 #绑定设备 后重试）\n`
                    }
                } else {
                    message += `打卡: ${res.message == "OK" ? "成功" : res.message}\n`
                }
                Bot.logger.mark(`${this.e.user_id}:${this.e.uid}:${forum.name} 打卡结果: [${res.message}]`)
                await utils.randomSleepAsync(3);
            }
            let now = await this.bbsSeachSign()
            if (now?.retcode === 0 && now.message) message += `\n${now.message}`
        } catch (ex) {
            Bot.logger.error(`出问题了：${ex}`);
            message += `${this.e.user_id}打卡异常`;
        }
        return {
            message
        }
    }

    async signTask(e = "") {
        let mul = e;
        //暂不支持多个uid签到
        Bot.logger.mark(`开始米社签到任务`);
        let isAllSign = this.configSign.isAllSign
        let userIdList = {};
        // [本地修改] 全用户池统一取插件自己的 stoken（data/yaml/<QQ>.yaml），不再依赖宿主 genshin 的 ck
        userIdList = gsCfg.getBingStokenQQ();
        if (mysTask) {
            if (e?.reply) e.reply(`米社自动签到任务进行中，请勿重复触发指令`)
            return false
        }
        mysTask = true;
        let userIdkeys = Object.keys(userIdList);
        let tips = ['开始米社签到任务']
        let time = userIdkeys.length * 25 + 5 + (userIdkeys.length / 3 * 60)
        let finishTime = moment().add(time, 's').format('MM-DD HH:mm:ss')
        tips.push(`\n签到用户：${userIdkeys.length}个`)
        tips.push(`\n预计需要：${this.countTime(time)}`)
        if (time > 120) {
            tips.push(`\n完成时间：${finishTime}`)
        }
        Bot.logger.mark(`签到用户:${userIdkeys.length}个，预计需要${this.countTime(time)} ${finishTime} 完成`)
        if (mul) {
            await this.e.reply(tips)
            if (this.e.msg.includes('force')) this.force = true
        } else {
            await utils.relpyPrivate(await gsCfg.getMasterQQ(), tips)
            await utils.sleepAsync(lodash.random(1, 20) * 1000)
        }
        let _reply = e.reply
        // [本地修改] 手动触发时汇总成一个转发，不再逐用户刷屏
        let triggerE = e
        let userBlocks = []
        let msg = e?.msg;
        //暂时先这样吧，等有空再优化~
        this.allSign = {
            findModel: ["崩坏3", "崩坏2", '原神', '未定事件簿', '崩坏星穹铁道'],
            "崩坏3": {
                bindGame: 0,
                sign: 0,
                isSign: 0,
                error: 0,
            },
            "崩坏2": {
                bindGame: 0,
                sign: 0,
                isSign: 0,
                error: 0,
            },
            "原神": {
                bindGame: 0,
                sign: 0,
                isSign: 0,
                error: 0,
            },
            "未定事件簿": {
                bindGame: 0,
                sign: 0,
                isSign: 0,
                error: 0,
            },
            "崩坏星穹铁道": {
                bindGame: 0,
                sign: 0,
                isSign: 0,
                error: 0,
            },
            sendReply() {
                let msg = ""
                for (let item of this.findModel) {
                    msg +=
                        `**${item}**\n已签：${this[item].isSign}\n签到成功：${this[item].sign}\n未绑定信息：${this[item].bindGame}\n签到失败异常：${this[item].error}\n`
                }
                return msg
            }
        }
        for (let qq of userIdkeys) {
            let user_id = qq.replace(/\s+(?:n$)?/gi, '');
            let ltuid=userIdList[qq]?.ltuid
            let e = {
                user_id,
                qq: user_id,
                isTask: true,
                uid: userIdList[qq].uid,
                cookie: userIdList[qq].cookie || userIdList[qq].ck,
            };
            if (msg) {
                e.msg = msg.replace(/全部|签到|米社/g, "");
            } else {
                e.msg = "全部"
            }
            Bot.logger.mark(`正在为qq:${user_id},通行证id:${ltuid}米社签到中...`);

            this.e = e;
            let res = await this.multiSign(this.getDataList(e.msg));
            Bot.logger.mark(`${res.message}`)
            e.reply = (msg) => {
                if (!isAllSign || mul) {
                    return;
                }
                if (msg.includes("OK")) {
                    utils.relpyPrivate(user_id, msg + "\n自动签到成功");
                }
            };
            e.reply(res.message)
            userBlocks.push(`**QQ：${user_id}**\n${res.message}`)
            await utils.sleepAsync(15000);
        }
        msg = `米社签到任务完成\n` + this.allSign.sendReply()
        Bot.logger.mark(msg);
        if (mul) {
            let blocks = [...userBlocks, msg]
            let forward = null
            try {
                forward = await common.makeForwardMsg(triggerE, blocks, '全部用户签到')
            } catch (error) {
                Bot.logger.error(`[转发] 全部用户签到发送失败：${error?.message || error}`)
            }
            _reply(forward || blocks.join('\n\n'))
        } else {
            await utils.relpyPrivate(await gsCfg.getMasterQQ(), msg)
        }
        mysTask = false;
    }

    async cloudTask(e = "") {
        let mul = e;
        Bot.logger.mark(`云原神签到任务开始`);
        let files = fs.readdirSync(this.yunPath).filter(file => file.endsWith('.yaml'))
        if (files.length == 0) return;
        let isCloudSignMsg = this.configSign.isCloudSignMsg
        let userIdList = (files.join(",").replace(/.yaml/g, "").split(","))
        if (cloudTask) {
            e.reply(`云原神自动签到任务进行中，请勿重复触发指令`)
            return false
        }
        let tips = ['开始云原神签到任务']
        let time = userIdList.length * 3.5 + 5
        let finishTime = moment().add(time, 's').format('MM-DD HH:mm:ss')
        tips.push(`\n签到用户：${userIdList.length}个`)
        tips.push(`\n预计需要：${this.countTime(time)}`)
        if (time > 120) {
            tips.push(`\n完成时间：${finishTime}`)
        }
        Bot.logger.mark(`签到用户:${userIdList.length}个，预计需要${this.countTime(time)} ${finishTime} 完成`)
        if (mul) {
            await this.e.reply(tips)
        } else {
            await utils.relpyPrivate(await gsCfg.getMasterQQ(), tips)
            await utils.sleepAsync(lodash.random(1, 20) * 1000)
        }
        cloudTask = true;
        let _reply = e.reply
        for (let qq of userIdList) {
            let user_id = qq;
            let e = {
                user_id,
                qq,
                isTask: true
            };
            Bot.logger.mark(`正在为qq${user_id}云原神签到中...`);
            e.msg = "全部"
            e.reply = (msg) => {
                if (!isCloudSignMsg || mul) {
                    return;
                }
                if (msg.includes("领取奖励")) {
                    utils.relpyPrivate(qq, msg + "\n云原神自动签到成功");
                }
            };
            this.e = e
            await this.getyunToken(e)
            let res = await this.cloudSign();
            e.reply(res.message)
            await utils.sleepAsync(10000);
        }
        let msg = `云原神签到任务完成`
        Bot.logger.mark(msg);
        if (mul) {
            _reply(msg)
        } else {
            await utils.relpyPrivate(await gsCfg.getMasterQQ(), msg)
        }
        cloudTask = false;
    }

    countTime(time) {
        let hour = Math.floor((time / 3600) % 24)
        let min = Math.floor((time / 60) % 60)
        let sec = Math.floor(time % 60)
        let msg = ''
        if (hour > 0) msg += `${hour}小时`
        if (min > 0) msg += `${min}分钟`
        if (sec > 0) msg += `${sec}秒`
        return msg
    }

    async bbsTask(e = "") {
        let mul = e;
        // [本地修改] 打卡开关关闭时直接跳过，不再做米币任务
        if (!this.bbsPunch) {
            if (mul && e?.reply) e.reply('米游币打卡功能已关闭，已跳过米游币部分');
            return false;
        }
        Bot.logger.mark(`开始米社米币签到任务`);
        let stoken = await gsCfg.getBingStoken();
        let isPushSign = this.configSign.isPushSign
        // [本地修改] 同一通行证在 yaml 里挂了多个游戏 uid，按 stoken 去重，避免同一账号重复打卡
        let seen = new Set();
        let userIdList = [];
        for (let dataUid of stoken) {
            let first = Object.values(dataUid || {})[0];
            if (!first || seen.has(first.stoken)) continue;
            seen.add(first.stoken);
            userIdList.push(dataUid);
        }
        if (bbsTask) {
            if (e?.reply) e.reply(`米游币自动签到任务进行中，请勿重复触发指令`)
            return false
        }
        let tips = ['开始米游币签到任务']
        let time = userIdList.length * 100 + 5
        let finishTime = moment().add(time, 's').format('MM-DD HH:mm:ss')
        tips.push(`\n签到用户：${userIdList.length}个`)
        tips.push(`\n预计需要：${this.countTime(time)}`)
        if (time > 120) {
            tips.push(`\n完成时间：${finishTime}`)
        }
        Bot.logger.mark(`签到用户:${userIdList.length}个，预计需要${this.countTime(time)} ${finishTime} 完成`)
        if (mul) {
            await this.e.reply(tips)
            if (this.e.msg.includes('force')) this.force = true
        } else {
            await utils.relpyPrivate(await gsCfg.getMasterQQ(), tips)
            await utils.sleepAsync(lodash.random(1, 20) * 1000)
        }
        bbsTask = true;
        let _reply = e.reply
        let counts = 0;
        //获取需要签到的用户
        for (let dataUid of userIdList) {
            let uuId = Object.keys(dataUid)[0];
            try {
                let data = dataUid[uuId]
                let user_id = data.userId * 1;
                    let e = {
                        user_id,
                        isTask: true
                    };
                    counts++;
                    e.cookie = `stuid=${data.stuid};stoken=${data.stoken};ltoken=${data.ltoken};`;
                    Bot.logger.mark(`[米游币签到][第${counts}个]正在为qq${user_id}：uid:${uuId}签到中...`);
                    e.msg = "全部"
                    e.reply = (msg) => {
                        //关闭签到消息推送
                        if (!isPushSign || mul) {
                            return;
                        }
                        if (msg.includes("OK")) { //签到成功并且不是已签到的才推送
                            utils.relpyPrivate(user_id, msg + "uid:" + uuId + "\n自动签到成功");
                        }
                    };
                    this.e = e;
                    //await 代表同步 你可以尝试去除await以进行优化速度
                    let res = await this.getbbsSign(this.ForumData);
                    e.reply(res.message)
                    await utils.sleepAsync(10000);
                } catch (error) {
                    logger.error(`米游币签到报错：` + error)
                }
        }
        let msg = `米社米币签到任务完成`
        Bot.logger.mark(msg);
        if (mul) {
            _reply(msg)
        } else {
            await utils.relpyPrivate(await gsCfg.getMasterQQ(), msg)
        }
        bbsTask = false;
    }

    // [本地修改] bbsGeetest / geetest 已移除（外部打码功能不再使用，改为设备指纹重试）

    getyunToken(e) {
        let file = `${this.yunPath}${e.user_id}.yaml`
        try {
            let ck = fs.readFileSync(file, 'utf-8')
            ck = YAML.parse(ck)
            this.e.devId = ck.devId;
            this.e.yuntoken = ck.yuntoken;
            return ck
        } catch (error) {
            return ""
        }
    }

    async cookie(e) {
        let {
            cookie,
            uid,
            skuid
        } = await this.getCookie(e);
        let cookiesDoc = await this.getcookiesDoc();
        if (!cookie) {
            return false;
        }
        let stokens = this.getStoken(e.user_id)
        if (!stokens) {
            return true;
        }
        if (!cookie.includes("login_ticket") && !skuid?.login_ticket) {
            return false;
        }
        let flot = await this.stoken(cookie, e)
        await utils.sleepAsync(1000); //延迟加载防止文件未生成
        if (!flot) {
            return false;
        }
        return true;
    }

    async getcookiesDoc() {
        return await gsCfg.getfileYaml(`${_path}/plugins/xiaoyao-cvs-plugin/config/`, "config").cookiesDoc
    }

    async getCookie(e) {
        let skuid, cookie, uid
        skuid = await gsCfg.getBingCookie(e.user_id); 
        cookie = skuid?.ck;
        uid = skuid?.item;
        if (!uid && e?.user?.getUid) {
            uid = e?.user?.getUid('gs')
            cookie = e?.user?.mysUser?.ck
        }
        if (!uid) {
            uid = e.runtime?.user?._regUid
        }
        this.e.uid = uid;
        this.e.cookie = cookie;
        return {
            cookie,
            uid,
            skuid
        }
    }

    async stoken(cookie, e) {
        this.e = e;
        let datalist = this.getStoken(e.user_id) || {}
        if (Object.keys(datalist).length > 0) {
            return true;
        }
        const map = await utils.getCookieMap(cookie);
        let loginTicket = map?.get("login_ticket");
        const loginUid = map?.get("login_uid") ? map?.get("login_uid") : map?.get("ltuid");
        loginTicket = gsCfg.getBingCookie(e.user_id).login_ticket
        let mhyapi = new miHoYoApi(this.e);
        let res = await mhyapi.getData("bbsStoken", {
            loginUid,
            loginTicket
        }, false)
        if (res?.data) {
            datalist[e.uid] = {
                stuid: map?.get("account_id"),
                stoken: res.data.list[0].token,
                ltoken: res.data.list[1].token,
                uid: e.uid,
                userId: e.user_id,
                is_sign: true
            }
            gsCfg.saveBingStoken(e.user_id, datalist)
        }
        return true;
    }

    getStoken(userId) {
        let file = `${yamlDataUrl}/${userId}.yaml`
        try {
            let ck = fs.readFileSync(file, 'utf-8')
            ck = YAML.parse(ck)
            if (ck?.uid) {
                let datalist = {};
                ck.userId = this.e.user_id
                datalist[ck.uid] = ck;
                ck = datalist
                gsCfg.saveBingStoken(this.e.user_id, datalist)
            }
            return ck[this.e.uid] || {}
        } catch (error) {
            return {}
        }
    }

    async seachUid(data) {
        let ltoken = '', v2Sk;
        if (data?.data) {
            let res;
            if (this.e.sk) {
                let mid = this.e.sk.get('mid')
                let stuid = this.e.sk.get('stuid')
                ltoken = this.e.sk?.get('ltoken')
                res = await this.getData("exchange", {token:this.e.sk.get('stoken'),mid,dstTokenType: 4 }, false)
                let cookieToken = data.data.cookie_token||res?.data?.token?.token
                this.e.cookie =
                `cookie_token_v2=${cookieToken};account_mid_v2=${mid}; account_id_v2=${stuid}; ltoken_v2=ltoken=${ltoken};ltmid_v2=${mid}; ltuid_v2=${stuid}; account_id=${stuid};ltuid=${stuid};`
                    // `ltoken=${this.e.sk?.get('ltoken') || ltoken};ltuid=${this.e.sk?.get('stuid')};cookie_token_v2=${data.data.cookie_token||res?.data?.token?.token}; account_id=${this.e.sk?.get('stuid')};`
            } else {
                this.e.cookie = this.e.original_msg //发送的为cookies
                this.cookies = `stuid=${this.e.stuid};stoken=${data?.data?.list[0].token};ltoken=${data?.data?.list[1].token}`
                res = await this.getData('getLtoken', { cookies: this.cookies }, false)
                v2Sk = await this.getData('getByStokenV2', { headers: { Cookie: this.cookies } }, false)
            }
            let list = []
            for (let item of ['崩坏星穹铁道', '原神','绝区零']) {
                let result = await this.getData("userGameInfo", this.getDataList(item)[0], false)
                if (result?.retcode != 0) {
                    continue;
                }
                list.push(...result?.data?.list)
            }
            if (list.length == 0) return false;
            let uids = []
            for (let s of list) {
                let datalist = {}
                let uid = s.game_uid
                uids.push(s.region_name + ':' + uid)
                datalist[uid] = {
                    stuid: this.e?.sk?.get('stuid') || this.e.stuid,
                    stoken: v2Sk?.data?.token?.token || this.e?.sk?.get('stoken') || data?.data?.list[0].token,
                    ltoken: this.e?.sk?.get('ltoken') || ltoken || data?.data?.list[1].token,
                    mid: this.e?.sk?.get('mid') || v2Sk?.data?.user_info?.mid,
                    uid: uid,
                    userId: this.e.user_id,
                    is_sign: true,
                    region_name: s.region_name,
                    region: s.region
                }
                await gsCfg.saveBingStoken(this.e.user_id, datalist)
            }
            let msg = `${uids.join('\n')}\nstoken绑定成功您可通过下列指令进行操作:`;
            msg += '\n【#米币查询】查询米游币余额'
            msg += '\n【#mys原神签到】获取米游币'
            msg += '\n【#更新抽卡记录】更新抽卡记录'
            msg += '\n【#刷新ck】刷新失效cookie'
            msg += '\n【#我的stoken】查看绑定信息'
            msg += '\n【#删除stoken】删除绑定信息'
            // [本地修改] 不再发送 stoken 绑定成功与指令说明
            // this.e.reply(msg)
        }
    }

    async delSytk(path = yamlDataUrl, e, type = "stoken") {
        await this.getCookie(e);
        if (type != "stoken") {
            path = cloudDataUrl
        }
        let file = `${path}/${e.user_id}.yaml`
        fs.exists(file, (exists) => {
            if (!exists) {
                return true;
            }
            let ck = fs.readFileSync(file, 'utf-8')
            ck = YAML.parse(ck)
            if (ck?.yuntoken) {
                fs.unlinkSync(file);
            } else if (ck) {
                if (!ck[e.uid]) {
                    return true;
                }
                let sk=ck[e.uid]
                lodash.forEach(ck,(v,i)=>{
                    if(sk?.stoken===v?.stoken){
                        delete ck[i];
                    }
                })
                if (Object.keys(ck) == 0) {
                    fs.unlinkSync(file);
                } else {
                    ck = YAML.stringify(ck)
                    fs.writeFileSync(file, ck, 'utf8')
                }
            }
            e.reply(`已删除${/米游社|mys|米币|米游币|sk|stoken/.test(e.msg)?'stoken':'云原神token'}`)
            return true;
        })
    }

    getDataList(name) {
        let otherName = lodash.map(this.ForumData, 'otherName')
        for (let [index, item] of Object.entries(otherName)) {
            if (item.includes(name)) { //循环结束未找到的时候返回原数组签到全部
                return [this.ForumData[index]]
            }
        }
        return this.ForumData;
    }
}
