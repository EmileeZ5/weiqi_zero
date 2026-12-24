import { afterEach, expect, it, vi } from 'vitest'
import { playMove } from './api.js'

afterEach(() => vi.unstubAllGlobals())

const answer = (status, body) => new Response(JSON.stringify(body), { status })

it('tries again by itself when the computer is busy', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(answer(503, { detail: 'the computer is busy, try again in a moment' }))
    .mockResolvedValue(answer(200, { id: 'a' }))
  vi.stubGlobal('fetch', fetch)

  await expect(playMove('a', { row: 0, col: 0 })).resolves.toEqual({ id: 'a' })
  expect(fetch).toHaveBeenCalledTimes(2)
}, 10000)
