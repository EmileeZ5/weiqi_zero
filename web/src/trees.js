// Trees brushed the way old Chinese ink paintings draw them: a gnarled trunk
// with scaly bark, and foliage built from strokes you can count. Pine needles
// are painted as little wheels, broad leaves as groups shaped like the
// character 介. The red channel holds the tone: 0 is wet ink, 255 is pale.

// The same "random" numbers every visit, so a tree never changes shape.
function seeded(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

const ink = (tone, alpha = 1) => `rgba(${Math.round(tone)}, 0, 0, ${alpha})`

const bezier = ([x0, y0, x1, y1, x2, y2, x3, y3], t) => {
  const u = 1 - t
  return [
    u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
    u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
  ]
}

// A stroke that swells and thins like a loaded brush, with a dry, broken edge.
function limb(brush, random, curve, from, to) {
  for (let i = 0; i <= 90; i++) {
    const t = i / 90
    const [x, y] = bezier(curve, t)
    const width = (from + (to - from) * t) * (0.86 + 0.28 * random())
    brush.fillStyle = ink(8)
    brush.beginPath()
    brush.arc(x + (random() - 0.5) * 2.5, y + (random() - 0.5) * 2.5, width / 2, 0, Math.PI * 2)
    brush.fill()
  }
  // Bark: small open scales down the lit side.
  if (from < 18) return
  brush.lineWidth = 2.4
  for (let i = 4; i < 80; i += 5) {
    const [x, y] = bezier(curve, i / 90)
    const width = from + (to - from) * (i / 90)
    brush.strokeStyle = ink(90 + random() * 60, 0.7)
    brush.beginPath()
    brush.arc(x + (random() - 0.5) * width * 0.4, y, width * 0.2, -0.3, Math.PI * 1.1)
    brush.stroke()
  }
}

// A soft wash of thin ink under the strokes, so a crown reads as one full mass.
function wash(brush, random, x, y, rx, ry) {
  for (let i = 0; i < 14; i++) {
    brush.fillStyle = ink(175 + random() * 50, 0.2)
    brush.beginPath()
    brush.ellipse(
      x + (random() - 0.5) * rx, y + (random() - 0.5) * ry,
      rx * (0.35 + random() * 0.3), ry * (0.4 + random() * 0.3), 0, 0, Math.PI * 2)
    brush.fill()
  }
}

// One tapered stroke from a point, outwards.
function blade(brush, x, y, angle, length, width, tone) {
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
  brush.fillStyle = ink(tone)
  brush.beginPath()
  brush.moveTo(x - dy * width, y + dx * width)
  brush.lineTo(x + dx * length, y + dy * length)
  brush.lineTo(x + dy * width, y - dx * width)
  brush.fill()
}

// 松针: needles fanned over the top of a twig, like the spokes of half a wheel.
function needleWheel(brush, random, x, y, radius, tone) {
  const spokes = 13
  for (let i = 0; i < spokes; i++) {
    const angle = Math.PI * (0.94 + (i / (spokes - 1)) * 1.12) + (random() - 0.5) * 0.12
    blade(brush, x, y, angle, radius * (0.82 + random() * 0.3), 2.1, tone)
  }
  brush.fillStyle = ink(0)
  brush.beginPath()
  brush.arc(x, y, 3.4, 0, Math.PI * 2)
  brush.fill()
}

// 介字点: three or four leaves hanging together.
function leafGroup(brush, random, x, y, size, tone) {
  for (const spread of [-0.75, -0.22, 0.3, 0.8]) {
    blade(brush, x + spread * 5, y, Math.PI / 2 + spread + (random() - 0.5) * 0.2, size * (0.8 + random() * 0.4), 3.6, tone)
  }
}

function sheet() {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 800
  const brush = canvas.getContext('2d')
  brush.lineCap = 'round'
  return [canvas, brush]
}

// A tall pine leaning out, its needles gathered in flat tiers.
export function paintPine() {
  const random = seeded(11)
  const [canvas, brush] = sheet()
  limb(brush, random, [300, 800, 360, 640, 230, 520, 318, 380], 46, 27)
  limb(brush, random, [318, 380, 372, 290, 286, 210, 336, 118], 27, 9)
  limb(brush, random, [296, 556, 372, 500, 430, 540, 520, 472], 18, 5)
  limb(brush, random, [302, 420, 228, 372, 180, 420, 96, 340], 19, 5)
  limb(brush, random, [330, 290, 392, 244, 448, 276, 520, 226], 14, 4)
  limb(brush, random, [318, 214, 270, 176, 232, 196, 170, 158], 11, 3)

  // [x, y, half width, rows] for each tier of needles.
  const tiers = [
    [478, 476, 142, 4], [150, 346, 138, 4], [310, 420, 116, 3], [480, 240, 140, 4],
    [184, 190, 144, 4], [384, 328, 118, 3], [334, 118, 160, 5], [250, 270, 112, 3],
  ]
  for (const [cx, cy, half, rows] of tiers) {
    wash(brush, random, cx, cy - rows * 9, half, rows * 17)
    for (let row = rows - 1; row >= 0; row--) {
      const span = half * (1 - row * 0.17)
      for (let x = -span; x <= span; x += 25) {
        // The top rows catch the light; the ones beneath stay in shadow.
        const tone = row >= rows - 2 ? 60 + random() * 110 : random() * 45
        needleWheel(brush, random, cx + x + (random() - 0.5) * 14, cy - row * 20 + Math.abs(x / span) * 14 + (random() - 0.5) * 10, 34, tone)
      }
    }
  }
  return canvas
}

// A broad-leaved tree to stand beside the pines.
export function paintLeafTree() {
  const random = seeded(29)
  const [canvas, brush] = sheet()
  limb(brush, random, [330, 800, 290, 650, 370, 560, 312, 430], 38, 22)
  limb(brush, random, [312, 430, 270, 350, 330, 300, 296, 200], 22, 6)
  limb(brush, random, [316, 520, 236, 470, 210, 420, 150, 390], 15, 4)
  limb(brush, random, [310, 420, 390, 380, 396, 320, 478, 290], 15, 4)

  const crowns = [
    [160, 370, 130, 96], [468, 286, 140, 104], [304, 168, 176, 140], [262, 322, 130, 94],
    [402, 408, 112, 82], [190, 250, 110, 84], [428, 180, 108, 84],
  ]
  for (const [cx, cy, rx, ry] of crowns) {
    wash(brush, random, cx, cy, rx, ry)
    for (let y = -ry; y <= ry; y += 24) {
      for (let x = -rx; x <= rx; x += 26) {
        if ((x * x) / (rx * rx) + (y * y) / (ry * ry) > 1.05) continue
        const tone = y < -ry * 0.2 ? 60 + random() * 110 : random() * 55
        leafGroup(brush, random, cx + x + (random() - 0.5) * 16, cy + y + (random() - 0.5) * 14, 30, tone)
      }
    }
  }
  return canvas
}
