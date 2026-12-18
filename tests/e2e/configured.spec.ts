import { expect, test } from '@playwright/test'

test('显式接口模式隐藏 Mock 账号提示，接口失败不切换本机样本，重试可恢复', async ({ page }) => {
	const list = '/demo/v1/tasks'
	const calls: string[] = []
	page.on('request', request => {
		const url = new URL(request.url())
		if (request.method() === 'GET' && url.pathname === list)
			calls.push(url.origin + (url.searchParams.has('mock') ? '/mock' : ''))
	})
	await page.goto('/#/pages/tasks/tasks')
	const fields = page.locator('.login input:visible')
	await expect(fields).toHaveCount(2, { timeout: 45_000 })
	await expect(page.locator('.kl-header:visible, .kl-signin__mock')).toHaveCount(0)
	await expect(page.getByText(/demo-editor|demo-reader|返回首页|Back to home/)).toHaveCount(0)
	await page.route(
		url => url.pathname === list,
		route =>
			route.fulfill({
				status: 503,
				headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' },
				json: { ok: false, error: { kind: 'UNAVAILABLE' } },
			}),
		{ times: 1 },
	)
	await fields.first().fill('reader')
	await fields.last().fill('demo-reader')
	await page
		.locator('.wd-button__native:visible')
		.filter({ hasText: /^登录$/ })
		.click()
	await expect(page.getByText('事项加载失败')).toBeVisible()
	await expect(page.getByText('演示服务暂不可用')).toBeVisible()
	await expect(page.locator('.task-result:visible')).toHaveCount(0)
	await page.locator('.wd-button__native:visible').filter({ hasText: '重试' }).click()
	await expect(page.getByText('示例事项', { exact: true })).toBeVisible()
	expect(calls).toEqual(['http://127.0.0.1:5192', 'http://127.0.0.1:5192'])
	await page.goto('/#/pages/phase0-pages/phase0-pages')
	await expect(page.getByText('Framework Playground')).toBeVisible()
	await expect(page.locator('.play-request__mock, .play-http-stream, .kl-mock-label')).toHaveCount(0)
})
