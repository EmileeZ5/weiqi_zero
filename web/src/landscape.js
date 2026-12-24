// A small 3D world in the style of Chinese ink-wash landscapes: stone peaks with
// pine trees, standing in a lake with mist drifting over it.
import * as THREE from 'three'
import { paintLeafTree, paintPine } from './trees.js'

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

const texture = (canvas) => {
  const painted = new THREE.CanvasTexture(canvas)
  painted.anisotropy = 8
  return painted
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
    colour = mix(colour, mist, clamp(max(foot * 0.68, far), 0.0, 0.94));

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
  uniform vec3 ink, stone, mist, azurite;
  uniform float time, lineart;
  varying vec3 world;
  varying vec2 spot;
  ${NOISE}
  void main() {
    vec4 paint = texture2D(brush, spot);
    // Far away the strokes blur together, so thicken them a little.
    float cover = min(1.0, paint.a * 1.5);
    if (cover < 0.3) discard;
    // The same family of tones as the rock, only a step darker, so they sit together.
    vec3 colour = lineart > 0.5
      ? mix(mix(stone, ink, 0.65), mix(azurite, stone, 0.35), paint.r)
      : mix(mix(ink, stone, 0.2), mix(stone, azurite, 0.2), paint.r);
    // And exactly the rock's mist, so near and far fade alike.
    float foot = 1.0 - smoothstep(0.0, 6.5, world.y - fbm(world.xz * 0.12 + time * 0.02) * 4.0);
    float far = 1.0 - exp(-pow(max(0.0, distance(world, cameraPosition) - 28.0) * 0.0105, 1.5));
    colour = mix(colour, mist, clamp(max(foot * 0.55, far), 0.0, 0.94));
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
  uniform vec3 skyTop, horizon, sun, sunAt;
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
    float away = distance(d, normalize(sunAt));
    colour = mix(colour, sun, 1.0 - smoothstep(0.025, 0.027, away));
    colour += sun * (exp(-away * 11.0) * 0.12 + exp(-away * 40.0) * 0.1);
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

// A still lake: it mirrors the peaks and sky, stirred by slow ripples, with
// mist drifting over it.
const waterFragment = `
  uniform sampler2D mirror;
  uniform vec2 screen;
  uniform vec3 mist, ink;
  uniform float time;
  varying vec3 world;
  varying vec2 spot;
  ${NOISE}
  void main() {
    // The mirrored picture was taken upside down.
    vec2 uv = gl_FragCoord.xy / screen;
    uv.y = 1.0 - uv.y;
    float far = smoothstep(25.0, 150.0, distance(world, cameraPosition));
    float ripple = fbm(vec2(world.x * 0.22 + time * 0.05, world.z * 1.3 - time * 0.22)) - 0.5;
    float fine = noise(vec2(world.x * 0.9 - time * 0.12, world.z * 4.0 + time * 0.3)) - 0.5;
    uv += vec2(ripple * 0.012, ripple * 0.03 + fine * 0.008);

    // Reflections smear downwards, like ink on wet paper.
    vec3 seen = vec3(0.0);
    for (int i = 0; i < 4; i++) seen += texture2D(mirror, uv + vec2(0.0, float(i) * 0.006)).rgb;
    vec3 colour = mix(mist, seen / 4.0, 0.92 - far * 0.45);
    colour = mix(colour, ink, 0.1 * (1.0 - far));

    // A few long pale strokes where the light catches the water.
    float streak = noise(vec2(world.x * 0.1 - time * 0.025, world.z * 0.9 + fine));
    colour = mix(colour, mist, smoothstep(0.7, 0.86, streak) * 0.6);

    // Low mist wandering across the surface.
    float cloud = fbm(vec2(world.x * 0.028 - time * 0.014, world.z * 0.075) +
                      fbm(world.xz * 0.05 + time * 0.008) * 0.8);
    colour = mix(colour, mist, max(smoothstep(0.55, 0.85, cloud) * 0.7, far * far));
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
               * smoothstep(0.0, 0.2, spot.x) * (1.0 - smoothstep(0.8, 1.0, spot.x))
               * smoothstep(0.8, 4.0, world.y); // thins out before it meets the water
    gl_FragColor = vec4(mist, smoothstep(0.38, 0.8, body) * soft * strength);
  }
`

// ------------------------------------------------------------------- layout

const WATER = 0.8 // how high the lake stands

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

  const page = canvas.closest('.app')
  const palette = () =>
    PALETTES[`${document.documentElement.dataset.palette}-${document.documentElement.dataset.theme}`] ??
    PALETTES['paper-light']
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const shared = { time: { value: 0 }, lineart: { value: 0 }, sunAt: { value: new THREE.Vector3() } }
  for (const name of Object.keys(PALETTES['paper-light'])) shared[name] = { value: new THREE.Vector3() }
  const paint = () => {
    shared.lineart.value = document.documentElement.dataset.theme === 'light' ? 1 : 0
    for (const [name, hex] of Object.entries(palette())) shared[name].value.copy(rgb(hex))
    // Only the home page has a sun or moon: elsewhere it peeks out behind panels.
    if (page?.dataset.view !== 'home') shared.sun.value.copy(shared.skyTop.value)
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
  const brushes = [texture(paintPine()), texture(paintLeafTree())]
  const [pines, leaves] = brushes.map((brush) =>
    shader(pineVertex, pineFragment, { brush: { value: brush } }, {
      side: THREE.DoubleSide,
      // Blend the soft edges, but leave the canvas itself solid: a see-through
      // pixel would let the page shine through as a pale halo.
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    }))
  // A sheet standing on its bottom edge, the same shape as the painting.
  const tree = new THREE.PlaneGeometry(1.6, 2)
  tree.translate(0, 1, 0)

  const random = seeded(5)
  const holder = new THREE.Object3D()
  PEAKS.forEach(([x, z, height, radius], index) => {
    const geometry = peakGeometry(height, radius, index * 13 + 3)
    const at = geometry.attributes.position
    const normal = geometry.attributes.normal
    // Root pines wherever the rock is flat enough to hold them.
    const spots = []
    // A few trees big enough to read, not a fuzz of tiny ones.
    for (let tries = 0; tries < 600 && spots.length < (height < 5 ? 4 : z < -80 ? 5 : 11); tries++) {
      const i = Math.floor(random() * at.count)
      const y = at.getY(i)
      if (y > 1.2 && (normal.getY(i) > 0.3 || y > height * 0.9)) spots.push(i)
    }
    const planted = spots.map((i) => {
      // The two low rocks in front carry the trees you see closest.
      const size = height < 5 ? 2.2 + random() * 1.6 : 1.6 + random() * 1.3
      holder.position.set(at.getX(i), at.getY(i) - 0.3, at.getZ(i))
      holder.scale.setScalar(size)
      holder.updateMatrix()
      return holder.matrix.clone()
    })
    const peak = new THREE.Mesh(geometry, rock)
    // Mostly pines, with a leafy tree now and then.
    const forests = [pines, leaves].map((material, kind) => {
      const mine = planted.filter((_, i) => (i % 3 === 2) === (kind === 1))
      const forest = new THREE.InstancedMesh(tree, material, mine.length)
      mine.forEach((matrix, i) => forest.setMatrixAt(i, matrix))
      forest.frustumCulled = false // the shader moves them, so their bounds are unknown
      return forest
    })
    for (const mesh of [peak, ...forests]) {
      mesh.position.set(x, 0, z)
      mesh.userData.x = x
      world.add(mesh)
    }
  })

  // What the lake mirrors is painted first, small, into a picture of its own.
  const reflection = new THREE.WebGLRenderTarget(2, 2)
  const screen = { value: new THREE.Vector2(1, 1) }
  const lake = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 500),
    shader(flatVertex, waterFragment, { mirror: { value: reflection.texture }, screen }),
  )
  lake.rotation.x = -Math.PI / 2
  lake.position.set(0, WATER, -150)
  scene.add(lake)

  // Banks of mist at several depths: they are what make the distance readable.
  const banks = [[-6, 2.5, 2, 70, 8, 0.6], [8, 4, -26, 95, 13, 0.7], [-10, 7, -72, 180, 22, 0.8]]
  const mists = banks.map(([x, y, z, width, height, strength], i) => {
    const bank = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      shader(flatVertex, mistFragment, { strength: { value: strength }, offset: { value: i * 3.7 } },
        { transparent: true, depthWrite: false }),
    )
    bank.position.set(x, y, z)
    bank.renderOrder = 2
    scene.add(bank)
    return bank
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
    // First from under the water, looking up, without the lake or the mist.
    const { x, y, z } = camera.position
    for (const mesh of [lake, ...mists]) mesh.visible = false
    camera.position.set(x, 2 * WATER - y, z)
    camera.lookAt(view.x * 1.2, 2 * WATER - 12.5, -40)
    renderer.setRenderTarget(reflection)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    for (const mesh of [lake, ...mists]) mesh.visible = true
    camera.position.set(x, y, z)
    camera.lookAt(view.x * 1.2, 12.5, -40)
    renderer.render(scene, camera)
  }

  let frame = 0
  const resize = () => {
    const [width, height] = [window.innerWidth, window.innerHeight]
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25))
    renderer.setSize(width, height, false)
    renderer.getDrawingBufferSize(screen.value)
    // Half the size is plenty for a rippled mirror.
    reflection.setSize(Math.ceil(screen.value.x / 2), Math.ceil(screen.value.y / 2))
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    // The sun and moon sit in open sky, clear of the words: between the headline
    // and the board when wide, in the top corner on a phone.
    shared.sunAt.value.set(...(camera.aspect < 0.8 ? [0.11, 0.43, -0.95] : [0.085, 0.41, -0.95]))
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
  if (page) theme.observe(page, { attributeFilter: ['data-view'] })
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
    brushes.forEach((brush) => brush.dispose())
    reflection.dispose()
    renderer.dispose()
  }
  return { setMoving, stop }
}
