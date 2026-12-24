import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import Puzzles from './Puzzles.jsx'
import * as api from './api.js'

vi.mock('./api.js', () => ({ getPuzzles: vi.fn(), tryPuzzle: vi.fn(), getPuzzleHint: vi.fn() }))

const board = Array.from({ length: 9 }, () => Array(9).fill(0))
const puzzle = (id) => ({ id, title: `Puzzle ${id}`, level: 'Beginner', kind: 'capture', moves: 1, board, target: [0, 0] })

test('an answer for a puzzle you have left is ignored', async () => {
  api.getPuzzles.mockResolvedValue({ daily: '1', puzzles: [puzzle('1'), puzzle('2')] })
  let answer
  api.tryPuzzle.mockReturnValue(new Promise((done) => (answer = done)))
  render(<Puzzles initialId="1" />)
  await userEvent.click(await screen.findByLabelText('point 4,4'))
  await userEvent.click(screen.getByRole('button', { name: 'Next puzzle' }))
  await act(async () => {
    answer({ status: 'solved', board, reply: null })
    await new Promise((done) => setTimeout(done, 750))
  })
  expect(screen.queryByText('Solved')).toBeNull()
  expect(screen.getByLabelText('point 4,4')).toBeTruthy()
})
