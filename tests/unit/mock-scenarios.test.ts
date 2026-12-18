import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { readDemoSession, readTaskPage } from '../../src/api/demo-response.ts'
import type { DemoSession } from '../../src/types/demo-task.ts'
import { createDemoService } from '../fixtures/demo-task/server.ts'

async function result(response: Response): Promise<unknown> {
	assert.equal(response.status, 200)
	const body: unknown = await response.json()
	assert.ok(
		body !== null && typeof body === 'object' && 'ok' in body && body.ok === true && 'result' in body,
	)
	return body.result
}

async function failure(response: Response, status: number, kind: string): Promise<void> {
	assert.equal(response.status, status)
	const body: unknown = await response.json()
	assert.ok(
		body !== null && typeof body === 'object' && 'ok' in body && body.ok === false && 'error' in body,
	)
	assert.ok(body.error !== null && typeof body.error === 'object' && 'kind' in body.error)
	assert.equal(body.error.kind, kind)
}

async function start(context: TestContext) {
	const { server } = createDemoService()
	server.listen(0, '127.0.0.1')
	await once(server, 'listening')
	context.after(async () => {
		const closed = once(server, 'close')
		server.close()
		server.closeAllConnections()
		await closed
	})
	const address = server.address()
	assert.ok(address !== null && typeof address === 'object')
	const base = 'http://127.0.0.1:' + address.port + '/demo/v1'
	function post(path: string, input: object, token?: string): Promise<Response> {
		const headers = new Headers({ 'content-type': 'application/json' })
		if (token) headers.set('authorization', 'Bearer ' + token)
		return fetch(base + path, { method: 'POST', body: JSON.stringify(input), headers })
	}
	async function login(): Promise<DemoSession> {
		return readDemoSession(
			await result(await post('/session/login', { username: 'reader', password: 'demo-reader' })),
		)
	}
	function read(session: DemoSession, query = '', signal?: AbortSignal): Promise<Response> {
		return fetch(base + '/tasks' + query, {
			headers: { authorization: 'Bearer ' + session.accessToken },
			signal,
		})
	}
	return { base, server, post, login, read }
}

test('Mock list parameters require authentication, preserve validation and cannot grant write access', async context => {
	const { base, login, read, post } = await start(context)
	const reader = await login()
	for (const scenario of ['empty', 'unavailable', 'invalid', 'slow', 'expired', 'unknown']) {
		await failure(await fetch(base + '/tasks?mock=' + scenario), 401, 'UNAUTHENTICATED')
	}
	for (const query of [
		'?mock',
		'?mock=unknown',
		'?mock=empty&mock=empty',
		'?mock=expired&mock=slow',
		'?mock=empty&page=0',
	]) {
		await failure(await read(reader, query), 400, 'INVALID_INPUT')
	}
	await failure(await post('/tasks?mock=empty', {}, reader.accessToken), 403, 'FORBIDDEN')
	assert.equal(readTaskPage(await result(await read(reader))).total, 5)
})

test('fresh Mock data covers all task states, priorities and consistent statistics', async context => {
	const { base, login, read } = await start(context)
	const reader = await login()
	const page = readTaskPage(await result(await read(reader)))
	assert.deepEqual(new Set(page.items.map(task => task.priority)), new Set(['low', 'normal', 'high']))
	const stats = await fetch(base + '/tasks/stats', {
		headers: { authorization: 'Bearer ' + reader.accessToken },
	})
	assert.deepEqual(await result(stats), { pending: 2, in_progress: 1, done: 2, total: page.total })
	const filtered = readTaskPage(await result(await read(reader, '?status=in_progress&priority=high')))
	assert.equal(filtered.total, 1)
	assert.equal(filtered.items[0]?.title, '核对发布清单')
})

test('empty, invalid and unavailable scenarios are isolated from concurrent and subsequent reads', async context => {
	const { login, read } = await start(context)
	const reader = await login()
	const [empty, invalid, unavailable, normal] = await Promise.all([
		read(reader, '?mock=empty&page=2&pageSize=3'),
		read(reader, '?mock=invalid'),
		read(reader, '?mock=unavailable'),
		read(reader),
	])
	assert.deepEqual(readTaskPage(await result(empty)), { page: 2, pageSize: 3, total: 0, items: [] })
	const malformed = await result(invalid)
	assert.throws(() => readTaskPage(malformed), /Invalid DemoTask response/)
	await failure(unavailable, 503, 'UNAVAILABLE')
	const expected = readTaskPage(await result(normal))
	assert.equal(expected.items[0]?.id, 'demo-001')
	assert.deepEqual(readTaskPage(await result(await read(reader))), expected)
})

test('expired affects only the current grant, refresh rotates once and old logout rights are bounded', async context => {
	const { login, read, post } = await start(context)
	const current = await login()
	const other = await login()
	await failure(await read(current, '?mock=expired'), 401, 'ACCESS_EXPIRED')
	await failure(await read(current), 401, 'ACCESS_EXPIRED')
	assert.equal((await read(other)).status, 200)
	const refresh = (session: DemoSession): Promise<Response> =>
		post('/session/refresh', { refreshToken: session.refreshToken })
	const first = readDemoSession(await result(await refresh(current)))
	await failure(await refresh(current), 401, 'UNAUTHENTICATED')
	await failure(await read(current), 401, 'UNAUTHENTICATED')
	assert.equal(readTaskPage(await result(await read(first))).total, 5)
	const second = readDemoSession(await result(await refresh(first)))
	await failure(await refresh(first), 401, 'UNAUTHENTICATED')
	await result(await post('/session/logout', { refreshToken: current.refreshToken }))
	assert.equal((await read(second)).status, 200)
	// 仍可用刚被轮换的凭据退出，以覆盖刷新响应尚未送达客户端的竞态。
	await result(await post('/session/logout', { refreshToken: first.refreshToken }))
	await failure(await read(second), 401, 'UNAUTHENTICATED')
	await failure(await refresh(second), 401, 'UNAUTHENTICATED')
	assert.equal((await read(other)).status, 200)
})

test('slow delays one list only, respects filters and rechecks a logout before sending data', async context => {
	const { login, read, post, server } = await start(context)
	const reader = await login()
	const leaving = await login()
	const started = performance.now()
	let completed = false
	const slow = read(reader, '?mock=slow&status=done').then(response => {
		completed = true
		return response
	})
	await once(server, 'request')
	const revoked = read(leaving, '?mock=slow')
	await once(server, 'request')
	await result(await post('/session/logout', { refreshToken: leaving.refreshToken }))
	assert.equal(readTaskPage(await result(await read(reader))).total, 5)
	assert.equal(completed, false)
	const done = readTaskPage(await result(await slow))
	assert.equal(done.total, 2)
	assert.ok(done.items.every(task => task.status === 'done'))
	assert.ok(performance.now() - started >= 1750)
	await failure(await revoked, 401, 'UNAUTHENTICATED')
})

test('a cancelled slow request closes without a response and leaves the next request usable', async context => {
	const { login, read, server } = await start(context)
	const reader = await login()
	const controller = new AbortController()
	const closed = new Promise<boolean>(resolve => {
		server.once('request', (_request, response) => {
			response.once('close', () => resolve(response.writableEnded))
			controller.abort()
		})
	})
	await assert.rejects(read(reader, '?mock=slow', controller.signal), { name: 'AbortError' })
	assert.equal(await closed, false)
	assert.equal((await read(reader)).status, 200)
})
