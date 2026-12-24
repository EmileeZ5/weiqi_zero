// A small 3D world in the style of Chinese ink-wash landscapes: stone peaks with
// pine trees, standing in a slowly moving sea of mist.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// ------------------------------------------------------------------ colours

const PALETTES = {
  'paper-light': {
    skyTop: '#eee5d2', horizon: '#faf6ee', ink: '#46403a', stone: '#9c9288',
    moss: '#6d645b', azurite: '#d9d0c1', mist: '#faf6ee', sun: '#c4503a',
  },
  'original-dark': {
    skyTop: '#060c1d', horizon: '#2c4a70', ink: '#040915', stone: '#15263f',
    moss: '#0c1a2e', azurite: '#5a86ad', mist: '#2a466a', sun: '#e8eef8',
  },
  'midnight-dark': {
    skyTop: '#060609', horizon: '#3b301b', ink: '#040405', stone: '#1a160f',
    moss: '#100e09', azurite: '#a8853c', mist: '#342b19', sun: '#f3d58a',
  },
  'jade-dark': {
    skyTop: '#04100e', horizon: '#24503f', ink: '#030d0a', stone: '#0f2a21',
    moss: '#0a1f18', azurite: '#4f9a7d', mist: '#22493a', sun: '#e6f0d8',
  },
  'original-light': {
    skyTop: '#dbe8f6', horizon: '#f8fafd', ink: '#3c5a82', stone: '#93acce',
    moss: '#5d7fa8', azurite: '#cbdaee', mist: '#f8fafd', sun: '#e8a45c',
  },
  'midnight-light': {
    skyTop: '#f4ead3', horizon: '#fdfaf3', ink: '#8a6a24', stone: '#ceb57c',
    moss: '#a98a43', azurite: '#ecdcb4', mist: '#fdfaf3', sun: '#dc9c2c',
  },
  'jade-light': {
    skyTop: '#dbeee5', horizon: '#f8fcfa', ink: '#2f6350', stone: '#86b6a3',
    moss: '#4b8a72', azurite: '#c6e2d6', mist: '#f8fcfa', sun: '#e2b866',
  },
  'paper-dark': {
    skyTop: '#100b0a', horizon: '#4c2e25', ink: '#0a0706', stone: '#261914',
    moss: '#1a100d', azurite: '#a8705a', mist: '#432a21', sun: '#f0c9a0',
  },
  // Blossom by moonlight.
  'blossom-dark': {
    skyTop: '#140911', horizon: '#572a4b', ink: '#0e050b', stone: '#2e1528',
    moss: '#3f1d35', azurite: '#c46a92', mist: '#4d2644', sun: '#ffe3ec',
  },
  // Pink moss turns the crowns of the pines into blossom.
  'blossom-light': {
    skyTop: '#f8e2eb', horizon: '#fef8fa', ink: '#8c4a66', stone: '#d49bb2',
    moss: '#d86d95', azurite: '#f0ccda', mist: '#fef8fa', sun: '#f2a0ba',
  },
}

// Plain numbers, so the colours reach the screen exactly as written above.
const rgb = (hex) =>
  new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255))

// ------------------------------------------------------------- random shapes

// The same "random" numbers every visit, so the scene never changes shape.
function seeded(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

function hash(x, y, z) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return h - Math.floor(h)
}

// Smooth noise: nearby points get nearby values.
function noise(x, y, z) {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)]
  const [fx, fy, fz] = [x - ix, y - iy, z - iz].map((f) => f * f * (3 - 2 * f))
  const mix = THREE.MathUtils.lerp
  const layer = (dz) =>
    mix(
      mix(hash(ix, iy, iz + dz), hash(ix + 1, iy, iz + dz), fx),
      mix(hash(ix, iy + 1, iz + dz), hash(ix + 1, iy + 1, iz + dz), fx),
      fy,
    )
  return mix(layer(0), layer(1), fz)
}

const rough = (x, y, z) =>
  noise(x, y, z) * 0.57 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.29 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.14

