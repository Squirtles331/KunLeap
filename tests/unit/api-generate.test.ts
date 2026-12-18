import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { test } from 'node:test'
import { generateApi } from '../../scripts/api-generate.ts'

type Request = { method: string; url: string; data?: unknown }
type Client = { request: (options: Request) => Promise<{ data: unknown }> }
type Operation = (client: Client, ...args: unknown[]) => Promise<unknown>

// 执行实际生成的模块，不向根工程写入文件。仅替换注入的网络客户端。
async function operation(doc: unknown, name: string): Promise<Operation> {
  const source = generateApi(doc)
  assert.doesNotMatch(source, /\bany\b/)
  const js = stripTypeScriptTypes(source)
  const api = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64')) as Record<string, Operation>
  const run = api[name]
  assert.ok(run)
  return run
}

test('pagination validates query parameters before I/O and checks each returned status', async () => {
  const fixture: unknown = JSON.parse(readFileSync(new URL('../fixtures/openapi-pagination.json', import.meta.url), 'utf8'))
  const list = await operation(fixture, 'listNotes')
  const calls: Request[] = []
  const empty = { items: [], total: 0 }
  const client: Client = { request: async options => {
    calls.push(options)
    return { data: empty }
  } }
  const params = { page: 1, pageSize: 20, status: 'open' }
  assert.deepEqual(await list(client, params), empty)
  await list(client, { page: 2, pageSize: 100 })
  const inherited: object = Object.create({ status: 'unexpected' })
  await list(client, Object.assign(inherited, { page: 3, pageSize: 1 }))
  assert.deepEqual(calls, [
    { method: 'GET', url: '/notes?page=1&pageSize=20&status=open' },
    { method: 'GET', url: '/notes?page=2&pageSize=100' },
    { method: 'GET', url: '/notes?page=3&pageSize=1' },
  ])
  for (const invalid of [
    {}, { page: 1 }, { ...params, page: 0 }, { ...params, page: 1.5 }, { ...params, page: '1' },
    { ...params, pageSize: 101 }, { ...params, pageSize: 0 }, { ...params, status: null },
    { ...params, status: 'private-value' },
  ]) {
    await assert.rejects(list(client, invalid), /^Error: Invalid request at listNotes\.params\.\w+$/)
  }
  assert.equal(calls.length, 3)
  const read = (data: unknown) => list({ request: async () => ({ data }) }, params)
  const note = { title: 'Weekly notes', status: 'closed' }
  const valid = { items: [note], total: 1 }
  assert.deepEqual(await read(valid), valid)
  await assert.rejects(read({ ...valid, total: -1 }), /Invalid response at listNotes\.total/)
  await assert.rejects(read({ items: [note, { ...note, status: 'private-value' }], total: 2 }),
    /^Error: Invalid response at listNotes\.items\[\]\.status$/)
})

test('Swagger validates enum and inclusive bounds in path, query, array body and scalar result', async () => {
  const tag = 'a/b "quoted" & \'value\'\n'
  const update = await operation({
    swagger: '2.0',
    paths: { '/scores/{tag}': { put: {
      operationId: 'update',
      parameters: [
        { in: 'path', name: 'tag', required: true, type: 'string', enum: [tag] },
        { in: 'query', name: 'dry', type: 'boolean', enum: [false] },
        { in: 'body', name: 'scores', schema: {
          type: 'array', items: {
            type: 'object', required: ['score'], additionalProperties: false,
            properties: { score: { type: 'number', minimum: -0.5, maximum: 0.5, enum: [-0.5, 0, 0.5] } },
          },
        } },
      ],
      responses: { 200: { schema: { type: 'integer', enum: [0, 1] } } },
    } } },
  }, 'update')
  const calls: Request[] = []
  const client: Client = { request: async options => {
    calls.push(options)
    return { data: 0 }
  } }
  const params = { tag, dry: false }
  const body = [{ score: -0.5 }, { score: 0 }, { score: 0.5 }]
  assert.equal(await update(client, params, body), 0)
  assert.deepEqual(calls, [{ method: 'PUT', url: '/scores/' + encodeURIComponent(tag) + '?dry=false', data: body }])
  await assert.rejects(update(client, { tag: 'other' }, body), /update\.params\.tag/)
  await assert.rejects(update(client, { tag, dry: true }, body), /update\.params\.dry/)
  for (const score of [0.2, 1, -1, '0', Infinity, Number.NaN]) {
    await assert.rejects(update(client, params, [...body, { score }]), /update\.body\[\]\.score/)
  }
  assert.equal(calls.length, 1)
  await assert.rejects(update({ request: async () => ({ data: 2 }) }, params, body), /Invalid response at update/)
})

test('generation rejects incompatible enum, unsupported bounds and constraints beside references', () => {
  const spec = (schema: object) => ({
    openapi: '3.1.0',
    paths: { '/items': { get: {
      operationId: 'list',
      responses: { 200: { content: { 'application/json': { schema } } } },
    } } },
    components: { schemas: { Count: { type: 'integer' } } },
  })
  for (const schema of [
    { type: 'string', enum: [] }, { type: 'string', enum: ['x', 'x'] }, { type: 'string', enum: 'open' },
    { type: 'string', enum: ['x', null] }, { type: 'boolean', enum: [0] }, { type: 'integer', enum: [0.5] },
    { type: 'integer', enum: [Number.MAX_SAFE_INTEGER + 1] }, { type: 'number', enum: [Number.NaN] },
    { type: 'number', minimum: 0, enum: [-1, 1] }, { type: 'array', items: { type: 'number' }, enum: [[1]] },
    { type: 'string', minimum: 1 }, { type: 'integer', minimum: 0.1, maximum: 0.9 },
    { type: 'number', minimum: 1, maximum: 0 }, { type: 'number', maximum: Infinity },
    { type: 'integer', minimum: '0' }, { type: 'number', maximum: null },
    { type: 'integer', exclusiveMinimum: 0 }, { type: 'number', exclusiveMaximum: false },
    { $ref: '#/components/schemas/Count', minimum: 0 }, { $ref: '#/components/schemas/Count', enum: [1] },
  ]) {
    assert.throws(() => generateApi(spec(schema)), /enum|array|numeric|bounds/i)
  }
})
