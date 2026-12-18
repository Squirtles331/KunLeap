import assert from 'node:assert/strict'
import test from 'node:test'
import { createStreamDecoder } from '../../src/pages/phase0-pages/sse-stream.ts'

const encoder = new TextEncoder()

test('the HTTP decoder keeps UTF-8, CRLF and multiple event boundaries across every byte split', () => {
	const bytes = encoder.encode(
		'\uFEFF: ready\r\ndata: 你好，KunLeap\r\n\r\nevent: progress\ndata: 2/2\n\nevent: done\ndata: OK\n\n',
	)
	const expected = [
		{ event: 'message', data: '你好，KunLeap' },
		{ event: 'progress', data: '2/2' },
		{ event: 'done', data: 'OK' },
	]
	for (let i = 0; i <= bytes.length; i++) {
		const decode = createStreamDecoder()
		assert.deepEqual(
			[...decode(bytes.subarray(0, i)), ...decode(bytes.subarray(i)), ...decode(null)],
			expected,
		)
	}
	const decode = createStreamDecoder()
	assert.deepEqual(
		Array.from(bytes).flatMap(byte => decode(Uint8Array.of(byte))),
		expected,
	)
	assert.deepEqual(decode(null), [])
})

test('incomplete events stay private to one response and malformed UTF-8 fails even on EOF', () => {
	const first = createStreamDecoder()
	const second = createStreamDecoder()
	assert.deepEqual(first(encoder.encode('data: partial\n')), [])
	assert.deepEqual(second(encoder.encode('\ndata: 第二条\n\n')), [{ event: 'message', data: '第二条' }])
	assert.deepEqual(first(null), [])
	assert.throws(() => first(encoder.encode('\n')))
	const incomplete = createStreamDecoder()
	assert.deepEqual(incomplete(encoder.encode('你').subarray(0, 1)), [])
	assert.throws(() => incomplete(null), TypeError)
	assert.throws(() => createStreamDecoder()(Uint8Array.of(255)), TypeError)
})

test('response size is limited by accumulated bytes before unbounded partial lines can build up', () => {
	const decode = createStreamDecoder()
	const block = encoder.encode('好'.repeat(4096))
	assert.deepEqual(decode(block), [])
	assert.deepEqual(decode(encoder.encode('x'.repeat(4096))), [])
	assert.throws(() => decode(Uint8Array.of(10)), /limit/)
	assert.throws(() => createStreamDecoder()(new Uint8Array(16385)), /limit/)
})
