// A viagem em WebGL puro (sem bibliotecas 3D). Um único shader com quatro cenas,
// escolhidas pelo progresso da rolagem (uP, de 0 a 1):
//   0. Tesserato: um cubo 4D girando em quatro dimensões, a câmera se aproxima.
//   1. Dentro do cubo: corredor infinito de cubos de luz, girando.
//   2. Buraco de minhoca: túnel em espiral com estrelas esticadas.
//   3. Horizonte de eventos: buraco negro com lente gravitacional e disco de acreção.
//   4. Colisão: duas Terras se destroem; dos destroços nasce o mundo bélico (pedra e ouro) e tudo apaga.
// O custo é controlado por resolução interna, passos do ray marching e FPS alvo.

import { SCENE_BOUNDS } from './scenes.js'

export { SCENE_BOUNDS }

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

function fragmentSource({ bhSteps, cubeSteps, particles }) {
  return `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uP;
uniform vec2 uPointer;

#define BH_STEPS ${bhSteps}
#define CUBE_STEPS ${cubeSteps}
#define PARTICLES ${particles}
#define B0 ${SCENE_BOUNDS[0].toFixed(3)}
#define B1 ${SCENE_BOUNDS[1].toFixed(3)}
#define B2 ${SCENE_BOUNDS[2].toFixed(3)}
#define B3 ${SCENE_BOUNDS[3].toFixed(3)}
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

float segDist(vec2 p, vec2 a, vec2 b, out float h) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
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
          float h;
          float d = segDist(uv, pa.xy, pb.xy, h);
          float depth = clamp(3.2 / (pa.z + pb.z), 0.25, 2.5);
          vec3 ec = j == 3 ? vec3(1.0, 0.5, 0.2) : (j == 0 ? vec3(0.55, 0.45, 1.0) : (j == 1 ? vec3(0.45, 0.85, 1.0) : vec3(0.9, 0.9, 1.0)));
          // Pulsos de energia correndo pelas arestas.
          float pulse = exp(-pow((h - fract(uTime * 0.32 + fi * 0.173 + float(j) * 0.31)) * 6.0, 2.0));
          col += ec * depth * (0.0024 / (d + 0.0024) * (0.36 + 0.9 * pulse) + smoothstep(0.006 * depth, 0.0, d) * (1.0 + pulse));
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

// Perfil de brilho do disco: borda interna quente (perto da órbita estável), apagando para fora.
float diskProfile(float r) {
  return smoothstep(2.35, 3.1, r) * pow(clamp(1.0 - (r - 2.8) / 12.0, 0.0, 1.0), 1.5);
}

// Cor por temperatura: branco quente por dentro, laranja no meio, brasa por fora.
vec3 diskTint(float r) {
  float x = clamp((r - 2.6) / 12.0, 0.0, 1.0);
  vec3 c = mix(vec3(1.0, 0.95, 0.88), vec3(1.0, 0.62, 0.3), smoothstep(0.0, 0.3, x));
  return mix(c, vec3(0.75, 0.24, 0.1), smoothstep(0.35, 1.0, x));
}

// Doppler relativístico aproximado: o lado que vem na direção da câmera brilha mais e fica mais branco.
float dopplerOf(vec3 p, vec3 rayDir) {
  vec3 orbit = normalize(vec3(p.z, 0.0, -p.x));
  float beta = 0.55 / sqrt(max(length(p.xz), 2.6) * 0.5);
  return dot(orbit, -rayDir) * beta;
}

vec3 diskSurface(float r, vec3 hit, vec3 rayDir, out float a) {
  // Rotação diferencial (Kepler): o miolo gira mais rápido e estica a turbulência em filamentos.
  float spin = -uTime * 2.2 / (r * sqrt(r));
  float cs = cos(spin);
  float sn = sin(spin);
  vec2 q = vec2(cs * hit.x - sn * hit.z, sn * hit.x + cs * hit.z);
  float clumps = noise(q * 0.8) * 0.5 + noise(q * 2.2 + 3.7) * 0.3 + noise(q * 5.5 - 1.3) * 0.2;
  float fil = noise(vec2(r * 16.0, dot(q, vec2(0.16, 0.11))));
  float fil2 = noise(vec2(r * 41.0, dot(q, vec2(-0.09, 0.2)) + 7.0));
  float dens = diskProfile(r) * (0.28 + 1.05 * clumps) * (0.5 + 0.35 * fil + 0.25 * fil2);

  // Partículas caindo: pontos quentes que giram com o disco e descem em espiral.
  float s = log(r) * 12.0 + uTime * 0.9;
  float ang = atan(q.y, q.x) * 9.0 / 6.2831;
  vec2 cell = vec2(floor(s), floor(ang));
  float h = hash(vec3(cell, 4.0));
  vec2 f = vec2(fract(s), fract(ang)) - 0.5;
  float spark = step(0.9, h) * pow(max(0.0, 1.0 - length(f * vec2(2.6, 1.0)) * 2.0), 5.0) * (1.5 + 2.5 * h);

  float dop = dopplerOf(hit, rayDir);
  float beam = clamp(pow(1.0 + dop, 3.5), 0.12, 4.5);
  vec3 c = diskTint(r);
  c = mix(c, vec3(0.88, 0.92, 1.0), clamp(dop * 0.9, 0.0, 0.45));
  c *= mix(vec3(1.0), vec3(1.0, 0.55, 0.35), clamp(-dop * 1.6, 0.0, 0.7));
  c *= sqrt(clamp(1.0 - 1.0 / r, 0.0, 1.0));
  a = clamp(dens * 1.1, 0.0, 0.96);
  return c * (dens * 2.7 + spark * diskProfile(r)) * beam;
}

vec3 sceneBlackHole(vec2 uv, float k) {
  float incl = mix(0.05, 0.16, k) + 0.025 * sin(uTime * 0.11) + uPointer.y * 0.04;
  float az = uTime * 0.03 + uPointer.x * 0.08 + k * 0.7;
  float dist = mix(28.0, 16.5, smoothstep(0.0, 0.65, k));
  vec3 ro = dist * vec3(sin(az) * cos(incl), sin(incl), cos(az) * cos(incl));
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
  vec3 up = cross(fw, rt);
  // Leve inclinação da câmera para o disco cruzar a tela na diagonal.
  uv = rot(-0.12) * uv;
  vec3 rd = normalize(fw * 1.3 + uv.x * rt + uv.y * up);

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
    if (r > 46.0 && dot(pos, vel) > 0.0) break;
    float dt = clamp(0.085 * r, 0.04, 1.4);
    // Geodésica de Schwarzschild na forma de Binet: a luz dobra perto do buraco.
    vec3 acc = -1.5 * h2 * pos / (r2 * r2 * r);
    vec3 prev = pos;
    vel += acc * dt;
    pos += vel * dt;

    // Brilho em volume em volta do disco: dá espessura e um bloom natural.
    float y2 = pos.y * pos.y;
    if (y2 < 9.0) {
      float rr = length(pos.xz);
      float prof = diskProfile(rr);
      if (prof > 0.001) {
        float b = 1.0 + dopplerOf(pos, vel * inversesqrt(dot(vel, vel)));
        float beam = clamp(b * b * b, 0.2, 3.5);
        col += trans * diskTint(rr) * prof * beam * dt * (exp(-y2 * 9.0) * 0.16 + exp(-y2 * 0.6) * 0.022);
      }
    }

    if (prev.y * pos.y < 0.0) {
      float sY = prev.y / (prev.y - pos.y);
      vec3 hit = mix(prev, pos, sY);
      float hr = length(hit.xz);
      if (hr > 2.3 && hr < 15.0) {
        float al;
        vec3 dc = diskSurface(hr, hit, normalize(vel), al);
        col += trans * dc;
        trans *= (1.0 - al);
      }
    }
    if (trans < 0.02) break;
  }

  col += trans * starField(normalize(vel)) * 0.8;
  // Anel de fótons: luz que deu a volta no buraco antes de escapar.
  float ring = exp(-pow((minR - 1.53) * 6.0, 2.0));
  col += trans * vec3(1.0, 0.82, 0.62) * ring * 0.45;
  col += trans * vec3(1.0, 0.55, 0.25) * 0.12 * exp(-max(minR - 1.5, 0.0) * 2.2);
  return col;
}

/* ---------------------------------------------- 4. colisão de mundos ---- */

// Ruído 3D direto na esfera: sem costura nenhuma na superfície dos mundos.
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0)), f.x), f.y),
    f.z);
}

float fbm3(vec3 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * noise3(p);
    p = p * 2.03 + vec3(1.7, -0.6, 2.3);
    a *= 0.5;
  }
  return s;
}

// Distância até a borda da célula de Voronoi em 3D: vira rede de rachaduras.
float crack3(vec3 p) {
  vec3 n = floor(p);
  vec3 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int k = -1; k <= 1; k++) {
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec3 g = vec3(float(i), float(j), float(k));
        vec3 c = n + g;
        vec3 o = vec3(hash(c), hash(c + 17.1), hash(c + 31.7));
        float d = length(g + o - f);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
      }
    }
  }
  return d2 - d1;
}

bool sphereHit(vec3 ro, vec3 rd, vec3 c, float r, out float t) {
  vec3 oc = ro - c;
  float b = dot(oc, rd);
  float h = b * b - dot(oc, oc) + r * r;
  if (h < 0.0) return false;
  t = -b - sqrt(h);
  return t > 0.0;
}

// O mundo bélico: pedra branca rachada, com ouro brilhando por dentro das fendas.
vec3 stoneWorld(vec3 n, vec3 rd, vec3 lig, float heat) {
  vec3 q = n * 1.6;
  vec3 warp = vec3(fbm3(q * 1.2 + 2.0), fbm3(q * 1.2 - 5.0), fbm3(q * 1.2 + 9.0)) - 0.5;
  float big = abs(fbm3(q + warp * 1.2) - 0.5);
  float width = 0.008 + 0.028 * smoothstep(0.35, 0.75, noise3(q * 1.6 + 9.0));
  float fissure = smoothstep(width, width * 0.2, big);
  float edge = crack3(q * 3.2 + warp * 1.5);
  float region = smoothstep(0.42, 0.62, fbm3(q * 1.3 + 4.0));
  float fine = smoothstep(0.03, 0.0, edge) * region;
  float hair = smoothstep(0.02, 0.0, crack3(q * 8.0 + 2.0)) * 0.45 * smoothstep(0.5, 0.7, noise3(q * 2.2));

  // Relevo: a crosta se levanta entre as rachaduras e afunda na beira do ouro.
  vec3 bump = vec3(noise3(q * 7.0), noise3(q * 7.0 + 3.3), noise3(q * 7.0 - 2.1)) - 0.5;
  vec3 nb = normalize(n + bump * 0.2);
  float dif = max(dot(nb, lig), 0.0);
  float wrap = dot(nb, lig) * 0.5 + 0.5;
  float ao = mix(0.55, 1.0, smoothstep(0.0, width + 0.03, big)) * mix(mix(0.92, 0.72, region), 1.0, smoothstep(0.0, 0.08, edge));
  vec3 stone = vec3(0.95, 0.93, 0.89) * (0.84 + 0.18 * fbm3(q * 4.0));
  vec3 col = stone * (dif * 1.25 + wrap * 0.16 + 0.03) * ao;
  float spec = pow(max(dot(reflect(-lig, nb), -rd), 0.0), 30.0);
  col += vec3(1.0, 0.97, 0.9) * spec * 0.22 * ao;

  vec3 gold = mix(vec3(0.72, 0.48, 0.15), vec3(1.0, 0.84, 0.47), noise3(q * 14.0));
  float goldMask = max(fissure, max(fine, hair));
  // O ouro brilha por luz própria (aparece até no lado escuro) e reflete a luz.
  vec3 goldCol = gold * (0.25 + dif * 1.1 + spec * 2.5) + gold * (0.18 + heat) * (fissure * 1.4 + fine * 0.7);
  col = mix(col, goldCol, goldMask);
  col += vec3(1.0, 0.72, 0.3) * smoothstep(width + 0.04, 0.0, big) * (0.03 + heat * 0.45) * (1.0 - fissure);
  float rim = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
  col += vec3(1.0, 0.88, 0.65) * rim * 0.22 * wrap;
  return col;
}

// Uma Terra: oceano com brilho do sol, continentes, gelo nos polos, nuvens, luzes de cidade
// no lado da noite e atmosfera espalhando luz azul na borda.
vec3 earthWorld(vec3 n, vec3 rd, vec3 lig, float t, float seed) {
  vec3 m = n;
  m.xz = rot(t * 0.04 + seed) * m.xz;
  vec3 q = m * 1.7 + seed * 3.1;
  float h = fbm3(q);
  float land = smoothstep(0.5, 0.53, h);
  float coast = smoothstep(0.42, 0.5, h) * (1.0 - land);
  float lat = abs(m.y);
  float dry = smoothstep(0.45, 0.7, noise3(q * 2.3 + 7.0)) * (1.0 - smoothstep(0.35, 0.6, lat));
  vec3 ground = mix(vec3(0.07, 0.17, 0.05), vec3(0.42, 0.33, 0.19), dry);
  ground = mix(ground, vec3(0.2, 0.18, 0.15), smoothstep(0.62, 0.75, h));
  vec3 ocean = mix(vec3(0.004, 0.03, 0.11), vec3(0.02, 0.14, 0.26), coast);
  vec3 albedo = mix(ocean, ground, land);
  float ice = smoothstep(0.78, 0.86, lat + (noise3(q * 4.0) - 0.5) * 0.12);
  albedo = mix(albedo, vec3(0.85, 0.9, 0.95), ice);
  float cloud = smoothstep(0.5, 0.78, fbm3(m * 3.2 + vec3(t * 0.015, seed, 0.0)));

  float ndl = dot(n, lig);
  float dif = max(ndl, 0.0);
  float ndv = max(dot(n, -rd), 0.0);
  vec3 col = albedo * (dif * 1.3 + 0.015);
  float glint = pow(max(dot(reflect(-lig, n), -rd), 0.0), 60.0) * (1.0 - land) * (1.0 - ice);
  col += vec3(1.0, 0.92, 0.8) * glint * 0.9;
  // Sombra das nuvens no chão e as nuvens por cima.
  col *= 1.0 - cloud * 0.35;
  col = mix(col, vec3(0.95, 0.96, 1.0) * (dif * 1.1 + 0.01), cloud * 0.85);
  float night = smoothstep(0.05, -0.25, ndl);
  float city = smoothstep(0.62, 0.9, noise3(q * 38.0)) * land * (1.0 - ice) * (1.0 - cloud);
  col += vec3(1.0, 0.72, 0.38) * city * night * 0.7;
  // Atmosfera: borda azul acesa do lado do sol, laranja no terminador.
  float rim = pow(1.0 - ndv, 2.6);
  float sunside = smoothstep(-0.3, 0.6, ndl);
  col += mix(vec3(1.0, 0.45, 0.2), vec3(0.3, 0.55, 1.0), smoothstep(0.0, 0.4, ndl)) * rim * sunside * 0.9;
  return col;
}

// Choque: crosta partida e magma a partir do ponto de impacto, com uma onda correndo pela superfície.
vec3 impactSurface(vec3 col, vec3 hit, vec3 n, vec3 cp, float impact, float seed) {
  if (impact < 0.001) return col;
  float d = length(hit - cp);
  float front = impact * 6.5;
  float inside = 1.0 - smoothstep(front * 0.55, front, d);
  float plates = smoothstep(0.07, 0.0, crack3(n * 3.2 + seed)) + smoothstep(0.05, 0.0, crack3(n * 8.0 - seed)) * 0.6;
  float heat = exp(-d * 0.55) * impact;
  col *= 1.0 - inside * 0.75;
  vec3 magma = mix(vec3(0.9, 0.18, 0.02), vec3(1.0, 0.75, 0.35), clamp(heat * 1.5, 0.0, 1.0));
  col += magma * plates * inside * (1.2 + heat * 5.0);
  col += vec3(1.0, 0.55, 0.2) * heat * heat * 3.0;
  float wave = exp(-pow((d - front) * 3.0, 2.0)) * impact * (1.0 - impact);
  col += vec3(1.0, 0.85, 0.6) * wave * 2.5;
  return col;
}

vec3 sceneCollision(vec2 uv, float k) {
  bool wide = uRes.x > uRes.y * 1.1;
  float approach = smoothstep(0.0, 0.36, k);
  float impact = smoothstep(0.3, 0.48, k);
  float explode = smoothstep(0.44, 0.56, k);
  float gone = smoothstep(0.48, 0.57, k);
  float form = smoothstep(0.58, 0.78, k);
  float fade = smoothstep(0.81, 0.86, k);

  // Tremor da câmera no choque.
  float shake = impact * (1.0 - smoothstep(0.55, 0.68, k));
  uv += (vec2(noise(vec2(uTime * 23.0, 1.0)), noise(vec2(1.0, uTime * 19.0))) - 0.5) * 0.03 * shake;

  vec2 axis = wide ? normalize(vec2(1.0, 0.12)) : normalize(vec2(0.12, 1.0));
  float R = wide ? 2.9 : 2.5;
  float D = mix(wide ? 9.0 : 7.4, 2.0, approach) - impact * 0.9;
  vec3 cB = vec3(axis * D, 14.0);
  vec3 cA = vec3(-axis * D, 14.0 + 0.4);
  vec3 ro = vec3(uPointer * 0.25, mix(0.0, 2.0, approach));
  vec3 rd = normalize(vec3(uv, 1.7));
  vec3 lig = normalize(vec3(-0.5, 0.45, -0.7));
  vec3 cp = 0.5 * (cA + cB);
  vec2 pc = cp.xy / (cp.z - ro.z) * 1.7;
  float dc = length(uv - pc);

  vec3 col = starField(rd) * (1.0 - explode);

  // As duas Terras, até se desfazerem na explosão.
  if (gone < 0.999) {
    float tA;
    float tB;
    bool hA = sphereHit(ro, rd, cA, R, tA);
    bool hB = sphereHit(ro, rd, cB, R, tB);
    vec3 planet = vec3(0.0);
    float cover = 0.0;
    if (hA || hB) {
      bool useB = hB && (!hA || tB < tA);
      vec3 c = useB ? cB : cA;
      float seed = useB ? 1.7 : 0.0;
      vec3 hit = ro + rd * (useB ? tB : tA);
      vec3 n = normalize(hit - c);
      planet = earthWorld(n, rd, lig, uTime, seed);
      planet = impactSurface(planet, hit, n, cp, impact, seed);
      cover = 1.0;
    }
    // Halo de atmosfera fora dos discos.
    float gA = length(cross(cA - ro, rd)) - R;
    float gB = length(cross(cB - ro, rd)) - R;
    vec3 halo = vec3(0.25, 0.5, 1.0) * (exp(-max(gA, 0.0) * 4.0) + exp(-max(gB, 0.0) * 4.0)) * 0.35;
    col = mix(col + halo, planet, cover) * (1.0 - gone);
  }

  // Bola de fogo: núcleo branco, laranja, vermelho e fumaça escura nas bordas.
  float fr = explode * (wide ? 1.6 : 1.3) * (1.0 + 0.5 * gone);
  float turb = fbm3(vec3(uv * 3.2, uTime * 0.35)) - 0.5;
  float fd = dc + turb * fr * 0.55;
  float core = smoothstep(fr, fr * 0.15, fd) * explode;
  vec3 fire = mix(vec3(0.5, 0.06, 0.02), vec3(1.0, 0.5, 0.12), smoothstep(0.0, 0.5, core));
  fire = mix(fire, vec3(1.0, 0.92, 0.78), smoothstep(0.75, 1.0, core));
  float smoke = smoothstep(fr * 1.25, fr * 0.7, fd) * (1.0 - core);
  float fireLife = 1.0 - smoothstep(0.53, 0.64, k);
  col = mix(col, vec3(0.04, 0.025, 0.02), smoke * explode * 0.8 * (1.0 - smoothstep(0.62, 0.76, k)));
  col += fire * core * 1.0 * fireLife;
  col += vec3(1.0, 0.6, 0.3) * exp(-dc * 3.5) * impact * 1.1 * (1.0 - gone);

  // Destroços: pedaços incandescentes saindo do impacto e depois girando de volta para o centro.
  vec2 center = mix(pc, vec2(0.0), form);
  float ej = smoothstep(0.36, 0.62, k);
  for (int i = 0; i < PARTICLES; i++) {
    float fi = float(i);
    float a = hash2(vec2(fi, 3.0)) * 6.2831;
    float sp = 0.4 + hash2(vec2(fi, 9.0)) * 1.6;
    float r = ej * sp * (wide ? 1.4 : 1.1);
    r = mix(r, 0.55 + 0.25 * hash2(vec2(fi, 5.0)), form);
    a += form * (2.5 + sp) + uTime * 0.2 * form;
    vec2 p = center + vec2(cos(a), sin(a)) * r;
    float size = (0.004 + 0.01 * hash2(vec2(fi, 13.0))) * (1.0 + 0.5 * explode);
    float g = size / (length(uv - p) + size * 0.4);
    vec3 pc2 = mix(vec3(1.0, 0.45, 0.1), vec3(1.0, 0.82, 0.45), form);
    col += pc2 * g * g * 0.35 * ej * (1.0 - fade);
  }

  // O mundo bélico se forma dos destroços: pedra branca rachada, ouro aceso nas fendas.
  if (form > 0.001) {
    float Rb = (wide ? 2.4 : 2.1) * form;
    vec3 cS = vec3(0.0, 0.0, 14.0);
    vec3 ro2 = vec3(uPointer * 0.25, 2.0);
    float tS;
    float glowHeat = 1.0 - smoothstep(0.7, 0.82, k);
    if (sphereHit(ro2, rd, cS, Rb, tS)) {
      vec3 hit = ro2 + rd * tS;
      vec3 n = normalize(hit - cS);
      n.xz = rot(uTime * 0.05) * n.xz;
      vec3 sl = normalize(vec3(-0.6, 0.55, -0.6));
      vec3 st = stoneWorld(n, rd, sl, 0.25 + glowHeat * 1.2);
      // Ainda quente nas bordas enquanto termina de se juntar.
      float ndv = max(dot(normalize(hit - cS), -rd), 0.0);
      st += vec3(1.0, 0.6, 0.25) * pow(1.0 - ndv, 3.0) * glowHeat * 1.2;
      col = mix(col, st, smoothstep(0.0, 0.15, form));
    }
    // Bloom dourado em volta e anel de poeira caindo nele.
    float gS = length(cross(cS - ro2, rd)) - Rb;
    col += vec3(1.0, 0.8, 0.45) * exp(-max(gS, 0.0) * 2.2) * 0.45 * form;
    vec2 su = uv - vec2(0.0);
    float sr = length(su);
    vec2 dirv = su / max(sr, 1e-3);
    dirv = rot(sr * 6.0 - uTime * 0.8) * dirv;
    float swirl = noise3(vec3(dirv * 3.5, sr * 4.0));
    float ringR = (Rb / 12.0) * 1.7 * 1.6;
    col += vec3(1.0, 0.78, 0.42) * pow(swirl, 3.0) * exp(-pow((sr - ringR) * 6.0, 2.0)) * form * (1.0 - smoothstep(0.74, 0.82, k)) * 1.2;
  }

  // Clarão no auge da explosão e, no fim, o preto absoluto.
  float flash = smoothstep(0.44, 0.5, k) * (1.0 - smoothstep(0.5, 0.6, k));
  col += vec3(1.0, 0.9, 0.75) * flash * exp(-dc * 1.2) * 1.6;
  col *= 1.0 - fade;
  return col;
}

/* ------------------------------------------------------- montagem ---- */

vec3 scene(int idx, vec2 uv) {
  if (idx == 0) return sceneTesseract(uv, clamp(uP / B0, 0.0, 1.0));
  if (idx == 1) return sceneCube(uv, clamp((uP - B0) / (B1 - B0), 0.0, 1.0));
  if (idx == 2) return sceneWormhole(uv, clamp((uP - B1) / (B2 - B1), 0.0, 1.0));
  if (idx == 3) return sceneBlackHole(uv, clamp((uP - B2) / (B3 - B2), 0.0, 1.0));
  return sceneCollision(uv, clamp((uP - B3) / (1.0 - B3), 0.0, 1.0));
}

float win(float p, float a, float b, float c, float d) {
  return smoothstep(a, b, p) * (1.0 - smoothstep(c, d, p));
}

// Quanto texto está na tela agora (as mesmas janelas das legendas no React).
float textFocus(float p) {
  float f = 1.0 - smoothstep(B0 * 0.55, B0 * 0.9, p);
  float s1 = B1 - B0;
  float s2 = B2 - B1;
  float s3 = B3 - B2;
  float s4 = 1.0 - B3;
  f = max(f, win(p, B0 + s1 * 0.06, B0 + s1 * 0.22, B0 + s1 * 0.72, B0 + s1 * 0.9));
  f = max(f, win(p, B1 + s2 * 0.06, B1 + s2 * 0.22, B1 + s2 * 0.72, B1 + s2 * 0.9));
  f = max(f, win(p, B2 + s3 * 0.06, B2 + s3 * 0.22, B2 + s3 * 0.72, B2 + s3 * 0.9));
  f = max(f, win(p, B3 + s4 * 0.03, B3 + s4 * 0.1, B3 + s4 * 0.22, B3 + s4 * 0.3));
  return f;
}

void main() {
  vec2 screen = gl_FragCoord.xy / uRes;
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  bool wide = uRes.x > uRes.y * 1.1;
  float focus = textFocus(uP);
  // Com texto, o objeto sai de trás das letras: para a direita no computador, para cima no celular.
  vec2 shift = wide ? vec2(0.42 * uRes.x / uRes.y - 0.3, 0.06) : vec2(0.0, 0.3);
  uv -= shift * focus;
  // e a cena recua um pouco para dar ar às letras.
  uv *= 1.0 + 0.3 * focus;

  int idx = 4;
  float edge = B3;
  if (uP < B0) { idx = 0; edge = B0; }
  else if (uP < B1) { idx = 1; edge = B1; }
  else if (uP < B2) { idx = 2; edge = B2; }
  else if (uP < B3) { idx = 3; edge = B3; }

  vec3 col = scene(idx, uv);

  // Travessia: perto da fronteira, mistura com a próxima cena e acende um clarão.
  float toNext = edge - uP;
  if (idx < 4 && toNext < BW) {
    float m = smoothstep(BW, 0.0, toNext);
    vec2 warp = uv * (1.0 - 0.35 * m);
    col = mix(col, scene(idx + 1, warp), m * 0.85);
    col += vec3(0.9, 0.8, 1.0) * pow(m, 3.0) * 0.6 * exp(-length(uv) * 1.5);
  }
  float fromPrev = uP - (idx == 0 ? -1.0 : (idx == 1 ? B0 : (idx == 2 ? B1 : (idx == 3 ? B2 : B3))));
  if (fromPrev < BW) col += vec3(0.9, 0.8, 1.0) * smoothstep(BW, 0.0, fromPrev) * 0.35 * exp(-length(uv) * 1.5);

  col = 1.0 - exp(-col * 1.25);
  float vig = smoothstep(1.3, 0.3, length((screen - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
  col *= mix(0.5, 1.0, vig);

  // Zona do texto fica escura e calma: à esquerda e embaixo no computador, embaixo no celular.
  float zone = wide
    ? max(1.0 - smoothstep(0.3, 0.68, screen.x), smoothstep(0.42, 0.0, screen.y) * 0.85)
    : 1.0 - smoothstep(0.3, 0.64, screen.y);
  col *= 1.0 - zone * focus * 0.94;
  col *= 1.0 - 0.12 * focus;
  gl_FragColor = vec4(col, 1.0);
}
`
}

const TIERS = {
  high: { bhSteps: 90, cubeSteps: 56, particles: 48, scale: 0.6, fps: 60 },
  medium: { bhSteps: 60, cubeSteps: 40, particles: 28, scale: 0.42, fps: 30 },
  low: { bhSteps: 44, cubeSteps: 30, particles: 20, scale: 0.34, fps: 0 },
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
