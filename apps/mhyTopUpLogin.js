import mys from "../model/mhyTopUpLogin.js"
import Common from "../components/Common.js";
import { bindStoken } from './user.js'
import utils from '../model/mys/utils.js';
import {
	Cfg,
} from "../components/index.js";
const _path = process.cwd();
export const rule = {
	qrCodeLogin: {
		reg: `^#(扫码|二维码|辅助)(登录|绑定|登陆)$`,
		describe: "扫码登录"
	},
	// [本地修改] 取消扫码：清掉未过期的扫码缓存，避免"前置二维码未扫描"卡住
	cancelQrCode: {
		reg: `^#*(取消扫码|取消二维码|取消绑定)$`,
		describe: "取消扫码登录"
	},
	UserPassMsg: {
		reg: `^#(账号|密码)(密码)?(登录|绑定|登陆)$`,
		describe: "账号密码登录"
	},
	UserPassLogin: {
		reg: `^账号(.*)密码(.*)$`,
		describe: "账号密码登录"
	}
}


export async function qrCodeLogin(e, { render }) {
	let power = Cfg.get("mhy.qrcode")
	if (power === 3) {
		return false;
	} else {
		if (power == 2 && !e.isPrivate) {
			return false;
		}
		if (power == 1 && !e.isGroup) {
			return false;
		}
	}
	let Mys = new mys(e)
	let res = await Mys.qrCodeLogin()
	if (!res?.data) return false;
	e._reply = e.reply
	// [本地修改] 去掉开头的 @ 和换行，首行直接是文案
	let sendMsg = ['请扫码以完成绑定']
	e.reply = (msg) => {
		sendMsg.push(msg)
	}
	await Common.render(`qrCode/index`, {
		url: res.data.url
	}, {
		e,
		render,
		scale: 1.2, retMsgId: true
	})
	let r = await e._reply(sendMsg)
	utils.recallMsg(e, r, 30) //默认30，有需要请自行修改
	e.reply = e._reply
	res = await Mys.GetQrCode(res.data.ticket)
	if (!res) return true;
	await bindSkCK(e, res)
	return true;
}


// [本地修改] 取消扫码：删除扫码缓存键，可立即重新发起扫码
export async function cancelQrCode(e) {
	await utils.redisDel(e.user_id, 'GetQrCode')
	e.reply('已取消当前扫码，可以重新发 #扫码登录')
	return true
}

export async function UserPassMsg(e) {	if (!e.isPrivate) {
		return false;
	}
	let Mys = new mys(e)
	await Mys.UserPassMsg()
	return true;
}


export async function UserPassLogin(e) {
	if (!e.isPrivate) {
		return false;
	}
	let Mys = new mys(e)
	let res = await Mys.UserPassLogin();
	if (res) await bindSkCK(e, res)
	return res;
}

export async function bindSkCK(e, res) {
	e.msg = res?.stoken, e.raw_message = res?.stoken
	e.isPrivate = true
	await bindStoken(e, '1')
	e.ck = res?.cookie, e.msg = res.cookie, e.raw_message = res.cookie;
	let userck = (await import(`file://${_path}/plugins/genshin/model/user.js`)).default
	await (new userck(e)).bing()
}
