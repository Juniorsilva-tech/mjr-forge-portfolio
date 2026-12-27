// Buraco negro em WebGL puro (sem bibliotecas): um shader faz o ray marching
// com a luz curvando perto do horizonte, o disco de acreção e o campo de estrelas.
// Custo controlado por: resolução interna, número de passos e FPS alvo.

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

function fragmentSource(steps) {
  return `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uScroll;
uniform vec2 uPointer;
uniform vec2 uCenter;

#define STEPS ${steps}

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

vec3 starField(vec3 d) {
  vec3 col = vec3(0.0);
  float scale = 70.0;
  for (int i = 0; i < 2; i++) {
    vec3 p = d * scale;
    vec3 id = floor(p);
    vec3 f = fract(p) - 0.5;
    float h = hash(id);
    if (h > 0.985) {
      float b = pow(max(0.0, 1.0 - length(f) * 2.0), 5.0) * (h - 0.985) * 90.0;
      vec3 tint = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.82, 0.66), hash(id + 3.1));
      col += tint * b * (0.7 + 0.3 * sin(uTime * 1.7 + h * 90.0));
    }
    scale *= 2.4;
  }
  float neb = max(0.0, sin(d.x * 2.6 + 1.3) * sin(d.y * 3.1 - 0.4) * sin(d.z * 2.2 + uTime * 0.015));
  col += vec3(0.32, 0.22, 0.85) * 0.09 * neb * neb;
  float neb2 = max(0.0, sin(d.x * 1.7 - 2.0) * sin(d.z * 2.9 + 0.7));
  col += vec3(0.1, 0.35, 0.6) * 0.05 * neb2 * neb2;
  return col;
}

vec3 diskColor(float r, vec3 hit, vec3 vel, out float a) {
  float x = clamp((r - 2.6) / (9.5 - 2.6), 0.0, 1.0);
  float ang = atan(hit.z, hit.x);
  float swirl = 0.5 + 0.5 * sin(ang * 3.0 + 9.0 * log(r) - uTime * 0.9);
  float swirl2 = 0.5 + 0.5 * sin(ang * 7.0 - 14.0 * log(r) + uTime * 0.6);
  float dens = (1.0 - x) * smoothstep(0.0, 0.06, x) * (0.45 + 0.35 * swirl + 0.2 * swirl2);
  vec3 hot = vec3(1.0, 0.9, 0.75);
  vec3 warm = vec3(1.0, 0.48, 0.18);
  vec3 cool = vec3(0.55, 0.42, 1.0);
  vec3 c = mix(hot, warm, smoothstep(0.0, 0.4, x));
  c = mix(c, cool, smoothstep(0.55, 1.0, x));
  vec3 orbit = normalize(vec3(-hit.z, 0.0, hit.x));
  float dop = dot(orbit, normalize(vel));
  float beam = clamp(pow(1.0 + 0.55 * dop, 3.0), 0.25, 3.0);
  a = clamp(dens * 0.85, 0.0, 0.92);
  return c * dens * 2.4 * beam;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  uv -= uCenter;

  float incl = mix(0.10, 0.42, uScroll) + uPointer.y * 0.06;
  float az = uTime * 0.025 + uPointer.x * 0.12 + uScroll * 1.2;
  float dist = mix(15.0, 11.5, uScroll);
  vec3 ro = dist * vec3(sin(az) * cos(incl), sin(incl), cos(az) * cos(incl));
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
  vec3 up = cross(fw, rt);
  vec3 rd = normalize(fw * 1.7 + uv.x * rt + uv.y * up);

  vec3 pos = ro;
  vec3 vel = rd;
  vec3 col = vec3(0.0);
  float trans = 1.0;
  vec3 hv = cross(pos, vel);
  float h2 = dot(hv, hv);
  float minR = 100.0;

  for (int i = 0; i < STEPS; i++) {
    float r2 = dot(pos, pos);
    float r = sqrt(r2);
    minR = min(minR, r);
    if (r < 1.0) { trans = 0.0; break; }
    if (r > 30.0 && dot(pos, vel) > 0.0) break;
    float dt = clamp(0.09 * r, 0.05, 1.2);
    vec3 acc = -1.5 * h2 * pos / (r2 * r2 * r);
    vec3 prev = pos;
    vel += acc * dt;
    pos += vel * dt;
    if (prev.y * pos.y < 0.0) {
      float t = prev.y / (prev.y - pos.y);
      vec3 hit = mix(prev, pos, t);
      float rr = length(hit.xz);
      if (rr > 2.6 && rr < 9.5) {
        float a;
        vec3 dc = diskColor(rr, hit, vel, a);
        col += trans * dc;
        trans *= (1.0 - a);
      }
    }
    if (trans < 0.02) break;
  }

  col += trans * starField(normalize(vel));
  col += vec3(1.0, 0.6, 0.3) * 0.18 * exp(-max(minR - 1.4, 0.0) * 3.0) * trans;

  col = 1.0 - exp(-col * 1.25);
  float vig = smoothstep(1.25, 0.25, length((gl_FragCoord.xy / uRes - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
  col *= mix(0.55, 1.0, vig);
  gl_FragColor = vec4(col, 1.0);
}
`
}

