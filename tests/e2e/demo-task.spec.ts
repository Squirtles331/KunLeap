import { expect, test } from '@playwright/test'
import type { Locator, Page, Route } from '@playwright/test'

const api = 'http://127.0.0.1:5192/demo/v1'
const tasksPath = '/#/pages/tasks/tasks'
const profilePath = '/#/pages/profile/profile'
const sessionPath = '/#/pages/demo-session/demo-session'

// Wot 的展示文本和透明原生点击层都包含文案，只点击实际接收事件的原生层。
function button(page: Page, label: string): Locator {
	return page
		.locator('.wd-button__native:visible')
		.filter({ hasText: new RegExp('^\\s*' + label + '\\s*$') })
}

function countPosts(page: Page, path: string): () => number {
	let count = 0
	page.on('request', request => {
		if (request.method() === 'POST' && request.url() === api + path) count++
	})
	return () => count
}

async function signIn(page: Page, account: 'reader' | 'editor', password = 'demo-' + account): Promise<void> {
	const fields = page.locator('.login input:visible')
	await expect(fields).toHaveCount(2)
	await fields.first().fill(account)
	await fields.last().fill(password)
	await button(page, '登录').click()
}

async function openTasks(page: Page, account: 'reader' | 'editor'): Promise<void> {
	await page.goto(tasksPath)
	await signIn(page, account)
	await expect(page).toHaveURL(tasksPath)
	await expect(page.getByText('示例事项', { exact: true })).toBeVisible()
}

let errors = 0
test.beforeEach(async ({ page }) => {
	errors = 0
	page.on('pageerror', () => {
		errors++
	})
})

test.afterEach(() => {
	// 不转储异常正文、请求头、令牌或存储快照。
	expect(errors, '浏览器未处理异常数').toBe(0)
})

test('受限页返回原目标，重载只刷新一次，取消和确认退出均生效', async ({ page }) => {
	const logins = countPosts(page, '/session/login')
	const refreshes = countPosts(page, '/session/refresh')
	const logouts = countPosts(page, '/session/logout')
	await page.goto(tasksPath)
	// 冷启动先断言守卫回流及登录页面就绪，后续点击仍使用原操作超时。
	await expect(page).toHaveURL(/pages\/login\/login\?target=tasks/, { timeout: 45_000 })
	await expect(page.locator('.login input:visible')).toHaveCount(2, { timeout: 45_000 })
	await button(page, '登录').click()
	await expect(page.getByText('请输入演示账号和密码')).toBeVisible()
	expect(logins()).toBe(0)
	await signIn(page, 'editor', 'invalid-test-input')
	await expect(page.getByText('账号或密码错误')).toBeVisible()
	await signIn(page, 'editor')
	await expect(page).toHaveURL(tasksPath)
	await expect(page.getByText('示例事项', { exact: true })).toBeVisible()
	expect(logins()).toBe(2)
	await page.locator('.uni-tabbar__label:visible').filter({ hasText: '个人中心' }).click()
	await expect(page.getByText('演示编辑者')).toBeVisible()
	await page.reload()
	await expect(page.getByText('演示编辑者')).toBeVisible()
	expect(refreshes()).toBe(1)
	await button(page, '退出登录').click()
	await button(page, '取消').click()
	await expect(button(page, '确认退出')).toBeHidden()
	expect(logouts()).toBe(0)
	await button(page, '退出登录').click()
	await button(page, '确认退出').click()
	await expect(button(page, '登录')).toBeVisible()
	expect(logouts()).toBe(1)
	await page.reload()
	await expect(button(page, '登录')).toBeVisible()
	expect(refreshes()).toBe(1)
})

test('只读者可浏览事项，不能新建或通过直达链接编辑', async ({ page }) => {
	await openTasks(page, 'reader')
	await expect(button(page, '新建事项')).toHaveCount(0)
	await page.getByText('示例事项', { exact: true }).click()
	await expect(page.getByText('事项编号', { exact: true })).toBeVisible()
	await expect(button(page, '编辑事项')).toHaveCount(0)
	await page.goto('about:blank')
	await page.goto('/#/subpackages/task/form?id=demo-001')
	await expect(page.getByText('当前账户没有操作权限')).toBeVisible()
	await expect(button(page, '保存事项')).toHaveCount(0)
})

test('新建校验、业务拒绝保留输入、双击仅提交一次并能继续编辑', async ({ page }) => {
	await openTasks(page, 'editor')
	const writes = countPosts(page, '/tasks')
	await button(page, '新建事项').click()
	const save = button(page, '保存事项')
	const title = page.locator('.form-page input:visible').first()
	await save.click()
	await expect(page.getByText('标题须为 1 至 80 字')).toBeVisible()
	expect(writes()).toBe(0)
	await title.fill('TEST_REJECTED')
	await save.click()
	await expect(page.getByText('示例服务拒绝了该事项')).toBeVisible()
	await expect(title).toHaveValue('TEST_REJECTED')
	expect(writes()).toBe(1)
	// 两次连续输入后立即双击，覆盖 H5 尾部 input 仍待派发时提交旧值的情况。
	await title.fill('TEST_REJECTED ')
	await title.fill('H5 回归事项')
	await save.dblclick()
	await expect(page.getByText('H5 回归事项', { exact: true })).toBeVisible()
	expect(writes()).toBe(2)
	await button(page, '编辑事项').click()
	await expect(title).toHaveValue('H5 回归事项')
	await title.fill('修改后的回归事项')
	await save.click()
	await expect(page.getByText('修改后的回归事项', { exact: true })).toBeVisible()
	expect(writes()).toBe(2)
})

test('列表新筛选取代在途请求，旧响应不能覆盖新结果', async ({ page }) => {
	await openTasks(page, 'editor')
	const search = page.locator('.tasks input:visible')
	const apply = button(page, '搜索')
	const oldQuery = (url: URL): boolean =>
		url.pathname === '/demo/v1/tasks' && url.searchParams.get('keyword') === '示例'
	const held = Promise.withResolvers<Route>()
	await page.route(oldQuery, route => held.resolve(route), { times: 1 })
	await search.fill('示例')
	await apply.click()
	await expect(page.getByText('正在加载事项')).toBeVisible()
	const route = await held.promise
	// 先取回真实 TEST 服务结果，等第二次搜索结束后再向页面放行。
	const result = await route.fetch()
	expect(result.status()).toBe(200)
	let cancelled = false
	page.on('requestfailed', request => {
		if (oldQuery(new URL(request.url()))) cancelled = true
	})
	await search.fill('没有此标题的回归用例')
	await expect(search).toHaveValue('没有此标题的回归用例')
	await search.press('Enter')
	const empty = page.getByText('没有匹配的事项')
	await expect(empty).toBeVisible()
	await route.fulfill({ response: result })
	await expect.poll(() => cancelled, { timeout: 3000 }).toBe(true)
	await expect(empty).toBeVisible()
	await expect(page.getByText('示例事项', { exact: true })).toBeHidden()
	// 清空后立即点按钮，验证最后一个 input 事件尚未送达时也能按新值搜索。
	const reset = page.waitForResponse(response => {
		const url = new URL(response.url())
		return (
			response.request().method() === 'GET' &&
			url.pathname === '/demo/v1/tasks' &&
			!url.searchParams.has('keyword')
		)
	})
	await search.press('ControlOrMeta+a')
	await search.press('Backspace')
	await expect(search).toHaveValue('')
	await apply.click()
	expect((await reset).status()).toBe(200)
	await expect(page.getByText('示例事项', { exact: true })).toBeVisible()
})

