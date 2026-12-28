// Whether this server has a game library. A public copy of the site may not.
import { useEffect, useState } from 'react'
import { getLibrary } from './api.js'

let asked = null
export const forgetLibrary = () => { asked = null }

export function useHasLibrary() {
  // Taken as there until the server says it is empty; a failed request is asked again.
  const [has, setHas] = useState(true)
  useEffect(() => {
    let current = true
    asked ??= Promise.resolve().then(() => getLibrary({})).then((found) => found?.total !== 0)
    asked.then((found) => current && setHas(found)).catch(() => { asked = null })
    return () => { current = false }
  }, [])
  return has
}
