// Draws the painting with WebGL so it has depth. The graphics card runs the
// "fragment shader" below once for every pixel on screen, many times a second.

const VERTEX = `
attribute vec2 corner;
varying vec2 at;
void main() {
  at = corner * 0.5 + 0.5;               // 0..1 across the screen, bottom-left first
  gl_Position = vec4(corner, 0.0, 1.0);
}`

const FRAGMENT = `
precision highp float;
varying vec2 at;
uniform sampler2D art, depth;
uniform vec2 screen, shape, mouse;       // screen and painting size; mouse -1..1
uniform float time, night, open;         // open: 0 = rolled up, 1 = unrolled

float random(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(random(i), random(i + vec2(1, 0)), f.x),
             mix(random(i + vec2(0, 1)), random(i + vec2(1, 1)), f.x), f.y);
}
float clouds(vec2 p) {
  return 0.55 * noise(p) + 0.3 * noise(p * 2.1) + 0.15 * noise(p * 4.3);
}

void main() {
  // Cover the screen with part of the scroll, like CSS "object-fit: cover".
  float wide = (screen.x / screen.y) / (shape.x / shape.y);
  vec2 view = wide < 1.0 ? vec2(wide, 1.0) : vec2(1.0, 1.0 / wide);
  view /= 1.07;                          // a margin, so shifting never shows an edge
  // The view wanders slowly along the handscroll, and follows the mouse.
  float middle = 0.42 + 0.14 * sin(time * 0.025) + mouse.x * 0.035;
  middle = clamp(middle, view.x * 0.5 + 0.015, 0.985 - view.x * 0.5);
  vec2 p = vec2(middle, 0.5) + (at - 0.5) * view;

  // 3D: near things (white in the depth map) shift more than far things.
  vec2 lean = vec2(mouse.x * 0.022, -mouse.y * 0.02 + 0.004 * sin(time * 0.4));
  float d = texture2D(depth, p).r;
  d = texture2D(depth, p + lean * (d - 0.5)).r;
  p += lean * (d - 0.5);
  vec3 colour = texture2D(art, p).rgb;

  float grey = dot(colour, vec3(0.299, 0.587, 0.114));
  vec3 paper;
  if (night < 0.5) {
    paper = vec3(0.94, 0.91, 0.83);
    colour = mix(vec3(grey), colour, 1.3);        // bring back faded pigment
    colour = (colour - 0.45) * 1.12 + 0.56;       // and lift the browned silk
  } else {
    paper = vec3(0.07, 0.10, 0.15);
    colour = mix(vec3(0.02, 0.05, 0.10), vec3(0.46, 0.68, 0.80), grey * 1.25)
           + (colour - grey) * 0.35;              // moonlight, keeping a hint of green
  }

  // Mist drifting through the far parts.
  vec2 wind = vec2(at.x * screen.x / screen.y * 1.6 - time * 0.025, at.y * 4.0);
  float mist = smoothstep(0.42, 0.85, clouds(wind)) * (1.0 - smoothstep(0.35, 0.9, d));
  vec3 mistColour = night < 0.5 ? vec3(0.96, 0.94, 0.88) : vec3(0.22, 0.31, 0.43);
  colour = mix(colour, mistColour, mist * 0.75);

  // Fade the top, where the headline sits, so the words stay easy to read.
  colour = mix(colour, paper, smoothstep(0.48, 1.0, at.y) * 0.82);

  // Unroll from the middle outwards, with a darker rod at each edge.
  float reach = open * 1.06 - abs(at.x - 0.5) * 2.0;
  colour = mix(paper, colour, smoothstep(0.0, 0.015, reach));
  colour *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.03, abs(reach))) * step(open, 0.999);

  gl_FragColor = vec4(colour, 1.0);
}`

function compile(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader))
  }
  return shader
}

function load(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

// Start animating on `canvas`. Calls onReady once the first frame is drawn.
// Returns a function that stops it, or null if WebGL is not available.
export function startScroll(canvas, artSrc, depthSrc, onReady) {
  const gl = canvas.getContext('webgl', { antialias: false })
  if (!gl) return null

  const program = gl.createProgram()
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT))
  gl.linkProgram(program)
  gl.useProgram(program)

  // Two triangles that cover the whole canvas.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'corner')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)

  const uniform = (name) => gl.getUniformLocation(program, name)
  const dark = window.matchMedia('(prefers-color-scheme: dark)')
  const target = { x: 0, y: 0 }
  const mouse = { x: 0, y: 0 }
  let frame = null
  let stopped = false

  function follow(event) {
    target.x = (event.clientX / window.innerWidth) * 2 - 1
    target.y = (event.clientY / window.innerHeight) * 2 - 1
  }

  function upload(unit, name, image) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
    for (const [key, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    ]) {
      gl.texParameteri(gl.TEXTURE_2D, key, value)
    }
    gl.uniform1i(uniform(name), unit)
  }

  Promise.all([load(artSrc), load(depthSrc)]).then(([art, depth]) => {
    if (stopped) return
    upload(0, 'art', art)
    upload(1, 'depth', depth)
    gl.uniform2f(uniform('shape'), art.width, art.height)
    window.addEventListener('pointermove', follow)
    let began = null

    function draw(now) {
      began ??= now
      const seconds = (now - began) / 1000
      // Sharp enough on high-density screens without overworking the laptop.
      const scale = Math.min(window.devicePixelRatio || 1, 1.5)
      const width = Math.round(canvas.clientWidth * scale)
      const height = Math.round(canvas.clientHeight * scale)
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        gl.viewport(0, 0, width, height)
      }
      mouse.x += (target.x - mouse.x) * 0.05
      mouse.y += (target.y - mouse.y) * 0.05
      gl.uniform2f(uniform('screen'), width, height)
      gl.uniform2f(uniform('mouse'), mouse.x, mouse.y)
      gl.uniform1f(uniform('time'), seconds)
      gl.uniform1f(uniform('night'), dark.matches ? 1 : 0)
      gl.uniform1f(uniform('open'), 1 - (1 - Math.min(seconds / 2.2, 1)) ** 3)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      frame = requestAnimationFrame(draw)
    }

    frame = requestAnimationFrame(draw)
    onReady()
  })

  return () => {
    stopped = true
    window.removeEventListener('pointermove', follow)
    cancelAnimationFrame(frame)
  }
}