test('模拟触摸下拉后只发起一次列表请求并结束刷新', async ({ page }) => {
	await openTasks(page, 'editor')
	const reads: number[] = []
	const isList = (url: URL): boolean => url.origin + url.pathname === api + '/tasks'
	page.on('response', response => {
		if (response.request().method() === 'GET' && isList(new URL(response.url())))
			reads.push(response.status())
	})
	const held = Promise.withResolvers<Route>()
	await page.route(isList, route => held.resolve(route), { times: 1 })
	await page.locator('.tasks-title:visible').evaluate(target => {
		window.scrollTo(0, 0)
		for (const y of [100, 130, 210, 450, 500]) {
			const touch = new Touch({ identifier: 1, target, clientX: 40, clientY: y, pageX: 40, pageY: y })
			const type = y === 100 ? 'touchstart' : y === 500 ? 'touchend' : 'touchmove'
			const touches = type === 'touchend' ? [] : [touch]
			target.dispatchEvent(
				new TouchEvent(type, { bubbles: true, cancelable: true, changedTouches: [touch], touches }),
			)
		}
	})
	const spinner = page.locator('.uni-page-refresh--refreshing')
	await expect(spinner).toHaveCount(1)
	await expect(page.getByText('正在加载事项')).toBeVisible()
	await (await held.promise).continue()
	await expect(spinner).toHaveCount(0)
	await expect(page.getByText('示例事项', { exact: true })).toBeVisible()
	expect(reads).toEqual([200])
})

test('从详情返回时保留列表位置，重新读取最新数据', async ({ page }) => {
	await openTasks(page, 'editor')
	const items = Array.from({ length: 20 }, (_, index) => ({
		id: index === 12 ? 'demo-001' : 'scroll-' + index,
		title: index === 12 ? '示例事项' : '滚动记录 ' + index,
		description: '',
		priority: 'normal',
		status: 'pending',
		dueDate: '',
		createdAt: '2026-12-17T00:00:00.000Z',
		updatedAt: '2026-12-17T00:00:00.000Z',
	}))
	let reads = 0
	// 仅替换列表为足够长的模拟数据，详情请求仍读取本地 TEST 服务。
	await page.route(
		url => url.origin + url.pathname === api + '/tasks',
		route => {
			reads++
			return route.fulfill({
				headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' },
				json: { ok: true, result: { items, total: items.length, page: 1, pageSize: 20 } },
			})
		},
	)
	await button(page, '刷新事项').click()
	await expect(page.locator('.task-result:visible')).toHaveCount(items.length)
	const target = page.getByText('示例事项', { exact: true })
	await target.evaluate(element => element.scrollIntoView({ block: 'center' }))
	await expect(target).toBeInViewport()
	const top = await page.evaluate(() => window.scrollY)
	expect(top).toBeGreaterThan(0)
	await target.click()
	await expect(page.getByText('事项编号', { exact: true })).toBeVisible()
	await button(page, '返回').click()
	await expect.poll(() => reads).toBe(2)
	await expect(target).toBeInViewport()
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(top, 0)
})

test('主题和语言独立持久化，导航栏随语言双向切换', async ({ page }) => {
	await page.goto(profilePath)
	const labels = page.locator('.uni-tabbar__label:visible')
	await button(page, 'Switch to English').click()
	await expect(labels).toHaveText(['Dashboard', 'Tasks', 'Profile'])
	await page.getByText('Theme', { exact: true }).click()
	await expect(page.getByText('Dark', { exact: true })).toBeVisible()
	await page.reload()
	await expect(page.getByText('Dark', { exact: true })).toBeVisible()
	await expect(labels).toHaveText(['Dashboard', 'Tasks', 'Profile'])
	await button(page, '切换到简体中文').click()
	await expect(labels).toHaveText(['工作台', '事项', '个人中心'])
	await page.reload()
	await expect(page.getByText('深色', { exact: true })).toBeVisible()
	await expect(labels).toHaveText(['工作台', '事项', '个人中心'])
})

