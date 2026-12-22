import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import test from 'node:test'
import { exportCleanProject, previewCleanProject } from '../../scripts/clean-demo.ts'

test('preview matches isolated clean project, npm lock excludes demo dependencies, source and existing targets stay intact', context => {
	const prefix = join(tmpdir(), 'kunleap-clean-')
	const root = mkdtempSync(prefix)
	context.after(() => {
		assert.ok(root.startsWith(prefix))
		rmSync(root, { recursive: true })
	})
	const target = join(root, 'project')
	const lock = new URL('../../package-lock.json', import.meta.url)
	const before = readFileSync(lock)
	const plan = previewCleanProject()
	assert.equal(existsSync(target), false)
	exportCleanProject(target)
	const files = readdirSync(target, { recursive: true, withFileTypes: true })
		.filter(entry => entry.isFile())
		.map(entry =>
			join(entry.parentPath, entry.name)
				.slice(target.length + 1)
				.split(sep)
				.join('/'),
		)
	assert.deepEqual(files.sort(), plan.files)
	assert.equal(readFileSync(join(target, '.npmrc'), 'utf8'), 'package-lock=true\nsave-exact=true\n')
	assert.ok(
		files.every(file => !/demo|fixtures|^src\/(?:static|subpackages|components)\/|^\.env$/.test(file)),
	)
	assert.deepEqual(
		files.filter(file => file.startsWith('src/pages/')),
		['src/pages/index/index.uvue'],
	)
	const pages: { pages: { path: string }[] } = JSON.parse(
		readFileSync(join(target, 'src/pages.json'), 'utf8'),
	)
	assert.deepEqual(pages.pages, [{ path: 'pages/index/index' }])
	const pkg: { dependencies: Record<string, string>; scripts: Record<string, string> } = JSON.parse(
		readFileSync(join(target, 'package.json'), 'utf8'),
	)
	assert.deepEqual(pkg.dependencies, plan.dependencies)
	assert.equal(pkg.scripts.postinstall, undefined)
	assert.equal(files.includes('scripts/apply-wot-fix.ts'), false)
	for (const path of ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'licenses/wot-ui-x/LICENSE']) {
		assert.ok(files.includes(path))
	}
	assert.equal(pkg.scripts.dev, 'node scripts/uni.ts dev h5')
	assert.equal(files.includes('scripts/mock.ts'), false)
	assert.ok(pkg.dependencies['@wot-ui/x'] && pkg.dependencies['@uni-helper/uni-network'])
	assert.ok(
		pkg.scripts.generate && pkg.scripts['api:generate'] && pkg.scripts['build:h5'] && !pkg.scripts.demo,
	)
	const cleanLock: { packages: Record<string, { version?: string; dependencies: Record<string, string> }> } = JSON.parse(
		readFileSync(join(target, 'package-lock.json'), 'utf8'),
	)
	assert.deepEqual(cleanLock.packages['']?.dependencies, pkg.dependencies)
	assert.equal(cleanLock.packages['node_modules/@wot-ui/x']?.version, pkg.dependencies['@wot-ui/x'])
	assert.equal(cleanLock.packages['node_modules/ws']?.version, '8.23.3')
	for (const key of [
		'@uni-helper/uni-use',
		'@uni-helper/uni-promises',
		'dayjs',
		'es-toolkit',
		'pinia',
		'vue-i18n',
	]) {
		assert.ok(!(key in pkg.dependencies))
		assert.ok(!cleanLock.packages['node_modules/' + key])
	}
	assert.deepEqual(readFileSync(lock), before)
	writeFileSync(join(target, 'README.md'), 'user-content')
	assert.throws(() => exportCleanProject(target), { code: 'EEXIST' })
	assert.equal(readFileSync(join(target, 'README.md'), 'utf8'), 'user-content')
})
