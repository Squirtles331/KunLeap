import { computed, shallowRef } from 'vue'
import type { ComputedRef, ShallowRef } from 'vue'
// #ifdef WEB
import { onScopeDispose } from '#task-scope'
// #endif
import { listDemoTasks } from '../../api/demo-tasks'
import { demoError } from '../../network/demo'
import { demoEnglish, demoErrorText } from '../../locale/demo-language'
import type { DemoTask, TaskQuery } from '../../types/demo-task'

export type TaskList = {
  items: ShallowRef<DemoTask[]>
  error: ShallowRef<string>
  loading: ShallowRef<boolean>
  total: ShallowRef<number>
  hasMore: ComputedRef<boolean>
  cancel: () => void
  refresh: (query?: TaskQuery) => Promise<void>
  resume: () => Promise<void>
  more: () => Promise<void>
  retry: () => Promise<void>
}

export function useTaskList(onSessionExpired: () => void): TaskList {
  const items = shallowRef<DemoTask[]>([])
  const error = shallowRef('')
  const loading = shallowRef(false)
  const total = shallowRef(0)
  const consumed = shallowRef(0)
  const hasMore = computed(() => consumed.value < total.value)
  let filters: TaskQuery = {}
  let currentPage = 0
  // 所有端以请求序号隔离迟到的响应，只有浏览器端额外取消网络传输。
  let revision = 0
  // #ifdef WEB
  let request: AbortController | null = null
  // #endif

  function cancel(): void {
    revision++
    loading.value = false
    // #ifdef WEB
    const previous = request
    request = null
    previous?.abort()
    // #endif
  }

  async function load(page: number, restoreCount: number = 0): Promise<void> {
    cancel()
    const activeRevision = revision
    // #ifdef WEB
    const active = new AbortController()
    request = active
    // #endif
    loading.value = true
    error.value = ''

    try {
      let next = page
      do {
        const result = await listDemoTasks(
          { ...filters, page: next },
          // #ifdef WEB
          active.signal,
          // #endif
        )
        if (activeRevision !== revision) return
        if (result.page !== next) {
          error.value = demoEnglish.value ? 'Unexpected page number' : '事项列表页码不匹配'
          return
        }
        // 倒序分页期间新增记录会让两页部分重叠。列表按编号去重，末页按服务已读范围判定。
        if (next === 1) {
          items.value = result.items
        } else {
          const known = new Set(items.value.map(item => item.id))
          items.value = items.value.concat(result.items.filter(item => !known.has(item.id)))
        }
        consumed.value = result.items.length === 0 ? items.value.length : (next - 1) * result.pageSize + result.items.length
        currentPage = result.page
        total.value = result.items.length === 0 ? items.value.length : result.total
        next++
      } while (items.value.length < restoreCount && hasMore.value)
    } catch (cause) {
      if (activeRevision !== revision) return
      const failure = demoError(cause)
      if (failure.status === 401) onSessionExpired()
      else if (failure.category !== 'cancelled') error.value = demoErrorText(failure.kind, failure.message, demoEnglish.value)
    } finally {
      if (activeRevision === revision) {
        // #ifdef WEB
        request = null
        // #endif
        loading.value = false
      }
    }
  }

  function refresh(query: TaskQuery = filters, restoreCount: number = 0): Promise<void> {
    if (loading.value && currentPage === 0 && query.pageSize === filters.pageSize && query.keyword === filters.keyword &&
        query.status === filters.status && query.priority === filters.priority &&
        query.dueDate === filters.dueDate && query.dueFrom === filters.dueFrom &&
        query.dueTo === filters.dueTo && query.undated === filters.undated) {
      return Promise.resolve()
    }
    filters = query
    currentPage = 0
    consumed.value = 0
    total.value = 0
    items.value = []
    return load(1, restoreCount)
  }

  function resume(): Promise<void> {
    // 超过单页 100 条时分批恢复原范围，用户切换筛选或离页会中断后续读取。
    if (currentPage > 1 && items.value.length > 0) {
      const count = items.value.length
      const pages = Math.ceil(count / 100)
      return refresh({ ...filters, pageSize: Math.ceil(count / pages) }, count)
    }
    return refresh()
  }

  async function more(): Promise<void> {
    if (!loading.value && error.value.length === 0 && hasMore.value) await load(currentPage + 1)
  }

  async function retry(): Promise<void> {
    if (!loading.value && error.value.length > 0) await load(currentPage + 1)
  }

  // #ifdef WEB
  onScopeDispose((): void => { cancel() })
  // #endif

  return { items, error, loading, total, hasMore, cancel, refresh, resume, more, retry }
}