test('首页加载工程版本，访问演示会话时要求登录并返回账户页', async ({ page }) => {
	await page.goto('/')
	await expect(page.locator('.kl-build-info')).toContainText('基础工程')
	expect(
		await page.evaluate(() =>
			Array.from(document.scripts).every(
				script => script.src === '' || new URL(script.src).origin === location.origin,
			),
		),
	).toBe(true)
	await button(page, '打开演示会话').click()
	await expect(page).toHaveURL(/#\/pages\/login\/login(?:\?|$)/)
	await signIn(page, 'editor')
	await expect(page).toHaveURL(sessionPath)
	await expect(page.getByText('演示编辑者', { exact: true })).toBeVisible()
})

test('Playground 未登录时拦截读取，登录回流后只发起一次真实 TEST 请求', async ({ page }) => {
	const playground = '/#/pages/phase0-pages/phase0-pages'
	const reads: number[] = []
	page.on('response', response => {
		const url = new URL(response.url())
		if (response.request().method() === 'GET' && url.origin + url.pathname === api + '/tasks') {
			reads.push(response.status())
		}
	})
	await page.goto(playground)
	await button(page, '发送请求').click()
	await expect(button(page, '前往登录')).toBeVisible()
	expect(reads).toEqual([])
	await button(page, '前往登录').click()
	await expect(page).toHaveURL(/#\/pages\/login\/login\?target=playground$/)
	await signIn(page, 'reader')
	await expect(page).toHaveURL(playground)
	await button(page, '发送请求').click()
	await expect(page.locator('.play-request__result:visible')).toContainText('读取成功')
	expect(reads).toEqual([200])
})

test('Mock 只在空白表单上方提示两组凭据，手动登录后回到受限列表', async ({ page }) => {
	const logins = countPosts(page, '/session/login')
	await page.setViewportSize({ width: 320, height: 740 })
	await page.goto(tasksPath)
	const hint = page.locator('.kl-signin__mock:visible')
	const fields = page.locator('.login input:visible')
	await expect(page.locator('.kl-header:visible')).toHaveCount(0)
	await expect(page.getByText(/返回首页|Back to home/)).toHaveCount(0)
	await expect(hint.locator('.kl-signin__heading')).toHaveText(['角色', '账号', '密码'])
	await expect(hint.locator('.kl-signin__value')).toHaveText([
		'编辑者',
		'editor',
		'demo-editor',
		'只读',
		'reader',
		'demo-reader',
	])
	await expect(hint.locator('button, [role="button"], .wd-button__native')).toHaveCount(0)
	for (const password of await hint.locator('.kl-signin__sample .kl-signin__password').all()) {
		expect(
			await password.evaluate(node => node.scrollWidth <= node.clientWidth && node.clientHeight <= 21),
		).toBe(true)
	}
	await expect(page.locator('.kl-signin .wd-button__native:visible')).toHaveCount(1)
	await expect(fields).toHaveCount(2)
	await expect(fields.first()).toHaveValue('')
	await expect(fields.last()).toHaveValue('')
	await expect(fields.last()).toHaveAttribute('type', 'password')
	const hintBox = await hint.boundingBox()
	const inputBox = await fields.first().boundingBox()
	expect(hintBox && inputBox && hintBox.y + hintBox.height <= inputBox.y).toBe(true)
	expect(logins()).toBe(0)
	await signIn(page, 'editor')
	await expect(page).toHaveURL(tasksPath)
	await expect(button(page, '新建事项')).toBeVisible()
	await expect(page.locator('.kl-header:visible .kl-mock-label')).toHaveText('Mock')
	expect(logins()).toBe(1)
})

async function openMockPanel(page: Page): Promise<void> {
	const path = '/#/pages/phase0-pages/phase0-pages'
	await page.goto(path)
	await button(page, '发送请求').click()
	await button(page, '前往登录').click()
	await signIn(page, 'reader')
	await expect(page).toHaveURL(path)
	await expect(page.locator('.play-request__mock:visible')).toBeVisible()
	await expect(page.getByText('只读', { exact: true })).toBeVisible()
}

test('Mock 空列表、503、坏响应与超时进入业务反馈，重试只读取普通列表', async ({ page }) => {
	await openMockPanel(page)
	const calls: string[] = []
	page.on('request', request => {
		const url = new URL(request.url())
		if (request.method() === 'GET' && url.origin + url.pathname === api + '/tasks')
			calls.push(url.searchParams.get('mock') ?? 'normal')
	})
	await button(page, '空列表').click()
	await expect(page.getByText('事项列表为空', { exact: true })).toBeVisible()
	await button(page, '服务异常').click()
	await expect(page.getByText('演示服务暂不可用', { exact: true })).toBeVisible()
	await button(page, '响应异常').click()
	await expect(page.getByText('演示服务响应无效', { exact: true })).toBeVisible()
	await button(page, '超时测试').click()
	await expect(page.getByText('请求超时', { exact: true })).toBeVisible()
	await button(page, '重试').click()
	await expect(page.locator('.play-request__result:visible')).toContainText('读取成功')
	expect(calls).toEqual(['empty', 'unavailable', 'invalid', 'slow', 'normal'])
})

test('Mock 取消慢请求后可继续读取，令牌过期仅刷新一次并重放普通 GET', async ({ page }) => {
	await openMockPanel(page)
	const refreshes = countPosts(page, '/session/refresh')
	const responses: string[] = []
	page.on('response', response => {
		const url = new URL(response.url())
		if (response.request().method() === 'GET' && url.origin + url.pathname === api + '/tasks')
			responses.push((url.searchParams.get('mock') ?? 'normal') + '/' + response.status())
	})
	const cancelled = page.waitForEvent(
		'requestfailed',
		request => request.method() === 'GET' && request.url().includes('mock=slow'),
	)
	const slow = page.waitForRequest(
		request => request.method() === 'GET' && request.url().includes('mock=slow'),
	)
	await button(page, '慢请求').click()
	await slow
	await button(page, '取消请求').click()
	await cancelled
	await expect(page.getByText('请求已取消', { exact: true })).toBeVisible()
	await button(page, '令牌过期').click()
	await expect(page.locator('.play-request__result:visible')).toContainText('读取成功')
	expect(refreshes()).toBe(1)
	expect(responses).toEqual(['expired/401', 'normal/200'])
})

test('未登录冷启动直达演示会话时转到登录页', async ({ page }) => {
	await page.goto(sessionPath)
	await expect(page).toHaveURL(/#\/pages\/login\/login(?:\?|$)/)
	await expect(button(page, '登录')).toBeVisible()
	await expect(button(page, '读取账户及事项统计')).toHaveCount(0)
})

// 浏览器只替换指定次数的响应，其余请求仍发往本地 TEST 服务。
async function expireNext(page: Page, path: string, times = 1): Promise<void> {
	await page.route(
		url => url.origin + url.pathname === api + path,
		route =>
			route.fulfill({
				status: 401,
				headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' },
				json: { ok: false, error: { kind: 'ACCESS_EXPIRED', message: '访问令牌已过期' } },
			}),
		{ times },
	)
}

async function openSession(page: Page): Promise<void> {
	await page.goto('/#/pages/login/login')
	await signIn(page, 'editor')
	await expect(page).toHaveURL(sessionPath)
	await expect(page.getByText('演示编辑者', { exact: true })).toBeVisible()
}

test('账户及统计同时过期，合并刷新后各重试一次', async ({ page }) => {
	await openSession(page)
	const refreshes = countPosts(page, '/session/refresh')
	const account: number[] = []
	const stats: number[] = []
	page.on('response', response => {
		if (response.request().method() !== 'GET') return
		if (response.url() === api + '/session/me') account.push(response.status())
		if (response.url() === api + '/tasks/stats') stats.push(response.status())
	})
	await expireNext(page, '/session/me')
	await expireNext(page, '/tasks/stats')
	const held = Promise.withResolvers<Route>()
	await page.route(api + '/session/refresh', route => held.resolve(route), { times: 1 })
	await button(page, '读取账户及事项统计').click()
	await expect.poll(() => [account, stats]).toEqual([[401], [401]])
	await (await held.promise).continue()
	await expect(page.getByText(/演示编辑者 · 共 \d+ 项/)).toBeVisible()
	expect(refreshes()).toBe(1)
	expect(account).toEqual([401, 200])
	expect(stats).toEqual([401, 200])
})

test('并发过期后刷新被拒绝，清理凭据且重载不再刷新', async ({ page }) => {
	await openSession(page)
	const refreshes = countPosts(page, '/session/refresh')
	const expired: number[] = []
	page.on('response', response => {
		if ([api + '/session/me', api + '/tasks/stats'].includes(response.url()))
			expired.push(response.status())
	})
	await expireNext(page, '/session/me')
	await expireNext(page, '/tasks/stats')
	const held = Promise.withResolvers<Route>()
	await page.route(api + '/session/refresh', route => held.resolve(route), { times: 1 })
	await button(page, '读取账户及事项统计').click()
	await expect.poll(() => expired).toEqual([401, 401])
	await (
		await held.promise
	).fulfill({
		status: 401,
		headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' },
		json: { ok: false, error: { kind: 'UNAUTHENTICATED' } },
	})
	await expect(button(page, '登录')).toBeVisible()
	await page.reload()
	await expect(button(page, '登录')).toBeVisible()
	expect(refreshes()).toBe(1)
	expect(expired).toEqual([401, 401])
})

test('GET 重放仍过期时停止刷新并回到登录页', async ({ page }) => {
	await openSession(page)
	const refreshes = countPosts(page, '/session/refresh')
	const reads: number[] = []
	page.on('response', response => {
		if (response.url() === api + '/session/me') reads.push(response.status())
	})
	await expireNext(page, '/session/me', 2)
	await button(page, '读取账户及事项统计').click()
	await expect(button(page, '登录')).toBeVisible()
	expect(reads).toEqual([401, 401])
	expect(refreshes()).toBe(1)
})

test('列表刷新凭据时服务异常，重新登录后返回列表', async ({ page }) => {
	await openTasks(page, 'reader')
	const refreshes = countPosts(page, '/session/refresh')
	await expireNext(page, '/tasks')
	await page.route(
		api + '/session/refresh',
		route =>
			route.fulfill({
				status: 503,
				headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' },
				json: { ok: false, error: { kind: 'UNAVAILABLE' } },
			}),
		{ times: 1 },
	)
	await button(page, '刷新事项').click()
	await expect(button(page, '登录')).toBeVisible()
	await signIn(page, 'reader')
	await expect(page).toHaveURL(tasksPath)
	await expect(page.getByText('示例事项', { exact: true })).toBeVisible()
	expect(refreshes()).toBe(1)
})

test('下载遭拒且会话失效时返回登录页，文件面板不再显示', async ({ page }) => {
	await openSession(page)
	await page.route(
		api + '/files/sample',
		route =>
			route.fulfill({
				status: 401,
				headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' },
				json: { ok: false, error: { kind: 'UNAUTHENTICATED' } },
			}),
		{ times: 1 },
	)
	await button(page, '下载示例').click()
	await expect(button(page, '登录')).toBeVisible()
	await expect(button(page, '下载示例')).toHaveCount(0)
})

test('退出后迟到的成功刷新响应无法恢复会话', async ({ page }) => {
	await openSession(page)
	const refreshes = countPosts(page, '/session/refresh')
	const held = Promise.withResolvers<Route>()
	await expireNext(page, '/tasks/stats')
	await page.route(api + '/session/refresh', route => held.resolve(route), { times: 1 })
	await button(page, '读取账户及事项统计').click()
	const route = await held.promise
	// 服务端已签发新凭据，先用旧凭据退出，再将原刷新结果交还客户端。
	const late = await route.fetch()
	expect(late.status()).toBe(200)
	const signedOut = page.waitForResponse(api + '/session/logout')
	await button(page, '退出登录').click()
	expect((await signedOut).status()).toBe(200)
	await expect(button(page, '登录')).toBeVisible()
	const delivered = page.waitForResponse(api + '/session/refresh')
	await route.fulfill({ response: late })
	await (await delivered).finished()
	await expect(button(page, '登录')).toBeVisible()
	await page.reload()
	await expect(button(page, '登录')).toBeVisible()
	expect(refreshes()).toBe(1)
})

test('新建 POST 过期只刷新会话，保留草稿直到用户再次提交', async ({ page }) => {
	await openTasks(page, 'editor')
	await button(page, '新建事项').click()
	const writes = countPosts(page, '/tasks')
	const refreshes = countPosts(page, '/session/refresh')
	const title = page.locator('.form-page input:visible').first()
	const save = button(page, '保存事项')
	await title.fill('过期后手动提交')
	await expireNext(page, '/tasks')
	await save.click()
	await expect(page.getByText('访问令牌已过期')).toBeVisible()
	await expect(title).toHaveValue('过期后手动提交')
	expect(refreshes()).toBe(1)
	expect(writes()).toBe(1)
	await save.click()
	await expect(page.getByText('过期后手动提交', { exact: true })).toBeVisible()
	expect(writes()).toBe(2)
	expect(refreshes()).toBe(1)
})

test('主题存储写入失败时提示用户，当前主题及会话仍可用', async ({ page }) => {
	await openTasks(page, 'editor')
	await page.locator('.uni-tabbar__label:visible').filter({ hasText: '个人中心' }).click()
	await expect(page.getByText('演示编辑者')).toBeVisible()
	await page.evaluate(() => {
		const setItem = Storage.prototype.setItem
		Storage.prototype.setItem = function (key: string, value: string): void {
			if (key === 'kunleap-demo-theme') throw new DOMException('TEST', 'QuotaExceededError')
			setItem.call(this, key, value)
		}
	})
	await page.getByText('主题', { exact: true }).click()
	await expect(page.getByText('本地存储不可用')).toBeVisible()
	await expect(page.getByText('深色', { exact: true })).toBeVisible()
	await expect(page.getByText('演示编辑者')).toBeVisible()
	await page.reload()
	await expect(page.getByText('浅色', { exact: true })).toBeVisible()
	await expect(page.getByText('演示编辑者')).toBeVisible()
	await expect(page.getByText('本地存储不可用')).toBeHidden()
})

test('工作台的完成状态与服务同步，只读账户不能勾选', async ({ page }) => {
	const firstTask = page.locator('.kl-entry:visible').first()
	const mark = firstTask.locator('.kl-check')
	const completed = page.locator('.kl-series-count:visible').first()
	await page.goto('/')
	await button(page, '进入工作台').click()
	await signIn(page, 'editor')
	await expect(mark).toBeVisible()
	const original = await firstTask.locator('.kl-task-title').textContent()
	if (!original) throw new Error('工作台第一项缺少标题')
	const before = Number(await completed.textContent())
	const saved = page.waitForResponse(
		response => response.url().startsWith(api + '/tasks/') && response.request().method() === 'PATCH',
	)
	await mark.click()
	expect((await saved).status()).toBe(200)
	await expect(completed).toHaveText(String(before + 1))
	await page.reload()
	await expect(completed).toHaveText(String(before + 1))
	await expect(page.locator('.kl-entry').filter({ hasText: original }).locator('.kl-status')).toHaveText(
		'已完成',
	)
	await page.locator('.uni-tabbar__label:visible').filter({ hasText: '个人中心' }).click()
	await button(page, '退出登录').click()
	await button(page, '确认退出').click()
	await signIn(page, 'reader')
	await expect(page.getByText('演示只读者')).toBeVisible()
	await page.locator('.uni-tabbar__label:visible').filter({ hasText: '工作台' }).click()
	await expect(mark).toBeDisabled()
	await expect(button(page, '新建事项')).toHaveCount(0)
	// 只读复选框不接受点击。再用键盘遍历，确认焦点落在可查看的事项标题。
	await expect(mark).toHaveAttribute('tabindex', '-1')
	await firstTask.locator('.kl-task').focus()
	await page.keyboard.press('Enter')
	await expect(page.getByText('事项编号', { exact: true })).toBeVisible()
	await expect(button(page, '编辑事项')).toHaveCount(0)
	await button(page, '返回').click()
	await expect(completed).toHaveText(String(before + 1))
})

test('本地公开文件可上传并按返回的编号下载', async ({ page }) => {
	await openSession(page)
	const chooser = page.waitForEvent('filechooser')
	await button(page, '选择文件并上传').click()
	const data = Buffer.from('KunLeap file round trip')
	await (await chooser).setFiles({ name: 'test.txt', mimeType: 'text/plain', buffer: data })
	await expect(page.getByText('上传完成', { exact: true })).toBeVisible()
	const response = page.waitForResponse(
		res => res.url().startsWith(api + '/files/') && res.request().method() === 'GET',
	)
	await button(page, '下载刚上传的文件').click()
	await expect(page.getByText('下载完成，已取得临时文件')).toBeVisible()
	expect(await (await response).body()).toEqual(data)
})

async function rejectTaskWrite(page: Page, path: string): Promise<void> {
	await expireNext(page, path)
	await page.route(
		api + '/session/refresh',
		route =>
			route.fulfill({
				status: 503,
				headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' },
				json: { ok: false, error: { kind: 'UNAVAILABLE' } },
			}),
		{ times: 1 },
	)
}

test('草稿恢复：新建时刷新失败，原账号登录后恢复输入且只手动重提', async ({ page }) => {
	await openTasks(page, 'editor')
	await button(page, '新建事项').click()
	const writes = countPosts(page, '/tasks')
	const title = page.locator('.form-page input:visible').first()
	const notes = page.locator('.form-page textarea:visible').first()
	const due = page.locator('.form-page input:visible').last()
	await title.fill('仅存本页的草稿')
	await notes.fill('登录后检查再提交')
	await due.fill('2027-04-06')
	await rejectTaskWrite(page, '/tasks')
	await button(page, '保存事项').click()
	await expect(button(page, '重新登录')).toBeVisible()
	await expect(title).toHaveCount(0)
	await button(page, '重新登录').click()
	await expect(page).toHaveURL(/login\?target=resume-form$/)
	expect(await page.evaluate(() => JSON.stringify(localStorage).includes('仅存本页的草稿'))).toBe(false)
	await signIn(page, 'editor')
	await expect(title).toHaveValue('仅存本页的草稿')
	await expect(notes).toHaveValue('登录后检查再提交')
	await expect(due).toHaveValue('2027-04-06')
	expect(writes()).toBe(1)
	await button(page, '保存事项').click()
	await expect(page.getByText('仅存本页的草稿', { exact: true })).toBeVisible()
	expect(writes()).toBe(2)
})

test('草稿恢复：编辑失败后切换只读身份，不展示旧内容或重放 PATCH', async ({ page }) => {
	await openTasks(page, 'editor')
	await page.getByText('示例事项', { exact: true }).click()
	await button(page, '编辑事项').click()
	const title = page.locator('.form-page input:visible').first()
	await title.fill('仅原编辑者可见')
	let writes = 0
	page.on('request', req => {
		if (req.method() === 'PATCH') writes++
	})
	await rejectTaskWrite(page, '/tasks/demo-001')
	await button(page, '保存事项').click()
	await button(page, '重新登录').click()
	await signIn(page, 'reader')
	await expect(page.getByText('账号或编辑权限已变更，草稿已清除')).toBeVisible()
	await expect(title).toHaveCount(0)
	await expect(button(page, '保存事项')).toHaveCount(0)
	await expect(page.getByText('仅原编辑者可见')).toHaveCount(0)
	expect(writes).toBe(1)
})

test('表单与详情拒绝无效编号，伪造恢复目标不能打开草稿', async ({ page }) => {
	let taskReads = 0
	page.on('request', req => {
		if (req.url().startsWith(api + '/tasks/')) taskReads++
	})
	for (const link of ['detail', 'detail?id=bad.info', 'form?id=bad.info']) {
		await page.goto('/#/subpackages/task/' + link)
		await expect(page.getByText('事项编号无效', { exact: true })).toBeVisible()
		await expect(button(page, '保存事项')).toHaveCount(0)
	}
	expect(taskReads).toBe(0)
	await page.goto('about:blank')
	await page.goto('/#/pages/login/login?target=resume-form&id=demo-001')
	await signIn(page, 'editor')
	await expect(page).toHaveURL(tasksPath)
	await expect(button(page, '保存事项')).toHaveCount(0)
})

test('登录刷新返回其他身份时停止读取并要求重新登录', async ({ page }) => {
	await openTasks(page, 'editor')
	await expireNext(page, '/tasks')
	let reads = 0
	page.on('request', req => {
		if (req.method() === 'GET' && req.url().split('?')[0] === api + '/tasks') reads++
	})
	await page.route(
		api + '/session/refresh',
		async route => {
			const response = await route.fetch()
			const body: { result: { user: { id: string } } } = await response.json()
			body.result.user.id = 'different-user'
			await route.fulfill({ response, json: body })
		},
		{ times: 1 },
	)
	await button(page, '刷新事项').click()
	await expect(button(page, '登录')).toBeVisible()
	expect(reads).toBe(1)
})

test('草稿恢复：取消登录可再次进入，重新登录后编辑原事项', async ({ page }) => {
	await page.goto('/#/subpackages/task/form?id=demo-001')
	await expect(page).toHaveURL(/login\?target=form&id=demo-001$/)
	await signIn(page, 'editor')
	const title = page.locator('.form-page input:visible').first()
	await expect(title).toHaveValue('示例事项')
	await title.fill('编辑暂存的内容')
	await rejectTaskWrite(page, '/tasks/demo-001')
	await button(page, '保存事项').click()
	await button(page, '重新登录').click()
	await expect(button(page, '登录')).toBeVisible()
	await page.goBack()
	await expect(button(page, '重新登录')).toBeVisible()
	await button(page, '重新登录').click()
	await signIn(page, 'editor')
	await expect(page).toHaveURL(/form\?id=demo-001$/)
	await expect(title).toHaveValue('编辑暂存的内容')
	await button(page, '取消').click()
	await expect(page).toHaveURL(tasksPath)
	await expect(page.getByText('示例事项', { exact: true })).toBeVisible()
})

test('草稿恢复：换成另一名编辑者也不能查看前一账号的草稿', async ({ page }) => {
	await openTasks(page, 'editor')
	await button(page, '新建事项').click()
	const title = page.locator('.form-page input:visible').first()
	await title.fill('不可跨账号恢复')
	await rejectTaskWrite(page, '/tasks')
	await button(page, '保存事项').click()
	await button(page, '重新登录').click()
	await page.route(
		api + '/session/login',
		async route => {
			const response = await route.fetch()
			const body: { result: { user: { id: string } } } = await response.json()
			body.result.user.id = 'another-editor'
			await route.fulfill({ response, json: body })
		},
		{ times: 1 },
	)
	await signIn(page, 'editor')
	await expect(page.getByText('账号或编辑权限已变更，草稿已清除')).toBeVisible()
	await expect(title).toHaveCount(0)
	await expect(button(page, '保存事项')).toHaveCount(0)
})

async function uploadTestFile(page: Page, name: string, buffer: Buffer): Promise<void> {
	const chooser = page.waitForEvent('filechooser')
	await button(page, '选择文件并上传').click()
	await (await chooser).setFiles({ name, mimeType: 'application/octet-stream', buffer })
}

test('文件回执与选择的文件不符时不展示下载入口，用户可重选', async ({ page }) => {
	await openSession(page)
	const posts = countPosts(page, '/files')
	await uploadTestFile(page, 'too-large.txt', Buffer.alloc(2 * 1024 * 1024 + 1))
	await expect(page.getByText('文件超过 2 MiB', { exact: true })).toBeVisible()
	await uploadTestFile(page, 'bad..txt', Buffer.from('bad'))
	await expect(page.getByText('请选择有效的演示文件')).toBeVisible()
	expect(posts()).toBe(0)
	await page.route(
		api + '/files',
		route =>
			route.fulfill({
				status: 201,
				headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' },
				json: { ok: true, result: { id: 'mock-id', name: 'proof.txt', size: 1 } },
			}),
		{ times: 1 },
	)
	await uploadTestFile(page, 'proof.txt', Buffer.from('abcd'))
	await expect(page.getByText('上传回执与所选文件不符，请重新选择')).toBeVisible()
	await expect(button(page, '下载刚上传的文件')).toHaveCount(0)
	expect(posts()).toBe(1)
	await uploadTestFile(page, 'proof.txt', Buffer.from('abcd'))
	await expect(page.getByText('上传完成', { exact: true })).toBeVisible()
	await expect(page.getByText('proof.txt', { exact: true })).toBeVisible()
	expect(posts()).toBe(2)
})

test('下载拒绝截断、错误正文和部分响应，校验通过后才能保存到本机', async ({ page }) => {
	await openSession(page)
	const bytes = Buffer.from('binary-test-content')
	await uploadTestFile(page, 'receipt.bin', bytes)
	const download = button(page, '下载刚上传的文件')
	await expect(download).toBeVisible()
	const save = button(page, '保存到本机')
	const invalid = page.getByText('下载文件与预期不符，请重新下载')
	const attempts = [
		{ status: 200, contentType: 'application/octet-stream', body: bytes.subarray(0, 3) },
		{
			status: 200,
			contentType: 'application/json; charset=utf-8',
			body: Buffer.from('{"ok":false}'.padEnd(bytes.length)),
		},
		{ status: 206, contentType: 'application/octet-stream', body: bytes },
	]
	for (const attempt of attempts) {
		await page.route(
			api + '/files/*',
			route =>
				route.fulfill({
					...attempt,
					headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' },
				}),
			{ times: 1 },
		)
		const response = page.waitForResponse(res => res.url().startsWith(api + '/files/'))
		await download.click()
		await response
		await expect(invalid).toBeVisible()
		await expect(save).toHaveCount(0)
	}
	await download.click()
	await expect(save).toBeVisible()
	const saving = page.waitForEvent('download')
	await save.click()
	const saved = await saving
	expect(saved.suggestedFilename()).toBe('receipt.bin')
	const chunks: Buffer[] = []
	for await (const chunk of await saved.createReadStream()) chunks.push(Buffer.from(chunk))
	expect(Buffer.concat(chunks)).toEqual(bytes)
})

test('取消文件传输后不会提示成功，旧响应不覆盖后一次操作', async ({ page }) => {
	await openSession(page)
	const held = Promise.withResolvers<Route>()
	await page.route(api + '/files/sample', route => held.resolve(route), { times: 1 })
	const sample = button(page, '下载示例')
	await sample.click()
	const previous = await held.promise
	await button(page, '取消文件操作').click()
	await expect(page.getByText('操作已取消', { exact: true })).toBeVisible()
	await expect(button(page, '保存到本机')).toHaveCount(0)
	await sample.click()
	await expect(button(page, '保存到本机')).toBeVisible()
	await previous.abort()
	await expect(page.getByText('下载完成，已取得临时文件')).toBeVisible()
	const upload = Promise.withResolvers<Route>()
	await page.route(api + '/files', route => upload.resolve(route), { times: 1 })
	const posts = countPosts(page, '/files')
	await uploadTestFile(page, 'cancel.txt', Buffer.from('abc'))
	const pending = await upload.promise
	await button(page, '取消文件操作').click()
	await pending.abort()
	await expect(page.getByText('操作已取消', { exact: true })).toBeVisible()
	await expect(button(page, '下载刚上传的文件')).toHaveCount(0)
	await expect(button(page, '保存到本机')).toHaveCount(0)
	expect(posts()).toBe(1)
})

test('只读账号可下载示例，不显示上传入口', async ({ page }) => {
	await page.goto(sessionPath)
	await signIn(page, 'reader')
	await expect(page.getByText('演示只读者', { exact: true })).toBeVisible()
	await expect(button(page, '选择文件并上传')).toHaveCount(0)
	await button(page, '下载示例').click()
	await expect(button(page, '保存到本机')).toBeVisible()
})

test('选择文件期间刷新降为只读，返回的文件不会上传', async ({ page }) => {
	await openSession(page)
	const posts = countPosts(page, '/files')
	const chooser = page.waitForEvent('filechooser')
	await button(page, '选择文件并上传').click()
	const pending = await chooser
	await expireNext(page, '/session/me')
	await page.route(
		api + '/session/refresh',
		async route => {
			const response = await route.fetch()
			const body: { result: { user: { role: string } } } = await response.json()
			body.result.user.role = 'reader'
			await route.fulfill({ response, json: body })
		},
		{ times: 1 },
	)
	await button(page, '读取账户及事项统计').click()
	await expect(page.getByText('只读账户可下载示例文件。')).toBeVisible()
	await pending.setFiles({ name: 'pending.txt', mimeType: 'text/plain', buffer: Buffer.from('private') })
	await expect(button(page, '选择文件并上传')).toHaveCount(0)
	await button(page, '下载示例').click()
	await expect(button(page, '保存到本机')).toBeVisible()
	expect(posts()).toBe(0)
})

test('上传凭据过期只刷新登录，不自动重发文件', async ({ page }) => {
	await openSession(page)
	const posts = countPosts(page, '/files')
	const refreshes = countPosts(page, '/session/refresh')
	await expireNext(page, '/files')
	await uploadTestFile(page, 'retry.txt', Buffer.from('retry'))
	await expect(page.getByText('访问令牌已过期', { exact: true })).toBeVisible()
	await expect(button(page, '下载刚上传的文件')).toHaveCount(0)
	expect(posts()).toBe(1)
	expect(refreshes()).toBe(1)
	await uploadTestFile(page, 'retry.txt', Buffer.from('retry'))
	await expect(page.getByText('上传完成', { exact: true })).toBeVisible()
	expect(posts()).toBe(2)
})

test('事项组合筛选可叠加搜索，清空关键词保留筛选，重置后恢复列表', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 740 })
	await openTasks(page, 'editor')
	const rows = page.locator('.task-result:visible')
	const status = page.locator('.task-status-tabs .wd-button__native:visible')
	await status.filter({ hasText: '进行中' }).click()
	await expect(rows.filter({ hasText: '核对发布清单' })).toHaveCount(1)
	await expect(rows.filter({ hasText: '示例事项' })).toHaveCount(0)
	await button(page, '优先级').click()
	await page.locator('.task-priorities .wd-button__native:visible').filter({ hasText: '高' }).click()
	const input = page.locator('.tasks input:visible').first()
	await input.fill('不存在的组合回归词')
	await input.press('Enter')
	await expect(rows).toHaveCount(0)
	await input.fill('')
	await input.press('Enter')
	await expect(rows.filter({ hasText: '核对发布清单' })).toHaveCount(1)
	await expect(rows.filter({ hasText: '示例事项' })).toHaveCount(0)
	await button(page, '重置筛选').click()
	await expect(rows.filter({ hasText: '示例事项' })).toHaveCount(1)
	await expect(page.locator('.task-result-overdue:visible').first()).toContainText('已逾期')
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('按日期建事项，保存返回同一天，清除日期后仍可翻页', async ({ page }) => {
	await page.goto('/')
	await button(page, '进入工作台').click()
	await signIn(page, 'editor')
	await expect(button(page, '新建事项')).toBeVisible()
	const days = page.locator('.kl-week-day:visible')
	await expect(days).toHaveCount(7)
	const tomorrow = await days.nth(1).getAttribute('aria-label')
	const date = await days.nth(5).getAttribute('aria-label')
	expect(date).toMatch(/^\d{4}-\d\d-\d\d$/)
	await days.nth(5).click()
	await expect(page.getByText('这天暂无到期事项')).toBeVisible()
	await button(page, '新建事项').click()
	const inputs = page.locator('.form-page input:visible')
	await expect(inputs.last()).toHaveValue(String(date))
	await button(page, '明天').click()
	await expect(inputs.last()).toHaveValue(String(tomorrow))
	await inputs.last().fill(String(date))
	await inputs.first().fill('日程回流校验')
	await button(page, '保存事项').click()
	await expect(page.locator('.task-details:visible')).toContainText('日程回流校验')
	await button(page, '返回').click()
	await expect(page.locator('.kl-date-filter-key:visible')).toHaveText(String(date))
	const entries = page.locator('.kl-entry:visible')
	await expect(entries).toHaveCount(1)
	await expect(entries.first()).toContainText('日程回流校验')
	await page.locator('.kl-unfilter:visible').click()
	await expect(entries).toHaveCount(5)
	await expect(entries.first()).toContainText('日程回流校验')
	await button(page, '显示更多').click()
	await expect(entries.nth(5)).toBeVisible()
})

test('表单直达登录后仅带回合法的日期，失效地址启动时回到工作台', async ({ page }) => {
	await page.goto('/#/subpackages/task/form?day=2028-02-29')
	await signIn(page, 'editor')
	await expect(page.locator('.form-page input:visible').last()).toHaveValue('2028-02-29')
	await page.goto('about:blank')
	await page.goto('/#/subpackages/task/form?day=2028-02-30')
	await expect(page.locator('.form-page input:visible').last()).toHaveValue('')
	await page.goto('about:blank')
	await page.goto('/#/pages/removed/item?value=invalid')
	await expect(page.locator('.kl-week:visible')).toBeVisible()
	await expect(page).not.toHaveURL(/removed|value=/)
})

test('公开公告单独缓存，刷新只重试一次 503，和登录实例互不携带凭据', async ({ page }) => {
	await openTasks(page, 'editor')
	const notice = api + '/public/notice'
	const calls: boolean[] = []
	const refreshes = countPosts(page, '/session/refresh')
	page.on('request', request => {
		if (request.url() === notice && request.method() === 'GET')
			calls.push(request.headers().authorization != null)
	})
	await page.goto('/#/pages/phase0-pages/phase0-pages')
	const output = page.locator('.play-notice__result')
	await button(page, '读取公告').click()
	await expect(output).toContainText('网络读取')
	await button(page, '读取公告').click()
	await expect(output).toContainText('内存缓存')
	expect(calls).toEqual([false])
	const cors = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' }
	await page.route(notice, route => route.fulfill({ status: 503, headers: cors, json: { ok: false } }), {
		times: 1,
	})
	await button(page, '刷新公告').click()
	await expect(output).toContainText('重试一次成功')
	expect(calls).toEqual([false, false, false])
	await page.route(notice, route => route.fulfill({ status: 401, headers: cors, json: { ok: false } }), {
		times: 1,
	})
	await button(page, '刷新公告').click()
	await expect(page.locator('.play-notice__error')).toBeVisible()
	expect(calls).toEqual([false, false, false, false])
	await button(page, '发送请求').click()
	await expect(page.locator('.play-request__result:visible')).toContainText('读取成功')
	expect(refreshes()).toBe(0)
})

test('开发版可检索路由并保留登录拦截，生产版无查找入口', async ({ page }, info) => {
	await page.setViewportSize({ width: 320, height: 640 })
	await page.goto('/')
	const entry = page.locator('.kl-route-open:visible')
	const field = page.locator('.kl-finder input:visible')
	await expect(page.locator('.kl-hero:visible')).toBeVisible()
	if (!info.config.metadata.devTools) {
		await expect(entry).toHaveCount(0)
		await page.keyboard.press('Control+k')
		await expect(field).toHaveCount(0)
		return
	}
	await expect(entry).toBeVisible()
	await page.keyboard.press('Control+k')
	await expect(field).toBeFocused()
	await field.fill('xyz-no-page')
	await expect(page.getByText('没有匹配的页面')).toBeVisible()
	await field.fill('pages/')
	await field.press('ArrowDown')
	await expect(page.locator('.kl-find-selected:visible')).toContainText('/pages/about/about')
	await field.press('Enter')
	await expect(page).toHaveURL('/#/pages/about/about')
	await entry.click()
	await expect(field).toBeFocused()
	await field.press('Escape')
	await expect(field).toHaveCount(0)
	await page.keyboard.press('Control+k')
	await field.fill('SESSION')
	await expect(page.locator('.kl-find-row:visible')).toHaveCount(1)
	await field.press('Enter')
	await expect(page.locator('.login input:visible')).toHaveCount(2)
	await expect(entry).toHaveCount(0)
	await page.keyboard.press('Control+k')
	await expect(field).toHaveCount(0)
})

test('按到期日组合查找，日期控件确认后带入新建表单并在返回时保留', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 740 })
	await openTasks(page, 'editor')
	const rows = page.locator('.task-result:visible')
	const dates = button(page, '到期日')
	const chip = page.locator('.task-due-label:visible')
	await dates.click()
	await button(page, '今天前').click()
	await expect(rows.filter({ hasText: '预约评审会议' })).toHaveCount(1)
	await expect(rows.filter({ hasText: '核对发布清单' })).toHaveCount(0)
	await dates.click()
	await button(page, '无日期').click()
	await expect(rows.filter({ hasText: '整理访谈记录' })).toHaveCount(1)
	await expect(rows.filter({ hasText: '预约评审会议' })).toHaveCount(0)
	await dates.click()
	await button(page, '今起7天').click()
	await expect(rows.filter({ hasText: '核对发布清单' })).toHaveCount(1)
	await expect(rows.filter({ hasText: '整理访谈记录' })).toHaveCount(0)
	await expect(chip).toContainText('–')
	await button(page, '优先级').click()
	await page.locator('.task-priorities .wd-button__native:visible').filter({ hasText: '高' }).click()
	await expect(rows.filter({ hasText: '示例事项' })).toHaveCount(0)
	await expect(chip).toContainText('–')
	await button(page, '重置筛选').click()
	await expect(chip).toHaveCount(0)
	await dates.click()
	await page.locator('.task-date-picker:visible').click()
	await page.locator('.wd-datetime-picker__action--confirm:visible').click()
	await expect(chip).toHaveText(/^\d{4}-\d\d-\d\d$/)
	const selected = await chip.textContent()
	if (!selected) throw new Error('缺少选中的日期')
	await expect(rows.filter({ hasText: '示例事项' })).toHaveCount(1)
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
	await button(page, '新建事项').click()
	const fields = page.locator('.form-page input:visible')
	await expect(fields.last()).toHaveValue(selected)
	await page.locator('.task-editor__pick:visible').click()
	await page.locator('.wd-datetime-picker__action--cancel:visible').click()
	await expect(fields.last()).toHaveValue(selected)
	await fields.first().fill('指定日期回流')
	await button(page, '保存事项').click()
	await expect(page.locator('.task-details:visible')).toContainText('指定日期回流')
	await button(page, '返回').click()
	await expect(chip).toHaveText(selected)
	await expect(rows.filter({ hasText: '指定日期回流' })).toHaveCount(1)
	await page.locator('.task-due-chip:visible').click()
	await expect(rows.filter({ hasText: '整理访谈记录' })).toHaveCount(1)
})

