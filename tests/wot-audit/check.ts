import { strict as assert } from 'node:assert'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { fixes } from './pr-247.ts'

const root = fileURLToPath(new URL('../../', import.meta.url))
const cache = join(root, '.cache/wot-audit')
mkdirSync(cache, { recursive: true })
const run = mkdtempSync(join(cache, 'strict-'))
const pkg = 'node_modules/@wot-ui/x/'
const original = join(root, pkg)
const copy = join(run, pkg)
const files = readdirSync(original, { recursive: true, encoding: 'utf8' })
	.map(file => file.replaceAll('\\', '/'))
	.filter(file => file.endsWith('.ts') || file.endsWith('.vue'))
	.sort()
const components = files.filter(file => file.endsWith('.vue'))
const declarations = readFileSync(join(original, 'global.d.ts'), 'utf8')
const entries = Array.from(declarations.matchAll(/import\('\.\/([^']+\.vue)'\)/g), match => match[1]!)
assert.deepEqual(
	entries.sort(),
	components.filter(file => /^components\/(wd-[^/]+)\/\1\.vue$/.test(file)),
)
assert.equal(entries.length, 103)
assert.equal(components.length, 120)
assert.equal(files.length, 634)
assert.equal(JSON.parse(readFileSync(join(original, 'package.json'), 'utf8')).version, '2.6.0')
const probes = process.argv.slice(2)
const entryFor = (name: string) => 'components/' + name + '/' + name + '.vue'
for (const name of probes) assert(entries.includes(entryFor(name)), 'Unknown Wot component: ' + name)

// 只复制类型检查所需的源码和宿主声明。每次使用新目录，确保两个阶段读取同一套声明。
for (const file of [...files, 'package.json']) {
	mkdirSync(dirname(join(copy, file)), { recursive: true })
	copyFileSync(join(original, file), join(copy, file))
}
const host = ['env.d.ts', 'easycom-types.d.ts']
for (const file of host) copyFileSync(join(root, 'src', file), join(run, file))
// 全量检查用包内 global.d.ts 作为唯一 Wd* 来源。保留宿主对 uni 原生组件和事件的声明。
const native = 'native.d.ts'
const easycom = readFileSync(join(run, 'easycom-types.d.ts'), 'utf8')
// 属性的事件类型可能跨多行。按语法节点移除按需声明，保留所有原生组件声明。
const parsed = ts.createSourceFile('easycom-types.d.ts', easycom, ts.ScriptTarget.Latest, true)
const componentsToRemove: ts.PropertySignature[] = []
function findComponent(node: ts.Node): void {
	if (
		ts.isPropertySignature(node) &&
		ts.isInterfaceDeclaration(node.parent) &&
		node.parent.name.text === 'GlobalComponents' &&
		ts.isIdentifier(node.name) &&
		/^Wd[A-Z]/.test(node.name.text)
	) {
		componentsToRemove.push(node)
	}
	ts.forEachChild(node, findComponent)
}
findComponent(parsed)
assert(componentsToRemove.length > 0, 'Missing Wot component declarations')
let nativeSource = easycom
for (const item of componentsToRemove.reverse()) {
	nativeSource = nativeSource.slice(0, item.getStart(parsed)) + nativeSource.slice(item.end)
}
writeFileSync(join(run, native), nativeSource)
const fullHost = host.map(file => (file === 'easycom-types.d.ts' ? native : file))

function hash(source: string): string {
	return createHash('sha256').update(source).digest('hex')
}

function prepare(stage: 'before' | 'after'): void {
	for (const fix of fixes) {
		const path = join(copy, fix.file)
		const source = readFileSync(path, 'utf8')
		// 隔离副本必须从已合入 PR #247 的官方源码开始，再按顺序回退和恢复。
		assert.equal(hash(source), stage === 'before' ? fix.after : fix.before, fix.file)
		const result =
			stage === 'before' ? source.replace(fix.to, fix.from) : source.replace(fix.from, fix.to)
		assert.equal(hash(result), fix[stage], fix.file)
		writeFileSync(path, result)
	}
}

type Diagnostic = { path: string; line: number; column: number; code: string }
function check(
	label: string,
	inputs: string[],
	mode: 'full' | 'consumer' | 'ts' | 'minimal' = 'full',
): Diagnostic[] {
	const plain = mode === 'ts' || mode === 'minimal'
	const compiler = plain ? 'typescript/bin/tsc' : 'vue-tsc/bin/vue-tsc.js'
	const config = {
		extends: mode === 'minimal' ? undefined : '../../../tsconfig.app.json',
		compilerOptions:
			mode === 'minimal'
				? {
						target: 'ESNext',
						module: 'ESNext',
						moduleResolution: 'bundler',
						strict: true,
						noUncheckedIndexedAccess: true,
						erasableSyntaxOnly: true,
						skipLibCheck: false,
						types: [],
						noEmit: true,
					}
				: { skipLibCheck: false, types: mode === 'ts' ? ['@dcloudio/types'] : [] },
		include: [],
		files: [...(plain ? [] : mode === 'full' ? fullHost : host), ...inputs.map(file => pkg + file)],
	}
	const project = label + '.json'
	writeFileSync(join(run, project), JSON.stringify(config, null, 2))
	const result = spawnSync(
		process.execPath,
		[join(root, 'node_modules', compiler), '--noEmit', '--pretty', 'false', '-p', project],
		{ cwd: run, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
	)
	if (result.error) throw result.error
	const output = result.stdout + result.stderr
	writeFileSync(join(run, label + '.log'), output)
	const diagnostics: Diagnostic[] = []
	for (const line of output.split(/\r?\n/)) {
		if (!line.includes('error TS')) continue
		const match = /^node_modules\/@wot-ui\/x\/(.+?)\((\d+),(\d+)\): error (TS\d+):/.exec(line)
		assert(match, 'Unexpected diagnostic outside isolated package: ' + line)
		diagnostics.push({
			path: match[1]!,
			line: Number(match[2]),
			column: Number(match[3]),
			code: match[4]!,
		})
	}
	assert.equal(result.status, diagnostics.length > 0 ? 2 : 0, label + ' failed. See ' + run)
	writeFileSync(join(run, label + '.diagnostics.json'), JSON.stringify(diagnostics, null, 2))
	const owners = new Set(
		diagnostics
			.map(d => d.path.split('/'))
			.filter(parts => parts[0] === 'components')
			.map(parts => parts[1]),
	)
	process.stdout.write(
		label +
			' exit=' +
			result.status +
			' diagnostics=' +
			diagnostics.length +
			' componentDirs=' +
			owners.size +
			'\n',
	)
	return diagnostics
}

process.stdout.write('Node ' + process.version + ' · ' + run + '\n')
process.stdout.write('Wot UI X 2.6.0 · before 为隔离副本临时回退 PR #247，after 为官方发布内容\n')
prepare('before')
const before = check('before', files)
prepare('after')
const after = check('after', files)
assert.deepEqual(
	before.filter(d => fixes.some(fix => fix.file === d.path)).map(d => d.path).sort(),
	fixes.map(fix => fix.file).sort(),
	'Expected exactly one diagnostic per reverted PR #247 file',
)
const unchanged = before.filter(d => !fixes.some(fix => fix.file === d.path))
assert.deepEqual(after, unchanged, 'PR #247 changed diagnostics beyond the three expected files')

// 仅用 tsc 单独检查在 .ts 源文件中定位到的诊断。保留官方 uni 类型，不加载本项目的模板声明。
const scripts = after.filter(d => d.path.endsWith('.ts') && !d.path.endsWith('.d.ts'))
const pure = check('ts-only', Array.from(new Set(scripts.map(d => d.path))), 'ts')
const byLocation = (items: Diagnostic[]) => items.map(item => JSON.stringify(item)).sort()
assert.deepEqual(byLocation(pure), byLocation(scripts), 'TypeScript diagnostics differ from vue-tsc')
const minimal = [
	'components/wd-picker-view/selection.ts',
	'components/wd-text/format-text.ts',
	'components/wd-calendar-view/calendar-window.ts',
	'components/wd-rich-text/limits.ts',
]
const isolated = check('minimal', minimal, 'minimal')
assert.deepEqual(byLocation(isolated), byLocation(pure.filter(d => minimal.includes(d.path))))
if (probes.length > 0) {
	assert.deepEqual(check('host-only', [], 'consumer'), [], 'The consumer baseline must be clean')
	for (const name of probes) check(name, [entryFor(name)], 'consumer')
}
process.exitCode = after.length > 0 ? 2 : 0
