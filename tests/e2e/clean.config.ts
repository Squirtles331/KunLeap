import { resolve } from 'node:path'
import { defineConfig } from '@playwright/test'
import base from './playwright.config'

export default defineConfig({
	testDir: '.',
	testMatch: 'clean.spec.ts',
	workers: 1,
	retries: 0,
	forbidOnly: true,
	timeout: 600_000,
	reporter: 'list',
	outputDir: resolve('.cache/clean-results'),
	expect: base.expect,
	use: base.use,
})
