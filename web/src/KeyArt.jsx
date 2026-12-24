import { t } from './i18n.js'

// An original picture for the home page: a Go board waiting under a pine,
// with the moon over the mountains. Drawn in code, so it stays sharp anywhere.

// Where a point of the board lands once it is seen at a slant.
const at = (col, row) => {
  const depth = row / 8
  const half = 108 + depth * 62
  return [200 - half + (col / 8) * half * 2, 312 + depth * 104 + depth * depth * 22]
}
const LINES = [...Array(9).keys()]
const STONES = [
  [2, 2, 'b'], [6, 2, 'w'], [3, 3, 'w'], [4, 4, 'b'], [5, 4, 'w'],
  [4, 5, 'b'], [2, 6, 'w'], [6, 6, 'b'], [5, 3, 'b'], [3, 5, 'w'],
]
const NEEDLES = [
  [58, 66, 46], [112, 92, 38], [34, 118, 34], [150, 60, 30], [86, 134, 26],
]

export default function KeyArt() {
  return (
    <svg className="key-art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMax slice" role="img" aria-label={t('A Go board under a pine tree by moonlight')}>
      <defs>
        <linearGradient id="art-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10182f" />
          <stop offset="0.55" stopColor="#3c4a72" />
          <stop offset="1" stopColor="#d9a27c" />
        </linearGradient>
        <linearGradient id="art-wood" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8bd74" />
          <stop offset="1" stopColor="#b9823f" />
        </linearGradient>
        <radialGradient id="art-glow">
          <stop offset="0" stopColor="#fff3d6" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff3d6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="art-black" cx="0.35" cy="0.3">
          <stop offset="0" stopColor="#5a5c66" />
          <stop offset="0.6" stopColor="#15161b" />
        </radialGradient>
        <radialGradient id="art-white" cx="0.35" cy="0.3">
          <stop offset="0.3" stopColor="#fffdf6" />
          <stop offset="1" stopColor="#c9c4b4" />
        </radialGradient>
      </defs>

      <rect width="400" height="500" fill="url(#art-sky)" />
      <circle cx="286" cy="112" r="96" fill="url(#art-glow)" />
      <circle cx="286" cy="112" r="42" fill="#fbf0d4" />

      {/* Three ridges of mountains, paler the further away, with mist between. */}
      <path d="M0 262 C40 240 70 176 104 190 C132 202 150 250 190 244 C232 236 250 160 286 172 C322 184 352 240 400 226 V340 H0Z" fill="#59668c" opacity="0.75" />
      <path className="mist" d="M-60 262 C40 244 120 280 220 262 S360 246 460 266 V284 C340 276 260 292 160 284 S10 270 -60 286Z" fill="#e9d9d0" opacity="0.28" />
      <path d="M0 300 C36 292 62 232 96 238 C134 246 146 298 200 292 C250 286 282 228 318 238 C350 248 372 280 400 274 V380 H0Z" fill="#34406a" />
      <path className="mist slow" d="M-60 308 C60 292 140 326 250 308 S370 296 460 312 V330 C340 322 250 342 150 328 S20 318 -60 334Z" fill="#dcc7c6" opacity="0.22" />
      <path d="M0 340 C80 318 130 356 210 346 S340 320 400 338 V500 H0Z" fill="#1b2344" />

      {/* The pine leaning in from the corner. */}
      <g className="pine">
        <path d="M-12 36 C40 58 70 84 108 90 C132 92 150 78 172 66 M62 76 C66 100 56 116 36 124 M100 88 C104 108 96 122 82 132" fill="none" stroke="#141018" strokeWidth="9" strokeLinecap="round" />
        {NEEDLES.map(([x, y, r]) => (
          <g key={`${x}-${y}`}>
            <ellipse cx={x} cy={y} rx={r} ry={r * 0.42} fill="#16323a" />
            <ellipse cx={x + 6} cy={y - 7} rx={r * 0.72} ry={r * 0.3} fill="#2a5455" />
          </g>
        ))}
      </g>

      {/* The board, with its thickness showing along the front. */}
      <path d="M78 298 H322 L392 458 H8Z" fill="url(#art-wood)" />
      <path d="M8 458 H392 V480 H8Z" fill="#8a5c2b" />
      <g stroke="#4a3016" strokeWidth="1" opacity="0.75">
        {LINES.map((i) => (
          <path key={i} d={`M${at(i, 0)}L${at(i, 8)}M${at(0, i)}L${at(8, i)}`} />
        ))}
      </g>
      {[...STONES].sort((a, b) => a[1] - b[1]).map(([col, row, colour]) => {
        const [x, y] = at(col, row)
        const r = 12 + row * 0.9
        return (
          <g key={`${col}-${row}`}>
            <ellipse cx={x + 3} cy={y + 3} rx={r} ry={r * 0.55} fill="#000" opacity="0.28" />
            <ellipse cx={x} cy={y - 2} rx={r} ry={r * 0.66} fill={`url(#art-${colour === 'b' ? 'black' : 'white'})`} />
          </g>
        )
      })}
    </svg>
  )
}
