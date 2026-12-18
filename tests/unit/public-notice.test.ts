import assert from 'node:assert/strict'
import test from 'node:test'
import { createNoticeReader } from '../../src/pages/phase0-pages/public-notice.ts'
import type { NoticeResponse } from '../../src/pages/phase0-pages/public-notice.ts'

function success(text: string): NoticeResponse {
  return { status: 200, data: { ok: true, result: { text } } }
}

const unavailable: NoticeResponse = { status: 503, data: null }

test('并发公告读取合并，从成功响应起缓存 30 秒，刷新和清除可绕过缓存', async () => {
  let time = 0
  let calls = 0
  const first = Promise.withResolvers<NoticeResponse>()
  const reader = createNoticeReader(async () => {
    calls++
    return calls === 1 ? first.promise : success('公告' + calls)
  }, () => time)
  const pending = reader.read(false)
  assert.equal(reader.read(true), pending)
  time = 4000
  first.resolve(success('公告1'))
  assert.deepEqual(await pending, { text: '公告1', source: 'network' })
  time += 29999
  assert.deepEqual(await reader.read(false), { text: '公告1', source: 'cache' })
  assert.equal(calls, 1)
  time++
  assert.deepEqual(await reader.read(false), { text: '公告2', source: 'network' })
  const refresh = reader.read(true)
  assert.equal(reader.read(false), refresh)
  assert.deepEqual(await refresh, { text: '公告3', source: 'network' })
  reader.clear()
  assert.deepEqual(await reader.read(false), { text: '公告4', source: 'network' })
  assert.equal(calls, 4)
})

test('503 仅重试一次，重试成功可缓存，连续失败后仍能重新读取', async () => {
  let calls = 0
  const reader = createNoticeReader(async () => {
    calls++
    return calls === 2 || calls === 5 ? success('服务已恢复') : unavailable
  }, () => 0)
  assert.deepEqual(await reader.read(false), { text: '服务已恢复', source: 'retry' })
  assert.deepEqual(await reader.read(false), { text: '服务已恢复', source: 'cache' })
  reader.clear()
  await assert.rejects(reader.read(false), /NOTICE_HTTP_ERROR/)
  assert.equal(calls, 4)
  assert.equal((await reader.read(false)).source, 'network')
})

test('刷新失败不会延长或覆盖上次成功的公告', async () => {
  let time = 0
  let calls = 0
  const reader = createNoticeReader(async () => {
    calls++
    return calls === 2 ? success('') : success('公告' + calls)
  }, () => time)
  await reader.read(false)
  time = 29000
  await assert.rejects(reader.read(true), /NOTICE_INVALID/)
  assert.deepEqual(await reader.read(false), { text: '公告1', source: 'cache' })
  time = 30000
  assert.deepEqual(await reader.read(false), { text: '公告3', source: 'network' })
})

test('网络失败、取消、401 及其他状态不重试，不写入缓存', async () => {
  let calls = 0
  const reader = createNoticeReader(async () => {
    calls++
    if (calls === 1) throw new Error('offline')
    if (calls === 2) throw new Error('cancelled')
    if (calls === 3) return { status: 401, data: null }
    if (calls === 4) return { status: 500, data: success('无效响应').data }
    return success('可用')
  }, () => 0)
  for (const reason of [/offline/, /cancelled/, /NOTICE_HTTP_ERROR/, /NOTICE_HTTP_ERROR/]) {
    await assert.rejects(reader.read(false), reason)
  }
  assert.equal(calls, 4)
  assert.deepEqual(await reader.read(false), { text: '可用', source: 'network' })
})

test('仅接受 ok 为 true 且 result.text 非空、长度不超过 100 的公告', async () => {
  const invalid: NoticeResponse[] = [
    { status: 200, data: null },
    { status: 200, data: { ok: false, result: { text: '不应读取' } } },
    { status: 200, data: { ok: true, result: null } },
    { status: 200, data: { ok: true, result: {} } },
    JSON.parse('{"status":200,"data":{"ok":true,"data":{"text":"错误字段"}}}'),
    JSON.parse('{"status":200,"data":{"ok":true,"result":{"text":42}}}'),
    success(''), success('   '), success('长'.repeat(101)),
  ]
  let calls = 0
  const reader = createNoticeReader(async () => invalid[calls++] ?? success('字'.repeat(100)), () => 0)
  for (let i = 0; i < invalid.length; i++) {
    await assert.rejects(reader.read(false), /NOTICE_INVALID/)
    assert.equal(calls, i + 1)
  }
  assert.equal((await reader.read(false)).text.length, 100)
})

test('清除后的迟到成功或 503 不回填、不重试，也不能解除新请求的合并', async () => {
  for (const stale of [success('旧公告'), unavailable]) {
    const old = Promise.withResolvers<NoticeResponse>()
    const next = Promise.withResolvers<NoticeResponse>()
    let calls = 0
    const reader = createNoticeReader(() => ++calls === 1 ? old.promise : next.promise, () => 0)
    const pending = reader.read(false)
    reader.clear()
    const current = reader.read(false)
    old.resolve(stale)
    await assert.rejects(pending, /NOTICE_CLEARED/)
    assert.equal(reader.read(false), current)
    assert.equal(calls, 2)
    next.resolve(success('新公告'))
    assert.equal((await current).text, '新公告')
    assert.deepEqual(await reader.read(false), { text: '新公告', source: 'cache' })
  }
})

test('清除时已经发出的重试不能覆盖新缓存', async () => {
  const retry = Promise.withResolvers<NoticeResponse>()
  const started = Promise.withResolvers<void>()
  let calls = 0
  const reader = createNoticeReader(async () => {
    calls++
    if (calls === 1) return unavailable
    if (calls === 2) {
      started.resolve()
      return retry.promise
    }
    return success('当前公告')
  }, () => 0)
  const pending = reader.read(false)
  await started.promise
  assert.equal(calls, 2)
  reader.clear()
  assert.equal((await reader.read(false)).text, '当前公告')
  retry.resolve(success('过期公告'))
  await assert.rejects(pending, /NOTICE_CLEARED/)
  assert.deepEqual(await reader.read(false), { text: '当前公告', source: 'cache' })
})
