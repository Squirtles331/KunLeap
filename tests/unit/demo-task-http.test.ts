import assert from 'node:assert/strict'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { createDemoService } from '../fixtures/demo-task/server.ts'
import { readDemoFile, readDemoSession, readDemoTask, readTaskPage } from '../../src/api/demo-response.ts'
import type { DemoSession, TaskInput } from '../../src/types/demo-task.ts'

async function resultOf<T>(response: Response, read: (value: unknown) => T): Promise<T> {
  const body: unknown = await response.json()
  assert.ok(body !== null && typeof body === 'object' && 'ok' in body && body.ok === true && 'result' in body)
  return read(body.result)
}

async function startService(context: TestContext) {
  const service = createDemoService()
  const { server } = service
  await new Promise<void>((ok, fail) => {
    server.once('error', fail)
    server.listen(0, '127.0.0.1', ok)
  })
  context.after(() => new Promise<void>((resolve, reject) => {
    server.close(error => { if (error) reject(error); else resolve() })
    server.closeAllConnections()
  }))
  const address = server.address()
  assert.ok(address !== null && typeof address === 'object')
  const base = 'http://127.0.0.1:' + address.port + '/demo/v1'

  function json(path: string, input: TaskInput | { username: string; password: string } | { refreshToken: string }, token: string = '', method: string = 'POST'): Promise<Response> {
    const headers = new Headers({ 'content-type': 'application/json' })
    if (token) headers.set('authorization', 'Bearer ' + token)
    return fetch(base + path, { method, headers, body: JSON.stringify(input) })
  }
  function read(path: string, token: string, signal?: AbortSignal): Promise<Response> {
    return fetch(base + path, { headers: { authorization: 'Bearer ' + token }, signal })
  }
  async function login(username: string, password: string): Promise<DemoSession> {
    const response = await json('/session/login', { username, password })
    assert.equal(response.status, 200)
    return resultOf(response, readDemoSession)
  }
  function upload(token: string, filename: string, bytes: string | Uint8Array<ArrayBuffer>): Promise<Response> {
    const form = new FormData()
    form.set('file', new File([bytes], filename))
    return fetch(base + '/files', { method: 'POST', body: form, headers: { authorization: 'Bearer ' + token } })
  }
  return { service, base, json, read, login, upload }
}

