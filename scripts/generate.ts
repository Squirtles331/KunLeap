import { createHash } from 'node:crypto'
import {
	closeSync,
	fstatSync,
	lstatSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmdirSync,
	unlinkSync,
	writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

export function checkName(name: string): void {
	if (
		name.length > 64 ||
		!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name) ||
		/^(?:con|prn|aux|nul|com\d|lpt\d)$/.test(name)
	) {
		throw new Error('Expected a lower-case kebab-case name, up to 64 characters.')
	}
}

export type GenerateOptions = { subpackage?: string; title?: string; dryRun?: boolean }
type Plan = { file: string; route?: string; title?: string }
type Entry = Record<string, unknown>
type Created = { path: string; dev: number; ino: number }

function srcDirectory(root: string): string {
	const src = join(root, 'src')
	if (!lstatSync(src).isDirectory()) throw new Error('Expected src to be a directory without a symlink')
	return src
}

function existsError(path: string): Error {
	return Object.assign(new Error('File already exists: ' + path), { code: 'EEXIST' })
}

// 预览和写入执行相同的路径检查。只记录本次实际创建的目录。
function destination(root: string, relativeFile: string, created: Created[] | null): string {
	if (!/^(?:[A-Za-z0-9-]+\/)+[A-Za-z0-9-]+\.(?:ts|uvue|uts)$/.test(relativeFile)) {
		throw new Error('Invalid source path')
	}
	let parent = srcDirectory(root)
	const file = join(parent, relativeFile)
	const segments = relativeFile.split('/')
	for (const [i, part] of segments.entries()) {
		const path = join(parent, part)
		const last = i === segments.length - 1
		const entries = readdirSync(parent)
		const match = entries.find(entry => entry.toLowerCase() === part.toLowerCase())
		if (match != null && (last || match !== part)) throw existsError(path)
		if (last) {
			if (
				part.endsWith('.uvue') &&
				entries.some(entry => entry.toLowerCase() === part.toLowerCase().replace(/\.uvue$/, '.vue'))
			) {
				throw existsError(path)
			}
			break
		}
		if (match == null && created === null) break
		if (match == null) mkdirSync(path)
		const info = lstatSync(path)
		if (!info.isDirectory()) throw new Error('Expected a directory without a symlink: ' + part)
		if (match == null) created?.push({ path, dev: info.dev, ino: info.ino })
		parent = path
	}
	return file
}

function unchanged(entry: Created): boolean {
	const current = lstatSync(entry.path, { throwIfNoEntry: false })
	return current != null && current.dev === entry.dev && current.ino === entry.ino
}

function undoFile(entry: Created, expected: string, written: boolean): void {
	if (!unchanged(entry)) return
	const current = readFileSync(entry.path)
	const original = Buffer.from(expected)
	// 写入中断时可能仅写入前几个字节。写入完成后则必须逐字节一致。
	if (current.equals(written ? original : original.subarray(0, current.length))) unlinkSync(entry.path)
}

function createSource(root: string, relativeFile: string, source: string, register?: () => void): void {
	const directories: Created[] = []
	const content = source.trim() + '\n'
	let created: Created | null = null
	let written = false
	try {
		const path = destination(root, relativeFile, directories)
		const fd = openSync(path, 'wx')
		try {
			const { dev, ino } = fstatSync(fd)
			created = { path, dev, ino }
			writeFileSync(fd, content)
			written = true
		} finally {
			closeSync(fd)
		}
		register?.()
	} catch (error) {
		// 注册失败时不能移除已由其他进程替换或修改的页面，也不能递归删除目录。
		if (created) undoFile(created, content, written)
		for (const dir of directories.reverse()) {
			if (unchanged(dir) && readdirSync(dir.path).length === 0) rmdirSync(dir.path)
		}
		throw error
	}
}

export function writeSource(root: string, relativeFile: string, source: string): void {
	createSource(root, relativeFile, source)
}

function routeObject(value: unknown): Entry {
	if (!value || typeof value !== 'object' || Array.isArray(value))
		throw new Error('Invalid entry in src/pages.json')
	return value as Entry
}

