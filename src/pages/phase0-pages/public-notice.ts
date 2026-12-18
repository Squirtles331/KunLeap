type NoticeContent = { text?: string }
export type NoticeData = { ok?: boolean, result?: NoticeContent | null }
export type NoticeResponse = { status: number, data: NoticeData | null }
export type NoticeResult = { text: string, source: 'network' | 'cache' | 'retry' }
export type NoticeReader = {
  read: (refresh: boolean) => Promise<NoticeResult>
  clear: () => void
}
type CachedNotice = { text: string, savedAt: number }

function noticeText(response: NoticeResponse): string {
  if (response.status !== 200) throw new Error('NOTICE_HTTP_ERROR')
  const body = response.data
  const text = body?.result?.text
  if (body?.ok !== true || typeof text !== 'string' || text.length > 100 || text.trim().length === 0) {
    throw new Error('NOTICE_INVALID')
  }
  return text
}

// 仅用于本机 Mock 的公开公告 GET。缓存与在途请求都属于当前面板实例。
export function createNoticeReader(request: () => Promise<NoticeResponse>, now: () => number): NoticeReader {
  let cached: CachedNotice | null = null
  let pending: Promise<NoticeResult> | null = null
  let revision = 0

  async function load(version: number): Promise<NoticeResult> {
    let response = await request()
    if (version !== revision) throw new Error('NOTICE_CLEARED')
    const retry = response.status === 503
    if (retry) {
      response = await request()
      if (version !== revision) throw new Error('NOTICE_CLEARED')
    }
    const text = noticeText(response)
    cached = { text, savedAt: now() }
    return { text, source: retry ? 'retry' : 'network' }
  }

  const read = (refresh: boolean): Promise<NoticeResult> => {
    if (pending !== null) return pending
    if (!refresh && cached !== null) {
      const age = now() - cached.savedAt
      if (age >= 0 && age < 30000) return Promise.resolve<NoticeResult>({ text: cached.text, source: 'cache' })
      cached = null
    }
    const version = revision
    pending = load(version).finally(() => {
      // clear 后可能已有新的读取，旧请求结束时不能移除新请求。
      if (version === revision) pending = null
    })
    return pending
  }

  const clear = (): void => {
    revision++
    cached = null
    pending = null
  }

  return { read, clear }
}
