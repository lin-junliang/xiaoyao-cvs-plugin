import User from "../model/user.js"
import moment from 'moment';
import lodash from 'lodash'
// [本地修改] 签到结果用合并转发发送，避免长文本刷屏
import common from "../../../lib/common/common.js"
// [本地修改] 签到耗时历史，用于「预计X秒」
import { getEstimate, saveTime } from "../model/signTime.js"
import {
	Data
} from "../components/index.js";
const _path = process.cwd();
let ForumData = Data.readJSON(`${_path}/plugins/xiaoyao-cvs-plugin/defSet/json`, "mys")
export const rule = {
	sign: {
		reg: `^#*(${lodash.map(ForumData,v=> v.otherName.join('|')).join('|')}|游戏)签到$`,
		describe: "米社规则签到"
	},
	bbsSign: {
		// [本地修改] 签到/打卡都能命中（如 #米游社打卡、#米游社星铁打卡）
		reg: `^#*(米游社|mys|社区|米游币|米币)(${lodash.map(ForumData,v=> v.otherName.join('|')).join('|')}|全部)?(签到|打卡)$`,
		describe: "米游社米游币签到"
	},
	cloudSign:{
		reg: "^#*云原神签到$",
		describe: "云原神签到"
	},
	seach: {
		reg: `^#*(米游币|米币|云原神)查询$`,
		describe: "米游币、云原神查询"
	},
	cookiesDocHelp: {
		reg: "^#*(米游社|cookies|米游币|stoken|Stoken|云原神|云)(帮助|教程|绑定)$",
		describe: "cookies获取帮助"
	},
	// [本地修改] 全部签到：所有游戏 + 米游社 + 云原神（只签已绑定的）
	allSign: {
		reg: `^#*全部签到$`,
		describe: "全部签到"
	},
	// [本地修改] 全部用户签到：#全部用户签到 / #全部用户原神签到 / #全部用户星铁签到 / #全部用户米游币签到 / #全部用户云原神签到 / #全部用户游戏签到
	allUserSign: {
		reg: `^#*(全部|所有)用户(${lodash.map(ForumData, v => v.otherName.join('|')).join('|')}|米游社|米游币|米币|mys|云原神|游戏)?签到$`,
		describe: "全部用户签到"
	},
	// [本地修改] 打卡联调：不看额度，直接请求一次 signIn 看原始返回（主人专用）
	signTest: {
		reg: `^#*打卡测试(.*)$`,
		describe: "打卡接口联调"
	},
	// [本地修改] 绑定设备指纹（遇到验证码时用该设备重试）
	bindDevice: {
		reg: `^#*(绑定设备|设备绑定)([\\s\\S]*)$`,
		describe: "绑定米游社设备指纹"
	},
	// [本地修改] 查询自己已绑定的设备指纹
	deviceInfo: {
		reg: `^#*(设备信息|我的设备|设备查询)$`,
		describe: "查询已绑定的设备指纹"
	},
	// [本地修改] 解绑已绑定的设备指纹
	unbindDevice: {
		reg: `^#*(解绑设备|设备解绑)$`,
		describe: "解绑米游社设备指纹"
	},
}
export async function cloudSign(e){
	let user = new User(e);
	START = moment().unix();
	if(!e.yuntoken){
		e.reply('尚未绑定云原神账号！')
		return true;
	}
	let res= await user.cloudSign()
	await replyMsg(e, res.message);
	return true;
}
const checkAuth = async function (e) {
  if (!e?.isMaster&&e?.reply) {
    e?.reply(`只有主人才能命令我哦~
    (*/ω＼*)`)
    return false
  }
  return true;
}

