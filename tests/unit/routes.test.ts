import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { routeErrors, routeFileExists } from '../../scripts/routes.ts'
import { describeRoutes } from '../../src/config/route-list.ts'
import type { RouteConfig } from '../../src/config/route-list.ts'

const home = { path: 'pages/start/home', style: { navigationBarTitleText: '起点' } }
const group = { root: 'subpackages/task', pages: [{ path: 'edit', middleware: ['session'] }] }
const config: RouteConfig = {
	pages: [home, { path: 'pages/info/about', style: { navigationBarTitleText: '关于' } }],
	subPackages: [group],
	tabBar: { list: [{ pagePath: home.path, text: '工作台' }] },
}
const expected = [
	{ path: '/pages/start/home', title: '工作台', group: '', tab: true, middleware: [] },
	{ path: '/pages/info/about', title: '关于', group: '', tab: false, middleware: [] },
	{ path: '/subpackages/task/edit', title: 'edit', group: group.root, tab: false, middleware: ['session'] },
]

function fixture(context: TestContext): string {
	const prefix = join(tmpdir(), 'kunleap-routes-')
	const root = mkdtempSync(prefix)
	context.after(() => {
		assert.ok(root.startsWith(prefix))
		rmSync(root, { recursive: true })
	})
	for (const path of [
		'pages/start/home.uvue',
		'pages/info/about.uvue',
		'subpackages/task/edit.uvue',
		'middleware/session.ts',
	]) {
		const file = join(root, 'src', path)
		mkdirSync(dirname(file), { recursive: true })
		writeFileSync(file, '')
	}
	return root
}

test('the route list keeps page order and uses tab text, then title, then the last path segment', () => {
	assert.deepEqual(describeRoutes(config), expected)
	assert.deepEqual(
		describeRoutes({ pages: config.pages, subpackages: [group], tabBar: config.tabBar }),
		expected,
	)
	const tabs = { list: [{ pagePath: home.path }] }
	assert.equal(describeRoutes({ pages: [home], tabBar: tabs })[0]?.title, '起点')
})

test('a single trailing slash does not change a package route or hide duplicate roots', context => {
	const root = fixture(context)
	const slash = { ...group, root: group.root + '/' }
	const withSlash = { ...config, subPackages: [slash] }
	assert.deepEqual(describeRoutes(withSlash), expected)
	assert.deepEqual(
		routeErrors(withSlash, path => routeFileExists(root, path)),
		[],
	)
	const duplicates = routeErrors({ ...config, subPackages: [slash, group] }, () => true)
	assert.ok(duplicates.includes('重复分包 ' + group.root))
})

test('route files must be regular files with matching case on every path segment', context => {
	const root = fixture(context)
	const present = (path: string) => routeFileExists(root, path)
	assert.deepEqual(routeErrors(config, present), [])
	symlinkSync(
		join(root, 'src/pages/start'),
		join(root, 'src/pages/linked'),
		process.platform === 'win32' ? 'junction' : 'dir',
	)
	for (const invalid of [
		'src/pages/linked/home.uvue',
		'src/Pages/start/home.uvue',
		'src/pages/start/Home.uvue',
		'src/pages/start',
		'src/middleware/session.ts/file',
		'src/pages/missing.uvue',
	]) {
		assert.equal(present(invalid), false, invalid)
	}
	assert.deepEqual(routeErrors({ pages: [{ path: 'pages/start/Home' }] }, present), [
		'检查页面 pages/start/Home',
	])
})

test('route checks reject missing home, conflicting subpackage keys, empty groups and duplicate paths across packages', () => {
	const present = () => true
	assert.deepEqual(routeErrors({ pages: [] }, present), ['需要首页'])
	assert.deepEqual(routeErrors({ ...config, subpackages: [] }, present), ['分包配置只能使用一种键名'])
	const errors = routeErrors(
		{
			pages: [home, { path: 'Pages/start/home' }, { path: 'subpackages/task/edit' }],
			subPackages: [group, { root: 'subpackages/TASK', pages: [] }],
		},
		present,
	)
	assert.ok(errors.includes('重复分包 subpackages/TASK'))
	assert.ok(errors.includes('检查分包 subpackages/TASK'))
	assert.ok(errors.includes('重复路由 Pages/start/home'))
	assert.ok(errors.includes('重复路由 subpackages/task/edit'))
})

