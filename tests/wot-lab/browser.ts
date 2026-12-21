import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { examples } from './examples.ts'

// 与 qa:setup 使用相同的安装目录，不要求业务工程引入 Playwright。
const loadQA = createRequire(new URL('../e2e/playwright.config.ts', import.meta.url))
const playwright: typeof import('../e2e/node_modules/playwright/index.js') = loadQA('playwright')
const origin = process.argv[3]
const lab = process.argv[2] ?? ''
if (!lab || !origin || !/^http:\/\/127\.0\.0\.1:549[235]$/.test(origin))
	throw new Error('Run npm run test:wot')
const diagnostics = new Map<string, string[]>()
const tags = Object.keys(examples).sort()
type Context = import('../e2e/node_modules/playwright/index.js').BrowserContext

async function openPage(context: Context, errors: string[], pickerWarnings?: string[]) {
	const page = await context.newPage()
	page.setDefaultTimeout(3000)
	page.on('pageerror', error => errors.push(error.message))
	page.on('console', message => {
		// DCloud 在 imageInput.click() 后检查自己的交互标志。只有实际完成选图的用例可单独报告这条提示。
		if (
			pickerWarnings && message.type() === 'warning'
			&& message.text() === '文件选择器对话框只能在由用户激活时显示'
		) {
			pickerWarnings.push(message.text())
			console.warn('wd-upload · DCloud H5 · ' + message.text())
		}
		else if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text())
	})
	await page.route('**/*', route => {
		const url = new URL(route.request().url())
		if (url.origin === origin) return route.continue()
		errors.push('外部请求 ' + url.origin)
		return route.abort()
	})
	return page
}

async function checkDirectory(context: Context) {
	const errors: string[] = []
	const page = await openPage(context, errors)
	await page.goto(origin + '/#/', { waitUntil: 'domcontentloaded' })
	const entries = page.locator('.lab-components .wd-cell')
	await entries.last().waitFor()
	if ((await entries.count()) !== tags.length) throw new Error('组件目录缺项')
	if ((await page.locator('.lab-scenes .wd-cell').count()) !== 4) throw new Error('场景目录缺项')
	await page.getByText('读书会报名', { exact: true }).click()
	await page.locator('.lab-case .wd-form').waitFor()
	await page.goBack()
	const search = page.locator('.lab-index .wd-search input')
	await search.fill('无此组件')
	await page.getByText('没有匹配的组件').waitFor()
	await search.fill('日期时间选择')
	await page.getByText('wd-datetime-picker', { exact: true }).waitFor()
	await search.fill('WD-BUTTON')
	await page.getByText('wd-button', { exact: true }).first().click()
	await page.locator('.lab-case .wd-button').waitFor()
	await page.goBack()
	await page.locator('.lab-index').waitFor()
	if (errors.length > 0) throw new Error(errors.join('\n'))
	await page.close()
}

