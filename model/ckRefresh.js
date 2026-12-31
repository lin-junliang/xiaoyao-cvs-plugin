import fs from 'node:fs'
import YAML from 'yaml'
import miHoYoApi from './mys/mihoyoApi.js'

const _path = process.cwd()
const stokenDir = `${_path}/plugins/xiaoyao-cvs-plugin/data/yaml`

/** 读取某 QQ 绑定的全部 stoken 条目（yaml 键为游戏 uid） */
export function readStokenList(qq) {
	if (!qq) return []
	try {
		let data = YAML.parse(fs.readFileSync(`${stokenDir}/${qq}.yaml`, 'utf-8')) || {}
		return Object.values(data).filter(v => v?.stoken && v?.stuid)
	} catch (error) {
		return []
	}
}

/** 按失效 ck 的 ltuid / uid 匹配 stoken，优先 ltuid */
export function pickStoken(qq, ltuid, uid) {
	let list = readStokenList(qq)
	if (!list.length) return null
	let ltuidKey = String(ltuid || '')
	let hit = ltuidKey && list.find(v => String(v.stuid) === ltuidKey)
	if (hit) return hit
	let uidKey = String(uid || '')
	return list.find(v => String(v.uid) === uidKey) || null
}

/** 用 stoken 换新 ck，失败返回 null（由调用方放弃刷新） */
export async function exchangeCk(e, item) {
	if (!item?.stoken) return null
	let api = new miHoYoApi(e)
	let res = await api.getData('exchange', {
		token: item.stoken,
		mid: item.mid,
		dstTokenType: 4
	})
	let ck = res?.data?.token?.token
	if (!ck) {
		Bot.logger.mark(`[ck刷新] exchange 失败：${res?.message || '无返回'}`)
		return null
	}
	return `cookie_token_v2=${ck};account_mid_v2=${item.mid};account_id_v2=${item.stuid};ltoken_v2=ltoken=${item.ltoken};ltmid_v2=${item.mid};ltuid_v2=${item.stuid};account_id=${item.stuid};ltuid=${item.stuid};`
}

/** 同一账号并发失效时只刷新一次 */
let refreshing = {}

/**
 * 刷新并返回新 ck
 * @param e 消息事件
 * @param ltuid ck 对应的米游社账号 id
 * @param uid 游戏 uid（ltuid 匹配不到时兜底）
 * @returns {Promise<string|null>}
 */
export async function refreshCk(e, ltuid, uid) {
	let qq = e?.user_id
	let item = pickStoken(qq, ltuid, uid)
	if (!item) return null
	let key = `${qq}:${item.stuid}`
	if (!refreshing[key]) {
		refreshing[key] = exchangeCk(e, item).finally(() => {
			delete refreshing[key]
		})
	}
	return await refreshing[key]
}
