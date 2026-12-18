import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
	copyFileSync,
	linkSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	renameSync,
	rmSync,
	statSync,
	symlinkSync,
	utimesSync,
	writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { fixes } from '../../scripts/apply-wot-fix.ts'

// 独立核对 npm 2.5.1 原始内容及维护者 PR #247 中的 Git blob ID。
const original = [
	'747e1b83c99572522e4c91ddcb9ec660d4d13183',
	'31b003a802f5cac3ca717a2034377be8b4b0694b',
	'012e0155509605b372e1f590fe1075ada4c6d04c',
]
const upstream = [
	'11f03d41b56731642b3394da32624167a121b24a',
	'3bab4c149afd868c096c15733fbd8c8927ba8129',
	'225001d0d93a8d18449fe86bacfda78b81e44ee6',
]

function blob(path: string): string {
	const data = readFileSync(path)
	return createHash('sha1')
		.update('blob ' + data.length + '\0')
		.update(data)
		.digest('hex')
}

function project(context: TestContext) {
	const prefix = join(tmpdir(), 'kunleap-wot-')
	const root = mkdtempSync(prefix)
	context.after(() => {
		assert.ok(root.startsWith(prefix))
		rmSync(root, { recursive: true })
	})
	const script = join(root, 'scripts/apply-wot-fix.ts')
	mkdirSync(dirname(script))
	copyFileSync(new URL('../../scripts/apply-wot-fix.ts', import.meta.url), script)
	const manifest = join(root, 'package.json')
	writeFileSync(manifest, JSON.stringify({ type: 'module', dependencies: { '@wot-ui/x': '2.5.1' } }))
	const directory = join(root, 'node_modules/@wot-ui/x')
	const installed = new URL('../../node_modules/@wot-ui/x/', import.meta.url)
	for (const fix of fixes) {
		const target = join(directory, fix.file)
		mkdirSync(dirname(target), { recursive: true })
		// npm ci 执行 postinstall 后，实物通常已是修正版本。只在临时工程还原发布包。
		const data = readFileSync(new URL(fix.file, installed), 'utf8')
		writeFileSync(target, data.replace(fix.to, fix.from))
	}
	const hashes = () => fixes.map(fix => blob(join(directory, fix.file)))
	assert.deepEqual(hashes(), original)
	const pkg = join(directory, 'package.json')
	copyFileSync(new URL('package.json', installed), pkg)
	const run = (...args: string[]) =>
		spawnSync(process.execPath, [...args, script], { cwd: root, encoding: 'utf8', windowsHide: true })
	return { root, directory, manifest, pkg, run, hashes, script }
}

test('postinstall reproduces the three upstream blobs offline and leaves verified files untouched on rerun', context => {
	const { directory, run, hashes } = project(context)
	const extra = join(directory, 'extra.ts')
	writeFileSync(extra, 'user file')
	const files = () => readdirSync(directory, { recursive: true }).sort()
	const before = files()
	const first = run()
	assert.equal(first.status, 0, first.stderr)
	assert.deepEqual(hashes(), upstream)
	const paths = fixes.map(fix => join(directory, fix.file))
	for (const file of paths) utimesSync(file, 1, 1)
	const times = () => paths.map(file => statSync(file).mtimeMs)
	const prior = times()
	const second = run()
	assert.equal(second.status, 0, second.stderr)
	assert.deepEqual(times(), prior)
	assert.deepEqual(hashes(), upstream)
	assert.deepEqual(files(), before)
	assert.equal(readFileSync(extra, 'utf8'), 'user file')
})

test('an unexpected last source aborts before any replacement, and mixed verified states are repairable', context => {
	const { directory, run, hashes } = project(context)
	const last = join(directory, 'styles/theme.ts')
	const initial = readFileSync(last)
	writeFileSync(last, Buffer.concat([initial, Buffer.from('// changed')]))
	const changed = hashes()
	assert.equal(run().status, 1)
	assert.deepEqual(hashes(), changed)
	writeFileSync(last, initial)
	assert.equal(run().status, 0)
	writeFileSync(last, initial)
	assert.deepEqual(hashes(), [upstream[0], upstream[1], original[2]])
	const resumed = run()
	assert.equal(resumed.status, 0, resumed.stderr)
	assert.deepEqual(hashes(), upstream)
})

test('only the pinned and installed @wot-ui/x@2.5.1 may be patched', context => {
	const { manifest, pkg, run, hashes } = project(context)
	const initial = readFileSync(pkg)
	for (const metadata of [
		{ name: '@wot-ui/x', version: '2.5.2' },
		{ name: 'other', version: '2.5.1' },
	]) {
		writeFileSync(pkg, JSON.stringify(metadata))
		assert.equal(run().status, 1)
		assert.deepEqual(hashes(), original)
	}
	writeFileSync(pkg, initial)
	writeFileSync(manifest, JSON.stringify({ type: 'module', dependencies: { '@wot-ui/x': '^2.5.1' } }))
	assert.equal(run().status, 1)
	assert.deepEqual(hashes(), original)
})

test('unexpected patch output fails preflight and a failed rename leaves no temporary file', context => {
	const { root, directory, script, run, hashes } = project(context)
	const source = readFileSync(script, 'utf8')
	writeFileSync(script, source.replace('if (child) visit(child)', 'if (child != null) visit(child)'))
	const changed = run()
	assert.equal(changed.status, 1)
	assert.match(changed.stderr, /patch mismatch/)
	assert.deepEqual(hashes(), original)
	writeFileSync(script, source)
	// 只在临时子进程中模拟安装时目录拒绝替换。
	writeFileSync(
		join(root, 'fail.mjs'),
		[
			"import fs from 'node:fs'",
			"import { syncBuiltinESMExports } from 'node:module'",
			"fs.renameSync = () => { throw new Error('replacement denied') }",
			'syncBuiltinESMExports()',
		].join('\n'),
	)
	const before = readdirSync(directory, { recursive: true }).sort()
	const interrupted = run('--import=./fail.mjs')
	assert.equal(interrupted.status, 1)
	assert.match(interrupted.stderr, /replacement denied/)
	assert.deepEqual(hashes(), original)
	assert.deepEqual(readdirSync(directory, { recursive: true }).sort(), before)
})

test('linked folders and hard-linked targets are rejected even when their bytes match', context => {
	const { root, directory, run, hashes } = project(context)
	const styles = join(directory, 'styles')
	const outside = join(root, 'outside')
	renameSync(styles, outside)
	symlinkSync(outside, styles, process.platform === 'win32' ? 'junction' : 'dir')
	assert.equal(run().status, 1)
	assert.deepEqual(hashes(), original)
	rmSync(styles)
	renameSync(outside, styles)
	linkSync(join(styles, 'theme.ts'), join(root, 'shared.ts'))
	assert.equal(run().status, 1)
	assert.deepEqual(hashes(), original)
})
