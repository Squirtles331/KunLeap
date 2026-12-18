import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { generateApi } from '../../scripts/api-generate.ts'
import { routeErrors } from '../../scripts/doctor.ts'
import { readEndpoint } from '../../scripts/endpoints.ts'
import { findings } from '../../scripts/security.ts'
import { clearDiagnostics, exportDiagnostics, readDiagnostics, recordEvent, setErrorReporter, setLogLevel } from '../../src/config/diagnostics.ts'

test('production rejects insecure endpoints, credentials and accidental test mode', () => {
  assert.equal(readEndpoint('https://example.org/v1/', true), 'https://example.org/v1')
  assert.equal(readEndpoint('http://127.0.0.1:5192', true, true), 'http://127.0.0.1:5192')
  const credentialUrl = new URL('https://example.org')
  credentialUrl.username = 'test-user'
  credentialUrl.password = 'sample'
  assert.deepEqual(findings(credentialUrl.href), ['credential'])
  for (const input of ['http://example.org', credentialUrl.href, 'https://127.0.0.1', 'https://localhost.', 'https://127.0.0.2', 'https://[::ffff:127.0.0.1]',
    'https://example.org?secret', 'https://example.org#frag', 'file:///tmp']) {
    assert.throws(() => readEndpoint(input, true), error => error instanceof Error && !error.message.includes(input))
  }
  assert.throws(() => readEndpoint('https://example.org', true, true))
})
test('doctor catches duplicate routes, missing subpackages and tab assets', () => {
  const errors = routeErrors({
    pages: [{ path: 'pages/home' }, { path: 'pages/home' }],
    subPackages: [{ root: 'feature', pages: [{ path: 'detail' }] }],
    tabBar: { list: [{ pagePath: 'feature/detail', iconPath: 'static/missing.png' }] },
  }, path => path === 'src/pages/home.uvue')
  assert.equal(errors.length, 4)
})
test('bounded diagnostics reject raw data, isolate failing reporters and support clearing', () => {
  clearDiagnostics()
  setLogLevel('warn')
  recordEvent('network', 'info', 200)
  recordEvent('raw-data', 'warn', 200)
  assert.equal(exportDiagnostics(), '')
  setErrorReporter(() => { throw new Error('private') })
  recordEvent('app', 'error', 999999)
  assert.doesNotMatch(exportDiagnostics(), /private|999999/)
  for (let i = 0; i < 100; i++) recordEvent('network', 'warn', i)
  assert.equal(readDiagnostics().length, 80)
  assert.match(readDiagnostics()[0] ?? '', /warn network 20$/)
  setErrorReporter(null)
  setLogLevel('info')
  clearDiagnostics()
})
test('security checks flag suspicious synthetic fields and internal addresses', () => {
  assert.deepEqual(findings('api_key = "' + 'x'.repeat(20) + '"'), ['credential'])
  assert.deepEqual(findings('https://' + '192.168.1.1'), ['private-host'])
  assert.deepEqual(findings('https://example.org'), [])
})
test('OpenAPI module executes typed path, optional query and JSON requests with an injected TEST client', async () => {
  const input: unknown = JSON.parse(readFileSync('tests/fixtures/openapi.json', 'utf8'))
  const source = generateApi(input)
  const js = stripTypeScriptTypes(source)
  type Note = { title: string }
  type Options = { url: string, method: string, data?: Note }
  const calls: Options[] = []
  const client = { request: async (options: Options) => { calls.push(options); return { data: { title: 'ok' } } } }
  type Api = {
    getNote: (service: typeof client, params: { id: string, version?: number }) => Promise<Note>
    saveNote: (service: typeof client, note: Note) => Promise<Note>
  }
  const api = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64')) as Api
  assert.equal((await api.getNote(client, { id: 'A/B', version: 0 })).title, 'ok')
  await api.getNote(client, { id: 'A' })
  await api.saveNote(client, { title: 'new' })
  assert.deepEqual(calls, [{ url: '/notes/A%2FB?version=0', method: 'GET' }, { url: '/notes/A', method: 'GET' },
    { url: '/notes', method: 'POST', data: { title: 'new' } }])
})
test('Swagger accepts local models and refuses unsafe, unresolved or unsupported schemas', () => {
  const spec = (schema: unknown, operationId = 'listItems') => ({
    swagger: '2.0', paths: { '/items': { get: { operationId, responses: { 200: { schema } } } } },
    definitions: { Item: { type: 'object', properties: { name: { type: 'string' } } } },
  })
  assert.match(generateApi(spec({ type: 'array', items: { $ref: '#/definitions/Item' } })), /Promise<ListItemsResultItem\[\]>/)
  for (const schema of [{ $ref: 'https://example.org' }, { $ref: '#/definitions/Missing' }, { oneOf: [] }])
    assert.throws(() => generateApi(spec(schema)))
  assert.throws(() => generateApi(spec({ type: 'string' }, "unsafe')")))
})
