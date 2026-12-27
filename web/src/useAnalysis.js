import { useState } from 'react'
import { analyseGame, reviewMove } from './api.js'

const BAD = 3 // points given away before a move counts as a mistake
const CHECKED = 8 // the most first-glance suspects worth a closer look

// The moves after which the mover stood much worse, biggest first.
const suspects = (leads, moves) =>
  leads
    .slice(1)
    .map((lead, at) => ({ move: at + 2, loss: (moves[at + 1].color === 'black' ? 1 : -1) * (leads[at] - lead) }))
    .filter(({ loss }) => loss >= BAD)
    .sort((a, b) => b.loss - a.loss)
    .slice(0, CHECKED)

// KataGo's view of one replay: the lead after each move, the key mistakes and
// what would have been better.
export function useAnalysis(replay) {
  const [state, setState] = useState({})
  // Kept with the game it was made for, so that opening another one starts afresh.
  const mine = state.replay === replay ? state : {}
  const update = (change) => setState((now) => (now.replay === replay ? { ...now, ...change(now) } : now))
  const fail = (failed) => update(() => ({ error: failed.message, busy: false, checking: false, asking: null }))

  const look = async (move) => {
    const found = await reviewMove(replay, move)
    update((now) => ({ reviews: { ...now.reviews, [move]: found } }))
    return found
  }

  const start = async () => {
    setState({ replay, busy: true, mistakes: [], reviews: {} })
    try {
      const { leads } = await analyseGame(replay)
      update(() => ({ leads, busy: false, checking: true }))
      // A first glance is often wrong in a fight, so each suspect is searched.
      for (const { move } of suspects(leads, replay.moves)) {
        const { loss } = await look(move)
        if (loss >= BAD) update((now) => ({ mistakes: [...now.mistakes, { move, loss }].sort((a, b) => a.move - b.move) }))
      }
      update(() => ({ checking: false }))
    } catch (failed) {
      fail(failed)
    }
  }

  const ask = (move) => {
    update(() => ({ asked: move, error: '' }))
    if (mine.reviews[move]) return
    update(() => ({ asking: move }))
    look(move).then(() => update(() => ({ asking: null })), fail)
  }

  return { ...mine, start, ask }
}
