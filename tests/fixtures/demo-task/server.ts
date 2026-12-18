import { createHash, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import { pathToFileURL } from 'node:url'
import { dateKey, isTaskDate, matchesDueDate, offsetDay } from '../../../src/types/task-date.ts'
import type { DemoFile, DemoSession, DemoTask, DemoUser, TaskInput, TaskPriority, TaskQuery, TaskStats, TaskStatus } from '../../../src/types/demo-task.ts'

type Account = { password: string; user: DemoUser }
type Session = {
  user: DemoUser
  active: boolean
  accessToken: string
  refreshToken: string
  previousLogoutHash: string
  expires: number
  downloads: Set<ServerResponse>
}
type StoredFile = { bytes: Buffer; userId: string | null }
type ServiceState = { refreshDelay: number; rejectRefresh: boolean; readDelay: number; fileDelay: number; accessLifetime: number }
export type DemoService = { server: Server; counts: Map<string, number>; state: ServiceState; expire: () => void }
type ServiceResult = { text: string } | DemoSession | DemoUser | DemoTask | DemoFile | TaskStats | { items: DemoTask[]; page: number; pageSize: number; total: number } | null

const prefix = '/demo/v1'
const fileLimit = 2 * 1024 * 1024
const statuses = ['pending', 'in_progress', 'done']
const priorities = ['low', 'normal', 'high']
const accounts = new Map<string, Account>([
  ['editor', { password: 'demo-editor', user: { id: 'editor', name: '演示编辑者', role: 'editor' } }],
  ['reader', { password: 'demo-reader', user: { id: 'reader', name: '演示只读者', role: 'reader' } }],
])
const origins = new Set(['http://127.0.0.1:5190', 'http://localhost:5190', 'http://127.0.0.1:5173', 'http://localhost:5173'])

class DemoFailure extends Error {
  readonly status: number
  readonly kind: string

  constructor(status: number, kind: string, message: string) {
    super(message)
    this.status = status
    this.kind = kind
  }
}
function failure(status: number, kind: string, message: string): never {
  throw new DemoFailure(status, kind, message)
}
function reply(response: ServerResponse, result: ServiceResult, status: number = 200): void {
  response.writeHead(status, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify({ ok: true, result }))
}
async function body(request: IncomingMessage, limit: number): Promise<Buffer> {
  let size = 0
  const chunks: Buffer[] = []
  // Drain oversized requests so the client receives the HTTP 413.
  for await (const chunk of request) {
    const value: unknown = chunk
    if (!Buffer.isBuffer(value)) failure(400, 'INVALID_INPUT', '请求正文无效')
    size += value.length
    if (size <= limit) chunks.push(value)
  }
  if (size > limit) failure(413, 'FILE_TOO_LARGE', '请求超过大小限制')
  return Buffer.concat(chunks)
}
function isJsonObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

async function json(request: IncomingMessage): Promise<Record<string, unknown>> {
  const bytes = await body(request, 8192)
  try {
    const value: unknown = JSON.parse(bytes.toString('utf8'))
    if (isJsonObject(value)) return value
  } catch {
    // The response uses the same public error for every invalid JSON input.
  }
  failure(400, 'INVALID_INPUT', '请求正文无效')
}
function isStatus(value: unknown): value is TaskStatus {
  return value === 'pending' || value === 'in_progress' || value === 'done'
}

function isPriority(value: unknown): value is TaskPriority {
  return value === 'low' || value === 'normal' || value === 'high'
}

function readDueFilter(query: URLSearchParams): TaskQuery {
  const dueDate = query.get('dueDate')
  const dueFrom = query.get('dueFrom')
  const dueTo = query.get('dueTo')
  const undated = query.get('undated')
  const hasRange = dueFrom !== null || dueTo !== null
  if (['dueDate', 'dueFrom', 'dueTo', 'undated'].some(key => query.getAll(key).length > 1) ||
      [dueDate, dueFrom, dueTo].some(value => value !== null && !isTaskDate(value)) ||
      (undated !== null && (undated !== '1' || dueDate !== null || hasRange)) ||
      (dueDate !== null && hasRange) || (dueFrom !== null && dueTo !== null && dueFrom > dueTo)) {
    failure(400, 'INVALID_INPUT', '到期日期无效')
  }
  if (undated === '1') return { undated }
  if (dueDate !== null) return { dueDate }
  return { dueFrom: dueFrom ?? undefined, dueTo: dueTo ?? undefined }
}

function taskInput(input: Record<string, unknown>): TaskInput {
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  const date = input.dueDate
  const dateValid = date === '' || (typeof date === 'string' && isTaskDate(date))
  if (!title || [...title].length > 80 || typeof input.description !== 'string' ||
      [...input.description].length > 1000 || !isStatus(input.status) ||
      !isPriority(input.priority) || typeof date !== 'string' || !dateValid) {
    failure(400, 'INVALID_INPUT', '事项字段无效')
  }
  if (title === 'TEST_REJECTED') failure(200, 'TASK_REJECTED', '示例服务拒绝了该事项')
  return { title, description: input.description, status: input.status, priority: input.priority, dueDate: date }
}

export function createDemoService(): DemoService {
  const sessionByRefresh = new Map<string, Session>()
  const sessionByAccess = new Map<string, Session>()
  const files = new Map<string, StoredFile>()
  const counts = new Map<string, number>()
  const state: ServiceState = { refreshDelay: 0, rejectRefresh: false, readDelay: 0, fileDelay: 0, accessLifetime: 300_000 }
  const today = new Date()
  const createdAt = today.toISOString()
  // 让初次登录即可体验筛选、不同权限与统计，实例之间不共享修改。
  const samples: TaskInput[] = [
    { title: '示例事项', description: 'KunLeap 本地测试数据', status: 'pending', priority: 'normal', dueDate: dateKey(today) },
    { title: '核对发布清单', description: '检查本次迭代的待办和负责人。', status: 'in_progress', priority: 'high', dueDate: dateKey(offsetDay(today, 1)) },
    { title: '预约评审会议', description: '确定空闲时段并准备议程。', status: 'pending', priority: 'low', dueDate: dateKey(offsetDay(today, -1)) },
    { title: '整理访谈记录', description: '归纳本周收集的反馈。', status: 'done', priority: 'normal', dueDate: '' },
    { title: '复测登录流程', description: '确认只读账号不能修改事项。', status: 'done', priority: 'high', dueDate: '' },
  ]
  const tasks = new Map<string, DemoTask>()
  samples.forEach((input, index) => {
    const id = 'demo-00' + String(index + 1)
    tasks.set(id, { ...input, id, createdAt, updatedAt: createdAt })
  })

  function issue(session: Session): DemoSession {
    if (session.accessToken) sessionByAccess.delete(session.accessToken)
    if (session.refreshToken) {
      // 刷新结果在途时，客户端可能还在用上一代凭据退出。只留一代摘要供退出匹配。
      sessionByRefresh.delete(session.refreshToken)
      session.previousLogoutHash = createHash('sha256').update(session.refreshToken).digest('hex')
    }
    session.accessToken = randomUUID()
    session.refreshToken = randomUUID()
    session.expires = Date.now() + state.accessLifetime
    sessionByAccess.set(session.accessToken, session)
    sessionByRefresh.set(session.refreshToken, session)
    return { user: session.user, accessToken: session.accessToken, refreshToken: session.refreshToken }
  }
  function revoke(session: Session): void {
    session.active = false
    sessionByAccess.delete(session.accessToken)
    sessionByRefresh.delete(session.refreshToken)
    session.previousLogoutHash = ''
    // 文件流可能已发出 200 和部分正文，退出时只能中断该会话的传输。
    for (const response of session.downloads) response.destroy()
  }
  function authorized(request: IncomingMessage): Session {
    const grant = request.headers.authorization?.match(/^Bearer (.+)$/)
    const token = grant?.[1]
    const session = token === undefined ? undefined : sessionByAccess.get(token)
    if (!session?.active) failure(401, 'UNAUTHENTICATED', '请登录')
    if (session.expires <= Date.now()) failure(401, 'ACCESS_EXPIRED', '访问令牌已过期')
    return session
  }
  function editor(user: DemoUser): void {
    if (user.role !== 'editor') failure(403, 'FORBIDDEN', '只读账户不能执行此操作')
  }
  async function pause(ms: number, response?: ServerResponse): Promise<void> {
    if (ms <= 0 || response?.destroyed) return
    await new Promise<void>(resolve => {
      let timer: ReturnType<typeof setTimeout>
      function finish(): void {
        clearTimeout(timer)
        response?.off('close', finish)
        resolve()
      }
      timer = setTimeout(finish, ms)
      response?.once('close', finish)
    })
  }
  async function waitForDrain(response: ServerResponse): Promise<void> {
    if (response.destroyed) return
    await new Promise<void>(resolve => {
      function finish(): void {
        response.off('close', finish)
        response.off('drain', finish)
        resolve()
      }
      response.once('close', finish)
      response.once('drain', finish)
    })
  }

  async function stream(response: ServerResponse): Promise<void> {
    response.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' })
    // 故意在“你”的首字节之后分段，客户端不能将每段单独按 UTF-8 解码。
    const preamble = ': ready\r\ndata: '
    const message = Buffer.from(preamble + '你好，KunLeap\r\n\r\n')
    const split = Buffer.byteLength(preamble) + 1
    const chunks = [message.subarray(0, split), message.subarray(split), Buffer.from('event: progress\ndata: 2/2\n\n')]
    for (const [index, chunk] of chunks.entries()) {
      if (response.destroyed) return
      if (!response.write(chunk)) await waitForDrain(response)
      await pause(index === 0 ? 300 : 750, response)
    }
    if (!response.destroyed) response.end('event: done\ndata: OK\n\n')
  }

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const origin = request.headers.origin
    response.setHeader('Cache-Control', 'no-store')
    if (origin && !origins.has(origin)) failure(403, 'FORBIDDEN', '测试服务不允许该来源')
    if (origin) response.setHeader('Access-Control-Allow-Origin', origin)
    response.setHeader('Vary', 'Origin')
    response.setHeader('Access-Control-Allow-Headers', 'authorization, content-type')
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS')
    if (request.method === 'OPTIONS') {
      response.writeHead(204).end()
      return
    }
    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    if (!url.pathname.startsWith(prefix + '/')) failure(404, 'NOT_FOUND', '接口不存在')
    const path = url.pathname.slice(prefix.length)
    const key = request.method + ' ' + path
    counts.set(key, (counts.get(key) ?? 0) + 1)
    if (key === 'GET /stream') {
      if (request.headers.authorization != null || request.headers.cookie != null || url.search !== '') {
        failure(400, 'INVALID_REQUEST', '演示事件流不接收凭据或查询参数')
      }
      return stream(response)
    }
    if (key === 'GET /public/notice') {
      if (request.headers.authorization != null) failure(400, 'INVALID_REQUEST', '公开公告不接收登录凭据')
      response.setHeader('Cache-Control', 'private, no-cache')
      return reply(response, { text: 'Mock · KunLeap' })
    }
    if (key === 'POST /session/login') {
      const input = await json(request)
      const account = typeof input.username === 'string' ? accounts.get(input.username) : undefined
      if (!account || account.password !== input.password) failure(401, 'INVALID_CREDENTIALS', '账号或密码错误')
      reply(response, issue({
        user: account.user, active: true, accessToken: '', refreshToken: '', previousLogoutHash: '', expires: 0,
        downloads: new Set<ServerResponse>(),
      }))
      return
    }
    if (key === 'POST /session/refresh' || key === 'POST /session/logout') {
      const { refreshToken } = await json(request)
      const session = typeof refreshToken === 'string' ? sessionByRefresh.get(refreshToken) : undefined
      if (path.endsWith('/logout')) {
        if (session) revoke(session)
        else if (typeof refreshToken === 'string') {
          const hash = createHash('sha256').update(refreshToken).digest('hex')
          for (const active of sessionByRefresh.values()) {
            if (active.previousLogoutHash === hash) {
              revoke(active)
              break
            }
          }
        }
        reply(response, null)
        return
      }
      await pause(state.refreshDelay)
      if (state.rejectRefresh || !session?.active || session.refreshToken !== refreshToken) {
        failure(401, 'UNAUTHENTICATED', '演示会话已失效')
      }
      reply(response, issue(session))
      return
    }

    const session = authorized(request)
    const user = session.user
    if (key === 'GET /session/me') return reply(response, user)
    if (key === 'GET /tasks/stats') {
      const stats: TaskStats = { pending: 0, in_progress: 0, done: 0, total: tasks.size }
      for (const task of tasks.values()) stats[task.status]++
      return reply(response, stats)
    }
    if (key === 'GET /tasks') {
      const query = url.searchParams
      const keyword = query.get('keyword')?.trim().toLowerCase() ?? ''
      const status = query.get('status')
      const priority = query.get('priority')
      const due = readDueFilter(query)
      const page = Number(query.get('page') ?? '1')
      const pageSize = Number(query.get('pageSize') ?? '20')
      if (!Number.isSafeInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 ||
          pageSize > 100 || (status && !statuses.includes(status)) || (priority && !priorities.includes(priority))) {
        failure(400, 'INVALID_INPUT', '筛选或分页参数无效')
      }
      // 场景只属于本次已鉴权的列表读取，不能改动共享的延时或事项数据。
      const scenarios = query.getAll('mock')
      if (scenarios.length > 1) failure(400, 'INVALID_INPUT', '不能重复指定 Mock 场景')
      switch (scenarios[0]) {
        case 'empty':
          return reply(response, { items: [], page, pageSize, total: 0 })
        case 'unavailable':
          return failure(503, 'UNAVAILABLE', '演示服务暂不可用')
        case 'invalid':
          return reply(response, { items: [], page, pageSize, total: -1 })
        case 'expired':
          session.expires = 0
          return failure(401, 'ACCESS_EXPIRED', '访问令牌已过期')
        case 'slow':
        case undefined:
          await pause(scenarios[0] === 'slow' ? 1800 : state.readDelay, response)
          if (response.destroyed) return
          authorized(request)
          break
        default:
          return failure(400, 'INVALID_INPUT', '未知的 Mock 场景')
      }
      const items = [...tasks.values()].filter(task => matchesDueDate(task.dueDate, due) && (!status || task.status === status) &&
        (!priority || task.priority === priority) && task.title.toLowerCase().includes(keyword))
      // 新建事项排在首屏，时间相同的预置项沿用原顺序。
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      const offset = (page - 1) * pageSize
      return reply(response, { items: items.slice(offset, offset + pageSize), page, pageSize, total: items.length })
    }
    if (key === 'POST /tasks') {
      editor(user)
      const now = new Date().toISOString()
      const task = { ...taskInput(await json(request)), id: randomUUID(), createdAt: now, updatedAt: now }
      tasks.set(task.id, task)
      return reply(response, task, 201)
    }
    const taskPath = path.match(/^\/tasks\/([\w-]+)$/)
    const taskId = taskPath?.[1]
    if (taskId !== undefined && (request.method === 'GET' || request.method === 'PATCH')) {
      if (request.method === 'PATCH') editor(user)
      const existing = tasks.get(taskId)
      if (!existing) failure(404, 'NOT_FOUND', '事项不存在')
      if (request.method === 'GET') return reply(response, existing)
      const updated = { ...existing, ...taskInput(await json(request)), updatedAt: new Date().toISOString() }
      tasks.set(updated.id, updated)
      return reply(response, updated)
    }
    if (key === 'POST /files') {
      editor(user)
      const bytes = await body(request, fileLimit + 8192)
      let form: FormData
      try {
        form = await new Response(new Uint8Array(bytes), { headers: { 'content-type': request.headers['content-type'] ?? '' } }).formData()
      } catch {
        failure(400, 'INVALID_INPUT', '上传正文无效')
      }
      const file = form.get('file')
      if (!(file instanceof File) || [...form.keys()].length !== 1 ||
          !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(file.name) || file.name.includes('..')) {
        failure(400, 'INVALID_INPUT', '请选择有效的演示文件')
      }
      if (file.size > fileLimit) failure(413, 'FILE_TOO_LARGE', '文件超过 2 MiB')
      await pause(state.fileDelay, response)
      if (response.destroyed) return
      const fileBytes = Buffer.from(await file.arrayBuffer())
      if (response.destroyed) return
      authorized(request)
      const meta = { id: randomUUID(), name: file.name, size: file.size }
      files.set(meta.id, { bytes: fileBytes, userId: user.id })
      return reply(response, meta, 201)
    }
    const filePath = path.match(/^\/files\/([\w-]+)$/)
    const fileId = filePath?.[1]
    if (fileId !== undefined && request.method === 'GET') {
      const file = fileId === 'sample' ? { bytes: Buffer.alloc(128 * 1024, 75), userId: null } : files.get(fileId)
      if (!file) failure(404, 'NOT_FOUND', '文件不存在')
      if (file.userId && file.userId !== user.id) failure(403, 'FORBIDDEN', '无权读取该文件')
      session.downloads.add(response)
      try {
        response.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': file.bytes.length })
        for (let offset = 0; offset < file.bytes.length; offset += 8192) {
          if (offset > 0) await pause(state.fileDelay, response)
          if (response.destroyed) return
          if (!response.write(file.bytes.subarray(offset, offset + 8192))) await waitForDrain(response)
        }
        if (!response.destroyed) response.end()
      } finally {
        session.downloads.delete(response)
      }
      return
    }
    failure(404, 'NOT_FOUND', '接口不存在')
  }

  const server = createServer((request, response) => {
    void handle(request, response).catch((error: unknown): void => {
      if (response.destroyed) return
      const publicError = error instanceof DemoFailure ? error : new DemoFailure(503, 'UNAVAILABLE', '演示服务不可用')
      if (response.headersSent) { response.destroy(); return }
      response.writeHead(publicError.status, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify({ ok: false, error: { kind: publicError.kind, message: publicError.message } }))
    })
  })
  return { server, counts, state, expire(): void {
    for (const session of sessionByAccess.values()) session.expires = 0
  } }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { server } = createDemoService()
  server.listen(5192, '127.0.0.1', () => console.log('DemoTask TEST http://127.0.0.1:5192/demo/v1'))
}
