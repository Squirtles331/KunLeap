import assert from 'node:assert/strict'
import test from 'node:test'
import { createEventReader, sampleChunks } from '../../src/pages/phase0-pages/sse.ts'

test('SSE demo keeps event boundaries when fields, data and CRLF are split', () => {
  const read = createEventReader()
  const expected = [
    { event: 'message', data: 'KunLeap' },
    { event: 'progress', data: '2/2' },
    { event: 'done', data: 'OK' },
  ]
  assert.deepEqual(sampleChunks.flatMap(chunk => read(chunk)), expected)
  const stream = sampleChunks.join('')
  for (let i = 0; i <= stream.length; i++) {
    const next = createEventReader()
    assert.deepEqual([...next(stream.slice(0, i)), ...next(stream.slice(i))], expected)
  }
})

test('SSE demo joins multiline data, ignores comments and waits for a blank line', () => {
  const read = createEventReader()
  assert.deepEqual(read(':ping\nevent: empty\n\nevent: note\rdata: 甲:乙\rdata:  丙\r'), [])
  assert.deepEqual(read('\rdata\n\ndata: unfinished\n'), [
    { event: 'note', data: '甲:乙\n 丙' },
    { event: 'message', data: '' },
  ])
  assert.deepEqual(createEventReader()('\n'), [])
})
