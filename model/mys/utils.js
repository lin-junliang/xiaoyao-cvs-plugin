import _ from 'lodash';
import moment from 'moment';
import common from '../../../../lib/common/common.js';
export async function sleepAsync(sleepms) {
	return new Promise((resolve, reject) => {
		setTimeout(() => {
			resolve();
		}, sleepms)
	});
}


export async function randomSleepAsync(end) {
	let sleep = 4 * 1000 + _.random((end || 5) * 1000);
	await sleepAsync(sleep);
}
export function randomString(length, os = false) {
	let randomStr = '';
	for (let i = 0; i < length; i++) {
		randomStr += _.sample(os ? '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz' :
			'abcdefghijklmnopqrstuvwxyz0123456789');
	}
	return randomStr;
}
export async function redisDel(userId, type = 'bbs') {
	return await redis.del(`xiaoyao:${type}:${userId}`)
}
export async function redisGet(userId, type = 'bbs') {
	return JSON.parse(await redis.get(`xiaoyao:${type}:${userId}`))
}
export async function redisSet(userId="all", type = 'bbs', data, time=0) {
	var dayTime = moment(Date.now()).add('days', 1).format('YYYY-MM-DD 00:00:00')
	var new_date = (new Date(dayTime).getTime() - new Date().getTime()) / 1000 //获取隔天凌晨的时间差
	if (time!==0) {
		new_date = time
	}
	return await redis.set(`xiaoyao:${type}:${userId}`, JSON.stringify(data), {
		EX: parseInt(new_date)
	});
}

/**
 * 发送私聊消息，仅给好友发送
 * @param user_id qq号
 * @param msg 消息
 */
export async function relpyPrivate(userId, msg) {
	userId = Number(userId) || userId
	let friend = Bot.fl.get(userId)
	if (!friend) return
	Bot.logger.mark(`发送好友消息[${friend.nickname}](${userId})`)
	// [本地修改] v3 已移除 pickUser；Lain-plugin 的 Bot 代理读 pickFriend 会违反 Proxy invariant 抛错，
	// 改走 Bot[Bot.uin]（真实 bot 实例），失败只记日志不中断任务
	let lastErr
	for (let send of [
		() => Bot[Bot.uin].pickFriend(userId).sendMsg(msg),
		() => Bot.sendPrivateMsg(userId, msg),
	]) {
		try {
			await send()
			return
		} catch (err) {
			lastErr = err
		}
	}
	Bot.logger.mark(`[推送] ${userId} 私聊发送失败：${lastErr?.message || lastErr}`)
}

/**
 * 发送合并转发的私聊消息，失败退回纯文本
 * @param user_id qq号
 * @param blocks 转发节点内容（每项一个节点）
 * @param title 转发卡片标题
 */
export async function relpyPrivateForward(userId, blocks, title = '') {
	userId = Number(userId) || userId
	blocks = (blocks || []).filter(v => v && String(v).trim())
	if (!blocks.length) return
	let friend = Bot.fl.get(userId)
	if (!friend) return
	Bot.logger.mark(`发送好友消息[${friend.nickname}](${userId})`)
	try {
		let friendObj = Bot[Bot.uin].pickFriend(userId)
		if (blocks.length > 1) {
			let node = await common.makeForwardMsg({ friend: friendObj }, blocks, title)
			if (node && typeof node === 'object') {
				await friendObj.sendMsg(node)
				return
			}
		}
	} catch (error) {
		Bot.logger.error(`[推送][转发] 失败，退回文本：${error?.message || error}`)
	}
	await relpyPrivate(userId, blocks.join('\n\n'))
}
export async function replyMake(e, _msg, lenght) {
	const bot = e.bot || Bot
	let nickname = bot.nickname;
	if (e.isGroup && bot.getGroupMemberInfo) try {
		const info = await bot.getGroupMemberInfo(e.group_id, bot.uin)
		nickname = info.card || info.nickname
	} catch {}
	let msgList = [];
	for (let [index, item] of Object.entries(_msg)) {
		if (index < lenght) {
			continue;
		}
		msgList.push({
			message: item,
			nickname: nickname,
			user_id: bot.uin
		})
	}
	if (e.isGroup) {
		msgList = await e.group.makeForwardMsg(msgList)
	} else {
		msgList = await e.friend.makeForwardMsg(msgList)
	}
	if (e._reply) {
		e._reply(msgList);
	} else {
		e.reply(msgList);
	}
}

export function getServer(uid) {
	switch (String(uid)[0]) {
		case '1':
		case '2':
			return 'cn_gf01' // 官服
		case '5':
			return 'cn_qd01' // B服
		case '6':
			return 'os_usa' // 美服
		case '7':
			return 'os_euro' // 欧服
		case '8':
			return 'os_asia' // 亚服
		case '9':
			return 'os_cht' // 港澳台服
	}
	return 'cn_gf01'
}
export async function getCookieMap(cookie) {
	let cookieArray = cookie.replace(/\s*/g, "").split(";");
	let cookieMap = new Map();
	for (let item of cookieArray) {
		let entry = item.replace('=','~').split("~");
		if (!entry[0]) continue;
		cookieMap.set(entry[0], entry[1]);
	}
	return cookieMap || {};
}
/**
 * 
 * @param {e} e 
 * @param {撤回的消息id} r 
 * @param {多久撤回(秒)} times 
 */
export function recallMsg(e,r,times){
	setTimeout(()=>{
		if(e?.group?.recallMsg&&r?.message_id){
			e?.group?.recallMsg(r?.message_id)
		}else if(e?.friend?.recallMsg&&r?.message_id){
			e?.friend?.recallMsg(r?.message_id)
		}
	},1000 * times)
}


export default {
	sleepAsync,redisDel,
	getServer,
	randomSleepAsync,
	replyMake,
	randomString,
	redisGet,
	redisSet,recallMsg,
	relpyPrivate,
	relpyPrivateForward,
	getCookieMap
}