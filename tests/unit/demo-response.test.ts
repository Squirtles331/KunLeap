import assert from 'node:assert/strict'
import test from 'node:test'
import { readDemoFile, readDemoSession, readDemoTask, readDemoUser, readLogoutResult, readRequestedTask, readTaskPage, readTaskStats } from '../../src/api/demo-response.ts'

const task = {
  id: 'demo-001', title: '事项', description: '', status: 'pending', priority: 'normal', dueDate: '',
  createdAt: '2026-12-07T00:00:00.000Z', updatedAt: '2026-12-07T00:00:00.000Z',
}
const user = { id: 'reader', name: '只读用户', role: 'reader' }

test('response readers validate successful session, task, page and file data', () => {
  assert.deepEqual(readDemoSession({ user, accessToken: 'access', refreshToken: 'refresh' }), { user, accessToken: 'access', refreshToken: 'refresh' })
  assert.deepEqual(readDemoTask(task), task)
  assert.deepEqual(readTaskPage({ items: [task], page: 1, pageSize: 20, total: 1 }).items, [task])
  assert.deepEqual(readTaskStats({ pending: 1, in_progress: 0, done: 0, total: 1 }), { pending: 1, in_progress: 0, done: 0, total: 1 })
  assert.deepEqual(readDemoFile({ id: 'file', name: 'file.txt', size: 0 }), { id: 'file', name: 'file.txt', size: 0 })
  assert.equal(readLogoutResult(null), null)
})

test('task identifiers must be routable and match the requested record', () => {
  assert.deepEqual(readRequestedTask(task, 'demo-001'), task)
  assert.throws(() => readRequestedTask(task, 'demo-002'))
  for (const id of ['', '..', 'a/b', 'a b', 'demo?id=1', 'a#b']) {
    assert.throws(() => readDemoTask({ ...task, id }))
  }
})

test('upload receipts cannot alias the sample or bypass file limits', () => {
  const receipt = { id: 'upload_1-2', name: 'file.txt', size: 2 * 1024 * 1024 }
  assert.deepEqual(readDemoFile(receipt), receipt)
  for (const id of ['', 'sample', '../file', 'a/b', 'a?b']) {
    assert.throws(() => readDemoFile({ ...receipt, id }))
  }
  for (const name of ['', 'bad..txt', '/path.txt', 'a'.repeat(81)]) {
    assert.throws(() => readDemoFile({ ...receipt, name }))
  }
  assert.throws(() => readDemoFile({ ...receipt, size: receipt.size + 1 }))
  assert.throws(() => readDemoFile({ ...receipt, size: -1 }))
})

test('task statistics must describe a complete partition, including the empty case', () => {
  const empty = { pending: 0, in_progress: 0, done: 0, total: 0 }
  assert.deepEqual(readTaskStats(empty), empty)
  assert.throws(() => readTaskStats({ ...empty, done: 1 }))
  assert.throws(() => readTaskStats({ ...empty, total: 1 }))
  assert.throws(() => readTaskStats({ pending: 1, in_progress: 1, done: 1, total: 2 }))
})

test('malformed service data never enters typed application state', () => {
  assert.throws(() => readDemoSession({ user, accessToken: '', refreshToken: 'refresh' }))
  assert.throws(() => readDemoUser({ ...user, role: 'admin' }))
  assert.throws(() => readDemoTask({ ...task, status: 'unknown' }))
  assert.throws(() => readDemoTask({ ...task, title: null }))
  assert.throws(() => readTaskPage({ items: [{ ...task, priority: 1 }], page: 1, pageSize: 20, total: 1 }))
  assert.throws(() => readTaskPage({ items: [], page: 0, pageSize: 20, total: 0 }))
  assert.throws(() => readTaskPage({ items: [], page: 1, pageSize: 20, total: Number.NaN }))
  assert.throws(() => readTaskStats({ pending: -1, in_progress: 0, done: 0, total: 0 }))
  assert.throws(() => readDemoFile({ id: 'file', name: 'file.txt', size: 0.5 }))
  assert.throws(() => readLogoutResult({}))
})

test('单页返回重复编号时拒绝展示含义冲突的记录', () => {
  assert.throws(() => readTaskPage({ items: [task, { ...task, title: '重复项' }], page: 1, pageSize: 2, total: 2 }))
})
