import { afterEach, vi } from 'vitest'
import { TRACKS, startMusicControl, trackAfter } from './music.js'
import { saveSetting, getSettings } from './settings.js'

const players = []
class FakeAudio {
  paused = true
  src = ''
  volume = 1
  listeners = {}
  constructor() {
    players.push(this)
  }
  addEventListener(name, listener) {
    this.listeners[name] = listener
  }
  play = vi.fn(async () => {
    this.paused = false
  })
  pause = vi.fn(() => {
    this.paused = true
  })
}

beforeEach(() => {
  players.length = 0
  vi.stubGlobal('Audio', FakeAudio)
})
afterEach(() => {
  vi.unstubAllGlobals()
  window.localStorage.clear()
})

test('nothing is loaded until music is turned on, and turning it off pauses it', () => {
  const stop = startMusicControl()
  saveSetting('sound', true)
  expect(players).toHaveLength(0)

  saveSetting('music', true)
  expect(players[0].src).toContain(TRACKS[0].file)
  expect(players[0].paused).toBe(false)

  saveSetting('music', false)
  expect(players[0].paused).toBe(true)
  stop()
})

test('when a track ends the next one plays, and the list comes round again', () => {
  const stop = startMusicControl()
  saveSetting('music', true)
  players[0].listeners.ended()
  expect(getSettings().track).toBe(TRACKS[1].id)
  expect(players[0].src).toContain(TRACKS[1].file)
  expect(trackAfter(TRACKS.at(-1).id)).toBe(TRACKS[0].id)
  stop()
})
