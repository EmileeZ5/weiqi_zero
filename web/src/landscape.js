// The background: mountains at sunset above a still lake, lit like a real scene
// and then toned in two colours, a deep shade and the colour of the low sun.
import * as THREE from 'three'
import { LAND, SUN, buildTerrain } from './terrain.js'

// ------------------------------------------------------------------ colours

// top of the sky, the sky at the horizon, the shade, the sunlight
const PALETTES = {
  'original-dark': ['#050c2c', '#23418c', '#0b1d55', '#ff9438'],
  'original-light': ['#8fafe0', '#f8e4d2', '#34548a', '#ffc58f'],
  'paper-light': ['#e6dcc6', '#faf6ee', '#6a6058', '#efc29a'],
  'paper-dark': ['#100b0a', '#43271f', '#1d1311', '#e99a68'],
  'midnight-light': ['#dbd8cf', '#fbfaf7', '#5d5b55', '#ecd59a'],
  'midnight-dark': ['#05060b', '#252c44', '#0e1122', '#e9c26e'],
  'jade-light': ['#c6e3d7', '#f6fbf8', '#336653', '#eedc9c'],
  'jade-dark': ['#04100e', '#1d4636', '#0a2019', '#d8d27e'],
  'blossom-light': ['#f3d3e2', '#fff6f9', '#80425f', '#ffc3bd'],
  'blossom-dark': ['#140911', '#552647', '#23101f', '#ff9db4'],
}

// Plain numbers, so the colours reach the screen exactly as written above.
const rgb = (hex) =>
  new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255))

// ------------------------------------------------------------------ shaders

const COMMON = `
  uniform vec3 skyTop, horizon, deep, glow, sunAt;
  uniform float time, day;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float sum = 0.0, size = 0.5;
    for (int i = 0; i < 5; i++) { sum += noise(p) * size; p = p * 2.07 + 13.1; size *= 0.5; }
    return sum;
  }
  // Fine grain, so smooth skies do not break into bands.
  vec3 grain(vec3 c) { return c + (hash(gl_FragCoord.xy) - 0.5) * 0.018; }

  // The sky in any direction: also what the lake and the haze are made of.
  vec3 sky(vec3 d) {
    float up = max(d.y, 0.0);
    vec3 colour = mix(horizon, skyTop, smoothstep(0.0, 0.34, up));
    float away = distance(d, sunAt);
    float level = exp(-up * 9.0);
    // The band of sunset along the horizon, strongest under the sun.
    float low = level * exp(-away * 2.2);
    colour = mix(colour, glow, smoothstep(0.05, 0.75, low));
    colour = mix(colour, glow, exp(-away * 9.0) * 0.7);
    // Long thin clouds, lit from below.
    float cloud = smoothstep(0.52, 0.8, fbm(vec2(d.x * 3.5 + time * 0.004, d.y * 26.0)));
    colour = mix(colour, mix(deep, glow, smoothstep(0.25, 0.6, exp(-away * 1.2))), cloud * smoothstep(0.02, 0.12, up) * 0.55);
    return colour;
  }

  // Distance takes things into the haze, which also lies thick on the water.
  vec3 haze(vec3 colour, vec3 at) {
    vec3 ray = at - cameraPosition;
    float far = 1.0 - exp(-max(length(ray) - 70.0, 0.0) * 0.0036);
    float low = exp(-abs(at.y) * 0.22) * smoothstep(40.0, 190.0, length(ray)) * 0.75;
    vec3 air = sky(normalize(vec3(ray.x, abs(ray.y) * 0.15 + 8.0, ray.z)));
    return mix(colour, air, clamp(max(far, low * (0.7 + 0.5 * fbm(at.xz * 0.03 + time * 0.03))), 0.0, 0.96));
  }
`

