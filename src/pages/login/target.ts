import { isTaskDate } from '../../types/task-date'
import { isTaskId } from '../../api/demo-response'

export type LoginDestination = {
  url: string
  tab: boolean
}

export function resolveLoginDestination(target: string | null, id: string | null, day: string | null = null): LoginDestination {
  switch (target) {
    case 'playground':
      return { url: '/pages/phase0-pages/phase0-pages', tab: false }
    case 'dashboard':
      return { url: '/pages/index/index', tab: true }
    case 'profile':
      return { url: '/pages/profile/profile', tab: true }
    case 'resume-form':
    case 'tasks':
      return { url: '/pages/tasks/tasks', tab: true }
    case 'detail':
    case 'form': {
      const taskId = typeof id === 'string' && isTaskId(id) ? id : ''
      if (taskId.length === 0 && (target === 'detail' || id != null)) {
        return { url: '/pages/tasks/tasks', tab: true }
      }
      let query = taskId.length > 0 ? '?id=' + encodeURIComponent(taskId) : ''
      if (taskId.length === 0 && day != null && isTaskDate(day)) query = '?day=' + day
      return { url: '/subpackages/task/' + target + query, tab: false }
    }
    default:
      if (!import.meta.env.KUNLEAP_SESSION_PAGE) return { url: '/pages/index/index', tab: true }
      return { url: '/pages/demo-session/demo-session', tab: false }
  }
}
