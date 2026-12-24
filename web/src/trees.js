// Pine trees built as real 3D shapes: a crooked trunk, level branches, and flat
// cushions of needles at their ends, the outline old mountain paintings love.
// Every tree is about one unit tall; the scene scales it to size.
import * as THREE from 'three'

// The same "random" numbers every visit, so a tree never changes shape.
function seeded(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

// `detail` trades triangles for realism: near trees get more needles.
export function buildPine(seed, detail = 1) {
  const random = seeded(seed * 7919 + 11)
  const between = (low, high) => low + random() * (high - low)
  const positions = []
  const normals = []
  const leaf = [] // 0 for bark, 1 for needles
  const tone = [] // lighter or darker, so the cushions do not look like one blob
  const uvs = [] // where on the needle painting each corner sits

  const add = (point, normal, isLeaf, shade, u = 0, v = 0) => {
    uvs.push(u, v)
    positions.push(point.x, point.y, point.z)
    normals.push(normal.x, normal.y, normal.z)
    leaf.push(isLeaf)
    tone.push(shade)
  }

  // A tapering tube along a curve: the trunk and every branch.
  function limb(points, thick, thin) {
    const curve = new THREE.CatmullRomCurve3(points)
    const along = detail > 0.5 ? 12 : 6
    const around = detail > 0.5 ? 7 : 4
    const frames = curve.computeFrenetFrames(along, false)
    const rings = []
    for (let j = 0; j <= along; j++) {
      const centre = curve.getPointAt(j / along)
      const radius = thick + (thin - thick) * (j / along)
      rings.push(
        Array.from({ length: around }, (_, i) => {
          const angle = (i / around) * Math.PI * 2
          const out = frames.normals[j].clone().multiplyScalar(Math.cos(angle))
          out.addScaledVector(frames.binormals[j], Math.sin(angle))
          // Uneven rings make the bark catch the light in ridges.
          const bark = radius * between(0.85, 1.2)
          return { point: centre.clone().addScaledVector(out, bark), out }
        }),
      )
    }
    for (let j = 0; j < along; j++) {
      for (let i = 0; i < around; i++) {
        const k = (i + 1) % around
        for (const v of [rings[j][i], rings[j + 1][i], rings[j][k], rings[j][k], rings[j + 1][i], rings[j + 1][k]]) {
          add(v.point, v.out, 0, 0.5)
        }
      }
    }
    return curve
  }

  // A flat, rounded cushion of needle sprays. Each spray is a small square
  // carrying a painting of many needles, which looks far fuller than triangles.
  function cushion(centre, width) {
    const sprays = Math.round(70 * detail)
    // Fewer sprays far away, so each has to be bigger to fill the same space.
    const size = width * 0.3 * Math.min(1.9, 1 / Math.sqrt(detail))
    for (let n = 0; n < sprays; n++) {
      const turn = between(0, Math.PI * 2)
      const reach = Math.sqrt(random())
      const lift = between(-0.25, 1) * (1 - reach * reach * 0.7)
      const root = new THREE.Vector3(
        centre.x + Math.cos(turn) * reach * width,
        centre.y + lift * width * 0.3,
        centre.z + Math.sin(turn) * reach * width,
      )
      // Lit as one rounded mass, not as thousands of separate blades.
      const facing = new THREE.Vector3(Math.cos(turn) * reach, lift * 1.6 + 0.25, Math.sin(turn) * reach).normalize()
      const shade = THREE.MathUtils.clamp(0.35 + lift * 0.55 + between(-0.18, 0.18), 0, 1)
      // Lying mostly flat, but tipped every way, so it is full from any side.
      const tilt = new THREE.Vector3(between(-0.8, 0.8), 1, between(-0.8, 0.8)).normalize()
      const across = new THREE.Vector3(Math.cos(turn * 3), 0, Math.sin(turn * 3)).cross(tilt).normalize()
      const along = tilt.clone().cross(across)
      const corner = (u, v) =>
        root.clone().addScaledVector(across, (u - 0.5) * 2 * size).addScaledVector(along, (v - 0.5) * 2 * size)
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        add(corner(u, v), facing, 1, shade, u, v)
      }
    }
  }

  // The trunk wanders as it climbs, and the whole tree leans a little.
  const lean = between(-0.16, 0.16)
  const trunk = limb(
    [0, 0.25, 0.5, 0.72, 0.9].map(
      (y) =>
        new THREE.Vector3(lean * y * y * 1.6 + between(-0.05, 0.05) * y, y, between(-0.06, 0.06) * y),
    ),
    0.045,
    0.012,
  )

  let turn = between(0, Math.PI * 2)
  const branches = 6
  for (let i = 0; i < branches; i++) {
    const height = 0.36 + (i / branches) * 0.6 + between(-0.03, 0.03)
    const start = trunk.getPointAt(Math.min(1, height))
    turn += 2.4 + between(-0.4, 0.4) // spread them round the trunk
    const reach = between(0.24, 0.42) * (1.15 - i / branches / 1.6)
    const out = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn))
    const middle = start.clone().addScaledVector(out, reach * 0.55)
    middle.y += between(-0.03, 0.06)
    const end = start.clone().addScaledVector(out, reach)
    end.y += between(-0.04, 0.07)
    limb([start, middle, end], 0.018, 0.005)
    cushion(end, between(0.16, 0.22) * (1.1 - i / branches / 3))
  }
  cushion(trunk.getPointAt(1).add(new THREE.Vector3(0, 0.02, 0)), 0.2)

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('leaf', new THREE.Float32BufferAttribute(leaf, 1))
  geometry.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 1))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  return geometry
}

// One spray of pine needles, painted white on nothing; the scene colours it.
export function paintNeedles() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const brush = canvas.getContext('2d')
  const random = seeded(41)
  brush.lineCap = 'round'
  // Little fans of needles, gathered towards the middle so the edge stays ragged.
  for (let fan = 0; fan < 90; fan++) {
    const turn = random() * Math.PI * 2
    const out = Math.pow(random(), 0.7) * 88
    const [x, y] = [128 + Math.cos(turn) * out, 128 + Math.sin(turn) * out]
    const light = Math.round(150 + random() * 105)
    brush.strokeStyle = `rgb(${light}, ${light}, ${light})`
    brush.lineWidth = 2.2
    for (let needle = 0; needle < 11; needle++) {
      const angle = turn + (needle / 10 - 0.5) * 2.4
      const length = 20 + random() * 18
      brush.beginPath()
      brush.moveTo(x, y)
      brush.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length)
      brush.stroke()
    }
  }
  return canvas
}