test('工作台按日期和进度打开列表，普通切换保留筛选，查看全部会清空', async ({ page }) => {
	await openTasks(page, 'reader')
	const home = page.locator('.uni-tabbar__label:visible').filter({ hasText: '工作台' })
	const tasks = page.locator('.uni-tabbar__label:visible').filter({ hasText: '事项' })
	const rows = page.locator('.task-result:visible')
	const chip = page.locator('.task-due-label:visible')
	await home.click()
	const tomorrow = page.locator('.kl-week-day:visible').nth(1)
	await expect(tomorrow).toBeVisible()
	const selected = await tomorrow.getAttribute('aria-label')
	await tomorrow.click()
	await page.locator('.kl-more:visible').filter({ hasText: '查看当日' }).click()
	await expect(chip).toHaveText(String(selected))
	await expect(rows.filter({ hasText: '核对发布清单' })).toHaveCount(1)
	await expect(rows.filter({ hasText: '示例事项' })).toHaveCount(0)
	await home.click()
	await tasks.click()
	await expect(chip).toHaveText(String(selected))
	await home.click()
	const completed = page.locator('.kl-series[role="button"]:visible').first()
	await completed.focus()
	await page.keyboard.press('Enter')
	await expect(chip).toHaveCount(0)
	await expect(rows.filter({ hasText: '复测登录流程' })).toHaveCount(1)
	await expect(rows.filter({ hasNotText: '已完成' })).toHaveCount(0)
	await expect(button(page, '新建事项')).toHaveCount(0)
	await home.click()
	await page.locator('.kl-unfilter:visible').click()
	await page.locator('.kl-more:visible').click()
	await expect(rows.filter({ hasText: '核对发布清单' })).toHaveCount(1)
	await expect(rows.filter({ hasText: '复测登录流程' })).toHaveCount(1)
})