const TIERS = {
  high: { steps: 90, scale: 0.62, fps: 60 },
  medium: { steps: 60, scale: 0.45, fps: 30 },
  low: { steps: 44, scale: 0.35, fps: 0 },
}

function compile(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader)
    gl.deleteShader(shader)
    throw new Error(log || 'shader')
  }
  return shader
}

export function createBlackHole(canvas, { tier = 'medium', animate = true, onFallback } = {}) {
  const gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: false,
  })
  if (!gl) throw new Error('webgl')

  const config = { ...(TIERS[tier] ?? TIERS.medium) }
  const program = gl.createProgram()
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource(config.steps)))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('link')
  gl.useProgram(program)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(program, 'aPos')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

  const u = name => gl.getUniformLocation(program, name)
  const uRes = u('uRes')
  const uTime = u('uTime')
  const uScroll = u('uScroll')
  const uPointer = u('uPointer')
  const uCenter = u('uCenter')

  let scale = config.scale
  let raf = 0
  let running = false
  let lastFrame = 0
  let scroll = 0
  let scrollTarget = 0
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  const startTime = performance.now()
  const frameTimes = []

  function resize() {
    const width = Math.max(1, Math.round(window.innerWidth * scale))
    const height = Math.max(1, Math.round(window.innerHeight * scale))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    gl.viewport(0, 0, width, height)
  }

  function readScroll() {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    scrollTarget = Math.min(1, Math.max(0, window.scrollY / max))
  }

  function center() {
    const aspect = window.innerWidth / window.innerHeight
    if (aspect >= 1) {
      // Desktop: começa à direita do texto e cruza a tela conforme a rolagem.
      return [aspect * (0.26 - scroll * 0.5), 0.04 - scroll * 0.04]
    }
    // Celular: no alto, atrás do cabeçalho, descendo um pouco com a rolagem.
    return [0.0, 0.3 - scroll * 0.5]
  }

  function draw(now) {
    scroll += (scrollTarget - scroll) * 0.08
    pointer.x += (pointer.tx - pointer.x) * 0.05
    pointer.y += (pointer.ty - pointer.y) * 0.05
    const [cx, cy] = center()
    gl.uniform2f(uRes, canvas.width, canvas.height)
    gl.uniform1f(uTime, animate ? (now - startTime) / 1000 : 12)
    gl.uniform1f(uScroll, scroll)
    gl.uniform2f(uPointer, pointer.x, pointer.y)
    gl.uniform2f(uCenter, cx, cy)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  // Se o aparelho não aguenta, reduz a resolução; no limite, congela num quadro.
  function adapt(delta) {
    frameTimes.push(delta)
    if (frameTimes.length < 40) return
    const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length
    frameTimes.length = 0
    const budget = 1000 / config.fps
    if (avg > budget * 1.6) {
      if (scale > 0.26) {
        scale = Math.max(0.25, scale * 0.8)
        resize()
      } else {
        stop()
        draw(performance.now())
        onFallback?.('static')
      }
    }
  }

  function loop(now) {
    raf = requestAnimationFrame(loop)
    const minDelta = 1000 / config.fps
    const delta = now - lastFrame
    if (delta < minDelta - 2) return
    if (lastFrame) adapt(delta)
    lastFrame = now
    draw(now)
  }

  function start() {
    if (running || !animate || !config.fps) return
    running = true
    lastFrame = 0
    raf = requestAnimationFrame(loop)
  }

  function stop() {
    running = false
    cancelAnimationFrame(raf)
  }

  const onResize = () => {
    resize()
    if (!running) draw(performance.now())
  }
  const onScroll = () => {
    readScroll()
    if (!running) {
      scroll = scrollTarget
      draw(performance.now())
    }
  }
  const onPointer = event => {
    pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2
    pointer.ty = (event.clientY / window.innerHeight - 0.5) * -2
  }
  const onVisibility = () => (document.hidden ? stop() : start())

  resize()
  readScroll()
  scroll = scrollTarget
  draw(performance.now())

  window.addEventListener('resize', onResize)
  window.addEventListener('scroll', onScroll, { passive: true })
  if (animate) window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
  start()

  return {
    mode: animate && config.fps ? 'animated' : 'static',
    destroy() {
      stop()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
