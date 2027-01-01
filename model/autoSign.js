import fs from 'fs'

const _path = process.cwd()
const dir = `${_path}/plugins/xiaoyao-cvs-plugin/data`
const file = `${dir}/autoSign.json`

function readAll() {
    try {
        let data = JSON.parse(fs.readFileSync(file, 'utf-8'))
        return data && typeof data === 'object' ? data : {}
    } catch (error) {
        return {}
    }
}

function writeAll(data) {
    try {
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8')
        return true
    } catch (error) {
        Bot.logger.error(`[自动签到] 写入失败：${error?.message || error}`)
        return false
    }
}

/** 该 QQ 是否开启了自动签到（默认关闭） */
export function isEnabled(qq) {
    return !!readAll()[String(qq)]
}

/** 开启/关闭该 QQ 的自动签到 */
export function setEnabled(qq, on) {
    let data = readAll()
    if (on) data[String(qq)] = true
    else delete data[String(qq)]
    return writeAll(data)
}

/** 已开启自动签到的 QQ 列表 */
export function enabledList() {
    let data = readAll()
    return Object.keys(data).filter(qq => data[qq])
}
