import fs from "node:fs"
import md5 from "md5"
import YAML from "yaml"
import fetch from "node-fetch"
import lodash from "lodash"
import moment from "moment"

const _path = process.cwd().replace(/\\/g, "/")
const PLUGIN = `${_path}/plugins/xiaoyao-cvs-plugin`

/** 小组件接口用到的 salt */
const SALT_K2 = "S9Hrn38d2b55PamfIR9BNA3Tx9sQTOem"
const SALT_X6 = "t0qEgfub6cvueAPgR5m9aQWWVciEer7v"

/** 米游社小组件接口（免验证码） */
const API = {
	gs: "https://api-takumi-record.mihoyo.com/game_record/genshin/aapi/widget/v2",
	sr: "https://api-takumi-record.mihoyo.com/game_record/app/hkrpg/aapi/widget",
	zzz: "https://api-takumi-record.mihoyo.com/event/game_record_zzz/api/zzz/widget"
}

const GAME_NAME = { gs: "原神", sr: "星穹铁道", zzz: "绝区零" }

const DEVICE_ID = randomStr(32).toUpperCase()
const DEVICE_NAME = randomStr(lodash.random(1, 10))

const week = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"]

/** 立绘文件列表只读一次 */
const imgCache = {}

function randomStr(length) {
	let str = ""
	for (let i = 0; i < length; i++) {
		str += lodash.sample("abcdefghijklmnopqrstuvwxyz0123456789")
	}
	return str
}

function getDs() {
	const t = Math.floor(Date.now() / 1000)
	const r = randomStr(6)
	return `${t},${r},${md5(`salt=${SALT_K2}&t=${t}&r=${r}`)}`
}

function getDs2() {
	const t = Math.round(Date.now() / 1000)
	const r = Math.floor(Math.random() * 900000 + 100000)
	return `${t},${r},${md5(`salt=${SALT_X6}&t=${t}&r=${r}&b=&q=`)}`
}

function getHeaders(cookie, isSr = false) {
	return {
		Cookie: cookie,
		"x-rpc-channel": "miyousheluodi",
		"x-rpc-device_id": DEVICE_ID,
		"x-rpc-app_version": "2.70.1",
		"x-rpc-device_model": "Mi 10",
		"x-rpc-device_name": DEVICE_NAME,
		"x-rpc-client_type": "2",
		DS: isSr ? getDs2() : getDs(),
		Referer: "https://app.mihoyo.com",
		"x-rpc-sys_version": "12",
		"User-Agent": "okhttp/4.8.0"
	}
}

/** 从逍遥的 stoken 数据里取指定 uid 的登录态 */
function getStoken(e, uid) {
	const file = `${PLUGIN}/data/yaml/${e.user_id}.yaml`
	if (!fs.existsSync(file)) return {}
	let ck = YAML.parse(fs.readFileSync(file, "utf-8")) || {}
	if (ck[uid]) return ck[uid]
	// 绝区零 uid 为 8 位，可能与 stoken 记录的 uid 对不上，按 ltuid 反查
	let uids = e.user?.getUidList?.("zzz") || []
	let ltuid = uids.find(i => i.uid == uid)?.ltuid
	if (ltuid) {
		for (let key of Object.keys(ck)) {
			if (ck[key].stuid == ltuid) return ck[key]
		}
	}
	return {}
}

async function fetchWidget(game, cookie) {
	let res
	try {
		res = await fetch(API[game], { method: "get", headers: getHeaders(cookie, game === "sr") }).then(r => r.json())
	} catch (err) {
		logger.error(`[体力] ${GAME_NAME[game]} 小组件请求失败：${err?.message || err}`)
		return null
	}
	if (!res || res.retcode !== 0) {
		logger.error(`[体力] ${GAME_NAME[game]} 小组件返回异常：${res?.retcode} ${res?.message || ""}`)
		return null
	}
	return res.data || null
}

/** 随机立绘 */
function img(path) {
	if (!imgCache[path]) {
		imgCache[path] = fs.readdirSync(`${PLUGIN}/resources/html/mysImg/${path}/`)
	}
	let files = imgCache[path]
	return `${PLUGIN}/resources/html/mysImg/${path}/${files[Math.floor(Math.random() * files.length)]}`
}

