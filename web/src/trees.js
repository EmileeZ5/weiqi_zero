// Trees brushed the way old Chinese ink paintings draw them: a gnarled trunk
// with scaly bark, twisting branches, and needles crowded into dark, ragged
// clumps: many short flicks and dots over a damp patch of ink. The red channel
// holds the tone: 0 is wet ink, 255 is pale.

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
  if (from < 18) return
  // Old trunks are left pale in the middle, with ink down both edges.
  for (let i = 0; i <= 90; i++) {
    const t = i / 90
    const [x, y] = bezier(curve, t)
    const width = from + (to - from) * t
    brush.fillStyle = ink(215)
    brush.beginPath()
    brush.arc(x - width * 0.08, y, width * 0.25, 0, Math.PI * 2)
    brush.fill()
  }
  // Bark: small open scales and knots.
  brush.lineWidth = 2.4
  for (let i = 4; i < 80; i += 5) {
    const [x, y] = bezier(curve, i / 90)
    const width = from + (to - from) * (i / 90)
    brush.strokeStyle = ink(random() * 70, 0.85)
    brush.beginPath()
    brush.arc(x + (random() - 0.5) * width * 0.4, y, width * 0.2, -0.3, Math.PI * 1.1)
    brush.stroke()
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

// A thin crooked twig that forks as it goes.
function twig(brush, random, x, y, angle, length, width, forks) {
  if (forks <= 0) return
  const bend = angle + (random() - 0.5) * 1.3
  const [mx, my] = [x + Math.cos(bend) * length * 0.55, y + Math.sin(bend) * length * 0.55]
  const [ex, ey] = [x + Math.cos(angle) * length, y + Math.sin(angle) * length]
  brush.strokeStyle = ink(8)
  brush.lineWidth = width
  brush.beginPath()
  brush.moveTo(x, y)
  brush.lineTo(mx, my)
  brush.lineTo(ex, ey)
  brush.stroke()
  twig(brush, random, ex, ey, angle + 0.4 + random() * 0.6, length * 0.66, width * 0.65, forks - 1)
  twig(brush, random, mx, my, angle - 0.5 - random() * 0.6, length * 0.55, width * 0.6, forks - 1)
}

// 松针团: one mass of pine needles, flat underneath and ragged all round.
function clump(brush, random, x, y, rx, ry) {
  const tufts = Math.round((rx * ry) / 180)
  for (let i = 0; i < tufts; i++) {
    const angle = random() * Math.PI * 2
    const reach = Math.sqrt(random())
    const up = Math.sin(angle) * reach
    const cx = x + Math.cos(angle) * reach * rx
    const cy = y + up * ry * (up > 0 ? 0.55 : 1)
    // Darkest underneath, a little light along the top.
    const tone = up < -0.35 ? 35 + random() * 100 : random() * 40

    // The damp patch of ink that holds the tuft together.
    brush.fillStyle = ink(tone, 0.55)
    brush.beginPath()
    brush.ellipse(cx, cy, 11 + random() * 9, 6 + random() * 5, (random() - 0.5) * 0.6, 0, Math.PI * 2)
    brush.fill()

    // Short needles flicked outwards, mostly up and to the sides.
    for (let n = 0; n < 13; n++) {
      const flick = Math.PI * (0.85 + random() * 1.3)
      blade(brush, cx + (random() - 0.5) * 14, cy + (random() - 0.5) * 8, flick, 11 + random() * 15, 1.3, tone)
    }
    // Dots of wet ink.
    brush.fillStyle = ink(tone * 0.5)
    for (let n = 0; n < 5; n++) {
      brush.beginPath()
      brush.ellipse(cx + (random() - 0.5) * 30, cy + (random() - 0.5) * 16,
        2 + random() * 3, 1.4 + random() * 1.8, (random() - 0.5) * 1.4, 0, Math.PI * 2)
      brush.fill()
    }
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

// A tall pine leaning out, its needles gathered in heavy clumps.
export function paintPine() {
  const random = seeded(11)
  const [canvas, brush] = sheet()
  limb(brush, random, [300, 800, 390, 640, 210, 540, 318, 390], 46, 26)
  limb(brush, random, [318, 390, 420, 300, 240, 220, 340, 130], 26, 9)
  limb(brush, random, [288, 566, 372, 470, 430, 580, 520, 478], 18, 5)
  limb(brush, random, [316, 410, 230, 340, 190, 440, 96, 352], 19, 5)
  limb(brush, random, [334, 300, 400, 220, 450, 300, 524, 238], 14, 4)
  limb(brush, random, [318, 224, 260, 160, 230, 230, 160, 172], 11, 3)
  twig(brush, random, 250, 376, 2.1, 70, 5, 4)
  twig(brush, random, 412, 528, 1.1, 58, 5, 4)
  twig(brush, random, 440, 262, 0.8, 52, 4, 3)
  twig(brush, random, 302, 640, 3.5, 62, 6, 4)

  // [x, y, half width, half height] for each mass of needles.
  const masses = [
    [500, 468, 112, 42], [110, 340, 100, 44], [178, 312, 68, 30], [524, 228, 96, 40],
    [152, 166, 104, 44], [334, 108, 138, 56], [252, 138, 80, 34], [420, 146, 82, 36],
    [396, 268, 66, 28], [234, 262, 58, 26], [360, 432, 52, 22], [446, 492, 54, 24],
  ]
  for (const mass of masses) clump(brush, random, ...mass)
  return canvas
}

// A second pine, spreading wider, to stand beside the first.
export function paintLeafTree() {
  const random = seeded(29)
  const [canvas, brush] = sheet()
  limb(brush, random, [330, 800, 250, 660, 410, 560, 312, 430], 38, 22)
  limb(brush, random, [312, 430, 230, 330, 380, 300, 300, 200], 22, 6)
  limb(brush, random, [330, 520, 230, 440, 220, 480, 130, 396], 15, 4)
  limb(brush, random, [310, 420, 420, 410, 390, 300, 500, 296], 15, 4)
  twig(brush, random, 214, 462, 2.3, 60, 5, 4)
  twig(brush, random, 396, 370, 0.5, 58, 5, 4)
  twig(brush, random, 296, 290, 3.9, 50, 4, 3)

  const masses = [
    [134, 376, 108, 48], [506, 282, 112, 48], [296, 180, 140, 62], [208, 238, 86, 38],
    [410, 196, 90, 40], [330, 332, 62, 28], [196, 430, 58, 24], [452, 380, 56, 24],
  ]
  for (const mass of masses) clump(brush, random, ...mass)
  return canvas
}
