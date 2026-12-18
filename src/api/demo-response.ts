import { demoFileLimit } from '../types/demo-task.ts'
import type { DemoFile, DemoSession, DemoTask, DemoUser, TaskPage, TaskStats } from '../types/demo-task.ts'

function invalidResponse(): never {
  throw new Error('Invalid DemoTask response')
}

function count(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return invalidResponse()
  return value
}

export function readDemoUser(value: unknown): DemoUser {
  if (typeof value !== 'object' || value === null ||
      !('id' in value) || typeof value.id !== 'string' || value.id.length === 0 ||
      !('name' in value) || typeof value.name !== 'string' ||
      !('role' in value) || (value.role !== 'editor' && value.role !== 'reader')) return invalidResponse()
  return { id: value.id, name: value.name, role: value.role }
}

export function readDemoSession(value: unknown): DemoSession {
  if (typeof value !== 'object' || value === null || !('user' in value) ||
      !('accessToken' in value) || typeof value.accessToken !== 'string' || value.accessToken.length === 0 ||
      !('refreshToken' in value) || typeof value.refreshToken !== 'string' || value.refreshToken.length === 0) return invalidResponse()
  return { user: readDemoUser(value.user), accessToken: value.accessToken, refreshToken: value.refreshToken }
}

export function isTaskId(value: string): boolean {
  return /^[\w-]+$/.test(value)
}

export function readDemoTask(value: unknown): DemoTask {
  if (typeof value !== 'object' || value === null ||
      !('id' in value) || typeof value.id !== 'string' || !isTaskId(value.id) ||
      !('title' in value) || typeof value.title !== 'string' ||
      !('description' in value) || typeof value.description !== 'string' ||
      !('dueDate' in value) || typeof value.dueDate !== 'string' ||
      !('createdAt' in value) || typeof value.createdAt !== 'string' ||
      !('updatedAt' in value) || typeof value.updatedAt !== 'string' ||
      !('status' in value) || (value.status !== 'pending' && value.status !== 'in_progress' && value.status !== 'done') ||
      !('priority' in value) || (value.priority !== 'low' && value.priority !== 'normal' && value.priority !== 'high')) return invalidResponse()
  return {
    id: value.id, title: value.title, description: value.description, dueDate: value.dueDate,
    createdAt: value.createdAt, updatedAt: value.updatedAt, status: value.status, priority: value.priority,
  }
}

// 读取和更新都必须返回请求的事项，防止把错误记录带入编辑器。
export function readRequestedTask(value: unknown, id: string): DemoTask {
  const task = readDemoTask(value)
  if (task.id !== id) return invalidResponse()
  return task
}

export function readTaskPage(value: unknown): TaskPage {
  if (typeof value !== 'object' || value === null || !('items' in value) || !Array.isArray(value.items) ||
      !('page' in value) || !('pageSize' in value) || !('total' in value)) return invalidResponse()
  const items = value.items.map((item: unknown): DemoTask => readDemoTask(item))
  const page = count(value.page)
  const pageSize = count(value.pageSize)
  const total = count(value.total)
  if (new Set(items.map(item => item.id)).size !== items.length) return invalidResponse()
  if (page < 1 || pageSize < 1 || pageSize > 100 || items.length > pageSize || total < items.length) return invalidResponse()
  return { items, page, pageSize, total }
}

export function readTaskStats(value: unknown): TaskStats {
  if (typeof value !== 'object' || value === null || !('pending' in value) ||
      !('in_progress' in value) || !('done' in value) || !('total' in value)) return invalidResponse()
  const stats: TaskStats = {
    pending: count(value.pending),
    in_progress: count(value.in_progress),
    done: count(value.done),
    total: count(value.total),
  }
  if (stats.pending + stats.in_progress + stats.done !== stats.total) return invalidResponse()
  return stats
}

export function isDemoFileId(id: string): boolean {
  return id !== 'sample' && /^[\w-]+$/.test(id)
}

export function isDemoFileName(name: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(name) && !name.includes('..')
}

export function readDemoFile(value: unknown): DemoFile {
  if (typeof value !== 'object' || value === null ||
      !('id' in value) || typeof value.id !== 'string' || !isDemoFileId(value.id) ||
      !('name' in value) || typeof value.name !== 'string' || !isDemoFileName(value.name) ||
      !('size' in value)) return invalidResponse()
  const size = count(value.size)
  if (size > demoFileLimit) return invalidResponse()
  return { id: value.id, name: value.name, size }
}

export function readLogoutResult(value: unknown): null {
  if (value !== null) return invalidResponse()
  return null
}
