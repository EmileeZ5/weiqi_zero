import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import MiniBoard from './MiniBoard.jsx'
import { yearOf } from './sgf.js'

afterEach(cleanup)

test('a game record date is shown as its year', () => {
  expect(yearOf('1835-08-13,15,18,21')).toBe('1835')
  expect(yearOf('1933-10-16..1934-01-29')).toBe('1933')
  expect(yearOf('')).toBe('')
  expect(yearOf(undefined)).toBe('')
})

test('a small puzzle board marks the stone to capture', () => {
  const board = Array.from({ length: 9 }, () => Array(9).fill(0))
  board[0][1] = 2
  board[1][1] = 1
  const { container } = render(<MiniBoard board={board} target={[0, 1]} />)
  expect(container.querySelectorAll('.mark')).toHaveLength(1)
})