function routes(value: unknown): unknown[] {
	if (!Array.isArray(value)) throw new TypeError('Invalid route array in src/pages.json')
	return value
}

function routePath(path: unknown): string {
	if (typeof path !== 'string' || !/^[\w-]+(?:\/[\w-]+)*$/.test(path))
		throw new Error('Invalid path in src/pages.json')
	return path
}

function addRoute(before: string, path: string, groupRoot: string, title: string): string {
	const config = routeObject(JSON.parse(before))
	const main = routes(config.pages)
	if (main.length === 0) throw new Error('Expected an existing home page in src/pages.json')
	if ('subPackages' in config && 'subpackages' in config) throw new Error('Ambiguous subpackage lists')
	const key = 'subpackages' in config ? 'subpackages' : 'subPackages'
	const groups = key in config ? routes(config[key]) : []
	const known = new Set<string>()
	function collect(pages: unknown[], prefix: string): void {
		for (const page of pages) {
			const current = (prefix + routePath(routeObject(page).path)).toLowerCase()
			if (current === path || known.has(current))
				throw new Error('Route already registered: ' + current)
			if (!prefix && groupRoot && (current === groupRoot || current.startsWith(groupRoot + '/'))) {
				throw new Error('Subpackage would contain a main page: ' + current)
			}
			known.add(current)
		}
	}
	collect(main, '')
	let target = main
	const roots = new Set<string>()
	for (const value of groups) {
		const group = routeObject(value)
		const root = routePath(typeof group.root === 'string' ? group.root.replace(/\/$/, '') : group.root)
		const normalized = root.toLowerCase()
		if (roots.has(normalized)) throw new Error('Duplicate subpackage root: ' + root)
		roots.add(normalized)
		const pages = routes(group.pages)
		collect(pages, normalized + '/')
		if (root === groupRoot) target = pages
		else if (
			path.startsWith(normalized + '/') ||
			path === normalized ||
			(groupRoot && normalized.startsWith(groupRoot + '/'))
		) {
			throw new Error('Route overlaps another subpackage: ' + root)
		}
	}
	if (groupRoot && target === main) {
		target = []
		groups.push({ root: groupRoot, pages: target })
		config[key] = groups
	}
	const relative = groupRoot ? path.slice(groupRoot.length + 1) : path
	target.push({ path: relative, style: { navigationStyle: 'default', navigationBarTitleText: title } })
	return JSON.stringify(config, null, 2) + '\n'
}

function registerPage(
	root: string,
	path: string,
	groupRoot: string,
	title: string,
	source: string,
	dryRun: boolean,
): Plan {
	const config = join(srcDirectory(root), 'pages.json')
	const original = lstatSync(config)
	if (!original.isFile()) throw new Error('Expected a regular src/pages.json file')
	const temporary = config + '.kunleap.tmp'
	const file = path + '.uvue'
	const plan = { file: 'src/' + file, route: '/' + path, title }
	if (lstatSync(temporary, { throwIfNoEntry: false })) throw existsError(temporary)
	const before = readFileSync(config, 'utf8')
	const updated = addRoute(before, path, groupRoot, title)
	if (dryRun) {
		destination(root, file, null)
		return plan
	}
	// 先独占同目录的临时文件，再创建页面，最后原子替换路由。
	const lock = openSync(temporary, 'wx')
	const { dev, ino } = fstatSync(lock)
	const staged = { path: temporary, dev, ino }
	let written = false
	let committed = false
	try {
		writeFileSync(lock, updated)
		written = true
		createSource(root, file, source, () => {
			if (
				!unchanged({ path: config, dev: original.dev, ino: original.ino }) ||
				readFileSync(config, 'utf8') !== before ||
				!unchanged(staged) ||
				readFileSync(temporary, 'utf8') !== updated
			) {
				throw new Error('Routes changed during generation. Check src/pages.json and retry.')
			}
			renameSync(temporary, config)
			committed = true
		})
	} finally {
		closeSync(lock)
		if (!committed) undoFile(staged, updated, written)
	}
	return plan
}

