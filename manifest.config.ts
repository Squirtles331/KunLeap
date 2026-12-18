import { defineManifestConfig } from '@uni-helper/vite-plugin-uni-manifest'
import packageJson from './package.json'

export default defineManifestConfig({
	"name": "KunLeap",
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
		"appid": process.env.KUNLEAP_WEIXIN_APPID ?? "",
		"setting": {
			"urlCheck": true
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
