import puppeteer from "../../../lib/puppeteer/puppeteer.js"
import { Cfg } from "../components/index.js"
import { query } from "../model/noteWidget.js"

const GAMES = ["gs", "sr", "zzz"]

/** 截图并发送单游戏体力，失败返回 false */
async function send(e, game) {
	let res = await query(e, game)
	if (res.error) {
		if (!res.uid) e.reply(res.error)
		return false
	}
	let img = await puppeteer.screenshot(`dailyNote${res.suffix}`, res.data)
	if (!img) return false
	await e.reply(img)
	return true
}

/** #体力 / #原神体力 / *体力 / %体力 */
export async function Note(e) {
	if (!Cfg.get("sys.Note", true)) return false
	let game = GAMES.includes(e.game) ? e.game : "gs"
	return await send(e, game)
}

/** 体力（不带前缀）同时查三个游戏 */
export async function NoteAll(e) {
	if (!Cfg.get("sys.Note", true)) return false

	let imgs = []
	for (let game of GAMES) {
		let res = await query(e, game)
		if (res.error) continue
		let img = await puppeteer.screenshot(`dailyNote${res.suffix}`, res.data)
		if (img) imgs.push(img)
	}

	if (!imgs.length) {
		if (!GAMES.some(game => e.user.getUid(game))) {
			e.reply("未绑定任何游戏的uid，请先绑定后查询")
		}
		return true
	}

	await e.reply(imgs)
	return true
}
