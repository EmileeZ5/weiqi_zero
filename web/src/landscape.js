// A small 3D world in the style of Chinese ink-wash landscapes: stone peaks with
// pine trees, standing in a slowly moving sea of mist.
import * as THREE from 'three'
import { buildPine, paintNeedles } from './trees.js'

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
    skyTop: '#06070c', horizon: '#252b3d', ink: '#040508', stone: '#141724',
    moss: '#0e111b', azurite: '#6d7391', mist: '#2a3042', sun: '#f6dc9a',
  },
  'jade-dark': {
    skyTop: '#04100e', horizon: '#24503f', ink: '#030d0a', stone: '#0f2a21',
    moss: '#0a1f18', azurite: '#4f9a7d', mist: '#22493a', sun: '#e6f0d8',
  },
  'original-light': {
    skyTop: '#a9c6ea', horizon: '#dbe7f6', ink: '#1f3a63', stone: '#5f80aa',
    moss: '#3f5f8a', azurite: '#a3bbda', mist: '#cfdcef', sun: '#e8994a',
  },
  'midnight-light': {
    skyTop: '#ebe8e0', horizon: '#fbfaf7', ink: '#4c4a46', stone: '#bab7af',
    moss: '#86837b', azurite: '#dad7cf', mist: '#fbfaf7', sun: '#d9a93c',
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
  // One low sun on the right: its side of everything is warm, the other cool.
  #define KEY normalize(vec3(0.78, 0.42, 0.3))
  // Fine grain, like the tooth of painting silk.
  vec3 grain(vec3 c) { return c + (hash(gl_FragCoord.xy) - 0.5) * 0.028; }
`

// Daylight from that sun, and the mist it warms. Needs the sun and mist colours.
const DAYLIGHT = `
  vec3 sunlit(vec3 colour, vec3 n, float strength) {
    float face = smoothstep(-0.15, 0.85, dot(n, KEY));
    vec3 warm = colour * 0.55 + sun * 0.62;
    vec3 cool = colour * vec3(0.82, 0.88, 1.02);
    return mix(cool, warm, face * strength);
  }
  vec3 haze(vec3 at) {
    float toward = pow(max(dot(normalize(at - cameraPosition), normalize(vec3(0.5, 0.15, -0.85))), 0.0), 6.0);
    return mix(mist, sun, toward * mix(0.05, 0.32, lineart));
  }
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
  uniform vec3 sun;
  varying vec3 world;
  varying vec3 facing;
  ${NOISE}
  ${DAYLIGHT}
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
      colour = sunlit(colour, n, 0.72);
    } else {
      // By night: the rock stays darker than the sky, with moonlight on its edges.
      colour = mix(ink, stone, clamp(light * 0.7 + (wash - 0.5) * 0.6, 0.0, 1.0));
      colour = mix(colour, ink, smoothstep(0.5, 0.8, strokes) * 0.5);
      float moonlit = smoothstep(0.55, 0.95, rim) * clamp(dot(n, normalize(vec3(0.6, 0.55, -0.2))), 0.0, 1.0);
      colour = mix(colour, azurite, moonlit * 0.7);
      // A broad lit face on the moon's side and a dark one opposite: solid, not cut out.
      float face = clamp(dot(n, normalize(vec3(0.75, 0.45, 0.25))), 0.0, 1.0);
      colour = mix(colour, azurite, face * (0.18 + wash * 0.22));
    }

    // Mist pools at the foot of every peak, and swallows the far ones.
    float foot = 1.0 - smoothstep(0.0, 6.5, world.y - fbm(world.xz * 0.12 + time * 0.02) * 4.0);
    float far = 1.0 - exp(-pow(max(0.0, distance(world, cameraPosition) - 28.0) * 0.0105, 1.5));
    colour = mix(colour, haze(world), clamp(max(foot * 0.8, far), 0.0, 0.94));

    gl_FragColor = vec4(grain(colour), 1.0);
  }
`

// Pines are real shapes, so they turn and shade as the camera moves past them.
const pineVertex = `
  attribute float leaf;
  attribute float tone;
  uniform float time;
  varying vec2 spot;
  varying vec3 world;
  varying vec3 facing;
  varying float needle;
  varying float shade;
  void main() {
    mat4 place = modelMatrix * instanceMatrix;
    vec4 p = place * vec4(position, 1.0);
    // A slow wind: the higher the needles, the more they sway.
    vec4 base = place * vec4(0.0, 0.0, 0.0, 1.0);
    p.x += sin(time * 0.9 + base.x + position.y * 3.0) * 0.012 * position.y * length(instanceMatrix[1].xyz);
    world = p.xyz;
    facing = normalize(mat3(place) * normal);
    needle = leaf;
    spot = uv;
    shade = tone;
    gl_Position = projectionMatrix * viewMatrix * p;
  }
