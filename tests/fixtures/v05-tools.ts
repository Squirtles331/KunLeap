import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc.js'
import customParseFormat from 'dayjs/plugin/customParseFormat.js'
import { chunk, uniq } from 'es-toolkit/array'
import { sum } from 'es-toolkit/math'

dayjs.extend(utc)
dayjs.extend(customParseFormat)

type ToolResults = {
  leapRollover: string
  yearRollover: string
  validLeapDate: boolean
  invalidLeapDate: boolean
  unique: number[]
  chunks: number[][]
  emptyChunks: number[][]
  rejectsZeroChunkSize: boolean
  emptySum: number
}

export function readToolResults(): ToolResults {
  let rejectsZeroChunkSize = false
  try {
    chunk([1], 0)
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('greater than zero')) throw error
    rejectsZeroChunkSize = true
  }
  return {
    leapRollover: dayjs.utc('2024-02-29T23:59:59Z').add(1, 'second').format('YYYY-MM-DD HH:mm:ss[Z]'),
    yearRollover: dayjs.utc('2026-12-31').add(1, 'day').format('YYYY-MM-DD'),
    validLeapDate: dayjs('2024-02-29', 'YYYY-MM-DD', true).isValid(),
    invalidLeapDate: dayjs('2025-02-29', 'YYYY-MM-DD', true).isValid(),
    unique: uniq([3, 1, 3, 2]),
    chunks: chunk([1, 2, 3], 2),
    emptyChunks: chunk([], 2),
    rejectsZeroChunkSize,
    emptySum: sum([]),
  }
}
