import { defineConfig } from '@playwright/test'
import production from './production.config'

export default defineConfig({
	...production,
	testMatch: 'performance.spec.ts',
	timeout: 180_000,
})
