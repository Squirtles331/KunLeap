import App from './App.uvue'
// #ifdef WEB
import 'uno.css'
// #endif
// #ifdef WEB || APP-ANDROID || APP-IOS || MP-WEIXIN
import { createNavigationGuardPlugin } from '@uni-helper/vite-plugin-uni-middleware/runtime'
import { middlewares } from 'virtual:uni-middleware'
// #endif

import { createSSRApp } from 'vue'
import type { App as VueApp } from 'vue'
type AppEntry = { app: VueApp }

export function createApp(): AppEntry {
	const app = createSSRApp(App)
	// #ifdef WEB || APP-ANDROID || APP-IOS || MP-WEIXIN
	app.use(createNavigationGuardPlugin(middlewares))
	// #endif
	return {
		app
	}
}
