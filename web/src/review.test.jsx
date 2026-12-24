import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import ReplayViewer from './ReplayViewer.jsx'
import * as api from './api.js'

vi.mock('./api.js', () => ({ getAnalysisStatus: vi.fn(), analyse: vi.fn() }))
afterEach(cleanup)

const replay = {
  size: 9, black: 'A', white: 'B', result: '', date: '', event: '', black_setup: [], white_setup: [],
  moves: [{ color: 'black', point: [0, 0], captured: [] }],
}
const summary = { accuracy: 33, counts: { blunder: 1 } }

test('a review shows the verdict and marks the better move on the board', async () => {
  api.getAnalysisStatus.mockResolvedValue({ available: true })
  api.analyse.mockResolvedValue({
    positions: [{ winrate: 0.5, lead: 0, best: [4, 4] }, { winrate: 0.1, lead: -11, best: [2, 2] }],
    verdicts: [{ label: 'blunder', loss: 11, notes: [{ text: 'Captures {n} stones.', vars: { n: 2 } }], better: [] }],
    black: summary,
    white: { accuracy: 100, counts: {} },
  })
  render(<ReplayViewer replay={replay} onClose={() => {}} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Game review' }))
  await userEvent.click(await screen.findByRole('button', { name: /move 1/i }))
  expect(screen.getByText('Captures 2 stones.')).toBeTruthy()
  expect(screen.getByTestId('suggestion')).toBeTruthy()
})
