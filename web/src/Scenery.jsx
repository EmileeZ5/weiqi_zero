import { useEffect, useRef } from 'react'

// Every painted layer, by file name (see web/scripts/paint_art.py).
const ART = import.meta.glob('./art/*.{png,jpg}', { eager: true, import: 'default' })

// Back to front. `depth` is how many pixels a layer slides as the mouse crosses
// the screen: near things move more than far ones, which gives a sense of depth.
// The pines share the near rocks' depth so their roots stay hidden behind them.
const LAYERS = [
  { name: 'sky', depth: 0 },
  { name: 'far', depth: 8 },
  { name: 'birds', depth: 14 },
  { name: 'middle', depth: 18 },
  { name: 'boat', depth: 24 },
  { name: 'pine-left', depth: 36 },
  { name: 'pine-right', depth: 36 },
  { name: 'near', depth: 36 },
]

const file = (name, time) => ART[`./art/${name}-${time}.${name === 'sky' ? 'jpg' : 'png'}`]

// The painted background. It only decorates, so it never gets clicks.
export default function Scenery() {
  const scene = useRef(null)

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    // Where the mouse is (-1 to 1), and where the picture has got to so far.
    const target = { x: 0, y: 0 }
    const now = { x: 0, y: 0 }
    let frame = null

    // Each frame, close part of the gap, so the layers glide instead of jumping.
    function glide() {
      now.x += (target.x - now.x) * 0.08
      now.y += (target.y - now.y) * 0.08
      scene.current.style.setProperty('--mx', now.x.toFixed(4))
      scene.current.style.setProperty('--my', now.y.toFixed(4))
      const settled = Math.abs(target.x - now.x) + Math.abs(target.y - now.y) < 0.001
      frame = settled ? null : requestAnimationFrame(glide)
    }

    function follow(event) {
      target.x = (event.clientX / window.innerWidth) * 2 - 1
      target.y = (event.clientY / window.innerHeight) * 2 - 1
      frame ??= requestAnimationFrame(glide)
    }

    window.addEventListener('pointermove', follow)
    return () => {
      window.removeEventListener('pointermove', follow)
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div className="scenery" aria-hidden="true" ref={scene}>
      <div className="scene">
        {LAYERS.map(({ name, depth }) => (
          <div key={name} className={`layer layer-${name}`} style={{ '--depth': `${depth}px` }}>
            <picture>
              <source srcSet={file(name, 'night')} media="(prefers-color-scheme: dark)" />
              <img src={file(name, 'day')} alt="" />
            </picture>
          </div>
        ))}
      </div>
    </div>
  )
}