const landVertex = `
  attribute float light;
  varying vec3 world;
  varying vec3 facing;
  varying float open;
  void main() {
    vec4 p = modelMatrix * vec4(position, 1.0);
    world = p.xyz;
    facing = normal;
    open = light;
    gl_Position = projectionMatrix * viewMatrix * p;
  }
`

const landFragment = `
  uniform vec3 toSun;
  varying vec3 world;
  varying vec3 facing;
  varying float open;
  ${COMMON}
  // Small rocks and gullies the grid is too coarse to hold.
  float bumps(vec2 p) { return fbm(p * 0.22) * 2.2 + fbm(p * 0.9) * 0.55; }
  void main() {
    vec2 at = vec2(world.x, world.z);
    float here = bumps(at);
    vec3 n = normalize(normalize(facing) + vec3(here - bumps(at + vec2(0.5, 0.0)), 0.0, here - bumps(at + vec2(0.0, 0.5))) * 1.5);
    float height = abs(world.y);

    // Snow settles high up and where the ground is not too steep.
    float snow = smoothstep(17.0, 30.0, height + fbm(at * 0.07) * 18.0 - 9.0) * smoothstep(0.5, 0.74, n.y);
    float strata = fbm(vec2(world.y * 0.9, (world.x + world.z) * 0.05));
    float albedo = mix(0.42 + strata * 0.4, 1.0, snow);
    // Forest darkens the lower, gentler slopes.
    float wood = smoothstep(0.42, 0.6, fbm(at * 0.11)) * (1.0 - smoothstep(9.0, 20.0, height)) * smoothstep(0.55, 0.8, n.y);
    albedo = mix(albedo, 0.2, wood);

    float sunlit = max(dot(n, toSun), 0.0) * open;
    float skylit = 0.5 + 0.5 * n.y;
    // Two colours only: the shade, lifted by light from the sky, and the sunlight.
    vec3 shade = mix(deep * 0.55, mix(deep, horizon, 0.55), albedo * skylit);
    vec3 warm = glow * (0.45 + 0.75 * albedo);
    vec3 colour = mix(shade, warm, smoothstep(0.12, 0.34, sunlit));
    colour = haze(colour, world);
    colour = mix(colour, horizon, day * 0.16);
    gl_FragColor = vec4(grain(colour), 1.0);
  }
`

const treeVertex = `
  varying vec3 world;
  varying vec3 facing;
  varying float open;
  attribute float light;
  void main() {
    mat4 place = modelMatrix * instanceMatrix;
    vec4 p = place * vec4(position, 1.0);
    world = p.xyz;
    facing = normalize(mat3(instanceMatrix) * normal);
    open = light;
    gl_Position = projectionMatrix * viewMatrix * p;
  }
`

const treeFragment = `
  uniform vec3 toSun;
  varying vec3 world;
  varying vec3 facing;
  varying float open;
  ${COMMON}
  void main() {
    vec3 n = normalize(facing);
    float sunlit = max(dot(n, toSun), 0.0) * open;
    vec3 colour = mix(deep * (0.5 + 0.25 * n.y), glow * 0.75, smoothstep(0.1, 0.9, sunlit) * 0.7);
    colour = haze(colour, world);
    colour = mix(colour, horizon, day * 0.1);
    gl_FragColor = vec4(grain(colour), 1.0);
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
  varying vec3 direction;
  ${COMMON}
  // One small star in some of the cells of a grid laid over the sky.
  float stars(vec3 d) {
    vec2 at = vec2(atan(d.x, -d.z) * 110.0, d.y * 110.0);
    vec2 cell = floor(at);
    if (hash(cell) < 0.94) return 0.0;
    vec2 spot = vec2(hash(cell + 3.1), hash(cell + 7.7)) * 0.6 + 0.2;
    float twinkle = 0.7 + 0.3 * sin(time * (0.6 + hash(cell + 1.3)) + hash(cell) * 40.0);
    return (1.0 - smoothstep(0.03, 0.14, distance(fract(at), spot))) * twinkle * hash(cell + 9.2);
  }
  void main() {
    vec3 d = normalize(direction);
    vec3 colour = sky(d);
    colour = mix(colour, vec3(0.93, 0.95, 1.0), stars(d) * (1.0 - day) * smoothstep(0.12, 0.3, d.y));
    colour = mix(colour, mix(glow, vec3(1.0), 0.45), 1.0 - smoothstep(0.022, 0.025, distance(d, sunAt)));
    gl_FragColor = vec4(grain(colour), 1.0);
  }
`

