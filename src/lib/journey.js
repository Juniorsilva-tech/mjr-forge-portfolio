// A viagem em WebGL puro (sem bibliotecas 3D). Um único shader com quatro cenas,
// escolhidas pelo progresso da rolagem (uP, de 0 a 1):
//   0. Tesserato: um cubo 4D girando em quatro dimensões, a câmera se aproxima.
//   1. Dentro do cubo: corredor infinito de cubos de luz, girando.
//   2. Buraco de minhoca: túnel em espiral com estrelas esticadas.
//   3. Horizonte de eventos: buraco negro com lente gravitacional e disco de acreção.
// O custo é controlado por resolução interna, passos do ray marching e FPS alvo.

import { SCENE_BOUNDS } from './scenes.js'

export { SCENE_BOUNDS }

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

function fragmentSource({ bhSteps, cubeSteps }) {
  return `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uP;
uniform vec2 uPointer;

#define BH_STEPS ${bhSteps}
#define CUBE_STEPS ${cubeSteps}
#define B0 ${SCENE_BOUNDS[0].toFixed(3)}
#define B1 ${SCENE_BOUNDS[1].toFixed(3)}
#define B2 ${SCENE_BOUNDS[2].toFixed(3)}
#define BW 0.03

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float hash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash2(i);
  float b = hash2(i + vec2(1.0, 0.0));
  float c = hash2(i + vec2(0.0, 1.0));
  float d = hash2(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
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

/* ------------------------------------------------ 0. tesserato ---- */

vec3 project4(vec4 v, float t, float camDist) {
  v.xw = rot(t * 0.55) * v.xw;
  v.yw = rot(t * 0.37) * v.yw;
  v.zw = rot(t * 0.23 + 0.6) * v.zw;
  float w = 1.0 / (2.8 - v.w);
  vec3 p = v.xyz * w;
  p.xz = rot(t * 0.21 + uPointer.x * 0.4) * p.xz;
  p.yz = rot(0.45 + uPointer.y * 0.3) * p.yz;
  float z = camDist - p.z;
  return vec3(p.xy * 1.6 / max(z, 0.05), z);
}

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

vec3 sceneTesseract(vec2 uv, float k) {
  float t = uTime * 0.35 + k * 2.2;
  float camDist = mix(4.2, 0.9, k * k);
  vec3 col = starField(normalize(vec3(uv, 1.4))) * 0.8;
  col += vec3(0.35, 0.25, 0.9) * 0.08 * exp(-length(uv) * 2.5);

  for (int i = 0; i < 16; i++) {
    float fi = float(i);
    vec4 a = vec4(mod(fi, 2.0), mod(floor(fi / 2.0), 2.0), mod(floor(fi / 4.0), 2.0), floor(fi / 8.0)) * 2.0 - 1.0;
    vec3 pa = project4(a, t, camDist);
    for (int j = 0; j < 4; j++) {
      vec4 e = vec4(float(j == 0), float(j == 1), float(j == 2), float(j == 3));
      if (dot(a, e) < 0.0) {
        vec3 pb = project4(a + 2.0 * e, t, camDist);
        if (min(pa.z, pb.z) > 0.12) {
          float d = segDist(uv, pa.xy, pb.xy);
          float depth = clamp(3.2 / (pa.z + pb.z), 0.25, 2.5);
          vec3 ec = j == 3 ? vec3(1.0, 0.5, 0.2) : (j == 0 ? vec3(0.55, 0.45, 1.0) : (j == 1 ? vec3(0.45, 0.85, 1.0) : vec3(0.9, 0.9, 1.0)));
          col += ec * depth * (0.0024 / (d + 0.0024) * 0.42 + smoothstep(0.006 * depth, 0.0, d));
        }
      }
    }
  }
  return col;
}

/* --------------------------------------------- 1. dentro do cubo ---- */

float sdBoxFrame(vec3 p, vec3 b, float e) {
  p = abs(p) - b;
  vec3 q = abs(p + e) - e;
  return min(min(
    length(max(vec3(p.x, q.y, q.z), 0.0)) + min(max(p.x, max(q.y, q.z)), 0.0),
    length(max(vec3(q.x, p.y, q.z), 0.0)) + min(max(q.x, max(p.y, q.z)), 0.0)),
    length(max(vec3(q.x, q.y, p.z), 0.0)) + min(max(q.x, max(q.y, p.z)), 0.0));
}

vec3 sceneCube(vec2 uv, float k) {
  float travel = uTime * 1.1 + k * 46.0;
  vec3 ro = vec3(uPointer.x * 0.3, uPointer.y * 0.3, -travel);
  vec3 rd = normalize(vec3(uv, 1.1));
  rd.xy = rot(k * 1.2 + uTime * 0.05) * rd.xy;
  vec3 col = vec3(0.0);
  float t = 0.0;
  for (int i = 0; i < CUBE_STEPS; i++) {
    vec3 p = ro + rd * t;
    float cell = floor(p.z / 4.0);
    vec3 q = p;
    q.z = mod(q.z, 4.0) - 2.0;
    q.xy = rot(cell * 0.35 + uTime * 0.15) * q.xy;
    float d = sdBoxFrame(q, vec3(1.7, 1.7, 1.7), 0.025);
    vec3 tint = 0.5 + 0.5 * cos(6.2831 * (cell * 0.11 + vec3(0.55, 0.62, 0.78)));
    tint = mix(tint, vec3(1.0, 0.5, 0.2), step(0.85, fract(cell * 0.37)));
    col += tint * 0.012 / (0.02 + d * d * 40.0) * exp(-t * 0.08);
    t += max(d * 0.8, 0.04);
    if (t > 28.0) break;
  }
  return col * 0.9;
}

/* ------------------------------------------ 2. buraco de minhoca ---- */

vec3 sceneWormhole(vec2 uv, float k) {
  float r = length(uv) + 1e-4;
  float a = atan(uv.y, uv.x);
  float speed = uTime * 1.3 + k * 26.0;
  float z = 0.32 / r + speed;
  float tw = a + z * 0.22 + k * 4.0;
  vec2 c = vec2(cos(tw), sin(tw));
  float n = noise(c * 3.0 + vec2(z * 1.7, -z * 0.6)) * 0.6 + noise(c * 7.0 + vec2(z * 4.0, z)) * 0.4;
  float streak = pow(n, 3.0) * 2.2;
  float lines = pow(max(0.0, sin(tw * 24.0 + n * 6.0)), 40.0) * smoothstep(0.1, 0.6, r);
  vec3 wall = mix(vec3(0.42, 0.3, 1.0), vec3(1.0, 0.48, 0.18), smoothstep(0.3, 0.8, n));
  vec3 col = wall * streak * smoothstep(0.02, 0.5, r) + vec3(0.8, 0.9, 1.0) * lines * 0.8;
  float fog = smoothstep(0.0, 0.35, r);
  col *= fog;
  // A luz do fim do túnel: o horizonte de eventos chegando.
  col += vec3(1.0, 0.7, 0.4) * exp(-r * mix(9.0, 3.5, k)) * (0.6 + 0.8 * k);
  return col;
}

/* ---------------------------------------- 3. horizonte de eventos ---- */

vec3 diskColor(float r, vec3 hit, vec3 vel, out float a) {
  float x = clamp((r - 2.6) / (11.0 - 2.6), 0.0, 1.0);
  float spin = uTime * 2.4 / (r * sqrt(r));
  float cs = cos(spin);
  float sn = sin(spin);
  vec2 q = vec2(cs * hit.x - sn * hit.z, sn * hit.x + cs * hit.z);
  float n = noise(q * 1.3) * 0.55 + noise(q * 3.1) * 0.3 + noise(q * 7.0) * 0.15;
  float rings = 0.5 + 0.5 * sin(r * 7.0 + n * 5.0);
  float dens = pow(1.0 - x, 1.6) * smoothstep(0.0, 0.05, x) * (0.35 + 0.75 * n * (0.6 + 0.4 * rings));
  vec3 c = mix(vec3(1.0, 0.93, 0.82), vec3(1.0, 0.5, 0.17), smoothstep(0.0, 0.35, x));
  c = mix(c, vec3(0.5, 0.38, 1.0), smoothstep(0.5, 1.0, x));
  vec3 orbit = normalize(vec3(-hit.z, 0.0, hit.x));
  float dop = dot(orbit, normalize(vel));
  float beam = clamp(pow(1.0 + 0.6 * dop, 3.0), 0.2, 3.2);
  a = clamp(dens * 0.9, 0.0, 0.94);
  return c * dens * 2.6 * beam;
}

vec3 sceneBlackHole(vec2 uv, float k) {
  float incl = mix(0.04, 0.2, k) + uPointer.y * 0.05;
  float az = uTime * 0.025 + uPointer.x * 0.1 + k * 0.9;
  float dist = mix(24.0, 15.0, smoothstep(0.0, 0.6, k));
  vec3 ro = dist * vec3(sin(az) * cos(incl), sin(incl), cos(az) * cos(incl));
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
  vec3 up = cross(fw, rt);
  vec3 rd = normalize(fw * 1.25 + uv.x * rt + uv.y * up);

  vec3 pos = ro;
  vec3 vel = rd;
  vec3 col = vec3(0.0);
  float trans = 1.0;
  vec3 hv = cross(pos, vel);
  float h2 = dot(hv, hv);
  float minR = 100.0;

  for (int i = 0; i < BH_STEPS; i++) {
    float r2 = dot(pos, pos);
    float r = sqrt(r2);
    minR = min(minR, r);
    if (r < 1.0) { trans = 0.0; break; }
    if (r > 40.0 && dot(pos, vel) > 0.0) break;
    float dt = clamp(0.09 * r, 0.05, 1.4);
    vec3 acc = -1.5 * h2 * pos / (r2 * r2 * r);
    vec3 prev = pos;
    vel += acc * dt;
    pos += vel * dt;
    if (prev.y * pos.y < 0.0) {
      float s = prev.y / (prev.y - pos.y);
      vec3 hit = mix(prev, pos, s);
      float rr = length(hit.xz);
      if (rr > 2.6 && rr < 11.0) {
        float al;
        vec3 dc = diskColor(rr, hit, vel, al);
        col += trans * dc;
        trans *= (1.0 - al);
      }
    }
    if (trans < 0.02) break;
  }

  col += trans * starField(normalize(vel));
  col += vec3(1.0, 0.6, 0.3) * 0.18 * exp(-max(minR - 1.4, 0.0) * 3.0) * trans;
  return col;
}

/* ------------------------------------------------------- montagem ---- */

vec3 scene(int idx, vec2 uv) {
  if (idx == 0) return sceneTesseract(uv, clamp(uP / B0, 0.0, 1.0));
  if (idx == 1) return sceneCube(uv, clamp((uP - B0) / (B1 - B0), 0.0, 1.0));
  if (idx == 2) return sceneWormhole(uv, clamp((uP - B1) / (B2 - B1), 0.0, 1.0));
  return sceneBlackHole(uv, clamp((uP - B2) / (1.0 - B2), 0.0, 1.0));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);

  int idx = 3;
  float edge = B2;
  if (uP < B0) { idx = 0; edge = B0; }
  else if (uP < B1) { idx = 1; edge = B1; }
  else if (uP < B2) { idx = 2; edge = B2; }

  vec3 col = scene(idx, uv);

  // Travessia: perto da fronteira, mistura com a próxima cena e acende um clarão.
  float toNext = edge - uP;
  if (idx < 3 && toNext < BW) {
    float m = smoothstep(BW, 0.0, toNext);
    vec2 warp = uv * (1.0 - 0.35 * m);
    col = mix(col, scene(idx + 1, warp), m * 0.85);
    col += vec3(0.9, 0.8, 1.0) * pow(m, 3.0) * 0.6 * exp(-length(uv) * 1.5);
  }
  float fromPrev = uP - (idx == 0 ? -1.0 : (idx == 1 ? B0 : (idx == 2 ? B1 : B2)));
  if (fromPrev < BW) col += vec3(0.9, 0.8, 1.0) * smoothstep(BW, 0.0, fromPrev) * 0.35 * exp(-length(uv) * 1.5);

  col = 1.0 - exp(-col * 1.25);
  float vig = smoothstep(1.3, 0.3, length((gl_FragCoord.xy / uRes - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
  col *= mix(0.5, 1.0, vig);
  gl_FragColor = vec4(col, 1.0);
}
`
}

