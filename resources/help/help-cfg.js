/*
 * 自定义帮助配置（覆盖 help-cfg_default.js）
 * 加载优先级：help-cfg.js > help-list.js > help-cfg_default.js
 * 上游更新不会覆盖本文件
 */

export const helpCfg = {
  title: "图鉴帮助",
  subTitle: "Yunzai-Bot & xiaoyao-cvs-Plugin"
};

export const helpList = [
  {
    "group": "签到",
    "list": [
      {
        "icon": 74,
        "title": "#原神签到",
        "desc": "单游戏签到，支持原神/崩坏3/崩坏2/未定事件簿/星铁/星布谷地/绝区零"
      },
      {
        "icon": 75,
        "title": "#全部签到",
        "desc": "本人已绑定的全部游戏一次性签到"
      },
      {
        "icon": 77,
        "title": "#云原神签到",
        "desc": "云原神签到，需先绑定云原神 token"
      },
      {
        "icon": 92,
        "title": "#米游社签到",
        "desc": "米游社社区打卡（当前已关闭，触发会提示原因），也可用 #米游币签到"
      }
    ]
  },
  {
    "group": "查询",
    "list": [
      {
        "icon": 61,
        "title": "#签到查询",
        "desc": "查看各游戏今日签到状态与累计天数"
      },
      {
        "icon": 63,
        "title": "#米游币查询",
        "desc": "查看当前米游币数量与今日剩余可获取"
      },
      {
        "icon": 14,
        "title": "#云原神查询",
        "desc": "查看云原神剩余时长"
      },
      {
        "icon": 57,
        "title": "体力",
        "desc": "同时查询原神/星穹铁道/绝区零体力，数据取自米游社小组件，不触发验证码"
      },
      {
        "icon": 57,
        "title": "#体力",
        "desc": "单独发 # 查原神、* 查星铁、% 查绝区零；也可用 #体力 / #原神体力 / *体力 / %体力"
      }
    ]
  },
  {
    "group": "图鉴",
    "list": [
      {
        "icon": 66,
        "title": "#武器图鉴",
        "desc": "目前已知原神武器概况"
      },
      {
        "icon": 74,
        "title": "#原魔图鉴",
        "desc": "目前已知原神怪物概况，也可用 #怪物图鉴"
      },
      {
        "icon": 63,
        "title": "#圣遗物图鉴",
        "desc": "目前已知原神圣遗物概况"
      },
      {
        "icon": 57,
        "title": "#图鉴版本",
        "desc": "查看图鉴数据当前版本"
      }
    ]
  },
  {
    "group": "账号与记录",
    "list": [
      {
        "icon": 92,
        "title": "#扫码登录",
        "desc": "扫码绑定米游社账号（#取消扫码 可中断）"
      },
      {
        "icon": 75,
        "title": "#更新抽卡记录",
        "desc": "更新/获取/导出抽卡记录"
      },
      {
        "icon": 58,
        "title": "#刷新ck",
        "desc": "重置当前 cookie"
      },
      {
        "icon": 60,
        "title": "#删除我的stoken",
        "desc": "删除已绑定的米游社 stoken"
      }
    ]
  },
  {
    "group": "管理命令，仅主人可用",
    "auth": "master",
    "list": [
      {
        "icon": 75,
        "title": "#全部用户签到",
        "desc": "所有用户的全部游戏 + 云原神签到"
      },
      {
        "icon": 75,
        "title": "#全部用户原神签到",
        "desc": "所有用户的原神签到"
      },
      {
        "icon": 58,
        "title": "#图鉴更新",
        "desc": "更新图鉴数据（仅原神角色/武器/圣遗物）"
      },
      {
        "icon": 60,
        "title": "#图鉴插件更新",
        "desc": "更新插件本体代码"
      },
      {
        "icon": 57,
        "title": "#图鉴设置",
        "desc": "如 #图鉴设置扫码绑定，可开关各功能与签到白名单"
      },
      {
        "icon": 92,
        "title": "#绑定帮助",
        "desc": "获取设备信息的方法与绑定步骤，#绑定设备 / #设备信息 / #解绑设备"
      },
      {
        "icon": 74,
        "title": "#打卡测试",
        "desc": "跳过额度限制直连打卡接口，用于排查验证码问题"
      }
    ]
  }
];