async function check(tag: string, context: Context) {
	const sample = examples[tag]
	if (!sample) throw new Error(tag)
	const errors: string[] = []
	const pickerWarnings: string[] = []
	const page = await openPage(context, errors, tag === 'wd-upload' ? pickerWarnings : undefined)
	const selector = sample.proof ?? '.' + tag
	const evidence = [
		(sample.action ? '点击后' : tag === 'wd-backtop' ? '滚动后' : '') + '可见 ' + selector,
		sample.text,
		sample.outcome,
	]
	try {
		await page.goto(origin + '/#/pages/' + tag + '/' + tag, {
			waitUntil: 'domcontentloaded',
			timeout: 15000,
		})
		await page.locator('.lab-heading').filter({ hasText: tag }).waitFor({ timeout: 6000 })
		if (tag === 'wd-backtop') await page.mouse.wheel(0, 750)
		if (sample.action) await page.locator(sample.action).first().click()
		const proof = page.locator(selector).filter({ hasText: sample.text }).first()
		await proof.waitFor({ state: 'visible' })
		if (tag === 'wd-keyboard' || tag === 'wd-password-input') {
			const key = async (text: string) =>
				page.locator('.wd-keyboard').getByText(text, { exact: true }).first().tap()
			for (const digit of '246819') await key(digit)
			await page.getByText('演示码不匹配，请退格修改').waitFor()
			await key('退格')
			await page.getByText('已输入 5 位').waitFor()
			await key('0')
			await page.getByText('请到 8 号柜取件').waitFor()
			evidence.push('错误取件码、退格修改、匹配演示柜号')
		}
		if (tag === 'wd-upload') {
			const [picker] = await Promise.all([
				page.waitForEvent('filechooser'),
				page.locator('.wd-upload__evoke').click(),
			])
			await picker.setFiles('src/static/mark.png')
			await page.locator('.wd-upload__picture').waitFor()
			await page.locator('.wd-upload__close').click()
			await page.locator('.wd-upload__preview').waitFor({ state: 'hidden' })
			evidence.push('本地 PNG 选图、缩略图显示和移除，未上传')
			if (pickerWarnings.length > 1) throw new Error('重复出现选图提示')
			if (pickerWarnings.length === 1) evidence.push('DCloud 警告 · ' + pickerWarnings[0])
		}
		if (tag === 'wd-form' || tag === 'wd-form-item') {
			const submit = page.locator('.wd-button').first()
			await submit.click()
			await page.getByText('请填写至少两个字的昵称').first().waitFor()
			await proof.fill('小鹿')
			await submit.click()
			await page.getByText('小鹿，已预留读书会座位').waitFor()
			evidence.push('空昵称拦截、报名成功')
		}
		if (['wd-loading', 'wd-loadmore', 'wd-skeleton'].includes(tag)) {
			await page.getByText('正在恢复订单').waitFor()
			await page.getByText('已加载全部订单').waitFor()
			await page.getByText('柠檬茶', { exact: true }).waitFor()
			evidence.push('模拟断线后重试、加载、追加订单')
		}
		if (['wd-pagination', 'wd-sort-button', 'wd-drop-menu', 'wd-drop-menu-item'].includes(tag)) {
			const firstDrink = page.locator('.wd-cell').first()
			await page.locator('.wd-pagination__nav').last().click()
			await firstDrink.filter({ hasText: '柠檬茶' }).waitFor()
			await page.locator('.wd-drop-menu__option').first().click()
			await page.getByText('在售', { exact: true }).first().click()
			await page.getByText('门店饮品 · 共 2 款').waitFor()
			await firstDrink.filter({ hasText: '冰美式' }).waitFor()
			await page.locator('.wd-sort-button').click()
			await firstDrink.filter({ hasText: '柠檬茶' }).waitFor()
			evidence.push('翻页、筛选在售、按价格排序')
		}
		if (sample.outcome)
			await page.getByText(sample.outcome, { exact: true }).first().waitFor({ state: 'visible' })
		await page.waitForTimeout(200)
		if (selector.endsWith(' img')) {
			await proof.evaluate(async element => {
				if (!(element instanceof HTMLImageElement)) throw new TypeError('缺少图片')
				await element.decode()
				if (element.naturalWidth === 0) throw new Error('本地图片无效')
			})
			evidence.push('本地图片已解码')
		}
		if (tag === 'wd-video-preview') {
			await proof.evaluate(async video => {
				if (!(video instanceof HTMLVideoElement)) throw new TypeError('缺少视频')
				video.muted = true
				await video.play()
				if (video.videoWidth === 0) throw new Error('本地视频无效')
				video.pause()
			})
			evidence.push('已播放本地视频')
		}
		if (['wd-input', 'wd-search', 'wd-textarea'].includes(tag)) {
			await proof.fill('西湖')
			await page.getByText('已填写 · 西湖', { exact: true }).waitFor()
			evidence.push('输入并回写')
		}
		if (tag === 'wd-popup') {
			await page.locator('.wd-popup__close').first().click()
			await proof.waitFor({ state: 'hidden' })
			evidence.push('关闭弹层')
		}
		if (tag === 'wd-backtop') {
			await proof.click()
			await proof.waitFor({ state: 'hidden' })
			evidence.push('点击回到顶部')
		}
		if (tag === 'wd-signature') {
			await proof.tap({ position: { x: 50, y: 60 } })
			evidence.push('触控签名')
		}
		if (tag === 'wd-circle' || selector.endsWith(' canvas')) {
			await page.waitForTimeout(350)
			const painted = await page
				.locator('canvas')
				.first()
				.evaluate(canvas => {
					if (!(canvas instanceof HTMLCanvasElement)) return false
					const data = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data
					if (!data) return false
					const pixels = new Uint32Array(data.buffer)
					return pixels.some(pixel => pixel !== pixels[0])
				})
			if (!painted) throw new Error('画布没有可区分的像素')
			evidence.push('已检查画布像素')
		}
	} catch (error) {
		errors.push(String(error).split('\n').slice(0, 3).join(' '))
	}
	const passed = errors.length === 0
	if (!passed) {
		console.error(tag, errors[0]?.slice(0, 120))
		const body = page.locator('body')
		const classes = [...new Set((await body.innerHTML()).match(/class="wd-[^"]+/g)?.map(c => c.slice(7)))]
		diagnostics.set(tag, [...errors, (await body.textContent()) ?? '', ...classes])
		await page.screenshot({ path: join(lab, tag + '.png') })
	}
	await page.close()
	return {
		h5: passed ? 'PASS' : 'FAIL',
		'mp-weixin': 'NOT_RUN',
		'app-android': 'NOT_RUN',
		'app-ios': 'NOT_RUN',
		note: passed ? evidence.filter(Boolean).join(' · ') : '未通过 · ' + selector,
	}
}

async function run() {
	const browser = await playwright.chromium.launch({
		channel: process.env.KUNLEAP_E2E_BROWSER === 'chromium' ? undefined : 'chrome',
	})
	try {
		const context = await browser.newContext({
			locale: 'zh-CN',
			viewport: { width: 390, height: 844 },
			hasTouch: true,
			serviceWorkers: 'block',
		})
		await checkDirectory(context)
		const rows = new Map<string, Awaited<ReturnType<typeof check>>>()
		await Promise.all(
			[0, 1, 2, 3].map(async worker => {
				for (const tag of tags.filter((_, index) => index % 4 === worker))
					rows.set(tag, await check(tag, context))
			}),
		)
		writeFileSync(join(lab, 'diagnostics.json'), JSON.stringify(Object.fromEntries(diagnostics), null, 2))
		const components = Object.fromEntries(tags.map(tag => [tag, rows.get(tag)]))
		writeFileSync(
			join(lab, 'results.json'),
			JSON.stringify({ browser: browser.version(), components }, null, 2),
		)
		process.stdout.write('H5 VDOM ' + (tags.length - diagnostics.size) + ' / ' + tags.length + '\n')
		if (diagnostics.size > 0) process.exitCode = 1
	} finally {
		await browser.close()
	}
}
run().catch(error => {
	console.error(error)
	process.exitCode = 1
})
