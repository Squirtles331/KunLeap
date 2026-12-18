import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { createStreamDecoder } from '../../src/pages/phase0-pages/sse-stream.ts'
import type { DemoEvent } from '../../src/pages/phase0-pages/sse.ts'
import { createDemoService } from '../fixtures/demo-task/server.ts'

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
	return { server, base, url: base + '/stream' }
}

test('public SSE keeps the local origin policy and rejects credentials, query strings and other methods', async context => {
	const { base, url } = await start(context)
	for (const headers of [
		{ authorization: 'Bearer demo' },
		{ cookie: 'demo=1' },
		{ origin: 'https://example.org' },
	]) {
		const response = await fetch(url, { headers })
		assert.equal(response.status, headers.origin ? 403 : 400)
		assert.match(response.headers.get('content-type') ?? '', /application\/json/)
		await response.text()
	}
	assert.equal((await fetch(url + '?token=demo')).status, 400)
	assert.equal((await fetch(url, { method: 'POST' })).status, 401)
	assert.equal((await fetch(base + '/tasks')).status, 401)
})

test('local SSE sends multiple events over a split Chinese character and reaches normal EOF', async context => {
	const { url, server } = await start(context)
	// 浏览器可能合并多个网络包。在服务端观察分段，另用真实 HTTP 流验证内容。
	const firstWrite = new Promise<unknown>(resolve => {
		server.prependOnceListener('request', (_request, response) => {
			const write = context.mock.method(response, 'write')
			response.once('close', () => resolve(write.mock.calls[0]?.arguments[0]))
		})
	})
	const origin = 'http://localhost:5190'
	const response = await fetch(url, { headers: { origin, accept: 'text/event-stream' } })
	assert.equal(response.status, 200)
	assert.equal(response.headers.get('access-control-allow-origin'), origin)
	assert.equal(response.headers.get('content-type'), 'text/event-stream; charset=utf-8')
	assert.equal(response.headers.get('cache-control'), 'no-store')
	assert.equal(response.headers.has('set-cookie'), false)
	const reader = response.body?.getReader()
	assert.ok(reader)
	const decode = createStreamDecoder()
	const events: DemoEvent[] = []
	for (;;) {
		const part = await reader.read()
		if (part.done) break
		events.push(...decode(part.value))
	}
	events.push(...decode(null))
	const first = await firstWrite
	assert.ok(Buffer.isBuffer(first))
	assert.throws(() => new TextDecoder('utf-8', { fatal: true }).decode(first), TypeError)
	assert.deepEqual(events, [
		{ event: 'message', data: '你好，KunLeap' },
		{ event: 'progress', data: '2/2' },
		{ event: 'done', data: 'OK' },
	])
})

test('leaving during a partial stream closes the pending response and preserves other HTTP routes', async context => {
	const { server, base, url } = await start(context)
	const controller = new AbortController()
	const closed = new Promise<boolean>(resolve => {
		server.once('request', (_request, response) => {
			response.once('close', () => resolve(response.writableEnded))
		})
	})
	const response = await fetch(url, { signal: controller.signal })
	const reader = response.body?.getReader()
	assert.ok(reader)
	assert.equal((await reader.read()).done, false)
	controller.abort()
	await assert.rejects(reader.read(), { name: 'AbortError' })
	assert.equal(await closed, false)
	const notice = await fetch(base + '/public/notice')
	assert.equal(notice.status, 200)
	assert.deepEqual(await notice.json(), { ok: true, result: { text: 'Mock · KunLeap' } })
})