const flatVertex = `
  varying vec3 world;
  void main() {
    vec4 p = modelMatrix * vec4(position, 1.0);
    world = p.xyz;
    gl_Position = projectionMatrix * viewMatrix * p;
  }
`

// The lake is partly see-through: the mountains drawn upside down beneath it
// are its reflection, broken up by slow ripples.
const waterFragment = `
  varying vec3 world;
  ${COMMON}
  void main() {
    vec3 eye = normalize(world - cameraPosition);
    vec2 at = vec2(world.x * 0.18, world.z * 0.75);
    float ripple = fbm(at + vec2(time * 0.12, time * 0.05)) - fbm(at * 1.9 - vec2(time * 0.09, 0.0));
    vec3 mirrored = sky(normalize(vec3(eye.x + ripple * 0.12, -eye.y + ripple * 0.09, eye.z)));
    vec3 colour = mix(deep, mirrored, 0.55);
    colour += glow * smoothstep(0.16, 0.34, ripple) * exp(-abs(eye.x - sunAt.x) * 5.0) * 0.8;
    float clear = 0.55 + ripple * 0.5 - smoothstep(30.0, 170.0, distance(world, cameraPosition)) * 0.2;
    colour = haze(colour, world);
    colour = mix(colour, horizon, day * 0.14);
    gl_FragColor = vec4(grain(colour), 1.0 - clamp(clear, 0.12, 0.7));
  }
`

// ------------------------------------------------------------------- shapes

