import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs, {
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { generate } from '../../scripts/generate.ts'

const home = { path: 'pages/index/index', style: { navigationStyle: 'custom' } }
const base = { pages: [home], globalStyle: { navigationBarTitleText: 'Original' } }

function project(context: TestContext) {
	const prefix = join(tmpdir(), 'kunleap-pages-')
	const root = mkdtempSync(prefix)
	context.after(() => {
		assert.ok(root.startsWith(prefix))
		rmSync(root, { recursive: true })
	})
	const src = join(root, 'src')
	mkdirSync(src)
	const routes = join(src, 'pages.json')
	writeFileSync(routes, JSON.stringify(base))
	const entries = () => readdirSync(src, { recursive: true })
	const config = () => JSON.parse(readFileSync(routes, 'utf8')) as object
	return { root, src, routes, entries, config }
}

test('CLI previews and writes the same new subpackage route, preserving all unrelated config', context => {
	const { root, src, config, entries } = project(context)
	const cli = join(root, 'scripts/generate.ts')
	mkdirSync(join(root, 'scripts'))
	copyFileSync(new URL('../../scripts/generate.ts', import.meta.url), cli)
	writeFileSync(join(root, 'package.json'), '{"type":"module"}')
	const run = (...args: string[]) =>
		spawnSync(process.execPath, [cli, ...args], {
			cwd: root,
			encoding: 'utf8',
			windowsHide: true,
		})
	const title = '收件箱 "本周"'
	const args = ['list', 'inbox', '--subpackage', 'notes', '--title', title]
	const preview = run(...args, '--dry-run')
	assert.equal(preview.status, 0, preview.stderr)
	const plan = { file: 'src/subpackages/notes/inbox.uvue', route: '/subpackages/notes/inbox', title }
	assert.deepEqual(JSON.parse(preview.stdout), { dryRun: true, ...plan })
	assert.deepEqual(entries(), ['pages.json'])
	assert.deepEqual(config(), base)
	for (const invalid of [['--unknown'], ['--title', 'other'], ['--subpackage', 'other'], ['extra']]) {
		assert.equal(run(...args, ...invalid).status, 1)
	}
	assert.deepEqual(entries(), ['pages.json'])
	const written = run(...args)
	assert.equal(written.status, 0, written.stderr)
	assert.deepEqual(JSON.parse(written.stdout), { dryRun: false, ...plan })
	assert.deepEqual(config(), {
		...base,
		subPackages: [
			{
				root: 'subpackages/notes',
				pages: [
					{ path: 'inbox', style: { navigationStyle: 'default', navigationBarTitleText: title } },
				],
			},
		],
	})
	const page = readFileSync(join(src, 'subpackages/notes/inbox.uvue'), 'utf8')
	assert.match(page, /<wd-input/)
	assert.ok(!page.includes(title))
	assert.equal(run(...args, '--dry-run').status, 1)
})

test('an existing subpackage keeps its key, options and page order and isolates same-name drafts', context => {
	const { root, routes, config } = project(context)
	const existing = { root: 'subpackages/notes/', name: 'workspace', pages: [{ path: 'detail' }] }
	writeFileSync(routes, JSON.stringify({ ...base, subpackages: [existing] }))
	const main = generate(root, 'form', 'editor', { title: '主包编辑' })
	const sub = generate(root, 'form', 'editor', { subpackage: 'notes' })
	assert.deepEqual(config(), {
		...base,
		pages: [
			home,
			{
				path: 'pages/editor/editor',
				style: { navigationStyle: 'default', navigationBarTitleText: '主包编辑' },
			},
		],
		subpackages: [
			{
				...existing,
				pages: [
					...existing.pages,
					{
						path: 'editor',
						style: { navigationStyle: 'default', navigationBarTitleText: 'editor' },
					},
				],
			},
		],
	})
	const key = (path: string) => /const key = '([^']+)'/.exec(readFileSync(join(root, path), 'utf8'))?.[1]
	assert.equal(key(main.file), 'editor:draft')
	const draft = key(sub.file)
	assert.ok(draft && draft.length <= 128 && draft !== key(main.file))
	assert.throws(() => generate(root, 'page', 'editor', { subpackage: 'notes' }), /already registered/)
})