function pageSource(name: string, logic: string, body: string): string {
	return `<script setup lang="ts">
${logic}
</script>

<template>
  <!-- #ifdef APP -->
  <scroll-view style="flex: 1">
  <!-- #endif -->
  <view class="${name}-page">
    ${body}
  </view>
  <!-- #ifdef APP -->
  </scroll-view>
  <!-- #endif -->
</template>

<style>
.${name}-page {
  padding: 16px;
}
</style>`
}

export function generate(root: string, kind: string, name: string, options: GenerateOptions = {}): Plan {
	checkName(name)
	const pageKind = ['page', 'list', 'detail', 'form'].includes(kind)
	if (!pageKind && (options.subpackage != null || options.title != null)) {
		throw new Error('--subpackage and --title apply only to page, list, form and detail')
	}
	if (options.subpackage != null) checkName(options.subpackage)
	const groupRoot = options.subpackage == null ? '' : 'subpackages/' + options.subpackage
	const route = groupRoot ? groupRoot + '/' + name : 'pages/' + name + '/' + name
	const navigationTitle = options.title == null ? name : options.title.trim()
	if (!navigationTitle || /\p{Cc}/u.test(navigationTitle))
		throw new Error('Expected a non-empty, single-line title')
	const dryRun = options.dryRun === true
	function page(source: string): Plan {
		return registerPage(root, route, groupRoot, navigationTitle, source, dryRun)
	}
	function moduleSource(file: string, source: string): Plan {
		if (dryRun) destination(root, file, null)
		else writeSource(root, file, source)
		return { file: 'src/' + file }
	}
	// 保留原有主包草稿键。分包按完整路由隔离，长路径也不超过缓存键长度上限。
	const draftKey = !groupRoot
		? name + ':draft'
		: 'form:' + createHash('sha256').update(route).digest('hex') + ':draft'
	const title = name
		.split('-')
		.map(word => word.charAt(0).toUpperCase() + word.slice(1))
		.join('')
	switch (kind) {
		case 'page':
			return page(
				pageSource(
					name,
					`import { ref } from 'vue'
import { getAppVersion } from '../../config/app'

const version = ref(getAppVersion())
const refresh = (): void => {
  version.value = getAppVersion()
}`,
					`<wd-cell title="应用版本" :value="version" />
    <wd-button text="刷新" @click="refresh" />`,
				),
			)
		case 'list':
			return page(
				pageSource(
					name,
					`import { ref } from 'vue'

const input = ref('')
const rows = ref<string[]>([])
const add = (): void => {
  const text = input.value.trim()
  if (text.length === 0 || rows.value.includes(text)) return
  rows.value.push(text)
  input.value = ''
}`,
					`<wd-input v-model="input" placeholder="输入条目名称" />
    <wd-button text="添加" :disabled="input.trim().length === 0 || rows.includes(input.trim())" @click="add" />
    <text v-if="rows.length === 0">暂无条目</text>
    <wd-cell v-for="row in rows" :key="row" :title="row" />`,
				),
			)
		case 'detail':
			return page(
				pageSource(
					name,
					`import { onLoad } from '@dcloudio/uni-app'
import { ref } from 'vue'

const id = ref('')
onLoad((options) => {
  id.value = options?.id ?? ''
})`,
					`<wd-cell v-if="id.length > 0" title="编号" :value="id" />
    <text v-else>缺少详情编号</text>`,
				),
			)
		case 'form':
			return page(
				pageSource(
					name,
					`import { ref } from 'vue'

import { putCache, readCache, removeCache } from '../../stores/cache'

const key = '${draftKey}'
const draft = ref('')
const result = ref('')
try {
  draft.value = readCache(key) ?? ''
} catch {
  result.value = '读取草稿失败'
}
const reset = (): void => {
  try {
    removeCache(key)
    draft.value = ''
    result.value = ''
  } catch {
    result.value = '清除草稿失败'
  }
}
const save = (): void => {
  const value = draft.value.trim()
  if (value.length === 0) {
    result.value = '请填写名称'
    return
  }
  try {
    putCache(key, value, 86400000)
    result.value = '草稿已保存到本机，保留一天'
  } catch {
    result.value = '保存失败，请检查本机存储'
  }
}`,
					`<wd-input v-model="draft" placeholder="输入名称" />
    <wd-button text="保存草稿" @click="save" />
    <wd-button text="重置" variant="text" @click="reset" />
    <text v-if="result.length > 0">{{ result }}</text>`,
				),
			)
		case 'component':
			return moduleSource(
				'components/global/Kl' + title + '.uvue',
				`<script setup lang="ts">
type ${title}Props = { title: string, items: string[] }
type ${title}Events = { select: [item: string] }

defineProps<${title}Props>()
const emit = defineEmits<${title}Events>()
</script>

<template>
  <view>
    <text>{{ title }}</text>
    <text v-if="items.length === 0">暂无条目</text>
    <wd-cell v-for="item in items" :key="item" :title="item" clickable @click="emit('select', item)" />
  </view>
</template>`,
			)
		case 'composable':
			return moduleSource(
				'composables/use' + title + '.ts',
				`import { ref } from 'vue'
import type { Ref } from 'vue'

type ${title}Selection = { selected: Ref<string | null>, toggle: (id: string) => void }

export function use${title}(): ${title}Selection {
  const selected = ref<string | null>(null)
  const toggle = (id: string): void => {
    selected.value = selected.value === id ? null : id
  }
  return { selected, toggle }
}`,
			)
		case 'store':
			return moduleSource(
				'stores/' + name + '.ts',
				`import { reactive } from 'vue'

type ${title}State = { selectedId: string | null }
type ${title}Store = { state: ${title}State, select: (id: string) => void, reset: () => void }
const state = reactive<${title}State>({ selectedId: null })

export function use${title}Store(): ${title}Store {
  const select = (id: string): void => {
    state.selectedId = id
  }
  const reset = (): void => {
    state.selectedId = null
  }
  return { state, select, reset }
}`,
			)
		case 'api':
			return moduleSource(
				'api/' + name + '.ts',
				`import { createService } from '../network/client'

export async function get${title}<T>(id: string): Promise<T> {
  if (id.length === 0 || id === '.' || id === '..') throw new Error('缺少有效编号')
  if (import.meta.env.KUNLEAP_API_BASE_URL.length === 0) throw new Error('请先配置 API 地址')
  const client = createService(import.meta.env.KUNLEAP_API_BASE_URL)
  const response = await client.request<T>({ url: '/${name}/' + encodeURIComponent(id), method: 'GET' })
  if (response.data == null) throw new Error('响应缺少数据')
  return response.data
}`,
			)
		default:
			throw new Error('Expected page, list, detail, form, component, composable, store or api')
	}
}

