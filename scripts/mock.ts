import { readEndpoint } from './endpoints.ts'

export const mockOrigin = 'http://127.0.0.1:5192'

function option(args: string[], key: string): string | null {
  const matches = args.filter(arg => arg === key || arg.startsWith(key + '='))
  if (matches.length === 0) return null
  const match = matches[0]
  const value = match === key ? args[args.indexOf(key) + 1] : match?.slice(key.length + 1)
  if (matches.length !== 1 || !value || value.startsWith('-')) throw new Error('Invalid development option ' + key)
  return value
}

export function planDevelopment(args: string[], automatic: boolean, endpoint: (mode: string) => string | undefined): { mock: boolean; args: string[] } {
  const mode = option(args, '--mode') ?? 'development'
  // 配置错误须明确失败，不能静默切回 Mock。
  if (automatic && readEndpoint(endpoint(mode), false) !== '') return { mock: false, args }
  const host = option(args, '--host') ?? '127.0.0.1'
  const port = option(args, '--port') ?? '5190'
  if (!['localhost', '127.0.0.1'].includes(host) || !['5190', '5173'].includes(port)) {
    throw new Error('Mock supports localhost or 127.0.0.1 on port 5190 or 5173. Use dev:h5 for a separate server.')
  }
  const launch = [...args]
  if (option(args, '--host') == null) launch.push('--host', host)
  if (option(args, '--port') == null) launch.push('--port', port)
  if (!args.includes('--strictPort')) launch.push('--strictPort')
  return { mock: true, args: launch }
}

// 只接收启动进程传入的开关，不能因地址相似、.env 或普通生产构建显示演示凭据。
export function mockEnabled(flag: string | undefined, api: string, h5: boolean, build: boolean, isolatedTest: boolean): boolean {
  if (flag == null || flag === 'false') return false
  if (flag !== 'true' || api !== mockOrigin || !h5 || (build && !isolatedTest)) {
    throw new Error('KUNLEAP_MOCK is restricted to the local H5 Mock or the isolated H5 test build.')
  }
  return true
}
