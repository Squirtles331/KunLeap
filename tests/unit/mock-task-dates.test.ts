import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { readDemoSession, readTaskPage } from '../../src/api/demo-response.ts'
import { createDemoService } from '../fixtures/demo-task/server.ts'

async function result(response: Response): Promise<unknown> {
	const body: unknown = await response.json()
	assert.ok(
		body !== null && typeof body === 'object' && 'ok' in body && body.ok === true && 'result' in body,
	)
	return body.result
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
	const login = await fetch(base + '/session/login', {
		method: 'POST',
		body: JSON.stringify({ username: 'editor', password: 'demo-editor' }),
	})
	assert.equal(login.status, 200)
	const { accessToken } = readDemoSession(await result(login))
	const headers = { authorization: 'Bearer ' + accessToken, 'content-type': 'application/json' }
	const tasks = base + '/tasks'
	const read = (query: string) => fetch(tasks + '?' + query, { headers })
	return { tasks, headers, read }
}

test('date ranges combine with title, status and priority before pagination and exclude undated tasks', async context => {
	const { tasks, headers, read } = await start(context)
	const draft = { title: 'Range check', description: '', status: 'pending', priority: 'high' }
	for (const change of [
		{ dueDate: '2028-02-28' },
		{ dueDate: '2028-02-29' },
		{ dueDate: '2028-03-01' },
		{ dueDate: '' },
		{ dueDate: '2028-02-29', priority: 'low' },
		{ dueDate: '2028-02-29', status: 'done' },
		{ dueDate: '2028-02-29', title: 'other' },
	]) {
		const created = await fetch(tasks, {
			method: 'POST',
			headers,
			body: JSON.stringify({ ...draft, ...change }),
		})
		assert.equal(created.status, 201)
		await created.text()
	}
	const query = async (params: string) => {
		const response = await read('keyword=range&status=pending&priority=high&' + params)
		assert.equal(response.status, 200)
		const page = readTaskPage(await result(response))
		return { total: page.total, dates: page.items.map(task => task.dueDate).sort() }
	}
	assert.deepEqual(await query(''), { total: 4, dates: ['', '2028-02-28', '2028-02-29', '2028-03-01'] })
	assert.deepEqual(await query('undated=1'), { total: 1, dates: [''] })
	assert.deepEqual(await query('dueTo=2028-02-29'), { total: 2, dates: ['2028-02-28', '2028-02-29'] })
	assert.deepEqual(await query('dueFrom=2028-02-29'), { total: 2, dates: ['2028-02-29', '2028-03-01'] })
	assert.deepEqual(await query('dueFrom=2028-02-29&dueTo=2028-02-29'), await query('dueDate=2028-02-29'))
	const range = 'dueFrom=2028-02-28&dueTo=2028-02-29&pageSize=1'
	const first = await query(range + '&page=1')
	const second = await query(range + '&page=2')
	assert.equal(first.total, 2)
	assert.equal(second.total, 2)
	assert.deepEqual([...first.dates, ...second.dates].sort(), ['2028-02-28', '2028-02-29'])
	assert.deepEqual(await query(range + '&page=3'), { total: 2, dates: [] })
})

test('date validation follows authentication and rejects conflicts before applying a mock scenario', async context => {
	const { tasks, read } = await start(context)
	assert.equal((await fetch(tasks + '?dueFrom=bad')).status, 401)
	for (const query of [
		'dueFrom=',
		'dueTo=2027-02-29',
		'dueFrom=2028-04-31',
		'dueTo=2028-1-2',
		'undated=',
		'undated=0',
		'undated=true',
		'undated=1&undated=1',
		'dueFrom=2028-02-29&dueFrom=2028-02-29',
		'dueTo=2028-02-29&dueTo=2028-03-01',
		'dueFrom=2028-03-01&dueTo=2028-02-29',
		'dueDate=2028-02-29&dueFrom=2028-02-29',
		'dueDate=2028-02-29&dueTo=2028-02-29',
		'undated=1&dueDate=2028-02-29',
		'undated=1&dueFrom=2028-02-29',
		'undated=1&dueTo=2028-02-29',
	]) {
		const response = await read(query + '&mock=empty')
		assert.equal(response.status, 400, query)
		const body: unknown = await response.json()
		assert.ok(body !== null && typeof body === 'object' && 'error' in body)
		assert.ok(body.error !== null && typeof body.error === 'object' && 'kind' in body.error)
		assert.equal(body.error.kind, 'INVALID_INPUT')
	}
})
