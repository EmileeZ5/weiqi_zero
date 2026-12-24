import { useSyncExternalStore } from 'react'

const QUERY = '(max-width: 900px)'
const media = () => window.matchMedia?.(QUERY)

const subscribe = (changed) => {
  const list = media()
  list?.addEventListener('change', changed)
  return () => list?.removeEventListener('change', changed)
}

// True on a phone-sized screen.
export default function useNarrow() {
  return useSyncExternalStore(subscribe, () => Boolean(media()?.matches))
}
