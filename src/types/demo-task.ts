export type TaskStatus = 'pending' | 'in_progress' | 'done'
export type TaskPriority = 'low' | 'normal' | 'high'

export type TaskInput = {
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  dueDate: string
}

export type DemoTask = {
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  dueDate: string
  id: string
  createdAt: string
  updatedAt: string
}

export type TaskQuery = {
  keyword?: string
  dueDate?: string
  dueFrom?: string
  dueTo?: string
  undated?: '1'
  status?: TaskStatus
  priority?: TaskPriority
  page?: number
  pageSize?: number
}

export type TaskPage = {
  items: DemoTask[]
  page: number
  pageSize: number
  total: number
}

export type TaskStats = {
  pending: number
  in_progress: number
  done: number
  total: number
}
export type DemoRole = 'editor' | 'reader'

export type DemoUser = {
  id: string
  name: string
  role: DemoRole
}

export type DemoSession = {
  user: DemoUser
  accessToken: string
  refreshToken: string
}

export type DemoFile = {
  id: string
  name: string
  size: number
}

export type DemoFailureBody = { kind: string; message: string }
export type DemoSuccess<T> = { ok: true; result: T }
export type DemoFailureResult = { ok: false; error: DemoFailureBody }
export type DemoResult<T> = DemoSuccess<T> | DemoFailureResult

export const demoFileLimit = 2 * 1024 * 1024