export async function signTask(e){
	if (e&&!await checkAuth(e)) {
		return true;
	}
	let user = new User(e);
	let task=e?.msg?.includes("米游币")?'bbs':e?.msg?.includes("云原神")?'cloud':e?.msg?.includes("米社")?'mys':''
	if(!task){
		task=e;
		e='';
	}
	if(task==="bbs"){
		await user.bbsTask(e)
	}
	if(task==="cloud"){
		await user.cloudTask(e)
	}
	if(task==="mys"){
		await user.signTask(e)
	}
	return true;
}
export async function cookiesDocHelp(e){
	let user = new User(e);
	e.reply(`【${e.msg.replace(/帮助|教程|绑定/g,"")}帮助】${await user.docHelp(e.msg)}`);
	return true;
}
export async function seach(e){
	let user = new User(e);
	START = moment().unix();
	let res
	if(e.msg.includes('币')){
		res= await user.bbsSeachSign()
	}else{
		res= await user.cloudSeach()
	}
	await replyMsg(e, res.message);
	return true;
}
export async function bbsSign(e) {
	let user = new User(e);
	START = moment().unix();
	let res = await user.bbsSeachSign()
	if(res.isOk&&res?.data?.can_get_points!==0){
		let raw = e.msg
		let msg = raw.replace(/(米游社|mys|社区|米游币|米币|签到|打卡|#|全部)/g,"")
		let forumData = /全部/.test(raw) ? user.getDataList("全部") : user.getDataList(msg || "原神")
		e.reply(`开始尝试${forumData.map(v=>v.name).join('、')}打卡~`)
		res=await user.getbbsSign(forumData)
	} else if (res.isOk) {
		res.message = `今日打卡已完成，无需重复打卡\n${res.message}`
	}
	await replyMsg(e, res.message);
	return true;
}
let START;
// [本地修改] 打卡联调：忽略今日额度，直接请求一次 signIn，返回原始结果
export async function signTest(e) {
	if (!await checkAuth(e)) return true;
	let user = new User(e);
	let raw = e.msg.replace(/#|打卡测试|打卡|测试/g, "");
	let forum = user.getDataList(raw || "原神")[0];
	let before = await user.bbsSeachSign();
	let res = await user.getData("bbsSign", forum, false);
	let line = `社区：${forum.name}（gids ${forum.forumId}）\n接口返回：retcode=${res?.retcode} message=${res?.message}`;
	let device = user.getDeviceInfo();
	if (res?.retcode == 1034 && device?.device_id && device?.device_fp) {
		res = await user.getData("bbsSign", Object.assign({}, forum, {
			headers: {
				'x-rpc-device_id': device.device_id,
				'x-rpc-device_fp': device.device_fp
			}
		}), false);
		line += `\n带设备重试：retcode=${res?.retcode} message=${res?.message}`;
	}
	e.reply(`${line}\n今日剩余(请求前)：${before?.data?.can_get_points ?? '未知'}\n原始data：${JSON.stringify(res?.data ?? {}).slice(0, 200)}`);
	return true;
}

// [本地修改] 绑定设备：发送 #绑定设备{"device_id":"...","device_fp":"..."}
export async function bindDevice(e) {
	let user = new User(e);
	let raw = e.msg.replace(/^#*/, "").replace(/绑定设备|设备绑定/, "").trim();
	if (!raw) {
		e.reply('格式：#绑定设备{"device_id":"...","device_fp":"..."}\n设备信息可从米游社 App 抓包获取（x-rpc-device_id / x-rpc-device_fp）');
		return true;
	}
	let info;
	try {
		info = JSON.parse(raw);
	} catch (error) {
		e.reply('解析失败，请发送合法的 JSON~');
		return true;
	}
	if (!info?.device_id || !info?.device_fp) {
		e.reply('缺少 device_id 或 device_fp~');
		return true;
	}
	user.saveDeviceInfo(info);
	e.reply('绑定成功');
	return true;
}

// [本地修改] 查询自己已绑定的设备信息
export async function deviceInfo(e) {
	let user = new User(e);
	let info = user.getDeviceInfo();
	if (!info?.device_id) {
		e.reply('未绑定设备信息，发送 #绑定设备{"device_id":"...","device_fp":"..."} 进行绑定~');
		return true;
	}
	e.reply(JSON.stringify({ device_id: info.device_id, device_fp: info.device_fp }));
	return true;
}

// [本地修改] 解绑设备：删除已绑定的设备信息
export async function unbindDevice(e) {
	let user = new User(e);
	if (!user.clearDeviceInfo()) {
		e.reply('当前没有绑定设备信息，无需解绑~');
		return true;
	}
	e.reply('已解绑设备信息，签到遇到验证码时不再用该设备重试');
	return true;
}
// [本地修改] 全部签到：本人的 云原神 + 米币（开关开启时）+ 已绑定的全部游戏
export async function allSign(e) {
	let user = new User(e);
	START = moment().unix();
	user.skipUnbind = true;
	Bot.logger.mark(`[全部签到] 开始 user:${e.user_id} 米币开关:${user.bbsPunch} 云原神token:${!!e.yuntoken}`);
	let est = getEstimate('全部签到', 60)
	await e.reply(`开始全部签到，预计${est}秒，请稍等~`);
	let blocks = [];
	if (e.yuntoken) {
		let cloud = await user.cloudSign();
		if (cloud?.message) blocks.push(`**云原神**\n${cloud.message}`);
		Bot.logger.mark(`[全部签到] 云原神完成`);
	}
	// [本地修改] 米币签到关闭时，全部签到不再包含米币
	if (user.bbsPunch) {
		let b = await user.bbsSeachSign();
		if (b?.isOk && b?.data?.can_get_points !== 0) {
			let resB = await user.getbbsSign(user.getDataList("原神"));
			if (resB?.message?.trim()) blocks.push(resB.message.trim());
		}
		Bot.logger.mark(`[全部签到] 米币完成`);
	}
	let resA = await user.multiSign(user.getDataList("全部"), true);
	Bot.logger.mark(`[全部签到] 游戏完成`);
	if (resA?.message?.trim()) blocks.push(resA.message.trim());
	await replyForward(e, blocks, '全部签到');
	saveTime('全部签到', moment().unix() - START);
	return true;
}
// [本地修改] 全部用户签到
// #全部用户签到        全部用户：全部游戏 + 米币（开关开启时）+ 云原神
// #全部用户X签到       全部用户的 X（游戏别名如 原神/星铁/星布谷地）
// #全部用户游戏签到    全部用户：只签游戏
// #全部用户米游币签到  全部用户：只签米币（开关关闭时提示）
// #全部用户云原神签到  全部用户：只签云原神
export async function allUserSign(e) {
	if (!await checkAuth(e)) return true;
	let user = new User(e);
	START = moment().unix();
	let body = e.msg.replace(/^#*/, "").replace(/全部|所有|用户|签到/g, "").trim();
	let onlyGame = false;
	if (/米游社|米游币|米币|mys/.test(body)) {
		if (!user.bbsPunch) {
			await e.reply('米币签到当前已关闭（config 里 isBbsSign: false），没有可执行的内容~');
			return true;
		}
		await user.bbsTask(e);
		return true;
	}
	if (/云原神/.test(body)) {
		await user.cloudTask(e);
		return true;
	}
	if (/游戏/.test(body)) {
		onlyGame = true;
		body = "";
	}
	let oldMsg = e.msg;
	e.msg = body || "全部";
	await user.signTask(e);
	e.msg = oldMsg;
	// 未指定游戏时才补米币和云原神，且米币受开关约束
	if (!onlyGame && !body) {
		if (user.bbsPunch) await user.bbsTask(e);
		await user.cloudTask(e);
	}
	return true;
}
export async function sign(e) {
	let user = new User(e);
	START = moment().unix();
	let msg = e.msg.replace(/#|签到|井|米游社|mys|社区/g, "");
	let ForumData = await user.getDataList(msg);
	// [本地修改] 指定单个游戏时不看 signlist 白名单
	if (ForumData.length === 1) user.forceSign = true
	let names = ForumData.map(v => v.name).join('、')
	let timeKey = ForumData.length > 1 ? '全部' : names
	// [本地修改] 预计秒数取历史实际耗时的平均值，样本不足时用默认值
	let est = getEstimate(timeKey, ForumData.length > 1 ? 60 : 8)
	e.reply(`开始签到${names}，预计${est}秒，请稍等~`)
	let res = await user.multiSign(ForumData,true);
	await replyMsg(e, res.message);
	saveTime(timeKey, moment().unix() - START);
	return true;
}
async function replyMsg(e, resultMessage) {
	const END = moment().unix();
	Bot.logger.info(`运行结束, 用时 ${END - START} 秒`);
	resultMessage += `\n用时 ${END - START} 秒`;
	e.reply(resultMessage);
}
/** [本地修改] 多块结果合并成一条转发消息，避免刷屏；转发失败时退回纯文本 */
async function replyForward(e, blocks, title) {
	const END = moment().unix();
	Bot.logger.info(`运行结束, 用时 ${END - START} 秒`);
	blocks = (blocks || []).filter(v => v && String(v).trim());
	if (!blocks.length) blocks.push('没有可签到的账号~');
	blocks.push(`用时 ${END - START} 秒`);
	try {
		let forward = await common.makeForwardMsg(e, blocks, title);
		if (forward) {
			e.reply(forward);
			return;
		}
	} catch (error) {
		Bot.logger.error(`[转发] 发送失败，退回文本：${error?.message || error}`);
	}
	e.reply(blocks.join('\n\n'));
}
