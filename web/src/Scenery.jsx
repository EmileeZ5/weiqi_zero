import { useEffect, useRef, useState } from 'react'
import depth from './art/depth.png'
import painting from './art/painting.jpg'
import { startScroll } from './scroll3d.js'

// The background: a 14th century handscroll, drawn with depth where the browser
// can, and as a still picture otherwise (or when reduced motion is asked for).
export default function Scenery() {
  const canvas = useRef(null)
  const [live, setLive] = useState(false)

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    if (!window.WebGLRenderingContext) return undefined
    const stop = startScroll(canvas.current, painting, depth, () => setLive(true))
    return stop ?? undefined
  }, [])

  return (
    <div className={live ? 'scenery live' : 'scenery'} aria-hidden="true">
      <img className="still" src={painting} alt="" />
      <canvas ref={canvas} />
    </div>
  )
}
