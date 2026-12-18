import assert from 'node:assert/strict'
import test from 'node:test'
import { readToolResults } from '../fixtures/v05-tools.ts'

test('dayjs handles UTC boundaries and strict leap dates', () => {
  const result = readToolResults()
  assert.equal(result.leapRollover, '2024-03-01 00:00:00Z')
  assert.equal(result.yearRollover, '2027-01-01')
  assert.equal(result.validLeapDate, true)
  assert.equal(result.invalidLeapDate, false)
})

test('es-toolkit preserves order, handles empty arrays and rejects zero chunk size', () => {
  const result = readToolResults()
  assert.deepEqual(result.unique, [3, 1, 2])
  assert.deepEqual(result.chunks, [[1, 2], [3]])
  assert.deepEqual(result.emptyChunks, [])
  assert.equal(result.rejectsZeroChunkSize, true)
  assert.equal(result.emptySum, 0)
})
