import plugin from '../../../lib/plugins/plugin.js'
import * as Atlas from '../apps/index.js'
import { render } from './render.js'
import { checkAuth, getMysApi } from './mys.js'
import { refreshCk } from '../model/ckRefresh.js'

export class atlas extends plugin {
  constructor (e) {
	let rule = {
	  reg: '.+',
	  fnc: 'dispatch'
	}
	let event=e?.event || e?.sub_type
    super({
      name: 'xiaoyao-cvs-plugin',
      desc: '图鉴插件',
      event: event === 'poke' ? 'notice.*.poke' : 'message',
      priority: 50,
      rule: [rule],
      handler: {
        ckErr: {
          key: 'mys.ck.err',
          fn: 'ckErr'
        }
      },
      namespace: 'xiaoyao'
    })
	Object.defineProperty(rule, 'log', {
	  get: () => !!this.isDispatch
	   // get: () =>true
	})
  }
  accept () {
	if(this.event==='notice.*.poke'&&this.e.target_id === Bot.uin){
	  this.e.user_id=this.e.operator_id;
	  this.e.msg = '#poke#'
	}
    this.e.original_msg = this.e.original_msg || this.e.msg
  }
  async dispatch (e) {
    let msg = e.original_msg || ''
    if (!msg) {
      return false
    }
    e.checkAuth = async function (cfg) {
      return await checkAuth(e, cfg)
    }
    e.getMysApi = async function (cfg) {
      return await getMysApi(e, cfg)
    }
    msg = msg.replace(/#|＃/, '#').trim()
    for (let fn in Atlas.rule) {
      let cfg = Atlas.rule[fn]
      if (Atlas[fn] && new RegExp(cfg.reg).test(msg)) {
        let ret = await Atlas[fn](e, {
          render
        })
        if (ret === true) {
          return true
        }
      }
    }

    return false
  }

  // [本地修改] ck失效时用 stoken 刷新并重试一次；刷新失败返回 null，交给喵崽按原逻辑提示并删ck
  async ckErr (e, args = {}) {
    let { mysInfo, mysApi, type, data } = args
    let ckUser = mysInfo?.ckUser
    let uid = mysInfo?.uid || mysApi?.uid
    if (!uid || !mysApi?.getData) return null
    let ck = await refreshCk(e, ckUser?.ltuid, uid)
    if (!ck) return null
    mysApi.cookie = ck
    if (mysInfo?.ckInfo) mysInfo.ckInfo.ck = ck
    if (ckUser) {
      ckUser.setCkData({ ck })
      try {
        await ckUser.save()
      } catch (error) {
        Bot.logger.error(`[ck刷新] 保存ck失败：${error?.message || error}`)
      }
    }
    let res = await mysApi.getData(type, data)
    if (res?.retcode !== 0) {
      Bot.logger.mark(`[ck刷新][uid:${mysInfo.uid}] 刷新后重试仍失败：${res?.retcode} ${res?.message || ''}`)
      return null
    }
    return res
  }
}
