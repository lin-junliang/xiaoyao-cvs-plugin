import User from "../model/user.js"
import moment from 'moment';
import lodash from 'lodash'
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
		reg: `^#*(米游社|mys|社区|米游币|米币)(${lodash.map(ForumData,v=> v.otherName.join('|')).join('|')}|全部)?签到$`,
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
	// [本地修改] 全部用户签到
	allUserSign: {
		reg: `^#*全部用户(原神|崩坏3|崩坏2|未定事件簿|大别野|崩坏星穹铁道|绝区零|米游社|米游币|云原神|游戏)?签到$`,
		describe: "全部用户签到"
	},
	signTask:{
		reg: `^#((米游币|云原神|米社(原神|崩坏3|崩坏2|未定事件簿)*))全部签到$`,
		describe: "米游币、云原神查询"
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
		let msg = raw.replace(/(米游社|mys|社区|米游币|米币|签到|#|全部)/g,"")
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
// [本地修改] 全部签到：游戏 + 米游社 + 云原神，只签已绑定的
export async function allSign(e) {
	let user = new User(e);
	START = moment().unix();
	user.skipUnbind = true;
	let blocks = [];
	if (e.yuntoken) {
		let cloud = await user.cloudSign();
		if (cloud?.message) blocks.push(`**云原神**\n${cloud.message}`);
	}
	let b = await user.bbsSeachSign();
	if (b?.isOk && b?.data?.can_get_points !== 0) {
		let resB = await user.getbbsSign(user.getDataList("原神"));
		if (resB?.message?.trim()) blocks.push(resB.message.trim());
	}
	let resA = await user.multiSign(user.getDataList("全部"), true);
	if (resA?.message?.trim()) blocks.push(resA.message.trim());
	await replyMsg(e, blocks.join('\n\n') || '没有可签到的账号~');
	return true;
}
// [本地修改] 全部用户签到
export async function allUserSign(e) {
	if (!await checkAuth(e)) return true;
	let user = new User(e);
	START = moment().unix();
	let target = e.msg.replace(/#|全部|所有|用户|签到/g, "");
	if (/米游社|米游币/.test(target)) {
		await user.bbsTask(e);
		return true;
	}
	if (/云原神/.test(target)) {
		await user.cloudTask(e);
		return true;
	}
	if (/游戏/.test(target)) target = "";
	let oldMsg = e.msg;
	e.msg = target;
	await user.signTask(e);
	if (!target) {
		await user.bbsTask(e);
		await user.cloudTask(e);
	}
	e.msg = oldMsg;
	return true;
}
export async function sign(e) {
	let user = new User(e);
	START = moment().unix();
	let msg = e.msg.replace(/#|签到|井|米游社|mys|社区/g, "");
	let ForumData = await user.getDataList(msg);
	e.reply(`开始尝试${msg}签到\n预计${msg=='全部'?"60":"5-10"}秒~`)
	let res = await user.multiSign(ForumData,true);
	await replyMsg(e, res.message);
	return true;
}
async function replyMsg(e, resultMessage) {
	const END = moment().unix();
	Bot.logger.info(`运行结束, 用时 ${END - START} 秒`);
	resultMessage += `\n用时 ${END - START} 秒`;
	e.reply(resultMessage);
}
