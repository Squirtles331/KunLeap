// #ifdef WEB
import { demoEndpoint, demoMock } from '../../network/demo'
import type { DemoEvent } from './sse'
import { createStreamDecoder } from './sse-stream'

type StreamResult = { kind: string, status: number }
export const streamTimeoutSeconds = 6
export const streamSupported = typeof window === 'object' && typeof window.fetch === 'function'
  && typeof AbortController === 'function' && typeof ReadableStream === 'function' && typeof TextDecoder === 'function'

function validEvent(index: number, item: DemoEvent): boolean {
  if (index === 0) return item.event === 'message' && item.data.trim().length > 0 && item.data.length <= 64
  if (index === 1) return item.event === 'progress' && item.data === '2/2'
  return index === 2 && item.event === 'done' && item.data === 'OK'
}

// 仅本机 Mock 的 Web 演示需要逐块读取响应体。普通业务请求仍经 uni-network。
export async function readHttpStream(
  controller: AbortController,
  receive: (item: DemoEvent) => void,
): Promise<StreamResult> {
  if (!demoMock || !streamSupported) return { kind: 'unavailable', status: 0 }
  const signal = controller.signal
  let status = 0
  let timedOut = false
  let ended = false
  const deadline = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, streamTimeoutSeconds * 1000)
  try {
    const response = await window.fetch(demoEndpoint + '/demo/v1/stream', {
      signal, method: 'GET', headers: { Accept: 'text/event-stream' },
      credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer',
    })
    status = response.status
    if (status !== 200) return { kind: 'http', status }
    const type = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
    if (type !== 'text/event-stream' || response.body == null) return { kind: 'invalid', status }
    const decode = createStreamDecoder()
    const reader = response.body.getReader()
    let count = 0
    try {
      while (!signal.aborted) {
        const chunk = await reader.read()
        if (signal.aborted) break
        let items: DemoEvent[] = []
        try {
          items = decode(chunk.done ? null : chunk.value)
        } catch {
          return { kind: 'invalid', status }
        }
        for (const item of items) {
          if (!validEvent(count, item)) return { kind: 'invalid', status }
          receive(item)
          count++
        }
        if (chunk.done) {
          ended = true
          return { kind: count === 3 ? 'done' : 'invalid', status }
        }
      }
    } finally {
      reader.releaseLock()
    }
  } catch {
    if (!signal.aborted) return { kind: 'network', status }
  } finally {
    window.clearTimeout(deadline)
    if (!ended) controller.abort()
  }
  return { kind: timedOut ? 'timeout' : 'stopped', status }
}
// #endif
