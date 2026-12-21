// H5 未配置服务时，使用独立的本机事项。登录或请求失败时不会切换到这里。
import { dateKey, matchesDueDate } from '../types/task-date'
import { ref } from 'vue'
import { demoEnglish } from '../locale/demo-language'
import type { DemoTask, TaskInput, TaskPage, TaskQuery, TaskStats } from '../types/demo-task'
import { readDemoTask } from '../api/demo-response'
import { DemoError } from '../network/demo'

const key = 'kunleap-local-tasks-v1'
const persistent = import.meta.env.KUNLEAP_DEMO_PERSISTENCE
export const localWriteWarning = ref(false)

export { dateKey }

export function sampleTasks(english: boolean): DemoTask[] {
  const today = new Date()
  const now = today.toISOString()
  const dueDate = dateKey(today)
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  const inputs: TaskInput[] = [
    { title: english ? 'Plan the next product release' : '梳理新版本产品需求', status: 'in_progress', priority: 'high', dueDate,
      description: english ? 'Review feedback and confirm priorities with the team.' : '结合上周的用户反馈，和团队确认这次迭代的优先级。' },
    { title: english ? 'Prepare the weekly team update' : '准备周会分享材料', status: 'pending', priority: 'normal', dueDate,
      description: english ? 'Summarize milestones and open questions.' : '整理项目进展、下周计划和需要讨论的问题。' },
    { title: english ? 'Book a badminton court' : '预约周末羽毛球场', status: 'pending', priority: 'low', dueDate: dateKey(tomorrow),
      description: english ? 'Check availability for Saturday afternoon.' : '看看周六下午体育中心的场地安排。' },
    { title: english ? 'Review landing page designs' : '完成首页设计稿评审', status: 'done', priority: 'high', dueDate,
      description: english ? 'Share the final review notes.' : '将评审意见同步给设计和开发同事。' },
    { title: english ? 'Read for 30 minutes' : '晨间阅读 30 分钟', status: 'done', priority: 'normal', dueDate,
      description: english ? 'Save one highlight.' : '摘录一段喜欢的文字。' },
  ]
  return inputs.map((input, index) => ({ ...input, createdAt: now, updatedAt: now, id: 'demo-00' + String(index + 1) }))
}

// 读取失败不能用新样本覆盖原记录。本次访问仅修改内存副本。
let storageBlocked = false
let records: DemoTask[] | null = null

function readLocalTasks(): DemoTask[] {
  if (records !== null) return records
  if (persistent) {
    try {
      const saved: unknown = uni.getStorageSync(key)
      if (Array.isArray(saved)) {
        records = saved.map((task: unknown) => readDemoTask(task))
        return records
      }
      if (saved != null && saved !== '') throw new Error('Invalid local task storage')
    } catch {
      storageBlocked = true
      localWriteWarning.value = true
    }
  }
  records = sampleTasks(demoEnglish.value)
  return records
}

export function taskStats(tasks: DemoTask[]): TaskStats {
  const stats: TaskStats = { pending: 0, in_progress: 0, done: 0, total: tasks.length }
  for (const task of tasks) stats[task.status]++
  return stats
}

export function localTaskStats(): TaskStats {
  return taskStats(readLocalTasks())
}

export function localTaskPage(query: TaskQuery): TaskPage {
  const keyword = (query.keyword ?? '').trim().toLowerCase()
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.max(query.pageSize ?? 10, 1)
  const tasks = readLocalTasks().filter(task =>
    (!query.status || task.status === query.status) && (!query.priority || task.priority === query.priority)
    && matchesDueDate(task.dueDate, query)
    && task.title.toLowerCase().includes(keyword))
  return { items: tasks.slice((page - 1) * pageSize, page * pageSize), total: tasks.length, page, pageSize }
}

export function findLocalTask(id: string): DemoTask {
  const task = readLocalTasks().find(item => item.id === id)
  if (!task) throw new DemoError('business', 'NOT_FOUND', '没有找到该事项')
  return task
}

export function saveLocalTask(id: string | null, input: TaskInput): DemoTask {
  const tasks = readLocalTasks()
  const now = new Date().toISOString()
  const previous = id === null ? null : findLocalTask(id)
  const next: DemoTask = {
    ...input, id: previous?.id ?? 'local-' + String(Date.now()) + '-' + String(tasks.length),
    createdAt: previous?.createdAt ?? now, updatedAt: now,
  }
  records = previous === null ? [next, ...tasks] : tasks.map(task => task.id === id ? next : task)
  if (persistent && !storageBlocked) {
    try {
      uni.setStorageSync(key, records)
      localWriteWarning.value = false
    } catch {
      localWriteWarning.value = true
    }
  }
  return next
}
