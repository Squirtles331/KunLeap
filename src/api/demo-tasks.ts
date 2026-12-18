import type { UnGenericAbortSignal } from '@uni-helper/uni-network'
import { findLocalTask, localTaskPage, localTaskStats, saveLocalTask } from '../stores/local-tasks'
import { bearer, DemoError, demoEndpoint, demoMock, sendDemoJson } from '../network/demo'
import { useDemoSession } from '../stores/demo-session'
import type { DemoTask, DemoUser, TaskInput, TaskPage, TaskQuery, TaskStats } from '../types/demo-task'
import { readDemoTask, readDemoUser, readRequestedTask, readTaskPage, readTaskStats } from './demo-response'

export function currentDemoUser(): Promise<DemoUser> {
  return useDemoSession().withAccess(token =>
    sendDemoJson({ url: '/session/me', headers: bearer(token) }, readDemoUser), true)
}

export async function demoTaskStats(): Promise<TaskStats> {
  if (!demoEndpoint) return localTaskStats()
  return useDemoSession().withAccess(token =>
    sendDemoJson({ url: '/tasks/stats', headers: bearer(token) }, readTaskStats), true)
}

export async function listDemoTasks(query: TaskQuery = {}, signal?: UnGenericAbortSignal): Promise<TaskPage> {
  if (!demoEndpoint) return localTaskPage(query)
  return useDemoSession().withAccess(token =>
    sendDemoJson({ url: '/tasks', params: { ...query }, headers: bearer(token), signal }, readTaskPage), true)
}

// 场景只影响本次列表请求，复用正常会话、超时、取消和响应校验。
export async function listMockTasks(scenario: string, signal?: UnGenericAbortSignal): Promise<TaskPage> {
  if (!demoMock || !['empty', 'unavailable', 'invalid', 'slow', 'timeout', 'expired'].includes(scenario)) {
    throw new DemoError('configuration', 'MOCK_DISABLED', '本机 Mock 场景不可用')
  }
  const timeout = scenario === 'timeout' ? 600 : 5000
  let mock = scenario === 'timeout' ? 'slow' : scenario
  return useDemoSession().withAccess(token => {
    const page = { page: 1, pageSize: 1 }
    const params = mock === '' ? page : { ...page, mock }
    // 只有首次请求主动过期。刷新成功后，重放普通读取，避免再次触发过期。
    if (mock === 'expired') mock = ''
    return sendDemoJson({ url: '/tasks', params, headers: bearer(token), timeout, signal }, readTaskPage)
  }, true)
}

export async function getDemoTask(id: string): Promise<DemoTask> {
  if (!demoEndpoint) return findLocalTask(id)
  return useDemoSession().withAccess(token =>
    sendDemoJson({ url: '/tasks/' + encodeURIComponent(id), headers: bearer(token) }, data => readRequestedTask(data, id)), true)
}

export async function createDemoTask(input: TaskInput): Promise<DemoTask> {
  if (!demoEndpoint) return saveLocalTask(null, input)
  return useDemoSession().withEditor(token =>
    sendDemoJson({ url: '/tasks', method: 'POST', data: { ...input }, headers: bearer(token) }, readDemoTask))
}

export async function updateDemoTask(id: string, input: TaskInput): Promise<DemoTask> {
  if (!demoEndpoint) return saveLocalTask(id, input)
  return useDemoSession().withEditor(token =>
    sendDemoJson({ url: '/tasks/' + encodeURIComponent(id), method: 'PATCH', data: { ...input }, headers: bearer(token) }, data => readRequestedTask(data, id)))
}
