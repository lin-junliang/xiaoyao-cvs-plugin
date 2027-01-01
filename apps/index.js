import lodash from "lodash";
import schedule from "node-schedule";
import {
	AtlasAlias,getBasicVoide
} from "./xiaoyao_image.js";
import {
	versionInfo,
	help
} from "./help.js";
import {
	rule as adminRule,
	updateRes,
	sysCfg,
	updateMiaoPlugin
} from "./admin.js";

import {
	rule as userRule,
	delSign,
	updCookie,
	userInfo,
	gclog,
	mytoken, gcPaylog,
	bindStoken, bindLogin_ticket,
	cloudToken
} from "./user.js"
import {
	rule as signRule,
	sign,
	bbsSign,
	cloudSign,
	seach,
	cookiesDocHelp,
	signTask,
	signTest,
	allSign,
	allUserSign,
	deviceRule,
	autoSignRule,
	bindDevice,
	deviceInfo,
	deviceHelp,
	unbindDevice,
	autoSignOn,
	autoSignOff
} from "./sign.js"
import {
	rule as topupLoginRule,
	qrCodeLogin,UserPassMsg,UserPassLogin,cancelQrCode
} from './mhyTopUpLogin.js'
import {
	Note,
	NoteAll
} from "./Note.js"
export {
	updateRes,
	delSign, gcPaylog,
	cloudSign,qrCodeLogin,
	seach, bindLogin_ticket,
	bbsSign,UserPassMsg,UserPassLogin,
	cancelQrCode,
	gclog,
	mytoken, getBasicVoide,
	bindStoken,
	updateMiaoPlugin,
	userInfo,
	sign,
	versionInfo,
	cloudToken,
	signTask,
	signTest,
	cookiesDocHelp,
	allSign,
	allUserSign,
	bindDevice,
	deviceInfo,
	deviceHelp,
	unbindDevice,
	autoSignOn,
	autoSignOff,
	sysCfg,
	help,
	updCookie,
	AtlasAlias,
	Note,
	NoteAll,
};
import gsCfg from '../model/gsCfg.js';
const _path = process.cwd();

let rule = {
	versionInfo: {
		reg: "^#图鉴版本$",
		describe: "【#帮助】 图鉴版本介绍",
	},
	help: {
		reg: "^#?(图鉴)?(命令|帮助|菜单|help|说明|功能|指令|使用说明)$",
		describe: "查看插件的功能",
	},
	Note: {
		// [本地修改] 追加单符号触发：只发 # / * / % 时按对应游戏查体力（* 与 % 已被 loader 归一为 #星铁 / #绝区零）
		reg: "^[#*＊%％](原神|星铁|星穹铁道|星轨|穹轨|崩铁|铁道|绝区零|绝区)?(查询)?(体力|树脂|开拓力|电量)$|^(#|#星铁|#绝区零)$",
		describe: "体力查询（米游社小组件，免验证码）",
	},
	NoteAll: {
		reg: "^(查询)?体力$",
		describe: "同时查询三个游戏体力",
	},
	// [本地修改] 设备指纹类指令必须在 AtlasAlias 兜底（#任意内容）之前注册，否则会被吞掉
	...deviceRule,
	// [本地修改] 个人自动签到开关，同理必须放在兜底规则之前
	...autoSignRule,
	AtlasAlias: {
		reg: "^(#(.*)|.*图鉴)$",
		describe: "角色、食物、怪物、武器信息图鉴",
	},
	getBasicVoide: {
		reg: '#?(动态|幻影)',
		describe: "动态",
	},
	...userRule,
	...signRule,
	...adminRule,
	...topupLoginRule
};

lodash.forEach(rule, (r) => {
	r.priority = r.priority || 50;
	r.prehash = true;
	r.hashMark = true;
});
task();
//定时任务
async function task() {
	if (typeof test != "undefined") return;
	let set = gsCfg.getfileYaml(`${_path}/plugins/xiaoyao-cvs-plugin/config/`, "config")
	schedule.scheduleJob(set.mysBbsTime, function () {
		if (set.ismysSign) {
			signTask('bbs')
		}
	});
	schedule.scheduleJob(set.allSignTime, function () {
		if (set.isSign) {
			signTask('mys')
		}
	});
	schedule.scheduleJob(set.cloudSignTime, function () {
		if (set.isCloudSign) {
			signTask('cloud')
		}
	});
}


export {
	rule
};
