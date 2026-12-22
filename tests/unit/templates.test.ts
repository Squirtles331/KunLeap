import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { exportTemplates } from '../../scripts/templates.ts'

type Page = { path: string }
type Pages = {
	pages: Page[]
	subPackages?: { root: string; pages: Page[] }[]
	tabBar?: { list: { pagePath: string; iconPath: string; selectedIconPath: string }[] }
}

test('fixed H5 templates are self-contained, reproducible and never overwrite a directory', context => {
	const temp = mkdtempSync(join(tmpdir(), 'kunleap-h5-'))
	context.after(() => {
		assert.equal(temp.startsWith(join(tmpdir(), 'kunleap-h5-')), true)
		rmSync(temp, { recursive: true })
	})
	const output = join(temp, 'first')
	const repeat = join(temp, 'second')
	exportTemplates(output)
	exportTemplates(repeat)
	assert.throws(() => exportTemplates(output), { code: 'EEXIST' })
	const hashes = readFileSync(join(output, 'SHA256SUMS'), 'utf8')
	assert.equal(hashes, readFileSync(join(repeat, 'SHA256SUMS'), 'utf8'))
	for (const row of hashes.trim().split('\n')) {
		const hash = row.slice(0, 64)
		const file = row.slice(66)
		assert.doesNotMatch(file, /(?:node_modules|^.*\/\.env(?:$|\.local$)|\.git\/|\.cache\/|^.*\/dist\/)/)
		if (file.includes('/src/') && (file.endsWith('.uvue') || file.endsWith('.ts'))) {
			const source = readFileSync(join(output, file), 'utf8')
			for (const [, ref] of source.matchAll(/(?:from\s+|url\()['"](\.\.?\/[^'"]+)['"]/g)) {
				assert.ok(ref)
				const path = resolve(output, dirname(file), ref)
				assert.ok(existsSync(path) || existsSync(path + '.ts'), file + ' -> ' + ref)
			}
		}
		assert.equal(
			createHash('sha256')
				.update(readFileSync(join(output, file)))
				.digest('hex'),
			hash,
		)
	}
	for (const name of ['basic', 'standard', 'enterprise']) {
		const root = join(output, name)
		const pkg: { license: string; scripts: { dev: string; postinstall?: string } } = JSON.parse(
			readFileSync(join(root, 'package.json'), 'utf8'),
		)
		assert.equal(pkg.license, 'MIT')
		assert.equal(pkg.scripts.postinstall, undefined)
		assert.equal(existsSync(join(root, 'scripts/apply-wot-fix.ts')), false)
		for (const path of ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'licenses/wot-ui-x/LICENSE']) {
			assert.deepEqual(readFileSync(join(root, path)), readFileSync(join(process.cwd(), path)))
		}
		assert.ok(!existsSync(join(root, 'src/static/logo.png')))
		assert.ok(existsSync(join(root, 'src/components/global.d.ts')))
		assert.ok(existsSync(join(root, 'src/components/global/KlBuildInfo.uvue')))
		assert.equal(
			pkg.scripts.dev,
			name === 'basic' ? 'node scripts/uni.ts dev h5' : 'node scripts/demo.ts --auto',
		)
		assert.equal(existsSync(join(root, 'tests/fixtures/demo-task/server.ts')), name !== 'basic')
		const config: Pages = JSON.parse(readFileSync(join(root, 'src/pages.json'), 'utf8'))
		const paths = config.pages.map(page => page.path)
		for (const group of config.subPackages ?? []) {
			paths.push(...group.pages.map(page => group.root + '/' + page.path))
		}
		assert.equal(paths.length, new Set(paths).size)
		for (const item of config.tabBar?.list ?? []) {
			assert.ok(paths.includes(item.pagePath))
			assert.ok(existsSync(join(root, 'src', item.iconPath)))
			assert.ok(existsSync(join(root, 'src', item.selectedIconPath)))
		}
		for (const path of paths) assert.ok(existsSync(join(root, 'src', path + '.uvue')), path)
		assert.equal(paths.includes('pages/tasks/tasks'), name !== 'basic')
		assert.equal(paths.includes('pages/demo-session/demo-session'), name === 'enterprise')
		assert.equal(existsSync(join(root, 'src/api/demo-files.ts')), name === 'enterprise')
		assert.equal(existsSync(join(root, 'src/stores/demo-session.ts')), name !== 'basic')
		assert.equal(existsSync(join(root, 'src/manifest.json')), false)
		assert.deepEqual(
			readFileSync(join(root, 'package-lock.json')),
			readFileSync(new URL('../../package-lock.json', import.meta.url)),
		)
	}
})
