import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import PlayButton from './PlayButton.jsx'

function Moves({ from = 0 }) {
  const [move, setMove] = useState(from)
  return (<><p>at {move}</p><PlayButton move={move} total={3} onMove={setMove} /></>)
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

const wait = () => act(() => vi.advanceTimersByTime(900))
const press = (name) => fireEvent.click(screen.getByRole('button', { name }))

test('plays a game through by itself and can be paused', () => {
  render(<Moves />)
  press('Play')
  wait()
  expect(screen.getByText('at 1')).toBeTruthy()
  press('Pause')
  wait()
  expect(screen.getByText('at 1')).toBeTruthy()
})

test('stops at the end, and Play then starts again from the beginning', () => {
  render(<Moves from={2} />)
  press('Play')
  wait()
  expect(screen.getByText('at 3')).toBeTruthy()
  press('Play')
  expect(screen.getByText('at 0')).toBeTruthy()
})

test('can play faster, up to eight times, and then returns to normal', () => {
  render(<Moves />)
  press('Speed 1×')
  press('Play')
  act(() => vi.advanceTimersByTime(450))
  expect(screen.getByText('at 1')).toBeTruthy()
  press('Speed 2×')
  press('Speed 4×')
  press('Speed 8×')
  expect(screen.getByRole('button', { name: 'Speed 1×' })).toBeTruthy()
})

test('stepping by hand pauses the playing', () => {
  function Stepped() {
    const [move, setMove] = useState(0)
    return (<><p>at {move}</p><button onClick={() => setMove(2)}>jump</button><PlayButton move={move} total={9} onMove={setMove} /></>)
  }
  render(<Stepped />)
  press('Play')
  press('jump')
  wait()
  expect(screen.getByText('at 2')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy()
})
