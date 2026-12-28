import { existsSync, readFileSync } from 'node:fs'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

vi.mock('./api.js', () => ({ getRecord: vi.fn(), getLibrary: vi.fn(), getLibraryGame: vi.fn() }))
import * as api from './api.js'
import About from './About.jsx'
import { CHAPTERS } from './history/chapters.js'
import { TERMS } from './history/terms.js'
import { CHAPTERS as STORIES } from './stories.js'

const record = {
  size: 19, black: 'Honinbo Shusaku', white: 'Ito Showa', date: '1850-12-20', result: 'B+1', black_setup: [], white_setup: [],
  moves: Array.from({ length: 342 }, (_, n) => ({ color: n % 2 ? 'white' : 'black', point: n < 180 ? [Math.floor(n / 19) * 2, n % 19] : null, captured: [] })),
}
const listed = (id, over) => ({ id, black: 'Honinbo Shusaku', white: 'Ito Showa 6d', result: 'B+2', date: '1850-12-20', event: 'Castle Game', moves: 200, ...over })

const nav = () => within(screen.getByRole('navigation', { name: 'History' }))
const read = (name) => userEvent.click(nav().getByRole('button', { name }))

beforeEach(() => {
  window.scrollTo = vi.fn()
  api.getRecord.mockResolvedValue(record)
  api.getLibraryGame.mockResolvedValue(record)
  api.getLibrary.mockResolvedValue({ total: 2, page: 1, pages: 1, games: [listed(1), listed(2, { result: 'W+R', event: '' })] })
})
afterEach(cleanup)

test('the front page leads into each chapter', async () => {
  render(<About />)
  await userEvent.click(screen.getByRole('button', { name: 'The four houses' }))
  expect(screen.getByRole('heading', { level: 2, name: 'Go as a profession' })).toBeTruthy()
})

test('every chapter has its heading, its sources, and only words that are explained', async () => {
  render(<About />)
  for (const chapter of CHAPTERS.filter((each) => each.sections)) {
    await read(chapter.nav)
    expect(screen.getByRole('heading', { level: 2, name: chapter.title })).toBeTruthy()
    expect(chapter.sources.length).toBeGreaterThan(0)
    expect(screen.queryByText('Key facts'), chapter.id).toBeNull()
    // Every paragraph says which sources it rests on, and every source is used.
    const cited = new Set()
    for (const paragraph of chapter.sections.flatMap((section) => [...section.paras, ...(section.pros ? [section.pros] : [])])) {
      const marker = /\{([\d,]+)\}$/.exec(paragraph)
      expect(marker, paragraph).toBeTruthy()
      for (const n of marker[1].split(',').map(Number)) {
        expect(chapter.sources[n - 1], `${chapter.id} [${n}]`).toBeTruthy()
        cited.add(n)
      }
    }
    expect(cited.size, `${chapter.id} has an unused source`).toBe(chapter.sources.length)
    for (const section of chapter.sections) {
      expect(screen.getByRole('heading', { name: section.heading })).toBeTruthy()
      const text = [...section.paras, section.pros ?? ''].join(' ')
      for (const [, shown, term] of text.matchAll(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/g)) expect(TERMS[term ?? shown], term ?? shown).toBeTruthy()
    }
  }
  expect(document.body.textContent).not.toContain('[[')
  expect(document.body.textContent).not.toMatch(/\{\d/)
})

test('a citation number takes the reader to its reference', async () => {
  render(<About />)
  await read('Ancient China')
  const references = screen.getByRole('list', { name: 'References' })
  const scroll = vi.fn()
  references.children[0].scrollIntoView = scroll
  await userEvent.click(screen.getAllByRole('button', { name: 'Reference 1' })[0])
  expect(scroll).toHaveBeenCalled()
})

test('a game in a chapter opens with its commentary, can be downloaded, and leads back', async () => {
  const game = STORIES.flatMap((each) => each.games ?? []).find((each) => each.record === 'blood-vomiting')
  render(<About />)
  await read('Schemes and ghosts')
  await userEvent.click(screen.getByRole('button', { name: /Akaboshi Intetsu/ }))
  expect(await screen.findByText(game.sections[0].text[0])).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Download SGF' })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: '← Back to the chapter' }))
  expect(screen.getByRole('heading', { level: 2, name: 'The golden age and its quarrels' })).toBeTruthy()
})

test('a game without commentary opens on a board that can be stepped and downloaded', async () => {
  render(<About />)
  await read('Early Korea and Japan')
  await userEvent.click(screen.getByRole('button', { name: /Sansa at the board/ }))
  expect(await screen.findByRole('button', { name: 'Download SGF' })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Next move' }))
  expect(screen.getByText(/Move 1 of/)).toBeTruthy()
})

test('Shusaku is counted from the library, and each game can be opened', async () => {
  render(<About />)
  await read('Shusaku')
  expect(await screen.findByText('games')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'All games' }))
  await userEvent.click(screen.getAllByRole('row')[1])
  expect(api.getLibraryGame).toHaveBeenCalledWith(1)
  expect(await screen.findByRole('button', { name: 'Download SGF' })).toBeTruthy()
})