test('dry run preflights all eight kinds without a lock, output or directories', context => {
	const { root, routes, entries } = project(context)
	const before = readFileSync(routes)
	for (const kind of ['page', 'list', 'detail', 'form', 'component', 'composable', 'store', 'api']) {
		const plan = generate(root, kind, 'demo', { dryRun: true })
		assert.ok(plan.file.startsWith('src/'))
	}
	assert.deepEqual(entries(), ['pages.json'])
	assert.deepEqual(readFileSync(routes), before)
	writeFileSync(routes + '.kunleap.tmp', 'lock')
	assert.throws(() => generate(root, 'form', 'demo', { dryRun: true }), { code: 'EEXIST' })
	assert.equal(readFileSync(routes + '.kunleap.tmp', 'utf8'), 'lock')
})

test('invalid titles, paths, overlapping roots and ambiguous declarations never write files', context => {
	const { root, routes, entries } = project(context)
	for (const name of ['../notes', 'notes/bad', '\\notes', 'CON', 'pages.task', '']) {
		assert.throws(() => generate(root, 'detail', 'demo', { subpackage: name }), /kebab-case/)
	}
	for (const title of ['', '  ', 'a\nb']) {
		assert.throws(() => generate(root, 'page', 'demo', { title }), /title/)
	}
	assert.throws(() => generate(root, 'component', 'demo', { title: 'Test' }), /only/)
	assert.throws(() => generate(root, 'api', 'demo', { subpackage: 'notes' }), /only/)
	for (const bad of [
		{ pages: [home, { path: 'subpackages/notes/start' }] },
		{ subpackages: [], subPackages: [] },
		{ subPackages: [{ root: 'subpackages', pages: [] }] },
		{ subPackages: [{ root: 'subpackages/notes/admin', pages: [] }] },
		{ subPackages: [{ root: 'subpackages/NOTES', pages: [] }] },
		{ subPackages: [{ root: 'subpackages/notes', pages: [{ path: 'Demo' }] }] },
		{ subPackages: [{ root: 'subpackages/notes', pages: [{ path: '../escape' }] }] },
	]) {
		const before = JSON.stringify({ ...base, ...bad })
		writeFileSync(routes, before)
		assert.throws(() => generate(root, 'list', 'demo', { subpackage: 'notes' }))
		assert.equal(readFileSync(routes, 'utf8'), before)
		assert.deepEqual(entries(), ['pages.json'])
	}
})

test('dry run and generation refuse linked directories and cross-platform filename conflicts', context => {
	const { root, src, config } = project(context)
	const outside = join(root, 'outside')
	const groups = join(src, 'subpackages')
	mkdirSync(outside)
	mkdirSync(groups)
	symlinkSync(outside, join(groups, 'linked'), process.platform === 'win32' ? 'junction' : 'dir')
	mkdirSync(join(groups, 'notes'))
	writeFileSync(join(groups, 'notes/Review.vue'), 'user code')
	for (const dryRun of [true, false]) {
		assert.throws(() => generate(root, 'page', 'review', { subpackage: 'linked', dryRun }), /symlink/)
		assert.throws(() => generate(root, 'page', 'review', { subpackage: 'notes', dryRun }), {
			code: 'EEXIST',
		})
	}
	assert.deepEqual(readdirSync(outside), [])
	assert.deepEqual(readdirSync(join(groups, 'notes')), ['Review.vue'])
	assert.deepEqual(config(), base)
})

test('a failed route replacement rolls back its own source but keeps concurrent edits', context => {
	const { root, src, config, entries } = project(context)
	const page = join(src, 'subpackages/notes/entry.uvue')
	let edit = false
	const rename = context.mock.method(fs, 'renameSync', () => {
		assert.ok(existsSync(page), 'write the source before registering it')
		if (edit) writeFileSync(page, 'concurrent edit')
		throw new Error('route replacement denied')
	})
	syncBuiltinESMExports()
	try {
		const create = () => generate(root, 'page', 'entry', { subpackage: 'notes' })
		assert.throws(create, /replacement denied/)
		assert.deepEqual(entries(), ['pages.json'])
		edit = true
		assert.throws(create, /replacement denied/)
		assert.equal(readFileSync(page, 'utf8'), 'concurrent edit')
		assert.deepEqual(config(), base)
		assert.ok(!existsSync(join(src, 'pages.json.kunleap.tmp')))
	} finally {
		rename.mock.restore()
		syncBuiltinESMExports()
	}
})
