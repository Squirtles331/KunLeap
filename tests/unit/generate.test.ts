import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { generateApi } from '../../scripts/api-generate.ts'
import { generate, writeSource } from '../../scripts/generate.ts'

function fixture(context: TestContext): string {
	const prefix = join(tmpdir(), 'kunleap-gen-')
	const root = mkdtempSync(prefix)
	context.after(() => {
		assert.ok(root.startsWith(prefix))
		rmSync(root, { recursive: true })
	})
	mkdirSync(join(root, 'src'))
	writeFileSync(
		join(root, 'src/pages.json'),
		JSON.stringify({
			pages: [{ path: 'pages/index/index' }],
			tabBar: { list: [{ pagePath: 'pages/index/index' }] },
			subPackages: [{ root: 'subpackages/notes', pages: [{ path: 'detail' }] }],
		}),
	)
	return root
}

test('page, list, form and detail generate unique registered UVue pages without losing existing config', context => {
	const root = fixture(context)
	const path = join(root, 'src/pages.json')
	const kinds = ['page', 'list', 'form', 'detail']
	for (const kind of kinds) {
		generate(root, kind, 'note-' + kind)
		const source = readFileSync(join(root, 'src/pages/note-' + kind + '/note-' + kind + '.uvue'), 'utf8')
		assert.match(source, /<script setup lang="ts">/)
		assert.match(source, /<wd-/)
		assert.match(source, /#ifdef APP/)
		assert.match(source, /<scroll-view/)
		assert.doesNotMatch(source, /(?:scoped|: any|: unknown|demo-session)/)
	}
	const config: { pages: { path: string }[]; tabBar: object; subPackages: object[] } = JSON.parse(
		readFileSync(path, 'utf8'),
	)
	assert.deepEqual(
		config.pages.map(item => item.path),
		['pages/index/index', ...kinds.map(kind => 'pages/note-' + kind + '/note-' + kind)],
	)
	assert.deepEqual(config.tabBar, { list: [{ pagePath: 'pages/index/index' }] })
	assert.deepEqual(config.subPackages, [{ root: 'subpackages/notes', pages: [{ path: 'detail' }] }])
})

test('module and component names follow project conventions and cannot overwrite existing files', context => {
	const root = fixture(context)
	const routes = readFileSync(join(root, 'src/pages.json'))
	for (const [kind, path] of Object.entries({
		component: 'components/global/KlNoteCard.uvue',
		composable: 'composables/useNoteCard.ts',
		store: 'stores/note-card.ts',
		api: 'api/note-card.ts',
	})) {
		generate(root, kind, 'note-card')
		const destination = join(root, 'src', path)
		if (kind === 'api') assert.match(readFileSync(destination, 'utf8'), /createService/)
		writeFileSync(destination, 'user-code')
		assert.throws(() => generate(root, kind, 'note-card'), { code: 'EEXIST' })
		assert.equal(readFileSync(destination, 'utf8'), 'user-code')
	}
	assert.deepEqual(readFileSync(join(root, 'src/pages.json')), routes)
})

test('refuse unsafe names, duplicate routes, collisions, malformed JSON and concurrent generator locks', context => {
	const root = fixture(context)
	const path = join(root, 'src/pages.json')
	const original = readFileSync(path)
	for (const name of [
		'../x',
		'/root',
		'a/b',
		'x:y',
		'a\\b',
		'CON',
		'aux',
		'nul',
		'com9',
		'a--b',
		'',
		'a'.repeat(65),
	]) {
		assert.throws(() => generate(root, 'page', name), /kebab-case/)
	}
	assert.throws(() => writeSource(root, '../api/note.ts', 'bad'), /Invalid source path/)
	assert.throws(() => generate(root, 'page', 'index'), /already registered/)
	assert.equal(existsSync(join(root, 'src/pages/index/index.uvue')), false)
	writeSource(root, 'pages/note/note.uvue', 'user-code')
	assert.throws(() => generate(root, 'list', 'note'), { code: 'EEXIST' })
	assert.equal(readFileSync(join(root, 'src/pages/note/note.uvue'), 'utf8'), 'user-code\n')
	assert.deepEqual(readFileSync(path), original)
	writeFileSync(path, '{')
	assert.throws(() => generate(root, 'page', 'alert'), SyntaxError)
	assert.equal(existsSync(join(root, 'src/pages/alert/alert.uvue')), false)
	assert.equal(readFileSync(path, 'utf8'), '{')
	writeFileSync(path + '.kunleap.tmp', 'held')
	assert.throws(() => generate(root, 'page', 'alert'), { code: 'EEXIST' })
	assert.equal(readFileSync(path + '.kunleap.tmp', 'utf8'), 'held')
})

test('refuse writes through a symlink or Windows junction', context => {
	const root = fixture(context)
	const escaped = join(root, 'outside-src')
	mkdirSync(escaped)
	symlinkSync(escaped, join(root, 'src/api'), process.platform === 'win32' ? 'junction' : 'dir')
	assert.throws(() => generate(root, 'api', 'note'), /symlink/)
	assert.equal(existsSync(join(escaped, 'note.ts')), false)
})

test('avoid creating a main page inside an existing subpackage root', context => {
	const root = fixture(context)
	const path = join(root, 'src/pages.json')
	const before = JSON.stringify({
		pages: [{ path: 'pages/index/index' }],
		subPackages: [{ root: 'pages/blog/', pages: [{ path: 'detail' }] }],
	})
	writeFileSync(path, before)
	assert.throws(() => generate(root, 'page', 'blog'), /subpackage/)
	assert.equal(existsSync(join(root, 'src/pages/blog/blog.uvue')), false)
	assert.equal(readFileSync(path, 'utf8'), before)
})

type TestRequest = { method: string; url: string; data?: unknown }
type TestClient = { request: (options: TestRequest) => Promise<{ data?: unknown }> }
type TestOperation = (client: TestClient, ...input: object[]) => Promise<unknown>

// 执行生成的模块，只有上游客户端由测试替身提供。
async function generatedOperation(spec: unknown): Promise<TestOperation> {
	const source = generateApi(spec)
	assert.doesNotMatch(source, /\bany\b/)
	const js = stripTypeScriptTypes(source)
	const api = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64')) as {
		run: TestOperation
	}
	return api.run
}

