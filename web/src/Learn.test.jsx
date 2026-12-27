import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import About from './About.jsx'
import Learn, { LESSONS } from './Learn.jsx'

afterEach(cleanup)

const tap = (row, col) => userEvent.click(screen.getByRole('button', { name: `point ${row},${col}` }))
const next = () => userEvent.click(screen.getByRole('button', { name: 'Next' }))
const stones = () => screen.queryAllByTestId('stone').length

describe('Learn', () => {
  it('can be played through from the first stone to counting', { timeout: 30000 }, async () => {
    const onPlay = vi.fn()
    const onAbout = vi.fn()
    render(<Learn onPlay={onPlay} onAbout={onAbout} />)
    expect(screen.getByRole('button', { name: 'Next' }).disabled).toBe(true)

    await tap(2, 2) // anywhere will do
    expect(stones()).toBe(1)
    await next()
    // The stone from lesson 1 is shown with its breaths, beside the two other kinds of place.
    expect(stones()).toBe(3)
    expect(screen.getAllByTestId('breath')).toHaveLength(9)
    for (const label of ['Middle: 4 breaths', 'Side: 3 breaths', 'Corner: 2 breaths']) expect(screen.getByText(label)).toBeTruthy()
    await tap(1, 2) // a breath of the black stone
    expect(screen.getByText('Middle: 3 breaths')).toBeTruthy()
    expect(screen.getAllByTestId('breath')).toHaveLength(8)
    await next()
    await tap(4, 5) // takes the white stone
    expect(stones()).toBe(4)
    await next()
    // All the breaths show first, then Black fills them until one is left.
    expect(screen.getByText('6 breaths')).toBeTruthy()
    expect(stones()).toBe(2)
    await screen.findByText('1 breath', {}, { timeout: 8000 })
    await tap(4, 6) // takes both
    expect(stones()).toBe(6)
    await userEvent.click(screen.getByRole('button', { name: 'Show another shape' }))
    expect(screen.getByText('7 breaths')).toBeTruthy()
    await next()
    // Black takes your stone while you watch.
    expect(screen.queryByRole('button', { name: 'point 1,1' })).toBeNull()
    await screen.findByText(/Black just took/, {}, { timeout: 3000 })
    await tap(4, 4) // ko: not allowed yet
    expect(screen.getByRole('status').textContent).toMatch(/That is ko/)
    await tap(1, 1)
    await screen.findByText(/ko is open again/, {}, { timeout: 3000 }) // Black has answered
    await tap(4, 4)
    expect(screen.getByRole('status').textContent).toMatch(/Taken back/)
    await next()
    // Eyes in three places, just to look at.
    for (const name of ['Corner', 'Side', 'Middle']) {
      await userEvent.click(screen.getByRole('button', { name }))
      expect(screen.getAllByTestId('breath')).toHaveLength(2)
    }
    await next()
    await tap(0, 1) // two eyes
    await next()
    // What makes an eye fake: the diagonals.
    expect(screen.getByRole('heading', { name: 'Diagonals' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toMatch(/eye is real/)
    await userEvent.click(screen.getByRole('button', { name: 'Fake' }))
    expect(screen.getByRole('status').textContent).toMatch(/eye is fake/)
    await userEvent.click(screen.getByRole('button', { name: 'Side' }))
    expect(screen.getByRole('status').textContent).toMatch(/needs just 1/)
    await next()
    // A fake eye: the real one cannot be filled until the fake one is broken.
    expect(screen.getByRole('heading', { name: 'Fake eyes' })).toBeTruthy()
    await tap(0, 0)
    expect(screen.getByRole('status').textContent).toMatch(/cannot play there yet/)
    await tap(0, 2)
    // Black takes a turn before White may move again.
    expect(screen.queryByRole('button', { name: 'point 0,0' })).toBeNull()
    await screen.findByText(/plays elsewhere/, {}, { timeout: 3000 })
    await tap(0, 0)
    expect(screen.getByRole('status').textContent).toMatch(/whole group is captured/)
    expect(stones()).toBe(8)
    await next()

    // A finished game, with each side's ground marked and counted.
    expect(screen.getAllByTestId('territory')).toHaveLength(49)
    expect(screen.getByRole('status').textContent).toMatch(/White wins/)
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }))
    expect(screen.getByRole('heading', { name: 'That’s it!' })).toBeTruthy()
    // An empty board, with two ways on.
    expect(screen.getByRole('group', { name: 'Go board' })).toBeTruthy()
    expect(stones()).toBe(0)
    await userEvent.click(screen.getByRole('button', { name: 'Learn more about Go' }))
    expect(onAbout).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(onPlay).toHaveBeenCalledWith('ai')
  })

  it('shows a middle stone instead when yours went on the side', async () => {
    render(<Learn onPlay={() => {}} />)
    await tap(0, 3)
    await next()
    for (const label of ['Side: 3 breaths', 'Middle: 4 breaths', 'Corner: 2 breaths']) expect(screen.getByText(label)).toBeTruthy()
    expect(screen.getAllByTestId('stone')).toHaveLength(3)
  })

  it('lets you try again after a wrong point, and go back', async () => {
    render(<Learn onPlay={() => {}} />)
    await tap(0, 0)
    await next()
    await tap(6, 6) // touches none of the stones
    expect(screen.getByRole('button', { name: 'Next' }).disabled).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('heading', { name: LESSONS[0].title })).toBeTruthy()
  })
})

describe('About', () => {
  it('tells the history of the game', async () => {
    render(<About />)
    expect(screen.getByRole('heading', { name: 'About Go' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Go in popular culture' })).toBeTruthy()
    // One artwork, and every film card with a picture of its own.
    expect(screen.getByRole('img', { name: 'Farting Upsets a Game of Go' })).toBeTruthy()
    const cards = screen.getByRole('heading', { name: 'The Glory' }).closest('ul')
    expect(cards.querySelectorAll('li').length).toBe(9)
    expect(cards.querySelectorAll('.poster, .mini-board').length).toBe(9)
  })
})
