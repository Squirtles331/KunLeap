// 只保留允许的事件类型与整数状态，禁止传入 URL、正文、异常消息或用户标识。
const events: string[] = []
const areas: string[] = ['app', 'network', 'navigation', 'storage', 'playground']
const levels: string[] = ['info', 'warn', 'error']
let minimum = 0
type ErrorReporter = (area: string, status: number) => void
let reporter: ErrorReporter | null = null

export function setErrorReporter(next: ErrorReporter | null): void {
  reporter = next
}

export function setLogLevel(level: string): void {
  const index = levels.indexOf(level)
  if (index < 0) throw new Error('Unknown log level')
  minimum = index
}

export function recordEvent(area: string, level: string, status: number): void {
  if (!areas.includes(area) || levels.indexOf(level) < minimum) return
  const code = Number.isInteger(status) && status >= 0 && status <= 999 ? status : 0
  if (events.length >= 80) events.shift()
  events.push(Date.now().toString() + ' ' + level + ' ' + area + ' ' + code.toString())
  const report = reporter
  if (level === 'error' && report != null) {
    try { report(area, code) } catch {
      // 关闭失效回调，业务错误不能被诊断插件覆盖。
      reporter = null
      if (events.length >= 80) events.shift()
      events.push(Date.now().toString() + ' warn app 4')
    }
  }
}

export function readDiagnostics(): string[] {
  return events.slice()
}

export function exportDiagnostics(): string {
  return events.join('\n')
}

export function clearDiagnostics(): void {
  events.length = 0
}
