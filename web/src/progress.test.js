import { afterEach, vi } from 'vitest'
import { recordSolve, streak } from './progress.js'

const TZ = process.env.TZ
afterEach(() => {
  vi.useRealTimers()
  process.env.TZ = TZ
  window.localStorage.clear()
})

test('the puzzle streak counts days where you live, not UTC days', () => {
  process.env.TZ = 'America/Los_Angeles'
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-03-02T10:00:00-08:00'))
  recordSolve('a')
  // The same evening, already tomorrow in UTC: still one day.
  vi.setSystemTime(new Date('2026-03-02T20:00:00-08:00'))
  recordSolve('b')
  expect(streak()).toBe(1)
  vi.setSystemTime(new Date('2026-03-03T09:00:00-08:00'))
  recordSolve('c')
  expect(streak()).toBe(2)
})