// One tall stone peak: rings of points stacked from the water to the summit.
function peakGeometry(height, radius, seed) {
  const around = 56
  const up = 48
  const positions = []
  const indices = []
  const random = seeded(seed)
  const lean = [(random() - 0.5) * radius * 0.7, (random() - 0.5) * radius * 0.5]
  for (let j = 0; j <= up; j++) {
    const t = j / up
    // Steep sides and a rounded summit, with ledges cut into the rock.
    const taper = Math.pow(1 - Math.pow(t, 2.4), 0.62) * (1 - 0.28 * t)
    const ledge = 1 + 0.13 * (noise(seed, t * 9, 0) - 0.5) * 2
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * Math.PI * 2
      const [cx, cz] = [Math.cos(angle), Math.sin(angle)]
      const bulge = rough(cx * 1.7 + seed, t * 3.2, cz * 1.7) - 0.5
      const flute = Math.abs(noise(cx * 6 + seed, t * 1.3, cz * 6) - 0.5)
      const r = radius * taper * ledge * (1 + bulge * 0.95 - flute * 0.45)
      const crag = (rough(cx * 3 + seed, t * 7, cz * 3) - 0.5) * height * 0.07
      positions.push(
        cx * r + lean[0] * t * t,
        t * height + crag * Math.sin(Math.PI * t) - (j === 0 ? 1.5 : 0),
        cz * r + lean[1] * t * t,
      )
    }
  }
  for (let j = 0; j < up; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * around + i
      const b = j * around + ((i + 1) % around)
      indices.push(a, a + around, b, b, a + around, b + around)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// A pine as painters draw it, brushed once onto a small canvas: a bent trunk
// carrying flat clouds of fine needles. The red channel holds the tone.
function pineTexture() {
  const random = seeded(11)
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 480
  const brush = canvas.getContext('2d')
  brush.lineCap = 'round'

  const limb = (points, width) => {
    brush.strokeStyle = 'rgb(0, 0, 0)'
    brush.lineWidth = width
    brush.beginPath()
    brush.moveTo(points[0], points[1])
    brush.bezierCurveTo(...points.slice(2))
    brush.stroke()
  }
  limb([196, 478, 214, 390, 158, 320, 186, 230], 17)
  limb([186, 232, 204, 170, 172, 130, 190, 76], 9)
  limb([180, 348, 220, 320, 262, 318, 300, 300], 7)
  limb([182, 262, 150, 240, 110, 236, 76, 214], 7)
  limb([186, 182, 222, 160, 250, 166, 282, 148], 5)

  // [x, y, half width, half height] of each cloud of needles.
  const pads = [[304, 290, 76, 26], [78, 204, 72, 27], [278, 140, 70, 25], [134, 126, 62, 23], [196, 70, 66, 30]]
  for (const [cx, cy, rx, ry] of pads) {
    for (let fan = 0; fan < 120; fan++) {
      const angle = random() * Math.PI * 2
      const reach = Math.sqrt(random())
      const x = cx + Math.cos(angle) * reach * rx
      const y = cy + Math.sin(angle) * reach * ry
      // Lighter on top, where the sky reaches.
      const tone = Math.round(Math.max(30, Math.min(255, 140 - ((y - cy) / ry) * 105 + random() * 50)))
      brush.strokeStyle = `rgb(${tone}, 0, 0)`
      brush.lineWidth = 1.7
      for (let needle = 0; needle < 7; needle++) {
        const lean = -Math.PI / 2 + (needle - 3) * 0.36 + (random() - 0.5) * 0.2
        const length = 11 + random() * 9
        brush.beginPath()
        brush.moveTo(x, y + 4)
        brush.lineTo(x + Math.cos(lean) * length, y + 4 + Math.sin(lean) * length)
        brush.stroke()
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 4
  return texture
}

// ------------------------------------------------------------------ shaders

const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    return noise(p) * 0.55 + noise(p * 2.1) * 0.3 + noise(p * 4.3) * 0.15;
  }
  // Fine grain, like the tooth of painting silk.
  vec3 grain(vec3 c) { return c + (hash(gl_FragCoord.xy) - 0.5) * 0.028; }
`

const landVertex = `
  varying vec3 world;
  varying vec3 facing;
  void main() {
    mat4 place = modelMatrix;
    #ifdef USE_INSTANCING
      place = modelMatrix * instanceMatrix;
    #endif
    vec4 p = place * vec4(position, 1.0);
    world = p.xyz;
    facing = normalize(mat3(place) * normal);
    gl_Position = projectionMatrix * viewMatrix * p;
  }
`

const landFragment = `
  uniform vec3 ink, stone, moss, azurite, mist;
  uniform float time, lineart;
  varying vec3 world;
  varying vec3 facing;
  ${NOISE}
  void main() {
    vec3 n = normalize(facing);
    vec3 eye = normalize(cameraPosition - world);
    float light = clamp(dot(n, normalize(vec3(-0.5, 0.65, 0.55))) * 0.6 + 0.45, 0.0, 1.0);

    // Long downward brush strokes, the way painters shade rock.
    vec2 rock = vec2(world.x + world.z, world.y);
    float strokes = fbm(vec2(rock.x * 2.3 + fbm(rock * 0.4) * 2.0, rock.y * 0.28));
    float wash = fbm(rock * 0.22);

    float ledge = smoothstep(0.18, 0.6, n.y + (fbm(rock * 1.6) - 0.5) * 0.7);
    float rim = 1.0 - abs(dot(n, eye));
    vec3 colour;
    if (lineart > 0.5) {
      // By day: a soft watercolour on pale paper. Gentle tones, few hard lines.
      colour = mix(azurite, stone, clamp((1.0 - light) * 0.9 + (wash - 0.5) * 0.9, 0.0, 1.0));
      colour = mix(colour, ink, smoothstep(0.55, 0.82, strokes) * 0.28);
      colour = mix(colour, ink, smoothstep(0.72, 1.0, rim) * 0.4);
    } else {
      // By night: the rock stays darker than the sky, with moonlight on its edges.
      colour = mix(ink, stone, clamp(light * 0.7 + (wash - 0.5) * 0.6, 0.0, 1.0));
      colour = mix(colour, ink, smoothstep(0.5, 0.8, strokes) * 0.5);
      float moonlit = smoothstep(0.55, 0.95, rim) * clamp(dot(n, normalize(vec3(0.6, 0.55, -0.2))), 0.0, 1.0);
      colour = mix(colour, azurite, moonlit * 0.7);
    }

    // Mist pools at the foot of every peak, and swallows the far ones.
    float foot = 1.0 - smoothstep(0.0, 6.5, world.y - fbm(world.xz * 0.12 + time * 0.02) * 4.0);
    float far = 1.0 - exp(-pow(max(0.0, distance(world, cameraPosition) - 28.0) * 0.0105, 1.5));
    colour = mix(colour, mist, clamp(max(foot * 0.8, far), 0.0, 0.94));

    gl_FragColor = vec4(grain(colour), 1.0);
  }
`

// Each pine is a flat painting that always turns to face the viewer.
const pineVertex = `
  varying vec3 world;
  varying vec2 spot;
  void main() {
    vec4 base = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float size = length(instanceMatrix[1].xyz);
    vec3 right = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
    // Half of them are mirrored, so that neighbours do not look alike.
    float flip = fract(base.x * 7.31 + base.z * 3.17) > 0.5 ? -1.0 : 1.0;
    world = base.xyz + right * position.x * size * flip + vec3(0.0, position.y * size, 0.0);
    spot = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`

const pineFragment = `
  uniform sampler2D brush;
  uniform vec3 ink, moss, mist;
  uniform float time;
  varying vec3 world;
  varying vec2 spot;
  ${NOISE}
  void main() {
    vec4 paint = texture2D(brush, spot);
    // Far away the needles blur together, so thicken them a little.
    float cover = min(1.0, paint.a * 1.7);
    if (cover < 0.35) discard;
    vec3 colour = mix(ink, moss, paint.r);
    // The same mist as the rock they stand on.
    float foot = 1.0 - smoothstep(0.0, 6.5, world.y - fbm(world.xz * 0.12 + time * 0.02) * 4.0);
    float far = 1.0 - exp(-pow(max(0.0, distance(world, cameraPosition) - 28.0) * 0.0105, 1.5));
    colour = mix(colour, mist, clamp(max(foot * 0.8, far), 0.0, 0.94));
    gl_FragColor = vec4(grain(colour), cover);
  }
`

const skyVertex = `
  varying vec3 direction;
  void main() {
    direction = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const skyFragment = `
  uniform vec3 skyTop, horizon, sun;
  uniform float time;
  varying vec3 direction;
  ${NOISE}
  void main() {
    vec3 d = normalize(direction);
    vec3 colour = mix(horizon, skyTop, smoothstep(0.0, 0.42, d.y));
    // Thin brushed cloud.
    float cloud = fbm(vec2(d.x * 3.0 + time * 0.006, d.y * 16.0));
    colour = mix(colour, horizon, smoothstep(0.55, 0.85, cloud) * 0.6);
    // A red sun by day, a pale moon by night.
    float away = distance(d, normalize(vec3(0.43, 0.40, -0.81)));
    colour = mix(colour, sun, 1.0 - smoothstep(0.022, 0.024, away));
    colour += sun * exp(-away * 11.0) * 0.12;
    gl_FragColor = vec4(grain(colour), 1.0);
  }
`

const flatVertex = `
  varying vec3 world;
  varying vec2 spot;
  void main() {
    spot = uv;
    vec4 p = modelMatrix * vec4(position, 1.0);
    world = p.xyz;
    gl_Position = projectionMatrix * viewMatrix * p;
  }
`

// The ground is a sea of cloud: soft slow swells, no hard surface.
const seaFragment = `
  uniform vec3 mist, ink;
  uniform float time;
  varying vec3 world;
  varying vec2 spot;
  ${NOISE}
  void main() {
    vec2 at = vec2(world.x * 0.045 - time * 0.018, world.z * 0.11);
    float swell = fbm(at + fbm(at * 0.6 + time * 0.012) * 1.4);
    float near = 1.0 - smoothstep(20.0, 110.0, distance(world, cameraPosition));
    vec3 colour = mix(mist, ink, (1.0 - smoothstep(0.25, 0.75, swell)) * 0.13 * near);
    gl_FragColor = vec4(grain(colour), 1.0);
  }
`

const mistFragment = `
  uniform vec3 mist;
  uniform float time, strength, offset;
  varying vec3 world;
  varying vec2 spot;
  ${NOISE}
  void main() {
    float body = fbm(vec2(spot.x * 7.0 + offset - time * 0.025, spot.y * 3.0 + offset));
    float soft = smoothstep(0.0, 0.45, spot.y) * (1.0 - smoothstep(0.45, 1.0, spot.y))
               * smoothstep(0.0, 0.2, spot.x) * (1.0 - smoothstep(0.8, 1.0, spot.x));
    gl_FragColor = vec4(mist, smoothstep(0.38, 0.8, body) * soft * strength);
  }
`

// ------------------------------------------------------------------- layout

// x, z, height, radius: tall peaks frame the sides and leave the middle open.
const PEAKS = [
  [-30, -10, 31, 8.5], [-22, -2, 14, 5.5], [32, -18, 36, 9.5], [23, -5, 12, 4.8],
  [-17, -46, 24, 7], [-42, -40, 42, 12], [19, -58, 33, 8], [44, -48, 30, 11],
  [-5, -92, 27, 13], [22, -112, 45, 17], [-38, -104, 54, 19], [62, -100, 48, 20],
  [-72, -78, 40, 17], [76, -68, 44, 16], [4, -145, 38, 30],
  [-14, 5, 2.8, 2.6], [17, 0, 2.4, 2.3],
]

// Returns { setMoving, stop }, or null if WebGL will not start.
export function startLandscape(canvas, onReady) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  } catch {
    return null
  }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace

  const palette = () =>
    PALETTES[`${document.documentElement.dataset.palette}-${document.documentElement.dataset.theme}`] ??
    PALETTES['paper-light']
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const shared = { time: { value: 0 }, lineart: { value: 0 } }
  for (const name of Object.keys(PALETTES['paper-light'])) shared[name] = { value: new THREE.Vector3() }
  const paint = () => {
    shared.lineart.value = document.documentElement.dataset.theme === 'light' ? 1 : 0
    for (const [name, hex] of Object.entries(palette())) shared[name].value.copy(rgb(hex))
  }
  paint()

  const shader = (vertexShader, fragmentShader, extra = {}, options = {}) =>
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...shared, ...extra }, ...options })

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, 1, 1, 600)
  const world = new THREE.Group()
  scene.add(world)

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(350, 32, 24),
    shader(skyVertex, skyFragment, {}, { side: THREE.BackSide, depthWrite: false }),
  )
  scene.add(sky)

  const rock = shader(landVertex, landFragment, {}, { side: THREE.DoubleSide })
  const brush = pineTexture()
  const needles = shader(pineVertex, pineFragment, { brush: { value: brush } },
    { side: THREE.DoubleSide, alphaToCoverage: true })
  // A sheet standing on its bottom edge, the same shape as the painting.
  const pine = new THREE.PlaneGeometry(1.6, 2)
  pine.translate(0, 1, 0)

  const random = seeded(5)
  const holder = new THREE.Object3D()
  PEAKS.forEach(([x, z, height, radius], index) => {
    const geometry = peakGeometry(height, radius, index * 13 + 3)
    const at = geometry.attributes.position
    const normal = geometry.attributes.normal
    // Root pines wherever the rock is flat enough to hold them.
    const spots = []
    for (let tries = 0; tries < 600 && spots.length < (height < 5 ? 9 : z < -80 ? 10 : 30); tries++) {
      const i = Math.floor(random() * at.count)
      const y = at.getY(i)
      if (y > 1.2 && (normal.getY(i) > 0.3 || y > height * 0.9)) spots.push(i)
    }
    const trees = spots.map((i) => {
      const size = (height < 5 ? 1.15 : 1.2) + random() * 1.1
      holder.position.set(at.getX(i), at.getY(i) - 0.25, at.getZ(i))
      holder.scale.setScalar(size)
      holder.updateMatrix()
      return holder.matrix.clone()
    })
    const peak = new THREE.Mesh(geometry, rock)
    const forest = new THREE.InstancedMesh(pine, needles, trees.length)
    trees.forEach((matrix, i) => forest.setMatrixAt(i, matrix))
    forest.frustumCulled = false // the shader moves them, so their bounds are unknown
    for (const mesh of [peak, forest]) {
      mesh.position.set(x, 0, z)
      mesh.userData.x = x
      world.add(mesh)
    }
  })

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 500), shader(flatVertex, seaFragment))
  sea.rotation.x = -Math.PI / 2
  sea.position.set(0, 0.8, -150)
  scene.add(sea)

  // Banks of mist at several depths: they are what make the distance readable.
  const banks = [[-6, 2.5, 2, 70, 8, 0.6], [8, 4, -26, 95, 13, 0.7], [-10, 7, -72, 180, 22, 0.8]]
  banks.forEach(([x, y, z, width, height, strength], i) => {
    const bank = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      shader(flatVertex, mistFragment, { strength: { value: strength }, offset: { value: i * 3.7 } },
        { transparent: true, depthWrite: false }),
    )
    bank.position.set(x, y, z)
    bank.renderOrder = 2
    scene.add(bank)
  })

  const pointer = { x: 0, y: 0 }
  const view = { x: 0, y: 0, scroll: 0 }
  const move = (event) => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1
  }

  let shown = 0 // the moment in the scene's life that is on screen
  const draw = (now) => {
    shown = now
    const seconds = now / 1000
    shared.time.value = seconds
    // Ease towards the pointer, so the camera glides instead of jumping.
    view.x += (pointer.x - view.x) * 0.07
    view.y += (pointer.y - view.y) * 0.07
    view.scroll += (window.scrollY - view.scroll) * 0.12
    const sway = still.matches ? 0 : Math.sin(seconds * 0.07)
    camera.position.set(
      view.x * 6 + sway * 2.2,
      8 - view.y * 2.2,
      42 - Math.min(view.scroll * 0.018, 16) + (still.matches ? 0 : Math.cos(seconds * 0.045) * 1.5),
    )
    camera.lookAt(view.x * 1.2, 12.5, -40)
    renderer.render(scene, camera)
  }

  let frame = 0
  const resize = () => {
    const [width, height] = [window.innerWidth, window.innerHeight]
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    // On narrow screens, pull the side peaks inwards so they stay in view.
    const squeeze = THREE.MathUtils.clamp(camera.aspect / 1.5, 0.5, 1.2)
    for (const mesh of world.children) mesh.position.x = mesh.userData.x * squeeze
    if (!frame) draw(shown)
  }

  const recolour = () => {
    paint()
    if (!frame) draw(shown)
  }

  // The scene moves slowly, so 30 pictures a second is plenty and half the work.
  let drawn = 0
  const loop = (now) => {
    frame = requestAnimationFrame(loop)
    if (now - drawn < 1000 / 31) return
    drawn = now
    draw(now)
  }

  // While frozen nothing is redrawn, so the graphics chip rests.
  const setMoving = (moving) => {
    if (moving && !still.matches) {
      if (frame) return
      window.addEventListener('pointermove', move)
      frame = requestAnimationFrame(loop)
    } else {
      cancelAnimationFrame(frame)
      frame = 0
      window.removeEventListener('pointermove', move)
    }
  }

  window.addEventListener('resize', resize)
  const theme = new MutationObserver(recolour)
  theme.observe(document.documentElement, { attributeFilter: ['data-palette', 'data-theme'] })
  resize()
  onReady?.()

  const stop = () => {
    setMoving(false)
    window.removeEventListener('resize', resize)
    theme.disconnect()
    scene.traverse((object) => {
      object.geometry?.dispose()
      object.material?.dispose()
    })
    brush.dispose()
    renderer.dispose()
  }
  return { setMoving, stop }
}
