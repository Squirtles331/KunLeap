import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { effectScope } from 'vue'
import type { Ref } from 'vue'
import type { DemoTask, TaskPage, TaskQuery } from '../../src/types/demo-task.ts'

const tasks: DemoTask[] = Array.from({ length: 245 }, (_, index) => ({
  id: String(index + 1), title: '事项 ' + (index + 1), description: '', status: 'pending', priority: 'normal',
  dueDate: '', createdAt: '2026-12-17T00:00:00Z', updatedAt: '2026-12-17T00:00:00Z',
}))

function pageOf(query: TaskQuery): TaskPage {
  const { page = 1, pageSize = 20 } = query
  const start = (page - 1) * pageSize
  return { page, pageSize, total: tasks.length, items: tasks.slice(start, start + pageSize) }
}

// Node 没有 Vite 的终端环境。仅替换列表模块直接导入的请求与错误文案，保留 Vue 作用域和真实分页逻辑。
type ReadPage = (query: TaskQuery, signal: AbortSignal) => Promise<TaskPage>
const service: { read: ReadPage } = { read: async query => pageOf(query) }
export const listDemoTasks: ReadPage = (query, signal) => service.read(query, signal)
export const demoEnglish = { value: false }
export const demoError = (error: Error): Error => error
export const demoErrorText = (_kind: string, message: string): string => message

type List = {
  items: Ref<DemoTask[]>
  error: Ref<string>
  loading: Ref<boolean>
  refresh: (query: TaskQuery) => Promise<void>
  resume: () => Promise<void>
  more: () => Promise<void>
  retry: () => Promise<void>
  cancel: () => void
}

async function openList(context: TestContext, expired: () => void = () => assert.fail('unexpected login')): Promise<List> {
  const url = new URL('../../src/pages/tasks/useTaskList.ts', import.meta.url).href
  const hooks = registerHooks({
    resolve(specifier, parent, next) {
      if (parent.parentURL === url) {
        if (specifier === '#task-scope') return next('vue', parent)
        if (['../../api/demo-tasks', '../../network/demo', '../../locale/demo-language'].includes(specifier)) {
          return { url: import.meta.url, shortCircuit: true }
        }
      }
      return next(specifier, parent)
    },
  })
  try {
    const module: { useTaskList: (onExpired: () => void) => List } = await import(url)
    const scope = effectScope()
    context.after(() => { scope.stop() })
    const list = scope.run(() => module.useTaskList(expired))
    assert.ok(list)
    return list
  } finally {
    hooks.deregister()
  }
}

async function loadFirst120(list: List): Promise<void> {
  await list.refresh({ status: 'pending' })
  for (let page = 2; page <= 6; page++) await list.more()
  assert.equal(list.items.value.length, 120)
}

test('返回长列表后恢复已加载范围，后续翻页不漏项、不重复', async context => {
  const list = await openList(context)
  await loadFirst120(list)
  const reads = context.mock.method(service, 'read')
  await list.resume()
  const queries = reads.mock.calls.map(call => call.arguments[0])
  assert.equal(queries.length, 2)
  assert.ok(queries.every(query => query.status === 'pending' && query.pageSize != null && query.pageSize <= 100))
  assert.deepEqual(list.items.value, tasks.slice(0, 120))
  await list.more()
  assert.ok(list.items.value.length > 120)
  assert.deepEqual(list.items.value, tasks.slice(0, list.items.value.length))
})

test('切换筛选取消恢复请求，旧结果不能继续取页或覆盖新结果', async context => {
  const list = await openList(context)
  await loadFirst120(list)
  const held = Promise.withResolvers<TaskPage>()
  const delayed: ReadPage = query => query.status === 'pending' ? held.promise : Promise.resolve(pageOf(query))
  const reads = context.mock.method(service, 'read', delayed)
  const restoring = list.resume()
  await list.refresh({ keyword: '事项' })
  const first = reads.mock.calls[0]
  assert.ok(first)
  assert.equal(first.arguments[1].aborted, true)
  held.resolve(pageOf(first.arguments[0]))
  await restoring
  assert.equal(reads.mock.callCount(), 2)
  assert.deepEqual(list.items.value, tasks.slice(0, 20))
  assert.equal(list.loading.value, false)
})

test('服务返回错页不追加，重试读取原本缺失的页', async context => {
  const list = await openList(context)
  await list.refresh({})
  context.mock.method(service, 'read', async () => pageOf({ page: 1 }), { times: 1 })
  await list.more()
  assert.equal(list.error.value, '事项列表页码不匹配')
  assert.deepEqual(list.items.value, tasks.slice(0, 20))
  await list.retry()
  assert.equal(list.error.value, '')
  assert.deepEqual(list.items.value, tasks.slice(0, 40))
})

test('离页后迟到的 401 不抢占新页面，当前请求的 401 仍触发登录', async context => {
  let redirects = 0
  const list = await openList(context, () => { redirects++ })
  const held = Promise.withResolvers<TaskPage>()
  context.mock.method(service, 'read', () => held.promise)
  const pending = list.refresh({})
  list.cancel()
  held.reject(Object.assign(new Error('expired'), { status: 401 }))
  await pending
  assert.equal(redirects, 0)
  assert.equal(list.loading.value, false)
  await list.refresh({})
  assert.equal(redirects, 1)
})

test('翻页期间插入记录，重叠项仅展示一次，消费完最后一页不再请求', async context => {
  const list = await openList(context)
  const reads = context.mock.method(service, 'read', async (query: TaskQuery) => ({
    items: query.page === 1 ? tasks.slice(0, 2) : tasks.slice(1, 3),
    page: query.page ?? 1, pageSize: 2, total: 4,
  }))
  await list.refresh({})
  await list.more()
  await list.more()
  assert.equal(reads.mock.callCount(), 2)
  assert.deepEqual(list.items.value, tasks.slice(0, 3))
})

test('切换日期时取消在途第一页，同一天重复点击只发一次', async context => {
  const list = await openList(context)
  const held = Promise.withResolvers<TaskPage>()
  const read: ReadPage = query =>
    query.dueDate != null ? held.promise : Promise.resolve(pageOf({ pageSize: 3 }))
  const reads = context.mock.method(service, 'read', read)
  const old = list.refresh({ dueDate: '2028-02-29' })
  await list.refresh({ dueDate: '2028-02-29' })
  await list.refresh({ undated: '1' })
  assert.equal(reads.mock.callCount(), 2)
  assert.equal(reads.mock.calls[0]?.arguments[1].aborted, true)
  held.resolve(pageOf({}))
  await old
  assert.deepEqual(list.items.value, tasks.slice(0, 3))
})