`

const pineFragment = `
  uniform sampler2D brush;
  uniform vec3 ink, stone, moss, azurite, mist, sun;
  uniform float time, lineart;
  varying vec3 world;
  varying vec3 facing;
  varying vec2 spot;
  varying float needle;
  varying float shade;
  ${NOISE}
  ${DAYLIGHT}
  void main() {
    // Far away the needles blur together, so thicken them a little.
    vec4 paint = texture2D(brush, spot);
    float cover = needle > 0.5 ? clamp((paint.a * 1.4 - 0.5) / max(fwidth(paint.a), 0.0001) + 0.5, 0.0, 1.0) : 1.0;
    if (cover < 0.05) discard;
    vec3 n = normalize(facing);
    float light = clamp(dot(n, KEY) * 0.65 + 0.35, 0.0, 1.0);
    // Light from the sun or moon behind, catching the far edges.
    float back = clamp(dot(n, normalize(vec3(0.6, 0.5, -0.4))), 0.0, 1.0);
    vec3 colour;
    if (lineart > 0.5) {
      vec3 green = mix(mix(moss, ink, 0.6), mix(moss, azurite, 0.45), clamp(light * 0.75 + shade * 0.55 - 0.2, 0.0, 1.0));
      // Pines stay green under a warm sun, whatever colour the page is.
      vec3 pineGreen = mix(vec3(0.09, 0.22, 0.19), vec3(0.36, 0.50, 0.33), clamp(light * 0.8 + shade * 0.5 - 0.2, 0.0, 1.0));
      green = mix(green, pineGreen, 0.65);
      colour = mix(mix(ink, stone, light * 0.45), green, needle);
      colour = mix(colour, ink, (1.0 - light) * 0.25);
      colour = sunlit(colour, n, mix(0.45, 0.28, needle));
    } else {
      vec3 green = mix(ink, mix(moss, azurite, 0.6), clamp(light * 0.85 + shade * 0.75 - 0.22, 0.0, 1.0));
      colour = mix(mix(ink, stone, light * 0.55), green, needle);
      colour = mix(colour, azurite, back * 0.45);
    }
    // Each needle a slightly different tone.
    colour *= mix(1.0, 0.72 + paint.r * 0.4, needle);
    // Exactly the rock's mist, so near and far fade alike.
    float foot = 1.0 - smoothstep(0.0, 6.5, world.y - fbm(world.xz * 0.12 + time * 0.02) * 4.0);
    float far = 1.0 - exp(-pow(max(0.0, distance(world, cameraPosition) - 28.0) * 0.0105, 1.5));
    colour = mix(colour, haze(world), clamp(max(foot * 0.6, far), 0.0, 0.94));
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
  uniform vec3 skyTop, horizon, sun, stone, ink, mist, azurite;
  uniform float time, lineart;
  varying vec3 direction;
  ${NOISE}

  // A far mountain range painted onto the sky: a ragged top, fading into mist below.
  vec3 range(vec3 behind, vec3 d, float base, float height, float grainy, float seed, float depth) {
    float around = atan(d.x, -d.z);
    float shape = fbm(vec2(around * grainy + seed, seed));
    float top = base + pow(shape, 2.2) * height + (noise(vec2(around * 60.0, seed)) - 0.5) * 0.006;
    float inside = smoothstep(top + 0.0015, top - 0.0015, d.y);
    vec3 rock = mix(horizon, lineart > 0.5 ? stone : ink, depth);
    // The higher part of each slope is darkest; its foot dissolves.
    float foot = smoothstep(top - height * 0.75, -0.01, d.y);
    return mix(behind, mix(rock, mist, foot * 0.75), inside);
  }

  // One small star in some of the cells of a grid laid over the sky.
  float stars(vec3 d) {
    vec2 at = vec2(atan(d.x, -d.z) * 90.0, d.y * 90.0);
    vec2 cell = floor(at);
    if (hash(cell) < 0.93) return 0.0;
    vec2 spot = vec2(hash(cell + 3.1), hash(cell + 7.7)) * 0.6 + 0.2;
    float point = 1.0 - smoothstep(0.03, 0.13, distance(fract(at), spot));
    float twinkle = 0.7 + 0.3 * sin(time * (0.6 + hash(cell + 1.3)) + hash(cell) * 40.0);
    return point * twinkle * (0.35 + 0.65 * hash(cell + 9.2));
  }

  void main() {
    vec3 d = normalize(direction);
    vec3 colour = mix(horizon, skyTop, smoothstep(0.0, 0.42, d.y));
    // A red sun by day, a pale moon by night.
    vec3 toSun = normalize(vec3(0.27, 0.39, -0.88));
    float away = distance(d, toSun);
    float night = 1.0 - lineart;
    colour = mix(colour, vec3(0.92, 0.95, 1.0), stars(d) * night * smoothstep(0.08, 0.3, d.y) * smoothstep(0.06, 0.2, away));
    // Light spreading through the air, close to the disc and far from it.
    colour += sun * (exp(-away * 11.0) * 0.12 + exp(-away * 3.0) * 0.07 * night);
    // By day the low sun warms the whole side of the sky it sits in.
    colour = mix(colour, sun, (exp(-away * 2.2) * 0.45 + exp(-away * 8.0) * 0.3) * lineart);
    // The moon has seas; the sun is one flat seal of colour.
    float seas = fbm((d.xy - toSun.xy) * 120.0);
    vec3 disc = sun * (1.0 - night * smoothstep(0.45, 0.7, seas) * 0.22);
    colour = mix(colour, disc, 1.0 - smoothstep(0.026, 0.028, away));
    // Thin brushed cloud, drifting across the disc.
    float cloud = fbm(vec2(d.x * 3.0 + time * 0.006, d.y * 16.0));
    colour = mix(colour, horizon, smoothstep(0.55, 0.85, cloud) * 0.55);
    // Two ranges beyond the peaks, the farther one paler.
    colour = range(colour, d, 0.07, 0.42, 3.2, 4.0, mix(0.55, 0.3, lineart));
    colour = range(colour, d, 0.02, 0.28, 5.5, 11.0, mix(0.9, 0.55, lineart));
    // A band of brighter air lying along the horizon.
    colour = mix(colour, mist, exp(-abs(d.y) * 38.0) * 0.6);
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
  // low rocks standing in the mist between the viewer and the far peaks
  [-9, -22, 7.5, 3], [10, -31, 9.5, 3.4], [2, -58, 8, 4],
]

// x, z, height, radius of the crag, then the size and turn of its great pine.
const CRAGS = [
  [-15.5, 7, 6, 3.4, 12.5, 0.6],
  [16.5, 4, 4, 3, 10.5, 3.9],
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
  const needles = new THREE.CanvasTexture(paintNeedles())
  needles.anisotropy = 8
  // alphaToCoverage smooths the edges of the needles without sorting them.
  const pine = shader(pineVertex, pineFragment, { brush: { value: needles } }, {
    side: THREE.DoubleSide,
    alphaToCoverage: true,
  })
  // A few shapes of each kind, shared by every tree: detailed near, simple far.
  const near = [1, 2, 3].map((seed) => buildPine(seed, 1))
  const distant = [4, 5, 6].map((seed) => buildPine(seed, 0.22))

  // Share the trees out between the shapes, one instanced mesh for each shape.
  const forest = (shapes, planted) =>
    shapes.map((shape, kind) => {
      const mine = planted.filter((_, i) => i % shapes.length === kind)
      const mesh = new THREE.InstancedMesh(shape, pine, mine.length)
      mine.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
      mesh.frustumCulled = false // the trees sway, and are spread across a whole peak
      return mesh
    })

  const random = seeded(5)
  const holder = new THREE.Object3D()
  PEAKS.forEach(([x, z, height, radius], index) => {
    const geometry = peakGeometry(height, radius, index * 13 + 3)
    const at = geometry.attributes.position
    const normal = geometry.attributes.normal
    // Root pines wherever the rock is flat enough to hold them.
    const spots = []
    // A few trees big enough to read, not a fuzz of tiny ones.
    for (let tries = 0; tries < 600 && spots.length < (height < 10 ? 5 : z < -80 ? 6 : 13); tries++) {
      const i = Math.floor(random() * at.count)
      const y = at.getY(i)
      if (y > 1.2 && (normal.getY(i) > 0.3 || y > height * 0.9)) spots.push(i)
    }
    const planted = spots.map((i) => {
      const size = 3.2 + random() * 3
      holder.position.set(at.getX(i), at.getY(i) - 0.3, at.getZ(i))
      holder.rotation.y = random() * Math.PI * 2
      holder.scale.setScalar(size)
      holder.updateMatrix()
      return holder.matrix.clone()
    })
    const peak = new THREE.Mesh(geometry, rock)
    const forests = forest(z > -30 ? near : distant, planted)
    for (const mesh of [peak, ...forests]) {
      mesh.position.set(x, 0, z)
      mesh.userData.x = x
      world.add(mesh)
    }
  })

  // Two crags close to the viewer, each holding one great pine that leans in
  // from the side. Passing in front of the far peaks is what gives the depth.
  CRAGS.forEach(([x, z, height, radius, size, spin], i) => {
    const crag = new THREE.Mesh(peakGeometry(height, radius, 91 + i * 17), rock)
    holder.position.set(0, height - 0.6, 0)
    holder.rotation.y = spin
    holder.scale.setScalar(size)
    holder.updateMatrix()
    const great = holder.matrix.clone()
    holder.position.set(x < 0 ? 1.4 : -1.4, height * 0.62, 1.2)
    holder.rotation.y = spin + 2
    holder.scale.setScalar(size * 0.45)
    holder.updateMatrix()
    for (const mesh of [crag, ...forest([near[i], near[2]], [great, holder.matrix.clone()])]) {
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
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
    needles.dispose()
    renderer.dispose()
  }
  return { setMoving, stop }
}
