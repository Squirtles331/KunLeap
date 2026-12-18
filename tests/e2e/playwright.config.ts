import { resolve } from 'node:path'
import { defineConfig } from '@playwright/test'

const root = process.cwd()
const baseURL = 'http://127.0.0.1:5190'

export default defineConfig({
	testDir: '.',
	metadata: { devTools: true },
	testMatch: ['demo-task.spec.ts', 'demo-stream.spec.ts', 'profile.spec.ts'],
	outputDir: resolve(root, '.cache/playwright-results'),
	workers: 1,
	retries: 0,
	forbidOnly: true,
	timeout: 60_000,
	expect: { timeout: 15_000 },
	reporter: 'list',
	use: {
		baseURL,
		browserName: 'chromium',
		channel: process.env.KUNLEAP_E2E_BROWSER === 'chromium' ? undefined : 'chrome',
		locale: 'zh-CN',
		viewport: { width: 390, height: 844 },
		actionTimeout: 15_000,
		// 网络跟踪会记录演示会话的请求头与正文，只在失败时保存界面截图。
		trace: 'off',
		screenshot: 'only-on-failure',
		video: 'off',
	},
	webServer: {
		cwd: root,
		command: 'npm run dev',
		url: baseURL,
		env: {
			KUNLEAP_API_BASE_URL: '',
			KUNLEAP_DEMO_LOCALE: 'true',
			KUNLEAP_DEMO_PERSISTENCE: 'true',
		},
		reuseExistingServer: false,
		timeout: 120_000,
	},
})