test('勾选迟到的失败不覆盖已经切换的日程，写入不重放', async ({ page }) => {
	await page.goto('/')
	await button(page, '进入工作台').click()
	await signIn(page, 'editor')
	const blocked = Promise.withResolvers<void>()
	const sent = Promise.withResolvers<void>()
	let writes = 0
	await page.route(api + '/tasks/*', async route => {
		if (route.request().method() !== 'PATCH') return route.continue()
		writes++
		sent.resolve()
		await blocked.promise
		await route.fulfill({
			status: 503,
			headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5190' },
			json: { ok: false, error: { kind: 'UNAVAILABLE', message: '演示服务暂不可用' } },
		})
	})
	try {
		await page.locator('.kl-entry:visible .kl-check').first().click()
		await sent.promise
		await page.locator('.kl-week-day:visible').nth(1).click()
		await expect(page.locator('.kl-entry:visible').filter({ hasText: '核对发布清单' })).toHaveCount(1)
	} finally {
		blocked.resolve()
	}
	await expect(page.locator('.kl-check:visible').first()).toHaveAttribute('aria-disabled', 'false')
	await expect(page.locator('.kl-entry:visible').filter({ hasText: '核对发布清单' })).toHaveCount(1)
	expect(writes).toBe(1)
})

for (const action of ['回车', '点击']) {
	test('快速修正密码后立即' + action + '只提交一次最新值', async ({ page }) => {
		const logins = countPosts(page, '/session/login')
		await page.goto(tasksPath)
		const fields = page.locator('.login input:visible')
		await expect(fields).toHaveCount(2)
		await fields.first().fill('editor')
		// 首笔密码不完整，第二笔在 H5 输入节流窗口内补齐。用真实登录结果验证，不记录正文。
		const response = page.waitForResponse(
			item => item.request().method() === 'POST' && item.url() === api + '/session/login',
		)
		await fields.last().fill('demo-edito')
		await fields.last().fill('demo-editor')
		if (action === '回车') await fields.last().press('Enter')
		else await button(page, '登录').dblclick()
		expect((await response).status()).toBe(200)
		await expect(page).toHaveURL(tasksPath)
		await expect(button(page, '新建事项')).toBeVisible()
		expect(logins()).toBe(1)
	})
}
