// #ifdef WEB
import { createEventReader } from './sse.ts'
import type { DemoEvent } from './sse.ts'

// 每个 HTTP 响应单独建立解码器。null 表示 EOF，残缺的 UTF-8 字符必须报错。
export function createStreamDecoder(): (chunk: Uint8Array | null) => DemoEvent[] {
	const decoder = new TextDecoder('utf-8', { fatal: true })
	const read = createEventReader()
	let remaining = 16 * 1024
	let ended = false
	return (chunk: Uint8Array | null): DemoEvent[] => {
		if (ended) throw new Error('SSE response already ended')
		if (chunk === null) {
			ended = true
			return read(decoder.decode())
		}
		// 在转成文本之前限制整个响应，包含注释、未结束的行及多字节字符。
		remaining -= chunk.byteLength
		if (remaining < 0) {
			ended = true
			throw new Error('SSE response exceeds the demo byte limit')
		}
		return read(decoder.decode(chunk, { stream: true }))
	}
}
// #endif
