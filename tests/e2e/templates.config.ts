import { resolve } from 'node:path'
import { defineConfig } from '@playwright/test'
import base from './playwright.config'

const directory = process.env.KUNLEAP_TEMPLATE_ROOT
const name = process.env.KUNLEAP_TEMPLATE
if (!directory || !name || !['basic', 'standard', 'enterprise'].includes(name)) {
	throw new Error('Set KUNLEAP_TEMPLATE_ROOT and KUNLEAP_TEMPLATE (basic, standard or enterprise).')
}

export default defineConfig({
	...base,
	testMatch: 'templates.spec.ts',
	outputDir: resolve('.cache/template-results', name),
	webServer: {
		cwd: resolve(directory, name),
		command: 'npm run dev:h5 -- --host 127.0.0.1 --port 5360 --strictPort',
		env: { KUNLEAP_API_BASE_URL: '' },
		url: 'http://127.0.0.1:5360',
		reuseExistingServer: false,
		timeout: 180_000,
	},
})
