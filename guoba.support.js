import path from 'path'
import fs from 'fs'
import YAML from 'yaml'
import {
	Cfg
} from "./components/index.js";
/**
 *  支持锅巴
 *  锅巴插件：https://gitee.com/guoba-yunzai/guoba-plugin.git
 *  组件类型，可参考 https://vvbin.cn/doc-next/components/introduction.html
 *  https://antdv.com/components/overview-cn/
 */

const _path = process.cwd()
const cfgYamlPath = `${_path}/plugins/xiaoyao-cvs-plugin/config/config.yaml`
const defYamlPath = `${_path}/plugins/xiaoyao-cvs-plugin/defSet/config/config.yaml`

// config.yaml 里现有的签到相关键，锅巴里改这些键要写回 yaml（不是 cfg.json）
const yamlKeys = [
	'isSign', 'allSignTime', 'isAllSign', 'signlist',
	'isBbsSign', 'ismysSign', 'mysBbsTime', 'isPushSign',
	'isCloudSign', 'cloudSignTime', 'isCloudSignMsg',
	'gclogEx',
]

function readYaml() {
	try {
		if (!fs.existsSync(cfgYamlPath)) {
			fs.mkdirSync(path.dirname(cfgYamlPath), { recursive: true })
			fs.copyFileSync(defYamlPath, cfgYamlPath)
		}
		return YAML.parse(fs.readFileSync(cfgYamlPath, 'utf8')) || {}
	} catch (error) {
		return {}
	}
}

// 用 parseDocument 写回，保留 yaml 里的注释与原有顺序
function writeYaml(entries) {
	let doc
	try {
		doc = YAML.parseDocument(fs.readFileSync(cfgYamlPath, 'utf8'))
	} catch (error) {
		doc = new YAML.Document(readYaml())
	}
	for (let [key, value] of Object.entries(entries)) {
		doc.set(key, value)
	}
	fs.writeFileSync(cfgYamlPath, doc.toString(), 'utf8')
}

export function supportGuoba() {
  return {
    pluginInfo: {
      name: 'xiaoyao-cvs-plugin',
      title: 'xiaoyao-cvs-Plugin',
      author: '@逍遥 @cvs',
      authorLink: 'https://gitee.com/Ctrlcvs',
      link: 'https://github.com/lin-junliang/xiaoyao-cvs-plugin',
      isV3: true,
      isV2: false,
      // 强制在锅巴「插件配置」菜单中显示（默认 auto 规则要求配置项 ≥3 个）
      showInMenu: true,
      description: '主要提供原神图鉴系列数据、以及米游币签到等功能',
      // 显示图标，此为个性化配置
      // 图标可在 https://icon-sets.iconify.design 这里进行搜索
      icon: 'mdi:stove',
      // 图标颜色，例：#FF0000 或 rgb(255, 0, 0)
      iconColor: '#6bb9dd',
      // 如果想要显示成图片，也可以填写图标路径（绝对路径）
      // iconPath: path.join(_paths.pluginRoot, 'resources/images/icon.png'),
    },
    // 配置项信息
    configInfo: {
      // 配置项 schemas
      schemas: [
		{
		  field: 'sys.Atlas',
		  label: '图鉴匹配',
		  bottomHelpMessage: '是否指定图鉴结尾匹配数据',
		  component: 'Switch',
		},
		{
		  field: 'Atlas.all',
		  label: '图鉴目录',
		  bottomHelpMessage: '是否使用插件的图鉴数据',
		  component: 'Switch',
		},
		{
		  field: 'isSign',
		  label: '米游社自动签到',
		  bottomHelpMessage: '是否按下面的时间自动签到（config.yaml 的 isSign）',
		  component: 'Switch',
		},
		{
		  field: 'allSignTime',
		  label: '自动签到时间',
		  bottomHelpMessage: 'Cron 表达式，默认 0 2 0 * * ? 表示每天 00:02:00',
		  component: 'Input',
		},
		{
		  field: 'isAllSign',
		  label: '签到成功推送',
		  bottomHelpMessage: '自动签到时是否推送签到结果',
		  component: 'Switch',
		},
		{
		  field: 'signlist',
		  label: '默认签到游戏',
		  bottomHelpMessage: '「全部签到」按此清单执行；单独发某个游戏签到不受影响',
		  component: 'Select',
		  componentProps: {
			mode: 'multiple',
			options: [
			  { label: '原神', value: '原神' },
			  { label: '崩坏3', value: '崩坏3' },
			  { label: '崩坏2', value: '崩坏2' },
			  { label: '未定事件簿', value: '未定事件簿' },
			  { label: '崩坏星穹铁道', value: '崩坏星穹铁道' },
			  { label: '星布谷地', value: '星布谷地' },
			  { label: '绝区零', value: '绝区零' },
			],
			placeholder: '请选择默认签到的游戏',
		  },
		},
		{
		  field: 'isBbsSign',
		  label: '米游社打卡',
		  bottomHelpMessage: '米游币打卡开关（接口风控期间建议保持关闭）',
		  component: 'Switch',
		},
		{
		  field: 'ismysSign',
		  label: '米游币自动签到',
		  bottomHelpMessage: '是否按下面的时间自动执行米游币签到',
		  component: 'Switch',
		},
		{
		  field: 'mysBbsTime',
		  label: '米游币签到时间',
		  bottomHelpMessage: 'Cron 表达式，默认 0 2 0 * * ? 表示每天 00:02:00',
		  component: 'Input',
		},
		{
		  field: 'isPushSign',
		  label: '米游币签到推送',
		  bottomHelpMessage: '米游币签到成功后是否推送',
		  component: 'Switch',
		},
		{
		  field: 'isCloudSign',
		  label: '云原神自动签到',
		  bottomHelpMessage: '是否按下面的时间自动签到云原神',
		  component: 'Switch',
		},
		{
		  field: 'cloudSignTime',
		  label: '云原神签到时间',
		  bottomHelpMessage: 'Cron 表达式，默认 0 2 4 * * ? 表示每天 04:02:00',
		  component: 'Input',
		},
		{
		  field: 'isCloudSignMsg',
		  label: '云原神签到推送',
		  bottomHelpMessage: '云原神签到成功后是否推送',
		  component: 'Switch',
		},
		{
		  field: 'gclogEx',
		  label: '抽卡记录缓存(分钟)',
		  bottomHelpMessage: '更新抽卡记录的缓存时间，默认 5 分钟',
		  component: 'InputNumber',
		},
      ],
      // 获取配置数据方法（用于前端填充显示数据）
      getConfigData() {
        return Object.assign({}, Cfg.merged(), readYaml())
      },
      // 设置配置的方法（前端点确定后调用的方法）
      setConfigData(data, {Result}) {
		let yamlData = {}
		for (let [keyPath, value] of Object.entries(data)) {
		   if (yamlKeys.includes(keyPath)) {
			   yamlData[keyPath] = value
		   } else {
			   Cfg.set(keyPath, value)
		   }
		}
		if (Object.keys(yamlData).length) {
			try {
				writeYaml(yamlData)
			} catch (error) {
				return Result.error(`config.yaml 写入失败：${error.message}`)
			}
		}
        return Result.ok({}, '保存成功~（签到相关改动需重启机器人后生效）')
      },
    },
  }
}
