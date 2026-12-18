import { resolve } from 'node:path'
import { defineConfig } from '@playwright/test'
import base from './playwright.config'

// 与开发回归共用同一组行为断言，测试地址仅注入单独的产物目录。
export default defineConfig({
	...base,
	metadata: { devTools: false },
	webServer: [
		{
			command: 'node tests/fixtures/demo-task/server.ts',
			cwd: process.cwd(),
			port: 5192,
			reuseExistingServer: false,
		},
		{
			cwd: process.cwd(),
			command: 'npm run build:h5 && node tests/e2e/preview.ts',
			url: 'http://127.0.0.1:5190',
			env: {
				UNI_OUTPUT_DIR: resolve('.cache/e2e-h5'),
				KUNLEAP_LOCAL_TEST: 'true',
				KUNLEAP_MOCK: 'true',
				KUNLEAP_API_BASE_URL: 'http://127.0.0.1:5192',
				KUNLEAP_DEMO_LOCALE: 'true',
				KUNLEAP_DEMO_PERSISTENCE: 'true',
			},
			reuseExistingServer: false,
			timeout: 180_000,
		},
	],
})
