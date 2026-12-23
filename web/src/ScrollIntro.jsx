import { useState } from 'react'

// The opening scene: a rolled handscroll on a table, whose two rollers travel
// apart and reveal the page. Click to skip. All movement is CSS (styles.css).

const wanted = () =>
  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches &&
  !new URLSearchParams(window.location.search).has('game') // don't delay an invited friend

export default function ScrollIntro() {
  const [playing, setPlaying] = useState(() => {
    const play = wanted()
    // The cards wait for the scroll before they rise into view.
    document.documentElement.classList.toggle('unrolling', play)
    return play
  })
  if (!playing) return null

  const finish = (event) => {
    if (event.animationName === 'unroll-fade') setPlaying(false)
  }

  return (
    <div className="unroll" aria-hidden="true" onClick={() => setPlaying(false)} onAnimationEnd={finish}>
      {['left', 'right'].map((side) => (
        <div key={side} className={`half half-${side}`}>
          <div className="table" />
          <div className="roller">
            <span className="knob knob-top" />
            <span className="roll" />
            <span className="knob knob-bottom" />
          </div>
        </div>
      ))}
      <div className="brocade brocade-top" />
      <div className="brocade brocade-bottom" />
      <span className="title-slip" lang="zh">仙山圖</span>
    </div>
  )
}