function noteData(data, uid) {
	let nowDay = moment().date()
	let nowUnix = Number(moment().format("X"))
	let resinMaxTime
	let resinMaxTime2
	if (data.resin_recovery_time > 0) {
		resinMaxTime2 = nowUnix + Number(data.resin_recovery_time)
		let maxDate = moment.unix(resinMaxTime2)
		resinMaxTime = maxDate.date() == nowDay ? "今天" : "明天"
		resinMaxTime2 = maxDate.format("HH:mm")
	}
	let coinTime = ""
	if (!data.home_coin_recovery_time && data.current_home_coin < data.max_home_coin) {
		data.home_coin_recovery_time = (data.max_home_coin - data.current_home_coin) / 30 * 3600
	}
	if (data.home_coin_recovery_time > 0) {
		let coinDay = Math.floor(data.home_coin_recovery_time / 3600 / 24)
		let coinHour = Math.floor((data.home_coin_recovery_time / 3600) % 24)
		let coinMin = Math.floor((data.home_coin_recovery_time / 60) % 60)
		if (coinDay > 0) {
			coinTime = `${coinDay}天${coinHour}小时${coinMin}分钟`
		} else {
			let coinDate = moment.unix(nowUnix + Number(data.home_coin_recovery_time))
			coinTime = `${coinDate.date() == nowDay ? "今天" : "明天"} ${coinDate.format("HH:mm")}`
		}
	}
	return {
		uid,
		saveId: uid,
		img_gs: img("gs"),
		img_mys: img("mys"),
		resinMaxTime,
		resinMaxTime2,
		coinTime,
		day: `${moment().format("YYYY年MM月DD日 HH:mm")} ${week[moment().day()]}`,
		...data
	}
}

function noteSr(data, uid) {
	let resinMaxTime
	let resinMaxTime2
	if (data.stamina_recover_time > 0) {
		let d = moment.duration(data.stamina_recover_time, "seconds")
		let day = Math.floor(d.asDays())
		let hours = d.hours()
		let minutes = d.minutes()
		let seconds = d.seconds()
		if (day > 0 || hours > 0 || seconds > 0) {
			let total_seconds = 3600 * hours + 60 * minutes + seconds + day * 86400
			let date = new Date(Date.now() + total_seconds * 1000)
			resinMaxTime = date.getDate() === new Date().getDate() ? "今天" : "明天"
			resinMaxTime2 = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
		}
	}
	for (let item of data.expeditions || []) {
		if (item.avatars?.length == 1) {
			item.avatars.push(`${PLUGIN}/resources/html/dailyNote_SR/images/派遣头像.png`)
		}
	}
	return {
		uid,
		saveId: uid,
		img_sr: img("sr"),
		img_mys: img("mys"),
		resinMaxTime,
		resinMaxTime2,
		day: `${moment().format("YYYY年MM月DD日 HH:mm")} ${week[moment().day()]}`,
		...data
	}
}

function noteZzz(data, uid) {
	const extra = {}
	const nowDay = moment(new Date()).format("DD")
	if (data.energy?.restore > 0) {
		let maxDate = new Date(Date.now() + data.energy.restore * 1000)
		extra.resinMaxTime2 = moment(maxDate).format("HH:mm")
		extra.resinMaxTime = moment(maxDate).format("DD") !== nowDay ? "明天" : "今天"
	}
	extra.sale_state = /Doing/.test(data.vhs_sale?.sale_state || "") ? "正在营业" : "未营业"
	extra.card = /Done/.test(data.card_sign || "") ? "已完成" : "未完成"
	return {
		uid,
		saveId: uid,
		img_zzz: img("zzz"),
		img_mys: img("mys"),
		...extra,
		day: `${moment().format("YYYY年MM月DD日 HH:mm")} ${week[moment().day()]}`,
		...data
	}
}

const BUILDER = { gs: noteData, sr: noteSr, zzz: noteZzz }

/**
 * 查询单个游戏体力，返回截图所需的 data；失败返回 { error }
 */
export async function query(e, game) {
	const uid = e.user.getUid(game)
	if (!uid) return { error: `未绑定${GAME_NAME[game]}uid` }

	const sk = getStoken(e, uid)
	if (lodash.isEmpty(sk)) return { uid, error: `未找到 uid:${uid} 对应的 stoken` }

	const cookie = `stuid=${sk.stuid};stoken=${sk.stoken};mid=${sk.mid};`
	const raw = await fetchWidget(game, cookie)
	if (!raw) return { uid, error: `${GAME_NAME[game]} 小组件接口未返回数据` }

	const suffix = game === "sr" ? "_SR" : game === "zzz" ? "_ZZZ" : ""
	return {
		uid,
		game,
		suffix,
		data: {
			name: e.sender?.card || e.sender?.nickname || "",
			quality: 100,
			tplFile: `./plugins/xiaoyao-cvs-plugin/resources/html/dailyNote${suffix}/dailyNote.html`,
			pluResPath: `${PLUGIN}/resources/`,
			...BUILDER[game](raw, uid)
		}
	}
}
