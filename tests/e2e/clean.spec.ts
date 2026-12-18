import { execFileSync } from 'node:child_process'
import { closeSync, openSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { preview } from 'vite'

const port = 5378
const origin = 'http://127.0.0.1:' + port

function prepare(root: string): void {
	const npm = process.env.npm_execpath
	if (!npm) throw new Error('Use npm run test:clean')
	const options = {
		cwd: root,
		env: { ...process.env, KUNLEAP_API_BASE_URL: '' },
		windowsHide: true,
		stdio: 'inherit' as const,
		timeout: 240_000,
	}
	execFileSync(process.execPath, [resolve('scripts/clean-demo.ts'), root], {
		...options,
		cwd: process.cwd(),
	})
	execFileSync(process.execPath, [npm, 'ci', '--strict-peer-deps', '--no-audit', '--no-fund'], options)

	execFileSync(process.execPath, [npm, 'run', 'doctor'], options)
	const build = (target: string, name: string): void => {
		const file = join(root, name + '.log')
		const since = String(Date.now())
		const output = openSync(file, 'wx')
		try {
			execFileSync(process.execPath, [npm, 'run', 'build:' + target], {
				...options,
				stdio: ['ignore', output, output],
			})
		} finally {
			closeSync(output)
			process.stdout.write(readFileSync(file, 'utf8'))
		}
		execFileSync(
			process.execPath,
			['scripts/verify-builds.ts', target, '--log', file, '--since', since, '--local-scripts'],
			options,
		)
	}
	build('h5', 'clean')
	for (const kind of ['page', 'list', 'form', 'detail', 'component', 'composable', 'store', 'api']) {
		execFileSync(process.execPath, ['scripts/generate.ts', kind, 'my-' + kind], options)
	}
	execFileSync(
		process.execPath,
		['scripts/api-generate.ts', resolve('tests/fixtures/openapi.json'), 'notes'],
		options,
	)

	execFileSync(
		process.execPath,
		['scripts/api-generate.ts', resolve('tests/fixtures/openapi-pagination.json'), 'notes-page'],
		options,
	)
	execFileSync(
		process.execPath,
		['scripts/generate.ts', 'list', 'inbox', '--subpackage', 'notes', '--title', '收件箱'],
		options,
	)
	execFileSync(process.execPath, ['scripts/routes.ts', '--check'], options)

	// 仅在隔离工程组装测试入口，使 H5 编译器和浏览器都会执行生成代码。
	const entry = join(root, 'src/pages/my-page/my-page.uvue')
	const source = readFileSync(entry, 'utf8')
	const logic = `
import { createService } from '../../network/client'
import { getNote, saveNote } from '../../api/notes'
import { listNotes } from '../../api/notes-page'
import { getMyApi } from '../../api/my-api'
import { useMyComposable } from '../../composables/useMyComposable'
import { useMyStoreStore } from '../../stores/my-store'
const selection = useMyComposable()
const notes = useMyStoreStore()
const selectItem = (value: string): void => {
  selection.toggle(value)
  if (selection.selected.value != null) notes.select(selection.selected.value)
  else notes.reset()
}
const result = ref('')
const run = async (): Promise<void> => {
  try {
    await getMyApi<string>('id')
    result.value = '未配置 API 地址时意外发送了请求'
    return
  } catch (error) {
    if (!(error instanceof Error) || error.message !== '请先配置 API 地址') throw error
  }
  const client = createService('${origin}')
  const response = await getNote(client, { id: 'x/y', version: 3 })
  const saved = await saveNote(client, { title: response.title })
  const notesPage = await listNotes(client, { page: 1, pageSize: 20, status: 'open' })
  result.value = notesPage.total === 1 && notesPage.items[0]?.status === 'open' ? saved.title : '分页返回不符合预期'
}
`
	const content = `
    <wd-button text="验证接口" @click="run" />
    <text>{{ result }}</text>
    <KlMyComponent title="选择条目" :items="['alpha']" @select="selectItem" />
    <text>已选{{ notes.state.selectedId }}</text>
  `
	writeFileSync(
		entry,
		source.replace('</script>', logic + '</script>').replace('</view>', content + '</view>'),
	)
	const platforms =
		process.env.KUNLEAP_CHECK_NATIVE === 'true' ? ['h5', 'mp-weixin', 'app-android', 'app-ios'] : ['h5']
	for (const target of platforms) build(target, target)
}

test('纯净工程独立安装和构建，验证页面生成、状态与 OpenAPI Mock 调用', async ({ page }) => {
	if (process.env.KUNLEAP_CHECK_NATIVE === 'true') test.setTimeout(900_000)
	const prefix = join(tmpdir(), 'kunleap-clean-h5-')
	const work = mkdtempSync(prefix)
	const root = join(work, 'project')
	try {
		prepare(root)
		const server = await preview({
			root,
			configFile: false,
			build: { outDir: 'dist/build/h5' },
			preview: { host: '127.0.0.1', port, strictPort: true },
		})
		try {
			const errors: string[] = []
			const requests: (string | null)[][] = []
			page.on('pageerror', error => errors.push(error.name))
			page.on('console', message => {
				if (message.type() === 'error') errors.push(message.type())
			})
			await page.route(origin + '/notes**', async route => {
				const request = route.request()
				requests.push([request.method(), request.url().slice(origin.length), request.postData()])
				if (request.url().startsWith(origin + '/notes?'))
					await route.fulfill({
						status: 200,
						json: { items: [{ title: 'generated', status: 'open' }], total: 1 },
					})
				else if (request.method() === 'GET')
					await route.fulfill({ status: 200, json: { title: 'generated' } })
				else
					await route.fulfill({
						status: 201,
						json: { title: 'saved ' + request.postDataJSON().title },
					})
			})
			const open = async (path: string): Promise<void> => {
				await page.goto('about:blank')
				await page.goto(origin + '/#/pages/' + path)
			}
			const exact = (text: string) => page.getByText(text, { exact: true }).first()
			const click = (text: string) =>
				page.locator('.wd-button__native:visible').filter({ hasText: text }).click()
			const input = page.locator('input').first()
			await open('index/index')
			await expect(exact('版本')).toBeVisible()

			await page.goto('about:blank')
			await page.goto(origin + '/#/subpackages/notes/inbox')
			await expect(exact('收件箱')).toBeVisible()
			await expect(exact('暂无条目')).toBeVisible()
			await input.fill('inbox')
			await click('添加')
			await expect(exact('inbox')).toBeVisible()

			await open('my-list/my-list')
			await expect(exact('暂无条目')).toBeVisible()
			await input.fill('note')
			await click('添加')
			await expect(exact('note')).toBeVisible()

			await open('my-form/my-form')
			await click('保存草稿')
			await expect(exact('请填写名称')).toBeVisible()
			await input.fill('draft')
			await click('保存草稿')
			await expect(exact('草稿已保存到本机，保留一天')).toBeVisible()
			await page.reload()
			await expect(input).toHaveValue('draft')
			await click('重置')
			await expect(input).toHaveValue('')
			await page.reload()
			await expect(input).toHaveValue('')

			await open('my-detail/my-detail')
			await expect(exact('缺少详情编号')).toBeVisible()
			await open('my-detail/my-detail?id=99')
			await expect(exact('99')).toBeVisible()

			await open('my-page/my-page')
			await expect(exact('应用版本')).toBeVisible()
			await click('刷新')
			await exact('alpha').click()
			await expect(exact('已选alpha')).toBeVisible()
			await click('验证接口')
			await expect(exact('saved generated')).toBeVisible()
			expect(requests).toEqual([
				['GET', '/notes/x%2Fy?version=3', null],
				['POST', '/notes', '{"title":"generated"}'],
				['GET', '/notes?page=1&pageSize=20&status=open', null],
			])
			expect(errors).toEqual([])
		} finally {
			server.httpServer.close()
		}
	} finally {
		expect(work.startsWith(prefix)).toBe(true)
		rmSync(work, { recursive: true, maxRetries: 3 })
	}
})
