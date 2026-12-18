import { expect, test } from '@playwright/test'
import type { Locator, Page, Request } from '@playwright/test'

const route = '/#/pages/phase0-pages/phase0-pages'
const stream = 'http://127.0.0.1:5192/demo/v1/stream'
const cors = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' }

function button(page: Page, label: string): Locator {
	return page.locator('.wd-button__native:visible').filter({ hasText: label })
}

function isStream(request: Request): boolean {
	return request.method() === 'GET' && request.url() === stream
}

let errors = 0
test.beforeEach(async ({ page }) => {
	errors = 0
	page.on('pageerror', () => {
		errors++
	})
})

test.afterEach(() => {
	expect(errors, '浏览器未处理异常数').toBe(0)
})

test('本机 HTTP 流只在点击后连接，不携带凭据，逐条显示跨块中文和完整结束事件', async ({ page }) => {
	await page.context().addCookies([{ name: 'stream_probe', value: '1', url: stream }])
	const calls: Request[] = []
	page.on('request', request => {
		if (isStream(request)) calls.push(request)
	})
	await page.goto(route)
	await page.locator('.route-check__search input:visible').fill('http sse')
	await page.locator('.route-check__entry').getByText('本机 SSE · HTTP Mock').click()
	const start = button(page, '启动 HTTP 流')
	await expect(start).toBeInViewport()
	expect(calls.length).toBe(0)
	await start.click()
	const events = page.locator('.play-http-stream__event')
	const status = page.locator('.play-http-stream__status')
	await expect(events.first()).toHaveText('message · 你好，KunLeap')
	await expect(status).toContainText('正在接收')
	await expect(status).toContainText('HTTP 流已完成 · 3 / 3')
	await expect(events).toHaveText(['message · 你好，KunLeap', 'progress · 2/2', 'done · OK'])
	expect(calls.length).toBe(1)
	const headers = await calls[0]!.allHeaders()
	expect(headers.accept).toBe('text/event-stream')
	expect('authorization' in headers || 'cookie' in headers).toBe(false)
})

test('停止后可立即重开，切换面板与离开页面都会中止进行中的 HTTP 流', async ({ page }) => {
	await page.goto(route)
	const start = button(page, '启动 HTTP 流')
	const events = page.locator('.play-http-stream__event')
	await start.click()
	await expect(events.first()).toBeVisible()
	await Promise.all([page.waitForEvent('requestfailed', isStream), button(page, '停止 HTTP 流').click()])
	await expect(page.locator('.play-http-stream__status')).toContainText('HTTP 流已停止')
	await start.click()
	await expect(events).toHaveCount(0)
	await expect(events.first()).toBeVisible()
	await Promise.all([page.waitForEvent('requestfailed', isStream), button(page, '缓存').click()])
	await button(page, '请求').click()
	await expect(page.locator('.play-http-stream__feedback')).toHaveCount(0)
	await start.click()
	await expect(events.first()).toBeVisible()
	await Promise.all([
		page.waitForEvent('requestfailed', isStream),
		page.getByText('版本与构建信息', { exact: true }).click(),
	])
	await expect(page).toHaveURL('/#/pages/about/about')
})

test('断网、错误状态和缺少结束帧都不会显示成功，仅手动重试后重新连接', async ({ page }) => {
	let count = 0
	page.on('request', request => {
		if (isStream(request)) count++
	})
	await page.goto(route)
	const failure = page.locator('.play-http-stream__error')
	const retry = button(page, '重试 HTTP 流')
	await page.route(stream, intercepted => intercepted.abort('internetdisconnected'), { times: 1 })
	await button(page, '启动 HTTP 流').click()
	await expect(failure).toContainText('连接失败')
	expect(count).toBe(1)
	await page.route(
		stream,
		intercepted => intercepted.fulfill({ status: 503, headers: cors, body: 'private-error-body' }),
		{ times: 1 },
	)
	await retry.click()
	await expect(failure).toContainText('HTTP 503')
	await expect(page.getByText('private-error-body')).toHaveCount(0)
	expect(count).toBe(2)
	await page.route(
		stream,
		intercepted =>
			intercepted.fulfill({
				headers: cors,
				contentType: 'text/event-stream',
				body: 'data: partial\n\nevent: progress\ndata: 2/2\n\n',
			}),
		{ times: 1 },
	)
	await retry.click()
	await expect(failure).toContainText('未完整结束')
	await expect(page.locator('.play-http-stream__status')).toHaveCount(0)
	expect(count).toBe(3)
	await retry.click()
	await expect(page.locator('.play-http-stream__status')).toContainText('HTTP 流已完成')
	await expect(page.locator('.play-http-stream__event').first()).toHaveText('message · 你好，KunLeap')
	expect(count).toBe(4)
})

test('已收到首条事件时仍受总超时约束，超时会断开并可重试', async ({ page }) => {
	await page.clock.install()
	await page.goto(route)
	await button(page, '启动 HTTP 流').click()
	await expect(page.locator('.play-http-stream__event').first()).toBeVisible()
	await Promise.all([page.waitForEvent('requestfailed', isStream), page.clock.fastForward(6100)])
	await expect(page.locator('.play-http-stream__error')).toContainText('HTTP 流已超时')
	await button(page, '重试 HTTP 流').click()
	await expect(page.locator('.play-http-stream__status')).toContainText('HTTP 流已完成')
})
