import { effectScope } from 'vue'
import { useTaskList } from '../../src/pages/tasks/useTaskList'

// 仅供 H5 浏览器验证，覆盖 uni-use 与 Vue 的请求清理路径。
type ScopeSnapshot = { active: boolean; items: number; error: string; expired: number }
type TaskScopeProbe = {
  start: () => Promise<void>
  dispose: () => void
  loading: () => boolean
  snapshot: () => ScopeSnapshot
}

export function createTaskScopeProbe(): TaskScopeProbe {
  const scope = effectScope()
  let expired = 0
  const list = scope.run(() => useTaskList((): void => { expired++ }))
  if (list == null) throw new Error('Failed to create task list scope')

  return {
    start: (): Promise<void> => list.refresh(),
    dispose: (): void => { scope.stop() },
    loading: (): boolean => list.loading.value,
    snapshot: () => ({
      active: scope.active,
      items: list.items.value.length,
      error: list.error.value,
      expired,
    }),
  }
}