function landGeometry({ heights, light, cols, rows, stepX, stepZ }) {
  const positions = new Float32Array(cols * rows * 3)
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i
      positions.set([LAND.left + i * stepX, heights[k], LAND.far + j * stepZ], k * 3)
    }
  }
  const indices = []
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i
      // Under the lake there is nothing to see.
      if (Math.max(heights[a], heights[a + 1], heights[a + cols], heights[a + cols + 1]) < 0) continue
      indices.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('light', new THREE.BufferAttribute(light, 1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// A fir: three ragged skirts, one above another, about one unit tall.
function firGeometry() {
  const parts = [[0.3, 0.55, 0.05], [0.23, 0.48, 0.3], [0.16, 0.45, 0.55]]
  const positions = []
  for (const [radius, height, base] of parts) {
    const around = 7
    for (let i = 0; i < around; i++) {
      const [a, b] = [i, i + 1].map((n) => (n / around) * Math.PI * 2)
      const reach = (n) => radius * (n % 2 ? 0.75 : 1.1)
      positions.push(
        Math.cos(a) * reach(i), base, Math.sin(a) * reach(i),
        0, base + height, 0,
        Math.cos(b) * reach((i + 1) % around), base, Math.sin(b) * reach((i + 1) % around),
      )
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

// Stand firs in woods along the lower slopes nearest the viewer.
function plantFirs({ heights, light, cols, rows, stepX, stepZ }, material) {
  let s = 9
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647
  const spots = []
  for (let tries = 0; tries < 260000 && spots.length < 9000; tries++) {
    const x = (random() - 0.5) * 320
    const z = 30 - Math.pow(random(), 1.3) * 190
    const i = Math.round((x - LAND.left) / stepX)
    const j = Math.round((z - LAND.far) / stepZ)
    if (i < 1 || j < 1 || i >= cols - 1 || j >= rows - 1) continue
    const k = j * cols + i
    const y = heights[k]
    const slope = Math.hypot((heights[k + 1] - heights[k - 1]) / (2 * stepX), (heights[k + cols] - heights[k - cols]) / (2 * stepZ))
    // Clumps, not an even sprinkle.
    const wood = Math.sin(x * 0.11 + Math.sin(z * 0.07) * 3) * Math.sin(z * 0.13 + Math.sin(x * 0.05) * 2)
    if (y < 0.25 || y > 17 || slope > 1.1 || wood < -0.05) continue
    spots.push([LAND.left + i * stepX + (random() - 0.5) * stepX, y - 0.15, LAND.far + j * stepZ + (random() - 0.5) * stepZ, light[k]])
  }
  const geometry = firGeometry()
  const open = new Float32Array(spots.length)
  const forest = new THREE.InstancedMesh(geometry, material, spots.length)
  const holder = new THREE.Object3D()
  spots.forEach(([x, y, z, lit], n) => {
    holder.position.set(x, y, z)
    holder.rotation.y = random() * 6.28
    const tall = 1.3 + random() * 1.7
    holder.scale.set(tall * 0.9, tall, tall * 0.9)
    holder.updateMatrix()
    forest.setMatrixAt(n, holder.matrix)
    open[n] = lit
  })
  geometry.setAttribute('light', new THREE.InstancedBufferAttribute(open, 1))
  forest.frustumCulled = false
  return forest
}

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
  const shared = {
    time: { value: 0 },
    day: { value: 0 },
    toSun: { value: new THREE.Vector3(...SUN) },
    // Where the disc sits in the sky: low, right of centre, in view.
    sunAt: { value: new THREE.Vector3(0.09, 0.17, -0.98).normalize() },
  }
  for (const name of ['skyTop', 'horizon', 'deep', 'glow']) shared[name] = { value: new THREE.Vector3() }
  const paint = () => {
    shared.day.value = document.documentElement.dataset.theme === 'light' ? 1 : 0
    palette().forEach((hex, i) => shared[['skyTop', 'horizon', 'deep', 'glow'][i]].value.copy(rgb(hex)))
  }
  paint()

  const shader = (vertexShader, fragmentShader, options = {}) =>
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: shared, ...options })

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(46, 1, 1, 2000)

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 32),
    shader(skyVertex, skyFragment, { side: THREE.BackSide, depthWrite: false }),
  )
  scene.add(sky)

  // Phones get a coarser land: less to build and less to draw.
  const terrain = window.innerWidth < 800 ? buildTerrain(360, 300) : buildTerrain(640, 520)
  const rock = shader(landVertex, landFragment, { side: THREE.DoubleSide })
  const wood = shader(treeVertex, treeFragment, { side: THREE.DoubleSide })
  const land = new THREE.Mesh(landGeometry(terrain), rock)
  const firs = plantFirs(terrain, wood)
  // The same again upside down: the reflection the water shows.
  const mirrored = new THREE.Group()
  mirrored.scale.y = -1
  mirrored.add(land.clone(), firs.clone())
  mirrored.children[1].frustumCulled = false
  scene.add(land, firs, mirrored)

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 600),
    shader(flatVertex, waterFragment, { transparent: true, depthWrite: false }),
  )
  water.rotation.x = -Math.PI / 2
  water.position.set(0, 0, -220)
  scene.add(water)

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
    const sway = still.matches ? 0 : Math.sin(seconds * 0.05)
    camera.position.set(
      view.x * 8 + sway * 5,
      15 - view.y * 3,
      62 - Math.min(view.scroll * 0.02, 18) + (still.matches ? 0 : Math.cos(seconds * 0.04) * 3),
    )
    camera.lookAt(view.x * 2, 19, -110)
    renderer.render(scene, camera)
  }

  let frame = 0
  const resize = () => {
    const [width, height] = [window.innerWidth, window.innerHeight]
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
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
    renderer.dispose()
  }
  return { setMoving, stop }
}
