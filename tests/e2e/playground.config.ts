import { defineConfig } from '@playwright/test'
import base from './playwright.config'

export default defineConfig({
	...base,
	testMatch: ['playground.spec.ts', 'offline.spec.ts'],
	webServer: {
		cwd: process.cwd(),
		command: 'npm run build:h5 && node tests/e2e/preview.ts',
		env: {
			UNI_OUTPUT_DIR: '.cache/e2e-h5',
			KUNLEAP_API_BASE_URL: '',
			KUNLEAP_DEMO_PERSISTENCE: 'true',
		},
		url: 'http://127.0.0.1:5190',
		reuseExistingServer: false,
		timeout: 180_000,
	},
})
