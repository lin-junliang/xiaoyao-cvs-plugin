import fs from 'fs'

const _path = process.cwd()
const file = `${_path}/plugins/xiaoyao-cvs-plugin/data/signTime.json`
const KEEP = 5 // 每个键保留最近 5 次耗时

function readAll() {
    try {
        return JSON.parse(fs.readFileSync(file, 'utf-8'))
    } catch (error) {
        return {}
    }
}

function writeAll(data) {
    try {
        fs.mkdirSync(`${_path}/plugins/xiaoyao-cvs-plugin/data`, { recursive: true })
        fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8')
    } catch (error) {
        // 记录失败不影响签到
    }
}

// [本地修改] 按历史上的实际耗时估算，样本不足时用默认值
export function getEstimate(key, fallback = 10) {
    let list = readAll()[key]
    if (!Array.isArray(list) || list.length === 0) return fallback
    let sum = list.reduce((a, b) => a + b, 0)
    return Math.max(1, Math.round(sum / list.length))
}

export function saveTime(key, seconds) {
    seconds = Math.round(seconds * 1)
    if (!(seconds > 0)) return
    let data = readAll()
    let list = Array.isArray(data[key]) ? data[key] : []
    list.push(seconds)
    if (list.length > KEEP) list = list.slice(-KEEP)
    data[key] = list
    writeAll(data)
}