function swagger(schema: unknown, operationId = 'run') {
	return {
		swagger: '2.0',
		paths: { '/items': { get: { operationId, responses: { 200: { schema } } } } },
		definitions: {
			Item: {
				type: 'object',
				required: ['count'],
				properties: { count: { type: 'integer' }, enabled: { type: 'boolean' } },
				additionalProperties: false,
			},
		},
	}
}

test('generated Swagger responses check each array entry, required fields and optional values', async () => {
	const run = await generatedOperation(swagger({
		type: 'array',
		items: { type: 'array', items: { $ref: '#/definitions/Item' } },
	}))
	const read = (data: unknown) => run({ request: async () => ({ data }) })
	const valid = [[], [{ count: 0 }, { count: -1, enabled: false }]]
	assert.deepEqual(await read(valid), valid)
	for (const invalid of [
		{}, [null], [[null]], [[[]]], [[{}]], [[Object.create({ count: 1 })]],
		[[{ count: 1 }], [{ count: 2 }, { count: 3.5 }]], [[{ count: '3' }]],
		[[{ count: 1, enabled: null }]], [[{ count: 1, enabled: 0 }]], [[{ count: 1, extra: true }]],
	]) {
		await assert.rejects(read(invalid), /Invalid response/)
	}
})

test('generated OpenAPI calls preserve routing, JSON input and upstream errors while checking nested results', async () => {
	const json = (schema: object) => ({ content: { 'application/json': { schema } } })
	const run = await generatedOperation({
		openapi: '3.1.0',
		paths: {
			'/notes/{id}': {
				patch: {
					operationId: 'run',
					parameters: [
						{ in: 'path', name: 'id', required: true, schema: { type: 'string' } },
						{ in: 'query', name: 'visible', schema: { type: 'boolean' } },
					],
					requestBody: json({ type: 'object', properties: { title: { type: 'string' } } }),
					responses: { 200: json({
						type: 'object',
						required: ['note'],
						properties: {
							note: { $ref: '#/components/schemas/Note' },
							related: { type: 'array', items: { $ref: '#/components/schemas/Note' } },
						},
					}) },
				},
			},
		},
		components: {
			schemas: { Note: {
				type: 'object',
				required: ['title'],
				properties: { title: { type: 'string' }, score: { type: 'number' } },
			} },
		},
	})
	const params = { id: 'a/b?#', visible: false }
	const input = { title: 'example' }
	const valid = { note: { title: '', score: 0.5 }, related: [input], extra: true }
	const calls: TestRequest[] = []
	const update = (data: unknown) => run({
		request: async options => {
			calls.push(options)
			return { data }
		},
	}, params, input)
	assert.deepEqual(await update(valid), valid)
	assert.deepEqual(calls.slice(), [{ method: 'PATCH', url: '/notes/a%2Fb%3F%23?visible=false', data: input }])
	assert.deepEqual(await update({ note: input }), { note: input })
	for (const data of [
		null, [], {}, { note: null }, { note: {} }, { note: { title: false } },
		{ note: { title: '', score: Number.NaN } }, { note: { title: '', score: Infinity } },
		{ note: input, related: null }, { note: input, related: [input, {}] },
	]) {
		await assert.rejects(update(data), /response/)
	}
	const failure = new Error('Upstream unavailable')
	const before = calls.length
	await assert.rejects(run({
		request: async options => {
			calls.push(options)
			throw failure
		},
	}, params, input), error => error === failure)
	assert.equal(calls.length, before + 1)
})

test('generated scalar responses accept zero, false and empty strings without coercion', async () => {
	for (const [type, valid, invalid] of [
		['string', '', 0], ['boolean', false, 'false'], ['integer', 0, 0.5], ['number', -0.25, Infinity],
	]) {
		const run = await generatedOperation(swagger({ type }))
		assert.equal(await run({ request: async () => ({ data: valid }) }), valid)
		await assert.rejects(run({ request: async () => ({ data: invalid }) }), /Invalid response/)
		await assert.rejects(run({ request: async () => ({}) }), /Missing response data/)
	}
})

test('API generation refuses undeclared required fields and operation names that hide validation globals', () => {
	assert.throws(() => generateApi(swagger({
		type: 'object', required: ['missing'], properties: { label: { type: 'string' } },
	})), /required/)
	for (const name of ['Array', 'Object', 'Number', 'UnInstance']) {
		assert.throws(() => generateApi(swagger({ type: 'string' }, name)))
	}
})
