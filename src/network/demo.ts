import { isUnError, un } from '@uni-helper/uni-network'
import { recordEvent } from '../config/diagnostics'
import { createService } from './client'
import type { UnConfig } from '@uni-helper/uni-network'

export const demoEndpoint = import.meta.env.KUNLEAP_API_BASE_URL.replace(/\/+$/, '')
export const demoMock = import.meta.env.KUNLEAP_MOCK
const client = createService(demoEndpoint + '/demo/v1')

type ErrorCategory = 'configuration' | 'http' | 'business' | 'cancelled' | 'timeout' | 'offline' | 'network'

export class DemoError extends Error {
  readonly category: ErrorCategory
  readonly kind: string
  readonly status: number | null

  constructor(
    category: ErrorCategory,
    kind: string,
    message: string,
    status: number | null = null,
  ) {
    super(message)
    this.category = category
    this.kind = kind
    this.status = status
  }
}

export function demoClient(): typeof client {
  if (!demoEndpoint) throw new DemoError('configuration', 'NO_ENDPOINT', '请先配置演示 API 地址')
  return client
}

type BearerHeaders = { Authorization: string }

export function bearer(token: string): BearerHeaders {
  return { Authorization: 'Bearer ' + token }
}

function decode(value: unknown): unknown {
  if (typeof value !== 'string') return value
  try { const parsed: unknown = JSON.parse(value); return parsed } catch { return null }
}

function errorKind(value: unknown): string | null {
  const body = decode(value)
  if (body === null || typeof body !== 'object' || !('ok' in body) || body.ok !== false || !('error' in body)) return null
  const error = body.error
  if (error && typeof error === 'object' && 'kind' in error && typeof error.kind === 'string') return error.kind
  return null
}

function publicMessage(kind: string, fallback: string): string {
  switch (kind) {
    case 'INVALID_INPUT': return '请求参数无效'
    case 'INVALID_CREDENTIALS': return '账号或密码错误'
    case 'UNAUTHENTICATED': return '请重新登录'
    case 'ACCESS_EXPIRED': return '访问令牌已过期'
    case 'FORBIDDEN': return '当前账户没有操作权限'
    case 'NOT_FOUND': return '请求的记录不存在'
    case 'FILE_TOO_LARGE': return '文件超过 2 MiB'
    case 'UNAVAILABLE': return '演示服务暂不可用'
    case 'TASK_REJECTED': return '示例服务拒绝了该事项'
    default: return fallback
  }
}

export function demoError(error: unknown): DemoError {
  if (error instanceof DemoError) return error
  if (un.isCancel(error)) return new DemoError('cancelled', 'CANCELLED', '操作已取消')
  if (isUnError(error)) {
    if (error.response?.status) {
      const status = error.response.status
      const kind = errorKind(error.response.data) ?? 'HTTP_ERROR'
      return new DemoError('http', kind, publicMessage(kind, `请求失败（HTTP ${status}）`), status)
    }
  }
  // #ifdef WEB
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return new DemoError('offline', 'OFFLINE', '网络已断开')
  }
  // #endif
  if (isUnError(error) && (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED')) {
    return new DemoError('timeout', 'TIMEOUT', '请求超时')
  }
  return new DemoError('network', 'NETWORK', '无法连接演示服务')
}

export function readDemoResult<T>(value: unknown, read: (result: unknown) => T): T {
  const body = decode(value)
  if (body && typeof body === 'object' && 'ok' in body && body.ok === true && 'result' in body) {
    try { return read(body.result) } catch {
      throw new DemoError('business', 'INVALID_RESPONSE', '演示服务响应无效')
    }
  }
  const kind = errorKind(body) ?? 'INVALID_RESPONSE'
  throw new DemoError('business', kind, publicMessage(kind, '演示服务响应无效'))
}

export async function sendDemoJson<T>(config: UnConfig<unknown>, read: (result: unknown) => T): Promise<T> {
  try {
    const response = await demoClient().request<unknown>(config)
    const result = readDemoResult(response.data, read)
    recordEvent('network', 'info', response.status ?? 0)
    return result
  } catch (error: unknown) {
    const failure = demoError(error)
    recordEvent('network', failure.category === 'cancelled' ? 'warn' : 'error', failure.status ?? 0)
    throw failure
  }
}