const TIERS = {
  high: { bhSteps: 90, cubeSteps: 56, scale: 0.6, fps: 60 },
  medium: { bhSteps: 60, cubeSteps: 40, scale: 0.42, fps: 30 },
  low: { bhSteps: 44, cubeSteps: 30, scale: 0.34, fps: 0 },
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

export function getFragmentSource(tier = 'high') {
  return fragmentSource(TIERS[tier] ?? TIERS.high)
}

export const VERTEX_SOURCE = VERTEX

export function createJourney(canvas, { tier = 'medium', animate = true, onFallback } = {}) {
  const gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'default',
    preserveDrawingBuffer: false,
  })
  if (!gl) throw new Error('webgl')

  const config = { ...(TIERS[tier] ?? TIERS.medium) }
  const program = gl.createProgram()
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource(config)))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('link')
  gl.useProgram(program)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(program, 'aPos')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

  const uRes = gl.getUniformLocation(program, 'uRes')
  const uTime = gl.getUniformLocation(program, 'uTime')
  const uP = gl.getUniformLocation(program, 'uP')
  const uPointer = gl.getUniformLocation(program, 'uPointer')

  let scale = config.scale
  let raf = 0
  let running = false
  let lastFrame = 0
  let progress = 0
  let progressTarget = 0
  let frozen = !animate || !config.fps
  let pendingStatic = 0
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

  function draw(now) {
    if (frozen) {
      progress = progressTarget
    } else {
      progress += (progressTarget - progress) * 0.1
      pointer.x += (pointer.tx - pointer.x) * 0.05
      pointer.y += (pointer.ty - pointer.y) * 0.05
    }
    gl.uniform2f(uRes, canvas.width, canvas.height)
    gl.uniform1f(uTime, frozen ? 8 : (now - startTime) / 1000)
    gl.uniform1f(uP, progress)
    gl.uniform2f(uPointer, pointer.x, pointer.y)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  // Quadro parado: desenha só quando a rolagem muda (no máximo ~15 por segundo).
  function requestStatic() {
    if (pendingStatic) return
    pendingStatic = window.setTimeout(() => {
      pendingStatic = 0
      draw(performance.now())
    }, 66)
  }

  // Se o aparelho não aguenta, reduz a resolução; no limite, vira quadro parado.
  function adapt(delta) {
    frameTimes.push(delta)
    if (frameTimes.length < 40) return
    const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length
    frameTimes.length = 0
    if (avg > (1000 / config.fps) * 1.6) {
      if (scale > 0.26) {
        scale = Math.max(0.25, scale * 0.8)
        resize()
      } else {
        stop()
        frozen = true
        draw(performance.now())
        onFallback?.('static')
      }
    }
  }

  function loop(now) {
    raf = requestAnimationFrame(loop)
    const delta = now - lastFrame
    if (delta < 1000 / config.fps - 2) return
    if (lastFrame) adapt(delta)
    lastFrame = now
    draw(now)
  }

  function start() {
    if (running || frozen) return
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
    draw(performance.now())
  }
  const onPointer = event => {
    pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2
    pointer.ty = (event.clientY / window.innerHeight - 0.5) * -2
  }
  const onVisibility = () => (document.hidden ? stop() : start())

  resize()
  draw(performance.now())
  window.addEventListener('resize', onResize)
  if (!frozen) window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
  start()

  return {
    get mode() {
      return frozen ? 'static' : 'animated'
    },
    setProgress(value) {
      progressTarget = Math.min(1, Math.max(0, value))
      if (frozen) requestStatic()
    },
    destroy() {
      stop()
      window.clearTimeout(pendingStatic)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
