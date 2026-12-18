import { createHash } from 'node:crypto'
import {
	copyFileSync,
	constants,
	lstatSync,
	mkdirSync,
	readFileSync,
	realpathSync,
	writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import pkg from '../package.json' with { type: 'json' }

// 各入口共用白名单，不递归复制工作区、.env、凭证或插件生成物。
const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
export const projectFiles = [
	'LICENSE',
	'THIRD_PARTY_NOTICES.md',
	'licenses/wot-ui-x/LICENSE',
	'scripts/apply-wot-fix.ts',
	'.editorconfig',
	'.gitignore',
	'.npmrc',
	'.vscode/kunleap.code-snippets',
	'.vscode/settings.json',
	'index.html',
	'package-lock.json',
	'manifest.config.ts',
	'tsconfig.json',
	'tsconfig.base.json',
	'tsconfig.app.json',
	'tsconfig.node.json',
	'tsconfig.config.json',
	'scripts/uni.ts',
	'scripts/routes.ts',
	'scripts/doctor.ts',
	'scripts/h5-options.ts',
	'scripts/local-dev.ts',
	'scripts/endpoints.ts',
	'scripts/querystring.ts',
	'scripts/generate.ts',
	'scripts/api-generate.ts',
	'scripts/verify-builds.ts',
	'src/config/app.ts',
	'src/config/navigation.ts',
	'src/config/route-list.ts',
	'src/config/diagnostics.ts',
	'src/network/client.ts',
	'src/stores/cache.ts',
	'src/easycom-types.d.ts',
	'src/uni.scss',
]
const common = [
	...projectFiles,
	'src/components/global/KlBuildInfo.uvue',
	'src/components/global.d.ts',
	'src/static/mark.svg',
	'src/static/coast.svg',
]
const entries = ['.env.example', 'src/main.ts', 'src/pages.json']
const app = [
	'vite.config.ts',
	'src/App.uvue',
	'src/env.d.ts',
	'src/pages/index/index.uvue',
	'src/pages/about/about.uvue',
]
const business = [
	...app,
	'scripts/demo.ts',
	'scripts/mock.ts',
	'tests/fixtures/demo-task/server.ts',
	'src/styles/h5-layout.css',
	'src/layouts/default.uvue',
	'src/locale/demo-language.ts',
	'src/network/demo.ts',
	'src/api/demo-response.ts',
	'src/api/demo-tasks.ts',
	'src/stores/demo-session.ts',
	'src/types/demo-task.ts',
	'src/types/task-label.ts',
	'src/types/task-date.ts',
	'src/pages/phase0-pages/phase0-pages.uvue',
	'src/pages/phase0-pages/sse.ts',
	'src/pages/phase0-pages/http-stream.ts',
	'src/pages/phase0-pages/sse-stream.ts',
	'src/pages/phase0-pages/privacy.ts',
	'src/pages/phase0-pages/public-notice.ts',
	'src/pages/phase0-pages/components/PlaygroundNotice.uvue',
	'src/pages/phase0-pages/components/PlaygroundRequests.uvue',
	'src/pages/phase0-pages/components/PlaygroundDevice.uvue',
	'src/pages/phase0-pages/components/PlaygroundStorage.uvue',
	'src/pages/login/login.uvue',
	'src/pages/login/target.ts',
	'src/pages/login/components/DemoLoginForm.uvue',
	'src/pages/dashboard/dashboard.uvue',
	'src/components/DashboardSummary.uvue',
	'src/components/DevRouteExplorer.uvue',
	'src/components/AgendaStrip.uvue',
	'src/components/WorkspaceOverview.uvue',
	'src/static/portrait.png',
	'src/static/mark.png',
	'src/static/coast.png',
	'src/static/tabbar/home.png',
	'src/static/tabbar/home-active.png',
	'src/static/tabbar/tasks.png',
	'src/static/tabbar/tasks-active.png',
	'src/static/tabbar/profile.png',
	'src/static/tabbar/profile-active.png',
	'src/static/dusk.svg',
	'src/stores/local-tasks.ts',
	'src/stores/task-selection.ts',
	'src/pages/profile/profile.uvue',
	'src/pages/profile/components/ProfilePreferences.uvue',
	'src/pages/tasks/tasks.uvue',
	'src/pages/tasks/useTaskList.ts',
	'src/pages/tasks/list-scope.ts',
	'src/pages/tasks/TaskFilters.uvue',
	'src/pages/tasks/TaskResults.uvue',
	'src/subpackages/task/detail.uvue',
	'src/subpackages/task/form.uvue',
	'src/subpackages/task/platform.ts',
	'src/subpackages/task/platform.h5.ts',
	'src/subpackages/task/platform.app-android.ts',
	'src/subpackages/task/platform.mp-weixin.ts',
	'src/subpackages/task/components/TaskDetails.uvue',
	'src/subpackages/task/components/TaskEditor.uvue',
	'src/subpackages/task/components/TaskSummary.uvue',
]
const enterprise = [
	...business,
	...entries,
	'.env.development.example',
	'.env.test.example',
	'.env.production.example',
	'src/middleware/session.ts',
	'src/api/demo-files.ts',
	'src/pages/demo-session/demo-session.uvue',
	'src/pages/demo-session/components/DemoFilePanel.uvue',
]
const recipes = [
	{ name: 'basic', shared: common, local: [...entries, ...app] },
	{ name: 'standard', shared: [...common, ...business], local: entries },
	{ name: 'enterprise', shared: [...common, ...enterprise], local: [] },
]

export const projectScripts = {
	postinstall: pkg.scripts.postinstall,
	dev: pkg.scripts['dev:h5'],
	...Object.fromEntries(
		Object.entries(pkg.scripts).filter(
			([name]) =>
				[
					'build',
					'typecheck',
					'generate',
					'api:generate',
					'verify:builds',
					'routes',
					'doctor',
				].includes(name) ||
				/^(?:build|dev):/.test(name) ||
				/^typecheck:(?:config|app|node)$/.test(name),
		),
	),
}

export type ProjectOptions = {
	displayName?: string
	dryRun?: boolean
}

// 只调整新项目的显示配置，包名、AppID 和插件生成的清单不参与替换。
function displayConfig(file: string, source: string, name: string): string | undefined {
	if (file === 'manifest.config.ts') {
		const config = readFileSync(source, 'utf8')
		const field = /^([\t ]*"name":[\t ]*)"[^"\r\n]*"/gm
		if (config.match(field)?.length !== 1) throw new Error('无法确定 manifest.config.ts 中的应用名称')
		return config.replace(field, (_, prefix: string) => prefix + JSON.stringify(name))
	}
	if (file === 'src/pages.json') {
		const pages: { globalStyle: { navigationBarTitleText: string } } = JSON.parse(
			readFileSync(source, 'utf8'),
		)
		pages.globalStyle.navigationBarTitleText = name
		return JSON.stringify(pages, null, 2) + '\n'
	}
	if (file.startsWith('.env.') && file.endsWith('.example')) {
		return readFileSync(source, 'utf8').replace(
			/^KUNLEAP_APP_NAME=.*?( 开发| 测试)?$/gm,
			(_, suffix?: string) => 'KUNLEAP_APP_NAME=' + name + (suffix ?? ''),
		)
	}
	return undefined
}

