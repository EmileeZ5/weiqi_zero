import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import GamePage from './GamePage.jsx'

afterEach(cleanup)

const game = (changes) => ({
  id: 'g', size: 9, board: Array.from({ length: 9 }, () => Array(9).fill(0)), mode: 'online',
  you: 'black', human: 'black', to_play: 'white', over: false, waiting: false, moves: [[4, 4]],
  last_move: null, territory: [], ...changes,
})
const show = (changes, onDraw = () => {}) => render(<GamePage game={game(changes)} onDraw={onDraw} />)
const button = (name) => screen.queryByRole('button', { name })

test('an unfinished game cannot be downloaded', () => {
  show({})
  expect(button('Download SGF')).toBeNull()
})

test('the computer is not offered a draw', () => {
  show({ mode: 'ai' })
  expect(button('Draw')).toBeNull()
  expect(button('Resign')).toBeTruthy()
})

test('a friend’s offer can be accepted or declined', () => {
  const onDraw = vi.fn()
  show({ draw_offer: 'white' }, onDraw)
  button('Decline').click()
  button('Accept').click()
  expect(onDraw.mock.calls).toEqual([[false], []])
})

test('your own offer waits for an answer', () => {
  show({ draw_offer: 'black' })
  expect(button('Draw offered').disabled).toBe(true)
})
