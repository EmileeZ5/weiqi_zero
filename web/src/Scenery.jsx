import { useEffect, useRef, useState } from 'react'

// The background: a 3D ink-wash landscape. It only moves while `moving` is true.
// The 3D library is only downloaded in browsers that can draw it; others keep the
// plain sky from the stylesheet.
export default function Scenery({ moving = true }) {
  const canvas = useRef(null)
  const scene = useRef(null)
  const wanted = useRef(moving)
  const [live, setLive] = useState(false)

  useEffect(() => {
    if (!window.WebGLRenderingContext) return undefined
    let gone = false
    import('./landscape.js')
      .then(({ startLandscape }) => {
        if (gone) return
        scene.current = startLandscape(canvas.current, () => setLive(true))
        scene.current?.setMoving(wanted.current)
      })
      .catch(() => {}) // the page works without its background
    return () => {
      gone = true
      scene.current?.stop()
      scene.current = null
    }
  }, [])

  useEffect(() => {
    wanted.current = moving
    scene.current?.setMoving(moving)
  }, [moving])

  return (
    <div className={live ? 'scenery ready' : 'scenery'} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  )
}