export function copySources(
	target: string,
	files: string[],
	sourceFor: (file: string) => string,
	options: ProjectOptions = {},
): void {
	const name = options.displayName
	if (name !== undefined && !/^[\p{L}\p{N}][\p{L}\p{N}\p{M} ._·（）()-]{0,63}$/u.test(name)) {
		throw new Error('应用显示名称须以文字或数字开头，限 64 个字符，可含空格、点、括号、短横线和下划线')
	}
	const sources = files.map(file => {
		const source = join(root, sourceFor(file))
		if (!lstatSync(source).isFile() || realpathSync(source) !== source) {
			throw new Error('Expected regular file without symbolic links: ' + file)
		}
		const content = name === undefined ? undefined : displayConfig(file, source, name)
		return { source, file, content }
	})
	if (options.dryRun) return
	mkdirSync(target)
	for (const { source, file, content } of sources) {
		const dest = join(target, file)
		mkdirSync(dirname(dest), { recursive: true })
		// 开发者可能在本机 .npmrc 写入私有仓库凭据，模板仅继承公开的版本管理选项。
		if (file === '.npmrc') {
			writeFileSync(dest, 'package-lock=true\nsave-exact=true\n', { flag: 'wx' })
		} else if (content !== undefined) {
			writeFileSync(dest, content, { flag: 'wx' })
		} else {
			copyFileSync(source, dest, constants.COPYFILE_EXCL)
		}
	}
}

export function exportTemplate(name: string, target: string, options: ProjectOptions = {}): string[] {
	const recipe = recipes.find(item => item.name === name)
	if (!recipe) throw new Error('请选择 clean、basic、standard 或 enterprise 模板')
	const local = [...recipe.local, 'README.md']
	const files = [...recipe.shared, ...local]
	copySources(
		target,
		files,
		file => (local.includes(file) ? join('templates', recipe.name, file) : file),
		options,
	)
	const outputFiles = [...files, 'package.json'].sort()
	if (options.dryRun) return outputFiles
	const scripts = {
		...projectScripts,
		...(recipe.name !== 'basic' && {
			dev: pkg.scripts.dev,
			demo: pkg.scripts.demo,
			'test:api': pkg.scripts['test:api'],
		}),
	}
	writeFileSync(join(target, 'package.json'), JSON.stringify({ ...pkg, scripts }, null, 2) + '\n', {
		flag: 'wx',
	})
	return outputFiles
}

export function exportTemplates(output: string): void {
	// 独占创建。即使目录为空也不复用，避免重跑覆盖已编辑的模板。
	mkdirSync(output)
	const hashes: string[] = []
	for (const recipe of recipes) {
		const target = join(output, recipe.name)
		for (const file of exportTemplate(recipe.name, target)) {
			const hash = createHash('sha256')
				.update(readFileSync(join(target, file)))
				.digest('hex')
			hashes.push(hash + '  ' + recipe.name + '/' + file)
		}
	}
	writeFileSync(join(output, 'SHA256SUMS'), hashes.join('\n') + '\n', { flag: 'wx' })
}

if (import.meta.main) {
	const [directory, ...extra] = process.argv.slice(2)
	if (!directory || extra.length > 0) throw new Error('Usage: npm run templates -- <new-directory>')
	exportTemplates(resolve(directory))
}