test('a chapter can send the reader to a player’s games in the library', async () => {
  const onSearch = vi.fn()
  render(<About onSearch={onSearch} />)
  await read('Go Seigen')
  await userEvent.click(screen.getByRole('button', { name: 'All of Go Seigen’s games ›' }))
  expect(onSearch).toHaveBeenCalledWith({ player: 'Go Seigen' })
})

test('every picture is saved with the site, described, captioned and credited', () => {
  const credits = readFileSync('public/art/CREDITS.txt', 'utf8')
  const pictures = CHAPTERS.flatMap((chapter) => (chapter.sections ?? []).flatMap((section) => section.picture ?? []))
  expect(pictures.length).toBe(6)
  for (const picture of pictures) {
    expect(existsSync(`public/art/${picture.file}`), picture.file).toBe(true)
    for (const key of ['alt', 'caption', 'credit', 'from']) expect(picture[key], `${picture.file} ${key}`).toBeTruthy()
    expect(credits).toContain(picture.file)
  }
})

test('a picture appears in its article with its credit', async () => {
  render(<About />)
  await read('Go in the West')
  expect(screen.getByRole('img', { name: /Oskar Korschelt/ })).toBeTruthy()
  expect(screen.getByRole('link', { name: /Wikimedia Commons/ })).toBeTruthy()
})

test('the games woven into the story are all saved with the site and can be replayed', async () => {
  const saved = JSON.parse(readFileSync('src/history-games.json', 'utf8'))
  const shown = CHAPTERS.flatMap((chapter) => (chapter.sections ?? []).flatMap((section) => section.games ?? []))
  for (const game of shown) {
    expect(saved[game.record], game.record).toBeTruthy()
    expect(game.title && game.note && game.year, game.record).toBeTruthy()
    expect(saved[game.record].moves.length, game.record).toBeGreaterThanOrEqual(game.at)
  }
  render(<About />)
  await read('How play changed')
  expect(document.querySelectorAll('.openings button').length).toBeGreaterThan(15)
  await userEvent.click(screen.getByRole('button', { name: /Shin Jinseo against Xie Ke/ }))
  expect(screen.getByText(/Move 0 of/)).toBeTruthy()
})

test('an article suggests books to read next', async () => {
  render(<About />)
  await read('Go Seigen')
  const reading = screen.getByRole('list', { name: 'Further reading' })
  expect(within(reading).getByRole('link', { name: /The Master of Go/ }).href).toMatch(/openlibrary\.org/)
})

test('a game opened from the history can be played through without clicking each move', async () => {
  render(<About />)
  await read('How play changed')
  await userEvent.click(screen.getByRole('button', { name: /Shin Jinseo against Xie Ke/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Play' }))
  expect(await screen.findByText(/Move 1 of/, {}, { timeout: 3000 })).toBeTruthy()
})

test('game cards state what the game is, without teaser questions', () => {
  for (const chapter of CHAPTERS) {
    for (const section of chapter.sections ?? []) {
      if (section.game) expect(section.game.hook, section.game.record).not.toContain('?')
    }
  }
})
