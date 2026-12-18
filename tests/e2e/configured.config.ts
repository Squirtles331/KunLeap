import { defineConfig } from '@playwright/test'
import base from './playwright.config'

// 独立服务占用 Mock 端口。显式配置时，dev 必须直接连接，不能再启动第二个服务。
export default defineConfig({
	...base,
	testMatch: 'configured.spec.ts',
	webServer: [
		{
			command: 'npm run test:api',
			cwd: process.cwd(),
			port: 5192,
			reuseExistingServer: false,
		},
		{
			command: 'npm run dev -- --host 127.0.0.1 --port 5190 --strictPort',
			cwd: process.cwd(),
			url: 'http://127.0.0.1:5190',
			env: { KUNLEAP_API_BASE_URL: 'http://127.0.0.1:5192' },
			reuseExistingServer: false,
			timeout: 120_000,
		},
	],
})
