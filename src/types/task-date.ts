import type { TaskQuery } from './demo-task.ts'

// 日程按本地自然日计算，跨月和夏令时切换都不使用固定的毫秒数。
export function dateKey(date: Date): string {
  return [date.getFullYear().toString().padStart(4, '0'), (date.getMonth() + 1).toString().padStart(2, '0'), date.getDate().toString().padStart(2, '0')].join('-')
}

export function isTaskDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

// Wot 日期选择器使用本地时间戳。用本地正午避免把 YYYY-MM-DD 按 UTC 解析后显示成前一天。
export const firstTaskDay = new Date(1900, 0, 1).getTime()
export const lastTaskDay = new Date(2100, 11, 31, 23, 59, 59, 999).getTime()

export function taskDayTimestamp(value: string, fallback: Date): number {
  if (!isTaskDate(value)) return fallback.getTime()
  const local = new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8)), 12)
  return Math.min(lastTaskDay, Math.max(firstTaskDay, local.getTime()))
}

export function selectedTaskDay(value: number | string | (number | string)[]): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < firstTaskDay || value > lastTaskDay) return ''
  return dateKey(new Date(value))
}

export function offsetDay(start: Date, offset: number): Date {
  const date = new Date(start.getTime())
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return date
}

export type DueWindow = 'today' | 'week' | 'past' | 'undated'

// 查询保存具体日期。即使跨午夜、进入详情再返回，翻页仍沿用同一个日期范围。
export function dueWindow(choice: DueWindow, today: Date): TaskQuery {
  if (choice === 'undated') return { undated: '1' }
  if (choice === 'past') return { dueTo: dateKey(offsetDay(today, -1)) }
  if (choice === 'week') return { dueFrom: dateKey(today), dueTo: dateKey(offsetDay(today, 6)) }
  return { dueDate: dateKey(today) }
}

export function matchesDueDate(day: string, query: TaskQuery): boolean {
  if (query.undated === '1') return day.length === 0
  if (query.dueDate != null) return query.dueDate === day
  if (query.dueFrom == null && query.dueTo == null) return true
  return day.length > 0 && (query.dueFrom == null || day >= query.dueFrom) && (query.dueTo == null || day <= query.dueTo)
}

export type AgendaDay = { key: string; label: string; day: string }

export function agendaDays(today: Date, english: boolean): AgendaDay[] {
  const weekdays = english ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['日', '一', '二', '三', '四', '五', '六']
  const days: AgendaDay[] = []
  for (let index = 0; index < 7; index++) {
    const date = offsetDay(today, index)
    const label = index === 0 ? (english ? 'Today' : '今天') : (weekdays[date.getDay()] ?? '')
    days.push({ key: dateKey(date), label, day: date.getDate().toString() })
  }
  return days
}
