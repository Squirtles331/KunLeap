// 仅处理演示用的已解码文本块。这里不建立网络连接，也不做重连或事件 ID 管理。
export type DemoEvent = { event: string, data: string }

export function createEventReader(): (chunk: string) => DemoEvent[] {
  let line = ''
  let afterCR = false
  let event = ''
  let data: string[] = []
  return (chunk: string): DemoEvent[] => {
    const events: DemoEvent[] = []
    for (let i = 0; i < chunk.length; i++) {
      const char = chunk.charAt(i)
      // CR 和 LF 可能被拆到两个块里。遇到 CR 立即结算行，紧随的 LF 忽略一次。
      const skip = afterCR && char === '\n'
      afterCR = char === '\r'
      if (skip) continue
      if (char !== '\n' && !afterCR) {
        line += char
        continue
      }
      if (line.length === 0) {
        if (data.length > 0) events.push({ event: event.length === 0 ? 'message' : event, data: data.join('\n') })
        event = ''
        data = []
        continue
      }
      const colon = line.indexOf(':')
      const field = colon < 0 ? line : line.substring(0, colon)
      const value = colon < 0 ? '' : line.substring(colon + 1)
      const content = value.startsWith(' ') ? value.substring(1) : value
      if (field === 'event') event = content
      if (field === 'data') data.push(content)
      line = ''
    }
    return events
  }
}

export const sampleChunks: string[] = [
  ': ready\r\nda',
  'ta: Kun',
  'Leap\r\n\r',
  '\nevent: progress\ndata: 2/2\n\n',
  'event: done\ndata: OK\n\n',
]
