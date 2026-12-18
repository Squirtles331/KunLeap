import type { TaskPriority, TaskStatus } from './demo-task'

export function taskStatusLabel(status: TaskStatus, english = false): string {
  switch (status) {
    case 'pending': return english ? 'Pending' : '待处理'
    case 'in_progress': return english ? 'In progress' : '进行中'
    case 'done': return english ? 'Complete' : '已完成'
  }
}

export function taskPriorityLabel(priority: TaskPriority, english = false): string {
  switch (priority) {
    case 'low': return english ? 'Low' : '低'
    case 'normal': return english ? 'Normal' : '普通'
    case 'high': return english ? 'High' : '高'
  }
}