test('TEST HTTP enforces session, task and file contracts', async context => {
  const { service, base, json, read, login, upload } = await startService(context)
  const draft: TaskInput = { title: '回归事项', description: '', status: 'done', priority: 'normal', dueDate: '' }
  const editor = await login('editor', 'demo-editor')
  const reader = await login('reader', 'demo-reader')
  assert.equal((await read('/session/me', 'invalid')).status, 401)
  assert.equal((await json('/tasks', draft, reader.accessToken)).status, 403)
  const pending = await json('/tasks', draft, editor.accessToken)
  assert.equal(pending.status, 201)
  const task = await resultOf(pending, readDemoTask)
  assert.equal((await json('/tasks/' + task.id, { ...draft, dueDate: '2026-02-31' }, editor.accessToken, 'PATCH')).status, 400)
  const page = await read('/tasks?keyword=' + encodeURIComponent(draft.title) + '&status=done', reader.accessToken)
  assert.equal((await resultOf(page, readTaskPage)).total, 1)

  for (const invalid of ['2026-02-31', 'bad', '2028-02-29&dueDate=2028-02-28']) {
    assert.equal((await read('/tasks?dueDate=' + invalid, reader.accessToken)).status, 400)
  }
  const scheduled = await json('/tasks', { ...draft, title: '跨年安排', dueDate: '2028-02-29' }, editor.accessToken)
  assert.equal(scheduled.status, 201)
  const agenda = await resultOf(await read('/tasks?dueDate=2028-02-29&keyword=' + encodeURIComponent('跨年') + '&pageSize=1', reader.accessToken), readTaskPage)
  assert.equal(agenda.total, 1)
  assert.equal(agenda.items[0]?.title, '跨年安排')
  assert.equal((await resultOf(await read('/tasks?pageSize=1', reader.accessToken), readTaskPage)).items[0]?.title, '跨年安排')

  const bytes = new Uint8Array(2 * 1024 * 1024)
  assert.equal((await upload(editor.accessToken, 'invalid..txt', 'bytes')).status, 400)
  assert.equal((await upload(editor.accessToken, 'too-large.txt', new Uint8Array(bytes.length + 1))).status, 413)
  assert.equal((await upload(reader.accessToken, 'readonly.txt', 'bytes')).status, 403)
  const receipt = await upload(editor.accessToken, 'at-limit.txt', bytes)
  assert.equal(receipt.status, 201)
  const file = await resultOf(receipt, readDemoFile)
  assert.equal(file.size, bytes.length)
  assert.equal((await read('/files/' + file.id, reader.accessToken)).status, 403)
  assert.equal((await (await read('/files/' + file.id, editor.accessToken)).arrayBuffer()).byteLength, bytes.length)

  for (let index = 1; index <= 23; index++) {
    const response = await json('/tasks', { ...draft, title: '分页回归 ' + index }, editor.accessToken)
    assert.equal(response.status, 201)
  }
  const firstPage = await resultOf(await read('/tasks?keyword=' + encodeURIComponent('分页回归') + '&page=1&pageSize=20', reader.accessToken), readTaskPage)
  const lastPage = await resultOf(await read('/tasks?keyword=' + encodeURIComponent('分页回归') + '&page=2&pageSize=20', reader.accessToken), readTaskPage)
  assert.equal(firstPage.items.length, 20)
  assert.equal(lastPage.items.length, 3)
  assert.equal(lastPage.total, 23)
  assert.equal(new Set([...firstPage.items, ...lastPage.items].map(item => item.id)).size, 23)
  assert.equal((await read('/tasks?page=0', reader.accessToken)).status, 400)

  service.state.readDelay = 200
  const cancelled = new AbortController()
  const waiting = read('/tasks', reader.accessToken)
  const aborted = fetch(base + '/tasks', { headers: { authorization: 'Bearer ' + reader.accessToken }, signal: cancelled.signal })
  const abortedCheck = assert.rejects(aborted, error => error instanceof Error && error.name === 'AbortError')
  cancelled.abort()
  await abortedCheck
  assert.equal((await waiting).status, 200)
  service.state.readDelay = 0

  service.expire()
  assert.equal((await read('/session/me', editor.accessToken)).status, 401)

  const rotated = await resultOf(await json('/session/refresh', { refreshToken: editor.refreshToken }), readDemoSession)
  assert.equal((await json('/session/refresh', { refreshToken: editor.refreshToken })).status, 401)
  assert.equal((await json('/session/logout', { refreshToken: editor.refreshToken })).status, 200)
  assert.equal((await read('/session/me', rotated.accessToken)).status, 401)

  const racing = await login('editor', 'demo-editor')
  service.state.refreshDelay = 200
  const refreshCount = service.counts.get('POST /session/refresh') ?? 0
  const lateRefresh = json('/session/refresh', { refreshToken: racing.refreshToken })
  for (let attempt = 0; attempt < 100 && (service.counts.get('POST /session/refresh') ?? 0) === refreshCount; attempt++) await delay(5)
  assert.equal(service.counts.get('POST /session/refresh'), refreshCount + 1)
  assert.equal((await json('/session/logout', { refreshToken: racing.refreshToken })).status, 200)
  assert.equal((await lateRefresh).status, 401, 'logout prevents an in-flight refresh from reviving a session')
})

test('logout interrupts a started download without revoking another session of the same account', async context => {
  const { service, login, read, json } = await startService(context)
  const leaving = await login('reader', 'demo-reader')
  const staying = await login('reader', 'demo-reader')
  service.state.fileDelay = 1000
  const response = await read('/files/sample', leaving.accessToken)
  assert.equal(response.status, 200)
  const stream = response.body?.getReader()
  assert.ok(stream)
  const first = await stream.read()
  assert.ok(!first.done && first.value.length > 0 && first.value.length < 128 * 1024)
  service.state.fileDelay = 0
  const logout = await json('/session/logout', { refreshToken: leaving.refreshToken })
  assert.equal(logout.status, 200)
  // 头部已发出，原响应必须中断，不能正常结束或在文件后面写入 JSON 错误。
  await assert.rejects(async () => {
    let part = await stream.read()
    while (!part.done) part = await stream.read()
  }, TypeError)
  assert.equal((await read('/files/sample', leaving.accessToken)).status, 401)
  const intact = await read('/files/sample', staying.accessToken)
  assert.deepEqual(Buffer.from(await intact.arrayBuffer()), Buffer.alloc(128 * 1024, 75))
})

test('cancelling a partial download closes the stream and allows the same session to retry', async context => {
  const { service, login, read } = await startService(context)
  const account = await login('reader', 'demo-reader')
  const controller = new AbortController()
  service.state.fileDelay = 1000
  const closed = new Promise<boolean>(resolve => {
    service.server.once('request', (_request, response) => {
      response.once('close', () => resolve(response.writableEnded))
    })
  })
  const response = await read('/files/sample', account.accessToken, controller.signal)
  assert.equal(response.status, 200)
  const interrupted = assert.rejects(response.arrayBuffer(), { name: 'AbortError' })
  controller.abort()
  await interrupted
  assert.equal(await closed, false)
  service.state.fileDelay = 0
  const retry = await read('/files/sample', account.accessToken)
  assert.deepEqual(Buffer.from(await retry.arrayBuffer()), Buffer.alloc(128 * 1024, 75))
})
