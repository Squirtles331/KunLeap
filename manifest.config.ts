import { fileURLToPath } from 'node:url'
import { defineManifestConfig } from '@uni-helper/vite-plugin-uni-manifest'
import { loadEnv } from 'vite'
import packageJson from './package.json'

// 清单在 Vite 启动前也会生成。微信配置以进程环境变量为先，本地文件为后。
const envDir = fileURLToPath(new URL('.', import.meta.url))
const weixinEnv = loadEnv(process.env.NODE_ENV ?? '', envDir, 'KUNLEAP_WEIXIN_')
// HBuilder 通过局域网 WebSocket 回传日志。仅允许微信开发构建显式跳过域名校验。
const skipWeixinUrlCheck = process.env.UNI_PLATFORM === 'mp-weixin'
	&& process.env.NODE_ENV === 'development'
	&& weixinEnv.KUNLEAP_WEIXIN_DEV_SKIP_URL_CHECK === 'true'

export default defineManifestConfig({
	"name": "鲲鹏",
	"appid": process.env.KUNLEAP_DCLOUD_APPID ?? "",
	"description": "",
	"versionName": packageJson.version,
	"versionCode": "100",
	"uni-app-x": {
		"vapor": true,
		"vapor-default-script-lang": "ts",
		"styleIsolationVersion": "2"
	},
	"web": {
		"optimization": {
			// 保留守卫和 Wot UI X 通过全局 uni 动态读取的 API。对照见 docs/site/wot-issues.md。
			"treeShaking": { "enable": false }
		}
	},
	"quickapp": {},
	"mp-weixin": {
		"appid": weixinEnv.KUNLEAP_WEIXIN_APPID?.trim() ?? "",
		"setting": {
			"urlCheck": !skipWeixinUrlCheck
		},
		"usingComponents": true
	},
	"mp-alipay": {
		"usingComponents": true
	},
	"mp-baidu": {
		"usingComponents": true
	},
	"mp-toutiao": {
		"usingComponents": true
	},
	"uniStatistics": {
		"enable": false
	},
	"vueVersion": "3",
	"app": {
		"distribute": {
			"icons": {
				"android": {
					"hdpi": "",
					"xhdpi": "",
					"xxhdpi": "",
					"xxxhdpi": ""
				}
			}
		}
	},
	"app-android": {
		"distribute": {
			"modules": { "uni-network": {} },
			"icons": {
				"hdpi": "",
				"xhdpi": "",
				"xxhdpi": "",
				"xxxhdpi": ""
			},
			"splashScreens": {
				"default": {}
			}
		}
	},
	"app-ios": {
		"distribute": {
			"modules": { "uni-network": {} },
			"icons": {},
			"splashScreens": {}
		}
	}
})
