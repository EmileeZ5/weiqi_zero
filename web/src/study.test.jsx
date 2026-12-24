import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Games from './Games.jsx'
import Puzzles from './Puzzles.jsx'
import * as api from './api.js'
import { replayFrames } from './replay.js'

vi.mock('./api.js', () => ({
  getRecords: vi.fn(),
  getRecord: vi.fn(),
  replayRecord: vi.fn(),
  getPuzzles: vi.fn(),
  tryPuzzle: vi.fn(),
  getPuzzleHint: vi.fn(),
  getAnalysisStatus: vi.fn(),
}))

const replay = {
  size: 9,
  black: 'Ann',
  white: 'Bo',
  result: 'B+R',
  date: '',
  event: '',
  black_setup: [],
  white_setup: [],
  moves: [
    { color: 'black', point: [0, 1], captured: [] },
    { color: 'white', point: [0, 0], captured: [] },
    { color: 'black', point: [1, 0], captured: [[0, 0]] },
  ],
}
const empty = () => Array.from({ length: 9 }, () => Array(9).fill(0))
const puzzle = (id, title) => ({
  id,
  title,
  level: 'Beginner',
  kind: 'capture',
  board: empty(),
  target: [4, 4],
  moves: 1,
})

beforeEach(() => {
  vi.resetAllMocks()
  window.localStorage.clear()
})
afterEach(cleanup)

describe('replay', () => {
  it('builds each position, removing captured stones', () => {
    const frames = replayFrames(replay)
    expect(frames).toHaveLength(4)
    expect(frames[2].board[0][0]).toBe(-1)
    expect(frames[3].board[0][0]).toBe(0)
    expect(frames[3].captures.black).toBe(1)
  })

  it('jumps to a typed move number', async () => {
    api.getRecords.mockResolvedValue([{ id: 'a', black: 'Ann', white: 'Bo', moves: 3 }])
    api.getRecord.mockResolvedValue(replay)
    render(<Games />)
    await userEvent.click(await screen.findByRole('button', { name: /ann vs bo/i }))
    const box = screen.getByRole('spinbutton', { name: 'Go to move' })
    await userEvent.clear(box)
    await userEvent.type(box, '3{Enter}')
    expect(screen.getByText('Move 3 of 3')).toBeTruthy()
  })

  it('imports games into folders and searches them', async () => {
    api.getRecords.mockResolvedValue([])
    api.replayRecord.mockResolvedValue({ ...replay, black: 'Zed', event: 'Spring Cup' })
    render(<Games />)
    await userEvent.type(screen.getByRole('textbox', { name: 'New folder name' }), 'Study{Enter}')
    const file = new File(['(;SZ[9])'], 'mine.sgf')
    await userEvent.upload(screen.getByLabelText('Import games'), file)
    expect(await screen.findByRole('button', { name: /zed vs bo.*spring cup/i })).toBeTruthy()
    expect(window.localStorage.getItem('weiqi_library')).toContain('"folder":"Study"')
    await userEvent.type(screen.getByRole('searchbox'), 'winter')
    expect(screen.getByText('No games match your search.')).toBeTruthy()
  })

  it('opens a game from the library and steps through it', async () => {
    api.getRecords.mockResolvedValue([{ id: 'a', black: 'Ann', white: 'Bo', moves: 3 }])
    api.getRecord.mockResolvedValue(replay)
    render(<Games />)
    await userEvent.click(await screen.findByRole('button', { name: /ann vs bo/i }))
    expect(screen.getByText('Move 0 of 3')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Next move' }))
    expect(screen.getByText('Move 1 of 3')).toBeTruthy()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByText('Move 2 of 3')).toBeTruthy()
  })
})

describe('puzzles', () => {
  const data = { daily: 'b', puzzles: [puzzle('a', 'First'), puzzle('b', 'Second')] }

  it('filters and pages a large library', async () => {
    const many = Array.from({ length: 30 }, (_, i) => puzzle(`p${i}`, `Problem ${i + 1}`))
    many[29].level = 'Master'
    api.getPuzzles.mockResolvedValue({ daily: 'p0', puzzles: many })
    render(<Puzzles />)
    expect(await screen.findByText('Page 1 of 2')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Master' }))
    expect(screen.getByRole('button', { name: /problem 30/i })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /problem 2 /i })).toBeNull()
  })

  it('lists puzzles by level and remembers a solved one', async () => {
    api.getPuzzles.mockResolvedValue(data)
    api.tryPuzzle.mockResolvedValue({ status: 'solved', board: empty(), reply: null })
    render(<Puzzles />)
    await userEvent.click(await screen.findByRole('button', { name: 'Solve it' }))
    await userEvent.click(screen.getByRole('button', { name: 'point 4,5' }))
    expect(api.tryPuzzle).toHaveBeenCalledWith('b', [[4, 5]])
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/^Solved/), { timeout: 2000 })
    await userEvent.click(screen.getByRole('button', { name: /all puzzles/i }))
    expect(screen.getByRole('region', { name: 'Puzzle library' }).textContent).toContain('1 of 2 solved')
  })

  it('gives a hint as a board coordinate', async () => {
    api.getPuzzles.mockResolvedValue(data)
    api.getPuzzleHint.mockResolvedValue({ point: [0, 0] })
    render(<Puzzles />)
    await userEvent.click(await screen.findByRole('button', { name: 'Solve it' }))
    await userEvent.click(screen.getByRole('button', { name: 'Hint' }))
    expect(await screen.findByText('Try A9.')).toBeTruthy()
  })
})
