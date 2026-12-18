import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { preview } from 'vite'

const name = process.env.KUNLEAP_TEMPLATE
if (!name) throw new Error('No template selected.')
for (const mode of ['dev', 'build']) {
	test(name + ' ' + mode + ' HTTP 首页、关于与模板入口', async ({ page }) => {
		const errors: string[] = []
		page.on('pageerror', error => errors.push(error.name))
		const port = mode === 'dev' ? 5360 : 5370
		const server =
			mode === 'build'
				? await preview({
						configFile: false,
						root: resolve(process.env.KUNLEAP_TEMPLATE_ROOT ?? '', name),
						build: { outDir: 'dist/build/h5' },
						preview: { host: '127.0.0.1', port, strictPort: true },
					})
				: null
		try {
			const origin = 'http://127.0.0.1:' + port
			await page.goto(origin)
			const version = page.locator('.kl-build-info')
			await expect(version).toContainText(name === 'basic' ? 'Basic' : '基础工程')
			const buttons = page.locator('.wd-button__native:visible')
			if (name === 'basic') await buttons.filter({ hasText: '关于应用' }).click()
			else await page.locator('.kl-link').filter({ hasText: '关于应用' }).click()
			await expect(page.getByText('版本', { exact: true })).toBeVisible()
			if (name !== 'basic') {
				await page.getByText('构建详情', { exact: true }).click()
				await expect(page.getByText('环境', { exact: true })).toBeVisible()
			}
			await buttons.filter({ hasText: '返回首页' }).click()
			await expect(version).toBeVisible()
			if (name !== 'basic') {
				const progress = page.locator('.kl-ring-total:visible')
				await expect(progress).toHaveText('40%')
				await page.locator('.kl-check:visible').nth(1).click()
				await expect(progress).toHaveText('60%')
				await page.reload()
				await expect(progress).toHaveText('60%')
				await page.locator('.kl-task-title:visible').first().click()
				await expect(page.getByText('demo-001', { exact: true })).toBeVisible()
				await buttons.filter({ hasText: '返回首页' }).click()
				await buttons.filter({ hasText: '新建事项' }).click()
				const title = page.locator('.form-page input:visible').first()
				await title.fill('出发前检查行李')
				await buttons.filter({ hasText: '保存事项' }).click()
				await expect(buttons.filter({ hasText: '编辑事项' })).toBeVisible()
				await buttons.filter({ hasText: '编辑事项' }).click()
				await expect(title).toHaveValue('出发前检查行李')
				await title.fill('出发前检查机票')
				await buttons.filter({ hasText: '保存事项' }).click()
				await expect(page.getByText('出发前检查机票', { exact: true })).toBeVisible()
				await buttons.filter({ hasText: '返回首页' }).click()
				await expect(progress).toHaveText('50%')
				await page.reload()
				await expect(page.locator('.kl-task-title').first()).toHaveText('出发前检查机票')
				await page.setViewportSize({ width: 1280, height: 900 })
				await expect(page.locator('.kl-side')).toBeVisible()
				await page.setViewportSize({ width: 390, height: 844 })
				await expect(page.locator('.kl-side')).toHaveCount(0)
				await page.goto('about:blank')
				await page.goto(origin + '/#/pages/profile/profile')
				await expect(buttons.filter({ hasText: '前往登录' })).toHaveCount(0)
				await expect(page.getByText('本地预览', { exact: true })).toBeVisible()
				await expect(buttons.filter({ hasText: 'Switch to English' })).toHaveCount(
					name === 'enterprise' ? 1 : 0,
				)
			}
			expect(errors).toEqual([])
		} finally {
			server?.httpServer.close()
		}
	})
}
