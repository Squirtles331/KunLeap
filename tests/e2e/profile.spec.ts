import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

function clickButton(page: Page, text: string) {
	return page.locator('.wd-button__native:visible').filter({ hasText: text }).click()
}

async function openProfile(page: Page) {
	await page.goto('/#/pages/tasks/tasks')
	const fields = page.locator('.login input:visible')
	await expect(fields).toHaveCount(2)
	await fields.first().fill('editor')
	await fields.last().fill('demo-editor')
	await clickButton(page, '登录')
	await expect(page.getByText('示例事项', { exact: true })).toBeVisible()
	await page.locator('.uni-tabbar__label:visible').filter({ hasText: '个人中心' }).click()
	await expect(page.getByText('演示编辑者')).toBeVisible()
}

test('退出请求返回前已打开关于页，不把当前页强制带回登录', async ({ page }) => {
	await openProfile(page)
	const logout = 'http://127.0.0.1:5192/demo/v1/session/logout'
	let finish = () => {}
	const wait = new Promise<void>(resolve => {
		finish = resolve
	})
	let calls = 0
	await page.route(logout, async route => {
		calls++
		const response = await route.fetch()
		await wait
		await route.fulfill({ response })
	})
	const pending = page.waitForRequest(logout)
	const done = page.waitForResponse(logout)
	await clickButton(page, '退出登录')
	await clickButton(page, '确认退出')
	await pending
	try {
		await page.getByText('关于应用', { exact: true }).click()
		await expect(page.locator('.kl-about-title:visible')).toHaveCount(1)
	} finally {
		finish()
	}
	await done
	// 以一次真实的离页和返回操作确认迟到的退出结果没有改写页面栈。
	await page.getByText('版本', { exact: true }).click()
	await expect(page).toHaveURL(/#\/pages\/about\/about/)
	await page.goBack()
	await expect(page.locator('.demo-profile:visible')).toContainText('前往登录')
	expect(calls).toBe(1)
})

test('个人中心头像图片加载失败时仍有可识别的账户信息', async ({ page }) => {
	await page.route('**/static/portrait.png', route => route.abort('failed'))
	await openProfile(page)
	const portrait = page.locator('.kl-profile__portrait:visible .wd-avatar__text')
	await expect(portrait).toHaveText('演')
	await expect(page.getByText('演示编辑者')).toBeVisible()
})
