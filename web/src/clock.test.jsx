import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import Clock, { clockText } from './Clock.jsx'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

test('times read as minutes, then tenths at the end', () => {
  expect(clockText(605)).toBe('10:05')
  expect(clockText(9.44)).toBe('9.4')
  expect(clockText(-1)).toBe('0.0')
})

test('after the main time it shows the byo-yomi period and how many are left', () => {
  vi.useFakeTimers()
  render(<Clock seconds={91} periods={3} periodSeconds={30} running />)
  expect(screen.getByRole('timer').textContent).toBe('1.0')
  act(() => vi.advanceTimersByTime(2000))
  expect(screen.getByRole('timer').textContent).toBe('0:29 ×3')
  act(() => vi.advanceTimersByTime(30000))
  expect(screen.getByRole('timer').textContent).toBe('0:29 ×2')
})

test('a running clock counts down and reports the flag once', () => {
  vi.useFakeTimers()
  const onFlag = vi.fn()
  render(<Clock seconds={2} running onFlag={onFlag} />)
  act(() => vi.advanceTimersByTime(1000))
  expect(screen.getByRole('timer').textContent).toBe('1.0')
  act(() => vi.advanceTimersByTime(3000))
  expect(onFlag).toHaveBeenCalledTimes(1)
})
