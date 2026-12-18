import { navigate } from '../config/navigation'
import type { TaskStatus } from '../types/demo-task'

type TaskSelection = { dueDate?: string; status?: TaskStatus }

// Tab 不能带查询参数。仅工作台主动跳转时交给下一次 onShow，普通切 Tab 仍保留列表原条件。
let nextSelection: TaskSelection | null = null

export function openTaskList(selection: TaskSelection): void {
  if (nextSelection != null) return
  nextSelection = selection
  navigate('/pages/tasks/tasks', () => {
    if (nextSelection === selection) nextSelection = null
  })
}

export function takeTaskSelection(): TaskSelection | null {
  const selection = nextSelection
  nextSelection = null
  return selection
}
