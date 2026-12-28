// The public site has no game library, so nothing may lead to an empty one.
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import * as api from './api.js'
import AuthPanel from './AuthPanel.jsx'
import Games from './Games.jsx'
import Chapter from './history/Chapter.jsx'
import Shusaku from './history/Shusaku.jsx'
import { forgetLibrary } from './useHasLibrary.js'

vi.mock('./api.js')

const EMPTY = { total: 0, page: 1, pages: 0, games: [] }
const chapter = { id: 'x', title: 'Chapter', lede: '', sources: [['A source', null]], sections: [{ heading: 'Part', paras: [], find: [['Games in the library', { player: 'A' }]] }] }
const shusaku = <Shusaku data={{ games: [], failed: false }} view="life" setView={() => {}} filter={{}} setFilter={() => {}} onOpen={() => {}} />

beforeEach(() => {
  forgetLibrary()
  api.getLibrary.mockResolvedValue(EMPTY)
  api.getRecord.mockReturnValue(new Promise(() => {}))
  api.getRecords.mockResolvedValue([])
})
afterEach(cleanup)

test('a chapter offers library searches only when there is a library', async () => {
  api.getLibrary.mockResolvedValue({ ...EMPTY, total: 5 })
  render(<Chapter chapter={chapter} />)
  expect(screen.getByRole('button', { name: /Games in the library/ })).toBeTruthy()
  cleanup()
  forgetLibrary()
  api.getLibrary.mockResolvedValue(EMPTY)
  render(<Chapter chapter={chapter} />)
  await waitFor(() => expect(screen.queryByRole('button', { name: /Games in the library/ })).toBeNull())
})

test('Shusaku shows only his life without a library', async () => {
  render(shusaku)
  await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Sections' })).toBeNull())
  expect(screen.queryByText('won and lost')).toBeNull()
  expect(screen.queryByText(/Counted from this site/)).toBeNull()
})

test('the Games tab leaves the library out when it is empty', async () => {
  render(<Games />)
  await waitFor(() => expect(screen.queryByRole('button', { name: /Game library/ })).toBeNull())
})

test('signing up says there is no password reset', async () => {
  render(<AuthPanel initialMode="register" onSubmit={() => {}} />)
  expect(screen.getByText(/no password reset/)).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'I already have an account' }))
  expect(screen.queryByText(/no password reset/)).toBeNull()
})
