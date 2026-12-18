import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const pageSize = 60
const rows = '.task-result-title'
const tasks = 'http://127.0.0.1:5192/demo/v1/tasks'
const items = Array.from({ length: pageSize * 2 }, (_, index) => ({
	id: index === 89 ? 'demo-001' : 'sample-' + index,
	title: index === 89 ? '示例事项' : '采样事项 ' + index,
	description: '',
	priority: 'normal',
	status: 'pending',
	dueDate: '',
	createdAt: '2026-12-17T00:00:00.000Z',
	updatedAt: '2026-12-17T00:00:00.000Z',
}))

type Sample = { home: number; list: number; nextPage: number; detail: number; back: number }

function button(page: Page, label: string) {
	return page.locator('.wd-button__native:visible').filter({ hasText: label })
}

// 计时包含 Playwright 操作开销。按动画帧观察 DOM 就绪，避免将断言重试间隔算入渲染时间。
async function measure(page: Page, action: () => Promise<unknown>, selector: string, count: number, top = 0) {
	const start = performance.now()
	await action()
	await page.waitForFunction(
		({ selector, count, top }) => {
			const matches = document.querySelectorAll(selector)
			const last = matches.item(count - 1)
			return (
				matches.length === count &&
				last != null &&
				last.getClientRects().length > 0 &&
				(top === 0 || Math.abs(window.scrollY - top) < 1)
			)
		},
		{ selector, count, top },
	)
	return Math.round(performance.now() - start)
}

async function sample(page: Page): Promise<Sample> {
	let errors = 0
	page.on('pageerror', () => {
		errors++
	})
	const home = await measure(page, () => page.goto('/', { waitUntil: 'commit' }), '.kl-entry', 5)
	await button(page, '进入工作台').click()
	const fields = page.locator('.login input:visible')
	await expect(fields).toHaveCount(2)
	await fields.first().fill('editor')
	await fields.last().fill('demo-editor')
	await button(page, '登录').click()
	await expect(page.locator('.kl-entry:visible').filter({ hasText: '示例事项' })).toHaveCount(1)

	// 只替换列表 GET。登录和详情沿用本机 HTTP Mock，第二页保留详情对应的记录。
	const reads: number[] = []
	const isList = (url: URL) => url.origin + url.pathname === tasks
	await page.route(isList, route => {
		const request = route.request()
		if (request.method() !== 'GET') return route.continue()
		const query = new URL(request.url()).searchParams
		const number = Number(query.get('page'))
		const size = Number(query.get('pageSize') ?? pageSize)
		reads.push(number)
		const result = {
			page: number,
			pageSize: size,
			total: items.length,
			items: items.slice((number - 1) * size, number * size),
		}
		return route.fulfill({
			headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' },
			json: { ok: true, result },
		})
	})

	const titles = items.map(item => item.title)
	const tab = page.locator('.uni-tabbar__label:visible').filter({ hasText: '事项' })
	const list = await measure(page, () => tab.click(), rows, pageSize)
	await expect(page.locator(rows)).toHaveText(titles.slice(0, pageSize))
	const nextPage = await measure(
		page,
		() => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)),
		rows,
		items.length,
	)
	await expect(page.locator(rows)).toHaveText(titles)
	expect(reads).toEqual([1, 2])

	const target = page.locator(rows).filter({ hasText: '示例事项' })
	await target.evaluate(element => element.scrollIntoView({ block: 'center' }))
	await expect(target).toBeInViewport()
	const top = await page.evaluate(() => window.scrollY)
	expect(top).toBeGreaterThan(0)
	const detail = await measure(page, () => target.click(), '.task-details__name', 1)
	await expect(page.locator('.task-details__name')).toHaveText('示例事项')
	await expect(page.locator('.task-summary__value')).toHaveText('demo-001')

	// 返回时先等第二批重新读取，避免命中导航动画中上一帧的旧列表。
	const back = await measure(
		page,
		() =>
			Promise.all([
				page.waitForResponse(response => {
					const url = new URL(response.url())
					return (
						isList(url) &&
						url.searchParams.get('page') === '2' &&
						response.request().method() === 'GET'
					)
				}),
				button(page, '返回').click(),
			]),
		rows,
		items.length,
		top,
	)
	await expect(page.locator(rows)).toHaveText(titles)
	await expect(target).toBeInViewport()
	expect(reads).toEqual([1, 2, 1, 2])
	expect(errors).toBe(0)
	return { home, list, nextPage, detail, back }
}

function bundleBytes(): number {
	const files = readdirSync(resolve('.cache/e2e-h5'), { recursive: true, withFileTypes: true })
	return files
		.filter(file => file.isFile())
		.reduce((sum, file) => sum + statSync(join(file.parentPath, file.name)).size, 0)
}

test('H5 生产构建与本机 Mock，三个独立上下文采集长列表操作耗时', async ({
	browser,
	baseURL,
	locale,
	viewport,
}) => {
	const samples: Sample[] = []
	for (let run = 0; run < 3; run++) {
		const context = await browser.newContext({ baseURL, locale, viewport })
		try {
			samples.push(await sample(await context.newPage()))
		} finally {
			await context.close()
		}
	}
	const median = (key: keyof Sample) => samples.map(value => value[key]).sort((a, b) => a - b)[1]
	const createdAt = new Date().toISOString()
	const summary = {
		createdAt,
		scenario: 'h5-vdom-production-local-mock-v1',
		browser: { name: browser.browserType().name(), version: browser.version() },
		conditions: {
			viewport,
			locale,
			freshContext: true,
			pageSize,
			total: items.length,
			syntheticList: true,
		},
		bundleBytes: bundleBytes(),
		unit: 'ms',
		samples,
		median: {
			home: median('home'),
			list: median('list'),
			nextPage: median('nextPage'),
			detail: median('detail'),
			back: median('back'),
		},
	}
	const directory = resolve('.cache/performance')
	mkdirSync(directory, { recursive: true })
	const file = join(directory, 'h5-' + createdAt.replaceAll(':', '-') + '.json')
	writeFileSync(file, JSON.stringify(summary, null, 2) + '\n', { flag: 'wx' })
})
