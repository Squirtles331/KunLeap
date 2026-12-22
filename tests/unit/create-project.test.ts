import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import type { TestContext } from 'node:test'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createProject } from '../../scripts/create-project.ts'

const cli = fileURLToPath(new URL('../../scripts/create-project.ts', import.meta.url))

function sandbox(context: TestContext): string {
	const prefix = join(realpathSync(tmpdir()), 'kunleap-create-')
	const root = mkdtempSync(prefix)
	context.after(() => {
		assert.ok(realpathSync(root).startsWith(prefix))
		rmSync(root, { recursive: true })
	})
	return root
}

test('CLI defaults to standard, previews without writing and explains the next commands', context => {
	const cwd = sandbox(context)
	const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' })
	const preview = run('my app', '--dry-run')
	assert.equal(preview.status, 0, preview.stderr)
	const plan: { template: string; directory: string; files: string[] } = JSON.parse(preview.stdout)
	assert.equal(plan.template, 'standard')
	assert.equal(plan.directory, join(cwd, 'my app'))
	assert.ok(plan.files.includes('src/pages/tasks/tasks.uvue'))
	assert.deepEqual(readdirSync(cwd), [])
	const result = run('my app')
	assert.equal(result.status, 0, result.stderr)
	assert.match(result.stdout, /npm ci[\s\S]*npm run dev/)
	assert.deepEqual(readdirSync(cwd), ['my app'])
	const read = (file: string) => readFileSync(join(cwd, 'my app', file), 'utf8')
	assert.match(read('manifest.config.ts'), /"name": "鲲鹏"/)
	assert.match(read('.env.example'), /^KUNLEAP_APP_NAME=鲲鹏$/m)
	assert.equal(JSON.parse(read('src/pages.json')).globalStyle.navigationBarTitleText, '鲲鹏')
	const again = run('my app')
	assert.equal(again.status, 1)
	assert.match(again.stderr, /目标已存在/)
	assert.doesNotMatch(again.stderr, /at .*\.ts:/)
})

for (const template of ['clean', 'basic', 'standard', 'enterprise']) {
	test(`create ${template} keeps its own file list, display settings and scripts`, context => {
		const target = join(sandbox(context), '星程')
		const args = [target, '--template', template, '--name', '星程 2.0']
		const plan = createProject([...args, '--dry-run'])
		assert.equal(existsSync(target), false)
		const result = createProject(args)
		assert.deepEqual(plan.files, result.files)
		const files = readdirSync(target, { recursive: true, withFileTypes: true })
			.filter(entry => entry.isFile())
			.map(entry =>
				join(entry.parentPath, entry.name)
					.slice(target.length + 1)
					.split(sep)
					.join('/'),
			)
		assert.deepEqual(files.sort(), result.files)
		const read = (file: string) => readFileSync(join(target, file), 'utf8')
		const manifest = read('manifest.config.ts')
		assert.match(manifest, /"name": "星程 2\.0"/)
		assert.match(manifest, /"vapor": true/)
		assert.ok(!files.includes('src/manifest.json'))
		assert.ok(!files.includes('.env'))
		assert.match(read('.env.example'), /^KUNLEAP_APP_NAME=星程 2\.0$/m)
		if (template === 'enterprise') {
			assert.match(read('.env.development.example'), /^KUNLEAP_APP_NAME=星程 2\.0 开发$/m)
			assert.match(read('.env.test.example'), /^KUNLEAP_APP_NAME=星程 2\.0 测试$/m)
			assert.match(read('.env.production.example'), /^KUNLEAP_APP_NAME=星程 2\.0$/m)
		}
		const routes: { globalStyle: { navigationBarTitleText: string } } = JSON.parse(read('src/pages.json'))
		assert.equal(routes.globalStyle.navigationBarTitleText, '星程 2.0')
		const pkg: { name: string; scripts: Record<string, string> } = JSON.parse(read('package.json'))
		const lock: { name: string } = JSON.parse(read('package-lock.json'))
		assert.equal(pkg.name, lock.name)
		assert.ok(pkg.scripts.doctor && pkg.scripts.routes && !pkg.scripts.create)
		assert.ok(files.includes('.vscode/kunleap.code-snippets'))
		assert.ok(files.includes('.vscode/settings.json'))
		assert.ok(files.includes('src/config/route-list.ts'))
		for (const script of ['doctor', 'h5-options', 'routes'])
			assert.ok(files.includes('scripts/' + script + '.ts'))
		const check = spawnSync(process.execPath, ['scripts/routes.ts', '--check'], {
			cwd: target,
			encoding: 'utf8',
		})
		assert.equal(check.status, 0, check.stderr)
		const business = template === 'standard' || template === 'enterprise'
		assert.equal(files.includes('src/components/DevRouteExplorer.uvue'), business)
		assert.equal(files.includes('src/pages/demo-session/demo-session.uvue'), template === 'enterprise')
		assert.equal(files.includes('src/pages/about/about.uvue'), template !== 'clean')
		assert.equal(pkg.scripts.dev, business ? 'node scripts/demo.ts --auto' : 'node scripts/uni.ts dev h5')
	})
}

test('ambiguous options, unsupported templates and unsafe names fail before creation', context => {
	const cwd = sandbox(context)
	const target = join(cwd, 'app')
	for (const args of [
		[],
		[target, 'another'],
		[target, '--force'],
		[target, '--template'],
		[target, '--template', 'basic', '--template', 'standard'],
		[target, '--template', '../enterprise'],
		[target, '--template', '__proto__'],
		[target, '--dry-run', '--dry-run'],
		[target, '--name'],
		[target, '--name', '  '],
		[target, '--name', 'abc\nKUNLEAP_APP_NAME=bad'],
		[target, '--name', 'abc$SECRET'],
		[target, '--name', 'x'.repeat(65)],
	]) {
		assert.throws(() => createProject(args))
	}
	assert.deepEqual(readdirSync(cwd), [])
})

test('creation rejects existing paths, reserved names, traversal and linked parents', context => {
	const cwd = sandbox(context)
	const folder = join(cwd, 'folder')
	const linked = join(cwd, 'alias')
	const userFile = join(cwd, 'notes')
	mkdirSync(folder)
	symlinkSync(folder, linked, process.platform === 'win32' ? 'junction' : 'dir')
	writeFileSync(userFile, 'keep')
	for (const target of [
		folder,
		userFile,
		join(linked, 'app'),
		join(cwd, 'missing', 'app'),
		join(cwd, 'CON.txt'),
		join(cwd, 'unsafe.'),
		join(cwd, 'app:stream'),
		join(cwd, '.git'),
		folder + sep + '..' + sep + 'app',
	]) {
		assert.throws(() => createProject([target]))
		assert.throws(() => createProject([target, '--dry-run']))
	}
	assert.equal(readFileSync(userFile, 'utf8'), 'keep')
	assert.deepEqual(readdirSync(folder), [])
	assert.deepEqual(readdirSync(cwd).sort(), ['alias', 'folder', 'notes'])
})