const usage = [
	'npm run generate -- <kind> <kebab-case> [--dry-run]',
	'Pages: page | list | detail | form [--subpackage <kebab-case>] [--title <title>]',
	'Modules: component | composable | store | api',
	'Example: npm run generate -- list inbox --subpackage notes --title "收件箱" --dry-run',
].join('\n')

function run(): void {
	const { values, positionals, tokens } = parseArgs({
		allowPositionals: true,
		tokens: true,
		options: {
			subpackage: { type: 'string' },
			title: { type: 'string' },
			'dry-run': { type: 'boolean' },
			help: { type: 'boolean', short: 'h' },
		},
	})
	if (values.help) {
		process.stdout.write(usage + '\n')
		return
	}
	const seen = new Set<string>()
	for (const token of tokens) {
		if (token.kind !== 'option') continue
		if (seen.has(token.name)) throw new Error('Duplicate option --' + token.name)
		seen.add(token.name)
	}
	const [kind, name] = positionals
	if (!kind || !name || positionals.length !== 2) throw new Error(usage)
	const dryRun = values['dry-run'] === true
	const plan = generate(fileURLToPath(new URL('../', import.meta.url)), kind, name, {
		subpackage: values.subpackage,
		title: values.title,
		dryRun,
	})
	process.stdout.write(JSON.stringify({ dryRun, ...plan }, null, 2) + '\n')
}

if (import.meta.main) {
	try {
		run()
	} catch (error) {
		process.stderr.write((error instanceof Error ? error.message : usage) + '\n')
		process.exitCode = 1
	}
}
