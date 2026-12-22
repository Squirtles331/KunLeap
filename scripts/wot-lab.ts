import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'
import { examples } from '../tests/wot-lab/examples.ts'
import { renderDirectory, renderExample } from '../tests/wot-lab/page.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const args = process.argv.slice(2)
const serve = args.includes('--serve')
const treeShaking = args.includes('--tree-shaking')
if (args.length > 1 || (args.length === 1 && !serve && !treeShaking)) {
	throw new Error('Usage: node scripts/wot-lab.ts [--serve | --tree-shaking]')
}
const fixtures = 'node_modules/@wot-ui/x/'
const version = JSON.parse(readFileSync(join(root, fixtures, 'package.json'), 'utf8')).version
const types = readFileSync(join(root, fixtures, 'global.d.ts'), 'utf8')
const tags = [...types.matchAll(/components\/(wd-[\w-]+)\/\1\.vue/g)].map(match => String(match[1])).sort()
const pinned = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).dependencies['@wot-ui/x']
if (version !== pinned || JSON.stringify(tags) !== JSON.stringify(Object.keys(examples).sort())) {
	throw new Error('Review the Wot UI X version and examples against global.d.ts')
}
mkdirSync(join(root, '.cache'), { recursive: true })
const lab = mkdtempSync(join(root, treeShaking ? '.cache/wot-lab-shaking-' : '.cache/wot-lab-'))
const output = join(lab, 'dist/build/h5')
function copy(from: string, to = from): void {
	mkdirSync(dirname(join(lab, to)), { recursive: true })
	copyFileSync(join(root, from), join(lab, to))
}
function page(tag: string, contents: string) {
	const path = 'pages/' + tag + '/' + tag
	const file = join(lab, 'src', path + '.uvue')
	mkdirSync(dirname(file), { recursive: true })
	writeFileSync(file, contents)
	return { path, style: { navigationBarTitleText: tag } }
}

function build(): void {
	for (const file of [
		'package.json',
		'tsconfig.json',
		'tsconfig.base.json',
		'vite.config.ts',
		'scripts/uni.ts',
		'scripts/querystring.ts',
		'scripts/endpoints.ts',
		'scripts/local-dev.ts',
		'scripts/mock.ts',
		'scripts/h5-options.ts',
		'src/uni.scss',
		'src/static/portrait.png',
		'src/static/coast.png',
	])
		copy(file)
	if (treeShaking) {
		// 仅负面对照打开 Web API 摇树，不改主应用或正式报告。
		copy('manifest.config.ts', 'manifest.base.ts')
		writeFileSync(
			join(lab, 'manifest.config.ts'),
			`import base from './manifest.base'
export default { ...base, web: { optimization: { treeShaking: { enable: true } } } }
`,
		)
	} else {
		copy('manifest.config.ts')
	}
	// 禁止 DCloud H5 的 body:after 动画在 3 秒后向外部 CDN 预取阴影图片。
	const html = readFileSync(join(root, 'index.html'), 'utf8')
	writeFileSync(
		join(lab, 'index.html'),
		html.replace('</head>', '<style>body:after{animation:none!important}</style></head>'),
	)
	for (const file of ['src/main.ts', 'src/App.uvue']) copy('templates/basic/' + file, file)
	copy('tests/wot-lab/sample.webm', 'src/static/sample.webm')
	const pages = [page('index', renderDirectory(tags)), ...tags.map(tag => page(tag, renderExample(tag)))]
	const { easycom } = JSON.parse(readFileSync(join(root, 'src/pages.json'), 'utf8'))
	writeFileSync(join(lab, 'src/pages.json'), JSON.stringify({ easycom, pages }))
	console.log('Wot UI X ' + version, lab)
	const result = spawnSync(process.execPath, ['scripts/uni.ts', 'build', 'h5'], {
		cwd: lab,
		stdio: 'inherit',
		windowsHide: true,
		env: { ...process.env, UNI_OUTPUT_DIR: output, KUNLEAP_API_BASE_URL: '' },
	})
	if (result.status !== 0) throw new Error('Wot H5 lab build failed')
	const manifest = JSON.parse(readFileSync(join(lab, 'src/manifest.json'), 'utf8'))
	if (
		manifest['uni-app-x']?.vapor !== true ||
		manifest.web?.optimization?.treeShaking?.enable !== treeShaking
	) {
		throw new Error('Unexpected Wot H5 lab manifest')
	}
}
build()
const port = serve ? 5491 : treeShaking ? 5493 : 5492
const server = await preview({
	configFile: false,
	root: lab,
	build: { outDir: output },
	preview: { host: '127.0.0.1', port, strictPort: true, cors: false },
})
const origin = 'http://127.0.0.1:' + port
console.log(origin + '/#/')
if (!serve) {
	try {
		const result = spawn(process.execPath, ['tests/wot-lab/browser.ts', lab, origin], {
			cwd: root,
			windowsHide: true,
			stdio: 'inherit',
		})
		const [code] = await once(result, 'exit')
		const file = join(lab, 'results.json')
		if (!existsSync(file)) throw new Error('Wot lab browser test did not complete')
		const report = { version, mode: 'H5 VDOM', treeShaking, ...JSON.parse(readFileSync(file, 'utf8')) }
		if (!treeShaking)
			writeFileSync(join(root, 'docs/site/wot-results.json'), JSON.stringify(report, null, '\t') + '\n')
		if (code !== 0) process.exitCode = 1
	} finally {
		server.httpServer.close()
	}
}
