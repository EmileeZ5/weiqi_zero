// The shape of the land: mountain ranges around a lake, and which parts of them
// the low sun reaches. Plain arithmetic, so it can be tested without a screen.

// Where the sun is, seen from the land: low, on the right.
export const SUN = normalise([0.82, 0.3, -0.2])

export const LAND = { left: -260, right: 260, far: -380, near: 46 }

function normalise([x, y, z]) {
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
}

const clamp = (v) => Math.min(1, Math.max(0, v))
const smooth = (from, to, v) => {
  const t = clamp((v - from) / (to - from))
  return t * t * (3 - 2 * t)
}

// The same "random" value for the same spot, every visit.
function hash(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

function noise(x, y) {
  const [ix, iy] = [Math.floor(x), Math.floor(y)]
  const [fx, fy] = [x - ix, y - iy]
  const [u, v] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)]
  const low = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * u
  const high = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * u
  return low + (high - low) * v
}

// Noise folded into sharp crests. Detail gathers on the crests and the hollows
// stay smooth, which is roughly how weather carves real mountains.
function ridged(x, y) {
  let sum = 0
  let size = 0.5
  let weight = 1
  for (let octave = 0; octave < 7; octave++) {
    let crest = 1 - Math.abs(noise(x, y) * 2 - 1)
    crest *= crest * weight
    weight = clamp(crest * 2)
    sum += crest * size
    size *= 0.5
    ;[x, y] = [x * 2.03 + 17.1, y * 2.03 + 9.2]
  }
  return sum
}

export function heightAt(x, z) {
  // Bend the ground before reading it, so ridges wind instead of lining up.
  const bendX = (noise(x * 0.012 + 3, z * 0.012) - 0.5) * 60
  const bendZ = (noise(x * 0.012, z * 0.012 + 7) - 0.5) * 60
  const rock = ridged((x + bendX) / 95 + 31, (z + bendZ) / 95 + 12)
  // A valley down the middle, open to the far range, with higher walls outside.
  const side = smooth(12, 120, Math.abs(x + Math.sin(z * 0.018) * 18))
  const back = smooth(-110, -260, z)
  const reach = smooth(30, -70, z)
  const tall = (side * 74 * reach + back * 62) * (1 - smooth(-330, -380, z) * 0.6)
  const shore = side * 7 + noise(x * 0.06, z * 0.06) * 2.4 - 2.2
  return rock * tall + shore
}

// Heights on a grid, and for each point how much sun reaches it (0 to 1).
export function buildTerrain(cols, rows) {
  const stepX = (LAND.right - LAND.left) / (cols - 1)
  const stepZ = (LAND.near - LAND.far) / (rows - 1)
  const heights = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      heights[j * cols + i] = heightAt(LAND.left + i * stepX, LAND.far + j * stepZ)
    }
  }

  const at = (x, z) => {
    const i = (x - LAND.left) / stepX
    const j = (z - LAND.far) / stepZ
    if (i < 0 || j < 0 || i >= cols - 1 || j >= rows - 1) return -10
    const [a, b] = [Math.floor(i), Math.floor(j)]
    const [u, v] = [i - a, j - b]
    const k = b * cols + a
    return (
      (heights[k] * (1 - u) + heights[k + 1] * u) * (1 - v) +
      (heights[k + cols] * (1 - u) + heights[k + cols + 1] * u) * v
    )
  }

  // Walk from each point towards the sun: whatever rises above the line of
  // sight throws a shadow, softer the less it covers.
  const flat = Math.hypot(SUN[0], SUN[2])
  const [dx, dz, rise] = [SUN[0] / flat, SUN[2] / flat, SUN[1] / flat]
  const light = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const [x, z] = [LAND.left + i * stepX, LAND.far + j * stepZ]
      const from = Math.max(0, heights[j * cols + i]) + 0.15
      let open = 1
      for (let far = 1.5; far < 190 && open > 0; far += 1 + far * 0.06) {
        const clearance = from + rise * far - at(x + dx * far, z + dz * far)
        open = Math.min(open, clamp((clearance * 9) / far + 0.5))
      }
      light[j * cols + i] = open
    }
  }
  return { heights, light, cols, rows, stepX, stepZ }
}
