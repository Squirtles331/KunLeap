import assert from 'node:assert/strict'
import test from 'node:test'
import { agendaDays, dateKey, dueWindow, isTaskDate, matchesDueDate, offsetDay, selectedTaskDay, taskDayTimestamp } from '../../src/types/task-date.ts'

test('agenda uses seven local dates, including today, across month and year boundaries', () => {
  const start = new Date(2026, 11, 31, 23, 55)
  const days = agendaDays(start, false)
  assert.equal(days.length, 7)
  assert.equal(days[0]?.label, '今天')
  assert.equal(days[1]?.key, '2027-01-01')
  assert.equal(days[6]?.key, '2027-01-06')
  assert.equal(agendaDays(start, true)[1]?.label, 'Fri')
  assert.equal(dateKey(offsetDay(start, -1)), '2026-12-30')
  assert.equal(dateKey(start), '2026-12-31')
})

test('task date validation rejects impossible or non-canonical dates', () => {
  assert.equal(isTaskDate('2028-02-29'), true)
  for (const invalid of ['2027-02-29', '2026-13-01', '2026-04-31', '2026-2-01', '2027-01-01Z', '']) {
    assert.equal(isTaskDate(invalid), false)
  }
})

test('按自然日取今天和之后六天，跨年、闰日、未设日期和边界均按本地日历判断', () => {
  const today = new Date(2027, 11, 29, 23, 59)
  const week = dueWindow('week', today)
  assert.deepEqual(week, { dueFrom: '2027-12-29', dueTo: '2028-01-04' })
  assert.deepEqual(dueWindow('today', today), { dueDate: '2027-12-29' })
  for (const day of ['2027-12-29', '2027-12-31', '2028-01-04']) assert.equal(matchesDueDate(day, week), true)
  for (const day of ['', '2027-12-28', '2028-01-05']) assert.equal(matchesDueDate(day, week), false)
  const past = dueWindow('past', new Date(2028, 2, 1))
  assert.deepEqual(past, { dueTo: '2028-02-29' })
  assert.equal(matchesDueDate('', past), false)
  assert.equal(matchesDueDate('2028-02-29', past), true)
  assert.equal(matchesDueDate('', dueWindow('undated', today)), true)
  assert.equal(matchesDueDate('2028-01-01', dueWindow('undated', today)), false)
})

test('Wot date selection keeps the local day, validates scalar timestamps and clamps the picker range', () => {
  const fallback = new Date(2028, 1, 29, 12)
  for (const day of ['1900-01-01', '2028-02-29', '2026-03-08', '2026-11-01', '2100-12-31']) {
    assert.equal(selectedTaskDay(taskDayTimestamp(day, fallback)), day)
  }
  assert.equal(taskDayTimestamp('2026-02-29', fallback), fallback.getTime())
  assert.equal(selectedTaskDay(taskDayTimestamp('1800-02-02', fallback)), '1900-01-01')
  assert.equal(selectedTaskDay(taskDayTimestamp('2101-02-02', fallback)), '2100-12-31')
  assert.equal(selectedTaskDay(['2028-01-01']), '')
  assert.equal(selectedTaskDay(''), '')
  assert.equal(selectedTaskDay(Number.NaN), '')
})