test('tab checks reject duplicates, subpackage targets and both missing icon states', () => {
	const tab = {
		pagePath: home.path,
		iconPath: 'static/home.png',
		selectedIconPath: 'static/home-active.png',
	}
	const list = [tab, { pagePath: home.path }, { pagePath: 'subpackages/task/edit' }]
	const errors = routeErrors({ ...config, tabBar: { list } }, path => !path.startsWith('src/static/'))
	assert.deepEqual(
		errors.sort(),
		[
			'检查图标 static/home.png',
			'检查图标 static/home-active.png',
			'重复 Tab pages/start/home',
			'Tab 必须指向主包 subpackages/task/edit',
		].sort(),
	)
})

test('invalid paths are rejected before filesystem checks and missing middleware is reported', () => {
	const checked: string[] = []
	const pages = [home, { path: '../outside', middleware: ['../escape', 'session'] }]
	const list = [{ pagePath: home.path, iconPath: '../icon.png' }]
	const errors = routeErrors({ pages, tabBar: { list } }, path => {
		checked.push(path)
		return path.endsWith('.uvue')
	})
	assert.deepEqual(checked, ['src/pages/start/home.uvue', 'src/middleware/session.ts'])
	assert.deepEqual(
		errors.sort(),
		['检查页面 ../outside', '检查中间件 ../escape', '检查中间件 session', '检查图标 ../icon.png'].sort(),
	)
})

function cliFixture(context: TestContext) {
	const root = fixture(context)
	for (const file of ['scripts/routes.ts', 'src/config/route-list.ts']) {
		const path = join(root, file)
		mkdirSync(dirname(path), { recursive: true })
		copyFileSync(new URL('../../' + file, import.meta.url), path)
	}
	writeFileSync(join(root, 'package.json'), '{"type":"module"}')
	const pages = join(root, 'src/pages.json')
	const run = (flag: string) =>
		spawnSync(process.execPath, ['scripts/routes.ts', flag], {
			cwd: root,
			encoding: 'utf8',
			windowsHide: true,
		})
	return { root, pages, run }
}

test('routes --json returns only machine-readable results and exits nonzero on missing files', context => {
	const { root, pages, run } = cliFixture(context)
	writeFileSync(pages, JSON.stringify(config))
	const success = run('--json')
	assert.equal(success.status, 0, success.stderr)
	assert.deepEqual(JSON.parse(success.stdout), { routes: expected, errors: [] })
	const check = run('--check')
	assert.equal(check.status, 0, check.stderr)
	assert.match(check.stdout, /\[OK\].*3/)
	assert.doesNotMatch(check.stdout, /pages\/start\/home/)
	rmSync(join(root, 'src/middleware/session.ts'))
	const failure = run('--json')
	assert.equal(failure.status, 1)
	assert.deepEqual(JSON.parse(failure.stdout), { routes: expected, errors: ['检查中间件 session'] })
})

test('routes --json keeps a parseable failure contract for invalid JSON and malformed route structures', context => {
	const { pages, run } = cliFixture(context)
	for (const input of [
		'{"pages":',
		JSON.stringify({ pages: home }),
		JSON.stringify({ pages: [{ ...home, middleware: 'session' }] }),
	]) {
		writeFileSync(pages, input)
		const failure = run('--json')
		assert.equal(failure.status, 1, input)
		const result: { routes: unknown[]; errors: string[] } = JSON.parse(failure.stdout)
		assert.deepEqual(result.routes, [], input)
		assert.ok(Array.isArray(result.errors) && result.errors.length > 0, input)
		assert.ok(result.errors.every(message => typeof message === 'string' && message.length > 0))
	}
})
