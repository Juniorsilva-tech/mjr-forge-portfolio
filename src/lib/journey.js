// A viagem em WebGL puro (sem bibliotecas 3D). Um único shader com quatro cenas,
// escolhidas pelo progresso da rolagem (uP, de 0 a 1):
//   0. Tesserato: um cubo 4D girando em quatro dimensões, a câmera se aproxima.
//   1. Dentro do cubo: corredor infinito de cubos de luz, girando.
//   2. Buraco de minhoca: túnel em espiral com estrelas esticadas.
//   3. Horizonte de eventos: buraco negro com lente gravitacional e disco de acreção.
//   4. Colisão: a outra Terra cresce no céu, as duas se destroem, viram um anel incandescente
//      e dele nasce o mundo bélico (pedra branca e ouro); depois tudo apaga.
// O custo é controlado por resolução interna, passos do ray marching e FPS alvo.

import { SCENE_BOUNDS } from './scenes.js'

export { SCENE_BOUNDS }

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

function fragmentSource({ bhSteps, cubeSteps, particles, synSteps, belicoSteps, shadowSteps, relief, terrainSteps, terrainShadow }, bake = 0, sceneId = 0) {
  return `
precision highp float;
#define BAKE ${bake}
#define SCENE_ID ${bake ? -1 : sceneId}
#define TERRAIN_SHADOW ${terrainShadow}
uniform sampler2D uBelicoTex;
uniform sampler2D uTerrainTex;
uniform sampler2D uBelicoDetail;
uniform sampler2D uLand;
uniform sampler2D uHand;
uniform vec2 uRes;
uniform float uTime;
uniform float uP;
uniform vec2 uPointer;
uniform float uWarp;

#define BH_STEPS ${bhSteps}
#define CUBE_STEPS ${cubeSteps}
#define PARTICLES ${particles}
#define SYN_STEPS ${synSteps}
#define BELICO_STEPS ${belicoSteps}
#define HAND_STEPS ${Math.max(24, Math.round(belicoSteps * 0.8))}
#define BQ 1.5
#define BELICO_ANGLE 0.95
#define BELICO_PITCH 0.0
#define SPARKS ${Math.round(particles * 0.4)}
#define SHADOW_STEPS ${shadowSteps}
#define EARTH_RELIEF ${relief}
#define CLOUD_LAYERS ${relief ? (shadowSteps >= 16 ? 6 : shadowSteps >= 12 ? 4 : 3) : 2}
#define FOG_STEPS ${relief ? (shadowSteps >= 16 ? 12 : shadowSteps >= 12 ? 8 : 5) : 0}
#define TERRAIN_STEPS ${terrainSteps}
#define CITY_STEPS ${terrainSteps}
#define B0 ${SCENE_BOUNDS[0].toFixed(3)}
#define B1 ${SCENE_BOUNDS[1].toFixed(3)}
#define B2 ${SCENE_BOUNDS[2].toFixed(3)}
#define B3 ${SCENE_BOUNDS[3].toFixed(3)}
#define BW 0.03

// Quanto desfocar este pixel no pós (profundidade de campo); cada cena pode escrever aqui.
float gCoc;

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

/* --------------------------------------- partículas da viagem ---- */

// Campo de partículas voando em direção à câmera, em camadas de profundidade: as perto
// esticam em rastro (como numa exposição longa) e as longe são só pontos.
vec3 flyField(vec2 uv, float speed, float t, vec3 tintA, vec3 tintB) {
  vec3 col = vec3(0.0);
  for (int L = 0; L < 4; L++) {
    float fl = float(L);
    float depth = fract(fl * 0.25 + t * speed * 0.12);
    float sc = mix(26.0, 2.2, depth);
    float fadeIn = smoothstep(0.0, 0.25, depth) * smoothstep(1.0, 0.85, depth);
    vec2 q = uv * sc + fl * 7.3;
    vec2 id = floor(q);
    vec2 f = fract(q) - 0.5;
    float h = hash2(id + fl * 13.0);
    if (h > 0.72) {
      vec2 o = (vec2(hash2(id + 1.7), hash2(id + 4.1)) - 0.5) * 0.6;
      vec2 d = f - o;
      // Rastro na direção radial (de onde vem o movimento).
      vec2 rad = normalize(uv + 1e-4);
      float along = dot(d, rad);
      float across = dot(d, vec2(-rad.y, rad.x));
      float len = 0.02 + speed * depth * depth * 0.5;
      float trail = smoothstep(0.035, 0.0, abs(across)) * smoothstep(len, 0.0, -along) * smoothstep(-0.02, 0.0, along + 0.02);
      float dot0 = smoothstep(0.05, 0.0, length(d));
      vec3 c = mix(tintA, tintB, hash2(id + 9.0));
      col += c * (trail * 0.7 + dot0) * fadeIn * (0.15 + depth * 0.8);
    }
  }
  return col;
}

/* ------------------------------------------------ 0. tesserato ---- */
#if SCENE_ID == 0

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
  vec3 col = starField(normalize(vec3(uv + uPointer * 0.02, 1.4))) * 0.8;
  col += vec3(0.35, 0.25, 0.9) * 0.08 * exp(-length(uv) * 2.5);
  // Núcleo: uma luz respirando no centro do hipercubo, com névoa em volta.
  float breathe = 0.6 + 0.4 * sin(uTime * 1.3);
  col += vec3(1.0, 0.62, 0.3) * 0.05 * breathe * exp(-length(uv) * 6.0) * (1.0 + k * 3.0);
  // Raios de luz saindo do núcleo, girando devagar (luz volumétrica).
  vec2 rdir = normalize(uv + 1e-4);
  float rays = noise(rot(uTime * 0.05) * rdir * 5.0 + vec2(0.0, uTime * 0.2)) * noise(rdir * 11.0 - uTime * 0.1);
  col += vec3(0.55, 0.45, 1.0) * pow(rays, 2.0) * exp(-length(uv) * 2.2) * (0.25 + k * 0.5);
  // A câmera avança: partículas passam por ela, cada vez mais rápido.
  col += flyField(uv, 0.4 + k * k * 3.0, uTime, vec3(0.6, 0.7, 1.0), vec3(1.0, 0.7, 0.45)) * 0.8;

  for (int i = 0; i < 16; i++) {
    float fi = float(i);
    vec4 a = vec4(mod(fi, 2.0), mod(floor(fi / 2.0), 2.0), mod(floor(fi / 4.0), 2.0), floor(fi / 8.0)) * 2.0 - 1.0;
    vec3 pa = project4(a, t, camDist);
    // Brilho nos vértices, como estrelas presas na estrutura.
    if (pa.z > 0.12) {
      float vd = length(uv - pa.xy);
      float tw = 0.6 + 0.4 * sin(uTime * 3.0 + fi * 1.7);
      col += vec3(1.0, 0.85, 0.7) * (0.0012 / (vd * vd + 0.0004)) * 0.02 * tw * clamp(3.2 / pa.z, 0.3, 2.5);
    }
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
          // Arestas longe ficam mais largas e suaves (profundidade de campo).
          float zf = mix(pa.z, pb.z, h);
          float blur = clamp(abs(zf - camDist + 0.4) * 0.35, 0.0, 1.0);
          float wdt = 0.006 * depth * (1.0 + blur * 2.5);
          float core = smoothstep(wdt, 0.0, d) * (1.0 + pulse) * (1.0 - blur * 0.6);
          col += ec * depth * (0.0024 / (d + 0.0024) * (0.36 + 0.9 * pulse) + core);
          gCoc = max(gCoc, blur * smoothstep(0.05, 0.0, d) * 0.8);
        }
      }
    }
  }
  return col;
}

#endif
/* --------------------------------------------- 1. dentro do cubo ---- */
#if SCENE_ID == 1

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
    // Rastros de luz correndo pelas arestas: faixas que andam ao longo da moldura.
    float run = fract((q.x + q.y + q.z) * 0.35 - uTime * 0.9 + cell * 0.31);
    float r2 = run * run;
    float r4 = r2 * r2;
    float r8 = r4 * r4;
    float streakL = r8 * r8 * r2 * 2.5;
    col += tint * (0.012 + 0.03 * streakL) / (0.02 + d * d * 40.0) * exp(-t * 0.08);
    t += max(d * 0.8, 0.04);
    if (t > 28.0) break;
  }
  // Clarão em anel quando a câmera atravessa cada moldura.
  float cross0 = fract(-ro.z / 4.0);
  col += vec3(0.7, 0.75, 1.0) * exp(-cross0 * 12.0) * 0.25 * smoothstep(0.2, 1.0, length(uv));
  // Partículas e poeira passando em velocidade.
  col += flyField(uv, 1.4 + k * 2.0, uTime, vec3(0.6, 0.75, 1.0), vec3(1.0, 0.6, 0.3)) * 0.7;
  // Névoa luminosa no fundo do corredor, dá profundidade.
  col += vec3(0.25, 0.3, 0.7) * 0.06 * exp(-length(uv) * 3.0);
  return col * 0.9;
}

#endif
/* ------------------------------------------ 2. buraco de minhoca ---- */
#if SCENE_ID == 2

vec3 sceneWormhole(vec2 uv, float k) {
  // Distorção: o espaço do túnel ondula (lente gravitacional viva).
  vec2 wv = vec2(noise(uv * 3.0 + uTime * 0.4), noise(uv * 3.0 - uTime * 0.35 + 5.0)) - 0.5;
  uv += wv * 0.06 * smoothstep(0.05, 0.6, length(uv));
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
  // Anéis de energia vindo do fundo e passando pela câmera.
  float ringZ = fract(z * 0.18);
  float ringA = exp(-pow((ringZ - 0.5) * 26.0, 2.0)) * smoothstep(0.06, 0.4, r) * 1.6;
  col += mix(vec3(0.5, 0.4, 1.0), vec3(1.0, 0.6, 0.3), fract(floor(z * 0.18) * 0.37)) * ringA * (0.6 + 0.6 * n);
  // Faíscas girando em espiral pelas paredes.
  vec2 sp = vec2(tw * 3.0, z * 2.0);
  vec2 sid = floor(sp);
  float sh = hash2(sid);
  if (sh > 0.9) {
    vec2 sf = fract(sp) - 0.5;
    col += vec3(1.0, 0.75, 0.45) * smoothstep(0.12, 0.0, length(sf * vec2(1.0, 0.35))) * 1.2 * smoothstep(0.1, 0.5, r);
  }
  // Estrelas passando em três profundidades: as perto correm mais e esticam mais.
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float zz = 0.9 / r + speed * (1.6 - fl * 0.4) + fl * 13.0;
    vec2 cell = vec2(floor(a * (6.0 + fl * 4.0) / 6.2831), floor(zz * 1.5));
    float hs = hash2(cell + fl * 31.0);
    if (hs > 0.8) {
      float fz = fract(zz * 1.5);
      float fa = fract(a * (6.0 + fl * 4.0) / 6.2831) - 0.5;
      float streak2 = smoothstep(0.08, 0.0, abs(fa)) * smoothstep(0.0, 0.3, fz) * smoothstep(1.0, 0.6, fz);
      col += vec3(0.85, 0.9, 1.0) * streak2 * (0.5 - fl * 0.12) * smoothstep(0.05, 0.4, r);
    }
  }
  // A luz do fim do túnel: o horizonte de eventos chegando.
  col += vec3(1.0, 0.7, 0.4) * exp(-r * mix(9.0, 3.5, k)) * (0.6 + 0.8 * k);
  return col;
}

#endif
/* ---------------------------------------- 3. horizonte de eventos ---- */
#if SCENE_ID == 3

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

#endif
/* ---------------------------------------------- 4. colisão de mundos ---- */
#if SCENE_ID == 4 || BAKE > 0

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

// Igual ao crack3, mas devolve também um número fixo da célula mais próxima (para dar
// altura diferente a cada placa).
vec2 crackId3(vec3 p) {
  vec3 n = floor(p);
  vec3 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  float id = 0.0;
  for (int k = -1; k <= 1; k++) {
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec3 g = vec3(float(i), float(j), float(k));
        vec3 c = n + g;
        vec3 o = vec3(hash(c), hash(c + 17.1), hash(c + 31.7));
        float d = length(g + o - f);
        if (d < d1) { d2 = d1; d1 = d; id = hash(c + 5.3); } else if (d < d2) { d2 = d; }
      }
    }
  }
  return vec2(d2 - d1, id);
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
  // Veios que se mexem bem devagar, como no kintsugi animado.
  vec3 warp = vec3(fbm3(q * 1.2 + 2.0 + uTime * 0.015), fbm3(q * 1.2 - 5.0), fbm3(q * 1.2 + 9.0 - uTime * 0.01)) - 0.5;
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
  // Ouro metálico: mais claro de raspão (tom de borda).
  gold *= 1.0 + 0.6 * pow(1.0 - max(dot(nb, -rd), 0.0), 3.0);
  float goldMask = max(fissure, max(fine, hair));
  // O ouro brilha por luz própria (aparece até no lado escuro) e reflete a luz.
  vec3 goldCol = gold * (0.25 + dif * 1.1 + spec * 2.5) + gold * (0.18 + heat) * (fissure * 1.4 + fine * 0.7);
  col = mix(col, goldCol, goldMask);
  col += vec3(1.0, 0.72, 0.3) * smoothstep(width + 0.04, 0.0, big) * (0.03 + heat * 0.45) * (1.0 - fissure);
  float rim = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
  col += vec3(1.0, 0.88, 0.65) * rim * 0.22 * wrap;
  return col;
}

float fbm6(vec3 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 6; i++) {
    s += a * noise3(p);
    p = p * 2.07 + vec3(1.7, -0.6, 2.3);
    a *= 0.5;
  }
  return s;
}

// Terra com profundidade: relevo de verdade (a normal vem da própria altura do terreno, então
// as serras têm lado claro e lado na sombra), sombra do relevo na direção do sol, nuvens numa
// camada acima do chão (com paralaxe na borda, volume iluminado e sombra projetada no solo),
// oceano com brilho do sol, cidades à noite. A atmosfera em volume é somada fora daqui.
float earthH(vec3 q, vec3 w) {
  return fbm6(q + w * 0.9);
}

float earthCloudRaw(vec3 m, float t, float seed) {
  vec3 cw = vec3(fbm3(m * 2.0 + vec3(t * 0.01, 0.0, seed)), fbm3(m * 2.0 + 9.0), 0.0) - 0.5;
  float c = fbm6(m * 2.6 + cw * 1.6 + seed);
  // Borda das nuvens recortada por ruído fino: menos borrão, mais forma.
  return c - (noise3(m * 22.0 + cw * 4.0 + seed) - 0.5) * 0.05;
}

float earthCloud(vec3 m, float t, float seed) {
  return smoothstep(0.52, 0.72, earthCloudRaw(m, t, seed));
}

// Cordilheiras: crista "ridged" somada à altura (entra na normal e na sombra).
float earthRidge(vec3 q, vec3 w) {
  float r = 1.0 - abs(noise3(q * 5.0 + w * 2.0) * 2.0 - 1.0);
  float r2 = 1.0 - abs(noise3(q * 11.0 + w * 3.0 + 4.0) * 2.0 - 1.0);
  return r * r * r * r * 0.13 + r2 * r2 * r2 * 0.045;
}

vec3 earthWorld(vec3 n, vec3 rd, vec3 lig, float t, float seed) {
  // Tudo no referencial do planeta (que gira devagar).
  mat2 spin = rot(t * 0.03 + seed);
  vec3 m = n;
  m.xz = spin * m.xz;
  vec3 lm = lig;
  lm.xz = spin * lm.xz;
  vec3 rm = rd;
  rm.xz = spin * rm.xz;
  vec3 q = m * 1.6 + seed * 3.1;
  vec3 w = vec3(fbm3(q * 0.9 + 11.0), fbm3(q * 0.9 + 23.0), fbm3(q * 0.9 + 37.0)) - 0.5;
  float h = earthH(q, w);
  float sea = 0.5;
  float land = smoothstep(sea, sea + 0.008, h);
  float elev = clamp((h - sea) / 0.22, 0.0, 1.0);
  float depth = clamp((sea - h) / 0.12, 0.0, 1.0);
  float lat = abs(m.y);
  float ridge = 1.0 - abs(noise3(q * 5.0 + w * 2.0) * 2.0 - 1.0);
  ridge = pow(ridge, 4.0) * smoothstep(0.15, 0.6, elev);

  vec3 nm = m;
  float terrShadow = 1.0;
#if EARTH_RELIEF
  // Normal do terreno por diferença finita da altura (só em terra; o mar fica liso).
  vec3 t1 = normalize(cross(m, vec3(0.0, 1.0, 0.0) + vec3(1e-3)));
  vec3 t2 = cross(m, t1);
  float ee = 0.005;
  float mtn = 0.35 + 0.65 * smoothstep(0.02, 0.3, elev);
  float h0 = h + earthRidge(q, w) * mtn;
  vec3 qx = q + t1 * ee * 1.6;
  vec3 qy = q + t2 * ee * 1.6;
  float hx = earthH(qx, w) + earthRidge(qx, w) * mtn;
  float hy = earthH(qy, w) + earthRidge(qy, w) * mtn;
  float amp = 9.0 * land;
  nm = normalize(m - (t1 * (hx - h0) + t2 * (hy - h0)) / ee * amp * 0.012);
  // Sombra própria do relevo: duas sondas na direção do sol (perto e longe).
  vec3 ls = normalize(lm - m * dot(lm, m));
  vec3 qs1 = q + ls * 0.02;
  vec3 qs2 = q + ls * 0.055;
  float hs1 = earthH(qs1, w) + earthRidge(qs1, w) * mtn;
  float hs2 = earthH(qs2, w);
  float occ = max(smoothstep(0.0, 0.02, hs1 - h0 - 0.003), smoothstep(0.0, 0.03, hs2 - h0 - 0.008) * 0.7);
  // Perto do terminador o sol rasante deixa as sombras compridas.
  occ *= mix(0.6, 1.0, smoothstep(0.5, 0.05, dot(m, lm)));
  terrShadow = mix(1.0, 1.0 - occ, land * 0.85);
#endif

  float desertBelt = smoothstep(0.12, 0.28, lat) * (1.0 - smoothstep(0.38, 0.5, lat));
  float dry = clamp(desertBelt * 1.3 * smoothstep(0.35, 0.65, noise3(q * 2.2 + 7.0)) + 0.15 * (noise3(q * 6.0) - 0.5), 0.0, 1.0);
  vec3 forest = mix(vec3(0.03, 0.09, 0.03), vec3(0.1, 0.16, 0.06), smoothstep(0.3, 0.7, lat));
  vec3 ground = mix(forest, vec3(0.5, 0.4, 0.25), dry);
  ground = mix(ground, vec3(0.32, 0.27, 0.22), ridge * 1.3);
  ground = mix(ground, vec3(0.85, 0.87, 0.9), smoothstep(0.75, 0.95, elev + ridge * 0.4));
  ground *= 0.8 + 0.25 * noise3(q * 18.0) + 0.15 * noise3(q * 46.0);
  // Rios e vales mais escuros: aprofunda a leitura do relevo.
  ground *= 0.8 + 0.2 * smoothstep(0.0, 0.25, elev);
  vec3 ocean = mix(vec3(0.02, 0.13, 0.17), vec3(0.003, 0.018, 0.06), smoothstep(0.0, 0.5, depth));
  vec3 albedo = mix(ocean, ground, land);
  float ice = smoothstep(0.8, 0.88, lat + (noise3(q * 4.0) - 0.5) * 0.1);
  albedo = mix(albedo, vec3(0.88, 0.92, 0.96), ice);

  // Nuvens numa casca acima do chão: perto da borda elas se deslocam (paralaxe).
  float ndv0 = max(dot(m, -rm), 0.05);
  vec3 mc = normalize(m - rm * 0.012 / ndv0);
  float cov = earthCloudRaw(mc, t, seed);
  float cloud = smoothstep(0.52, 0.72, cov);
  // Uma amostra só na direção do sol serve para duas coisas: sombra no chão e volume da nuvem.
  vec3 toSun = normalize(lm - m * dot(lm, m));
  float cloudSun = earthCloud(normalize(m + toSun * 0.035), t, seed);
  float cloudShadow = 1.0 - cloudSun * 0.75;

  float ndl = dot(nm, lm);
  float ndlS = dot(m, lm);
  float dif = max(ndl, 0.0) * smoothstep(-0.05, 0.12, ndlS);
  float ndv = max(dot(m, -rm), 0.0);
  vec3 col = albedo * (dif * 1.35 * terrShadow * cloudShadow + 0.012);
  vec3 hv = normalize(lm - rm);
  float sp = pow(max(dot(m, hv), 0.0), 90.0) * 1.2 + pow(max(dot(m, hv), 0.0), 12.0) * 0.08;
  col += vec3(1.0, 0.93, 0.82) * sp * (1.0 - land) * (1.0 - ice) * max(ndlS, 0.0) * cloudShadow;

  // Volume da nuvem: mais clara onde fica mais fina para o lado do sol, base mais escura.
  // Nuvens em volume: camadas dentro da casca, de cima para baixo, cada uma com o seu
  // deslocamento (paralaxe) e o seu recorte de altura: topos recortados e claros, base
  // cheia e escura; a luz que chega embaixo é a que sobrou depois das camadas de cima.
  float difC = max(ndlS, 0.0);
  float sunset = smoothstep(0.25, 0.0, ndlS) * difC;
  vec3 cAcc = vec3(0.0);
  float cTr = 1.0;
  float above = 0.0;
  for (int i = 0; i < CLOUD_LAYERS; i++) {
    float af = 1.0 - (float(i) + 0.5) / float(CLOUD_LAYERS);
    vec3 mi = normalize(m - rm * (0.004 + 0.018 * af) / ndv0);
    float det = fbm3(mi * 16.0 + seed * 7.0 + t * 0.003);
    float d = smoothstep(0.54 + af * 0.12, 0.6 + af * 0.12, cov + (det - 0.5) * 0.24);
    float lightIn = exp(-above * 1.6) * (1.0 - cloudSun * 0.45 * (1.0 - af));
    vec3 cc = vec3(0.97, 0.98, 1.0) * (difC * (0.55 + 0.9 * lightIn) + 0.015) + vec3(1.0, 0.58, 0.32) * sunset * 0.7;
    // Borda iluminada por trás (prata) quando o sol está atrás da nuvem.
    cc += vec3(1.0, 0.95, 0.85) * pow(max(dot(rm, lm), 0.0), 6.0) * difC * (1.0 - d) * 0.6;
    float a = d * 0.62;
    cAcc += cTr * cc * a;
    cTr *= 1.0 - a;
    above += d;
  }
  col = col * cTr + cAcc;
  cloud = 1.0 - cTr;

  float night = smoothstep(0.05, -0.2, ndlS);
  float city = smoothstep(0.66, 0.92, noise3(q * 42.0)) * smoothstep(0.45, 0.7, noise3(q * 6.0)) * land * (1.0 - ice) * (1.0 - cloud);
  col += vec3(1.0, 0.7, 0.35) * city * night * 0.9;
  return col;
}

// Atmosfera em volume: integra a densidade (que cai com a altura) ao longo do raio dentro de
// uma casca em volta do planeta. Dá a faixa azul fina por fora da borda e o laranja no terminador.
vec3 atmosphere(vec3 ro, vec3 rd, vec3 c, float R, vec3 lig, float tSurf, out float trans) {
  trans = 1.0;
  float Ra = R * 1.07;
  vec3 oc = ro - c;
  float b = dot(oc, rd);
  float h = b * b - dot(oc, oc) + Ra * Ra;
  if (h < 0.0) return vec3(0.0);
  float t0 = max(-b - sqrt(h), 0.0);
  float t1 = min(-b + sqrt(h), tSurf);
  if (t1 <= t0) return vec3(0.0);
  float ds = (t1 - t0) / 6.0;
  vec3 acc = vec3(0.0);
  float accM = 0.0;
  float od = 0.0;
  for (int i = 0; i < 6; i++) {
    vec3 p = oc + rd * (t0 + ds * (float(i) + 0.5));
    float r = length(p);
    float hgt = max(r - R, 0.0) / (Ra - R);
    float dens = exp(-hgt * 4.0);
    float sun = dot(p / r, lig);
    float lit = smoothstep(-0.25, 0.3, sun);
    vec3 tint = mix(vec3(1.0, 0.38, 0.12), vec3(0.3, 0.55, 1.0), smoothstep(-0.05, 0.35, sun));
    float ext = exp(-od * 0.6);
    acc += tint * lit * dens * ds * ext;
    accM += lit * dens * dens * ds * ext;
    od += dens * ds / R;
  }
  float mu = dot(rd, lig);
  float phaseR = 0.75 * (1.0 + mu * mu);
  // Mie (Henyey-Greenstein, g = 0.72): halo forte olhando na direção do sol.
  float g = 0.72;
  float phaseM = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) * 0.08;
  trans = exp(-od * 1.2);
  return (acc * phaseR * 3.2 + vec3(1.0, 0.9, 0.75) * accM * phaseM * 2.4) / R;
}

// Cor de algo incandescente pela temperatura (0 frio, 1 muito quente).
vec3 heatColor(float t) {
  vec3 c = mix(vec3(0.25, 0.02, 0.01), vec3(0.85, 0.18, 0.03), smoothstep(0.0, 0.35, t));
  c = mix(c, vec3(1.0, 0.55, 0.12), smoothstep(0.35, 0.7, t));
  return mix(c, vec3(1.0, 0.86, 0.6), smoothstep(0.7, 1.0, t));
}

// Choque: a crosta se parte em placas (Voronoi) que se afastam e deixam o magma à vista,
// mais quente perto do ponto de impacto, com uma onda correndo pela superfície.
vec3 impactSurface(vec3 col, vec3 hit, vec3 n, vec3 cp, float impact, float seed) {
  if (impact < 0.001) return col;
  float d = length(hit - cp);
  float front = impact * 4.2;
  float inside = 1.0 - smoothstep(front * 0.5, front, d);
  float heat = exp(-d * 0.7) * impact;
  float gap = 0.015 + 0.09 * heat + 0.03 * impact;
  vec3 wq = (vec3(noise3(n * 4.0 + seed), noise3(n * 4.0 + 7.0), noise3(n * 4.0 - 3.0)) - 0.5) * 0.6;
  float e1 = crack3(n * 3.0 + seed + wq) + (noise3(n * 20.0) - 0.5) * 0.04;
  float e2 = crack3(n * 7.5 - seed + wq * 2.0);
  float plates = smoothstep(gap, gap * 0.3, e1) + smoothstep(gap * 0.6, gap * 0.15, e2) * 0.6;
  float lip = smoothstep(gap * 2.5, gap, e1) * (1.0 - smoothstep(gap, gap * 0.3, e1));
  col *= 1.0 - inside * (0.6 + 0.3 * heat);
  col *= 1.0 - lip * inside * 0.5;
  float temp = clamp(heat * 1.4, 0.0, 1.0);
  vec3 magma = mix(vec3(0.55, 0.06, 0.01), vec3(1.0, 0.45, 0.08), smoothstep(0.0, 0.6, temp));
  magma = mix(magma, vec3(1.0, 0.82, 0.5), smoothstep(0.7, 1.0, temp));
  col += magma * plates * inside * inside * (0.6 + heat * 2.4);
  col += heatColor(0.6 + 0.4 * fbm3(hit * 2.0 + impact)) * heat * heat * (0.5 + 0.7 * fbm3(hit * 4.0 - impact * 2.0));
  float wave = exp(-pow((d - front) * 3.5, 2.0)) * impact * (1.0 - impact);
  col += vec3(1.0, 0.7, 0.4) * wave * 0.7;
  return col;
}

// Mapa-múndi na esfera (equirretangular): R = terra, G = Brasil, B = plataforma.
const vec3 NBRAZIL = vec3(0.6063, -0.1736, -0.7760);
vec3 worldMap(vec3 n) {
  vec2 uv = vec2(atan(n.z, n.x) * 0.1591549 + 0.5, acos(clamp(n.y, -1.0, 1.0)) * 0.3183099);
  return texture2D(uLand, uv).rgb;
}

// Duas fendas grandes, como na foto: uma faixa longa na diagonal perto do equador e outra
// mais baixa, curva. Bordas sinuosas por ruído; o fundo é fundo, com as paredes à vista.
float belicoCanyon(vec3 n) {
  vec3 q = n * BQ;
  float wob = (noise3(q * 2.2) - 0.5) * 0.12 + (noise3(q * 7.0) - 0.5) * 0.035;
  // A rachadura principal atravessa o Brasil de noroeste a sudeste e morre no oceano.
  vec3 a1 = normalize(vec3(0.542, 0.8176, 0.1944));
  float d1 = abs(dot(n, a1) + wob * 0.6);
  float w1 = 0.085 + 0.035 * noise3(q * 1.7 + 2.0);
  float m1 = smoothstep(0.15, 0.45, dot(n, NBRAZIL));
  // Ramos menores saindo da principal, ainda dentro do continente.
  vec3 a2 = normalize(vec3(-0.3, 0.55, -0.78));
  float d2 = abs(dot(n, a2) + wob);
  float m2 = smoothstep(0.78, 0.9, dot(n, NBRAZIL)) * 0.8;
  // A segunda fenda larga da foto, do outro lado do planeta.
  vec3 a3 = normalize(vec3(-0.25, 0.95, -0.2));
  float d3 = abs(dot(n, a3) + 0.3 + wob * 1.3);
  float w3 = 0.075 + 0.035 * noise3(q * 1.9 - 4.0);
  float m3 = smoothstep(0.35, 0.5, noise3(q * 0.8 - 7.0)) * (1.0 - smoothstep(0.2, 0.5, dot(n, NBRAZIL)));
  return max(max(smoothstep(w1, w1 * 0.3, d1) * m1, smoothstep(0.03, 0.01, d2) * m2), smoothstep(w3, w3 * 0.35, d3) * m3);
}

// Mundo bélico com geometria de verdade (campo de altura em volta de uma esfera):
// placas de crosta com espessura, fendas fundas e ouro em fragmentos lá dentro.
float belicoCut(vec3 n) {
  vec3 q = n * BQ;
  // Poucas fendas grandes e fundas (onde fica o ouro).
  float big = abs(fbm3(q * 0.7) - 0.5);
  float w = 0.03 + 0.035 * noise3(q * 1.6 + 5.0) + 0.01 * noise3(q * 13.0);
  vec3 wm = worldMap(n);
  float land = smoothstep(0.38, 0.62, wm.r);
  float deep = smoothstep(w, w * 0.3, big) * 0.75;
  float canyon = belicoCanyon(n);
  deep = max(deep, canyon * 1.3);
  // Fragmentos de ouro com geometria no fundo das fendas: células domadas que sobem do fundo.
  float nug = crack3(q * 5.0 + 2.0);
  deep -= deep * smoothstep(0.0, 0.35, nug) * 0.32;
  // Placas: cada uma numa altura, separadas por sulcos em V (dão espessura às bordas).
  vec2 pc = crackId3(q * 1.25 + (noise3(q * 4.0) - 0.5) * 0.3);
  float groove = smoothstep(0.032, 0.0, pc.x);
  float plate = pc.y * 0.05 * smoothstep(0.0, 0.04, pc.x);
  // Lascas: buracos rasos e bordas quebradas, mais fortes perto dos sulcos.
  float pit = smoothstep(0.78, 0.97, noise3(q * 11.0)) * 0.006;
  float rim = smoothstep(0.0, 0.5, canyon) * (1.0 - smoothstep(0.6, 1.0, canyon));
  float chips = (abs(noise3(q * 5.0) - 0.5) * 0.022 + noise3(q * 19.0) * 0.006) * (1.0 + groove * 3.0 + rim * 5.0);
  // Oceanos rebaixados e lisos; a plataforma continental sobe devagar até a costa.
  // O mapa entra só como relevo: as terras ficam um degrau acima, o resto é o mesmo mundo bélico.
  float ocean = (1.0 - land) * (0.1 + 0.06 * (1.0 - wm.b));
  return max(deep, groove * 0.36 + plate) + chips + pit + ocean;
}

float belicoDeep(vec3 n) {
  vec3 q = n * BQ;
  float big = abs(fbm3(q * 0.7) - 0.5);
  float w = 0.03 + 0.035 * noise3(q * 1.6 + 5.0) + 0.01 * noise3(q * 13.0);
  float land = smoothstep(0.38, 0.62, worldMap(n).r);
  return max(smoothstep(w, w * 0.3, big) * 0.75, belicoCanyon(n)) + (1.0 - land) * 0.1;
}

// O relevo do bélico e do chão é pré-calculado uma vez numa textura (16 bits em dois canais);
// o ray marching só lê a textura, em vez de recalcular Voronoi e ruído a cada passo.
float unpack2(vec4 t) {
  return (t.r + t.g / 255.0) * 1.5;
}

vec2 sphereUV(vec3 n) {
  return vec2(atan(n.z, n.x) * 0.1591549 + 0.5, acos(clamp(n.y, -1.0, 1.0)) * 0.3183099);
}

float belicoCutFast(vec3 n) {
#if BAKE == 0
  return unpack2(texture2D(uBelicoTex, sphereUV(n)));
#else
  return belicoCut(n);
#endif
}

// Linhas finas do bélico guardadas como distância (interpolam bem na textura):
// x = sulco entre placas, y = fenda funda, z = fio de ouro, w = rachadura escura.
vec4 belicoDetailRaw(vec3 n) {
  vec3 q = n * BQ;
  float seam = crackId3(q * 1.25 + (noise3(q * 4.0) - 0.5) * 0.3).x;
  float hairD = crack3(q * 4.0 + 1.0 + (noise3(q * 8.0) - 0.5) * 0.4);
  float darkD = crack3(q * 7.0 + 4.0 + (noise3(q * 10.0) - 0.5) * 0.5);
  return vec4(seam, belicoDeep(n), hairD, darkD);
}

vec4 belicoDetail(vec3 n) {
#if BAKE == 0
  vec4 t = texture2D(uBelicoDetail, sphereUV(n));
  return vec4(t.x / 1.6, t.y, t.z / 1.6, t.w / 1.6);
#else
  return belicoDetailRaw(n);
#endif
}

float gFront = -2.0;
float belicoSdf(vec3 p, float Rb) {
  float r = length(p);
  // Durante a formação o relevo cresce a partir do Brasil; antes da frente, magma liso.
  float grow = smoothstep(gFront - 0.02, gFront + 0.3, dot(p / r, NBRAZIL));
  return r - (Rb - belicoCutFast(p / r) * Rb * 0.21 * mix(0.12, 1.0, grow));
}

// Sombra do próprio relevo: anda do ponto em direção à luz e vê o quanto raspa no terreno.
float belicoShadow(vec3 p, vec3 l, float Rb) {
  float res = 1.0;
#if SHADOW_STEPS > 0
  float t = 0.012 * Rb;
  for (int i = 0; i < SHADOW_STEPS; i++) {
    float d = belicoSdf(p + l * t, Rb);
    res = min(res, 10.0 * d / t);
    t += clamp(d, 0.008 * Rb, 0.06 * Rb);
    if (res < 0.02 || t > 0.5 * Rb) break;
  }
#endif
  return clamp(res, 0.0, 1.0);
}

vec3 belicoShade(vec3 p, vec3 rd, float Rb, float heat, mat2 spinB) {
  vec3 n0 = normalize(p);
  float cut = belicoCutFast(n0);
  vec2 ee = vec2(0.012, -0.012) * Rb * 0.5;
  vec3 nrm = normalize(ee.xyy * belicoSdf(p + ee.xyy, Rb) + ee.yyx * belicoSdf(p + ee.yyx, Rb) +
                       ee.yxy * belicoSdf(p + ee.yxy, Rb) + ee.xxx * belicoSdf(p + ee.xxx, Rb));
  // Oclusão de ambiente: amostra o campo ao longo da normal.
  float ao = 0.0;
  float sc = 1.0;
  for (int i = 1; i <= 4; i++) {
    float hgt = 0.025 * float(i) * Rb;
    ao += (hgt - belicoSdf(p + nrm * hgt, Rb)) * sc;
    sc *= 0.6;
  }
  ao = clamp(1.0 - ao * 4.0 / Rb, 0.0, 1.0);
  ao *= 1.0 - smoothstep(0.35, 1.0, cut) * 0.55;

  // Luzes fixas no mundo; o planeta gira por baixo delas (tudo aqui está no referencial dele).
  // Luz de estúdio suave, de frente e de cima, como na foto.
  vec3 key = normalize(vec3(0.62, 0.62, -0.48));
  vec3 fill = normalize(vec3(0.5, -0.3, 0.4));
  vec3 rimL = normalize(vec3(-0.6, 0.35, 0.75));
  vec3 sideL = normalize(vec3(0.8, 0.25, -0.4));
  key.xz = spinB * key.xz;
  fill.xz = spinB * fill.xz;
  rimL.xz = spinB * rimL.xz;
  sideL.xz = spinB * sideL.xz;
  vec3 q = n0 * BQ;
  // Lado do dia e lado da noite: o terminador dá leitura de planeta.
  float day = smoothstep(-0.55, 0.2, dot(n0, key));
  // Textura de pedra áspera só na luz (normal com microrrelevo).
  float shadow = belicoShadow(p + nrm * 0.004 * Rb, key, Rb);
  nrm = normalize(nrm + (vec3(noise3(q * 20.0), noise3(q * 20.0 + 4.0), noise3(q * 20.0 + 8.0)) - 0.5) * 0.012);
  float ndv = max(dot(nrm, -rd), 0.0);

  // Fundo das fendas: ouro em fragmentos facetados, com brilho próprio.
  vec4 det = belicoDetail(n0);
  float seamGold = smoothstep(0.03 + 0.02 * noise3(q * 9.0), 0.004, det.x);
  float deepM = det.y;
  vec3 wmS = worldMap(n0);
  float landS = smoothstep(0.38, 0.62, wmS.r);
  float goldness = max(smoothstep(0.45, 0.8, deepM) * smoothstep(0.25, 0.5, cut), seamGold);
  vec3 cellId = floor(q * 9.0 + (noise3(q * 7.0) - 0.5) * 1.0);
  float facet = hash(cellId);
  vec3 fn = normalize(nrm + (vec3(hash(cellId + 1.3), hash(cellId + 2.7), hash(cellId + 4.1)) - 0.5) * 0.28);
  float gspec = pow(max(dot(reflect(-key, fn), -rd), 0.0), 60.0);
  // Reflexo de estúdio: uma caixa de luz grande em cima e um rebatedor suave de lado.
  vec3 refl = reflect(rd, fn);
  float env = (smoothstep(0.15, 0.85, refl.y) * 1.6 + smoothstep(0.4, 0.95, dot(refl, sideL)) * 0.7) * mix(0.18, 1.0, day) + 0.05;
  vec3 gold = mix(vec3(0.5, 0.3, 0.06), vec3(0.95, 0.7, 0.26), facet);
  vec3 goldCol = gold * (0.12 + max(dot(fn, key), 0.0) * 0.45) + gold * env * 0.8 + vec3(1.0, 0.9, 0.65) * gspec * 2.6;
  goldCol += gold * (0.08 + heat * 0.9) * 0.6;
  // No lado da noite o ouro das fendas ainda brilha de leve, como luzes de cidade.
  goldCol += vec3(1.0, 0.68, 0.28) * (1.0 - day) * 0.22;

  // Pedra: branca, com manchas leves, luz de estúdio suave e borda acesa por trás.
  float vein = smoothstep(0.025, 0.0, abs(fbm3(q * 1.8 + vec3(fbm3(q * 1.2), 0.0, 0.0)) - 0.5));
  vec3 stone = vec3(0.98, 0.975, 0.96) * (0.96 + 0.04 * noise3(q * 3.0)) * (1.0 - vein * 0.1);
  // Fora das terras, a mesma pedra só um tom mais baixa: o mapa se lê pelo relevo, não pela cor.
  stone *= mix(0.9, 1.0, landS);
  float dif = max(dot(nrm, key), 0.0);
  float wrap = dot(nrm, key) * 0.5 + 0.5;
  vec3 stoneCol = stone * (dif * 1.0 * shadow + wrap * 0.5 * mix(0.65, 1.0, shadow) * day + max(dot(nrm, fill), 0.0) * 0.12 + 0.03 + 0.08 * day);
  stoneCol += vec3(1.0, 0.97, 0.92) * pow(max(dot(reflect(-key, nrm), -rd), 0.0), 20.0) * 0.12 * shadow;

  // Fios de ouro finos na superfície, como nas rachaduras pequenas da foto.
  float hair = smoothstep(0.011, 0.0, det.z) * smoothstep(0.12, 0.45, noise3(q * 2.0 + 9.0));
  stoneCol = mix(stoneCol, gold * (0.5 + dif * 0.9) + gspec * 0.6, hair * 0.85);
  float fineDark = smoothstep(0.006, 0.0, det.w) * smoothstep(0.25, 0.55, noise3(q * 3.0 - 2.0));
  stoneCol *= 1.0 - fineDark * 0.45;
  vec3 col = mix(stoneCol, goldCol, goldness) * mix(0.25, 1.0, ao);
  // O ouro lá dentro ilumina as paredes da fenda.
  col += vec3(1.0, 0.7, 0.3) * smoothstep(0.2, 0.6, cut) * (1.0 - goldness) * (0.12 + heat * 0.4);
  float rim = pow(1.0 - ndv, 3.0);
  col += vec3(1.0, 0.97, 0.92) * rim * (0.18 + 0.35 * max(dot(nrm, rimL), 0.0));
  return col;
}

// Marcha no campo de altura: entra pela casca externa e desce até a superfície.
bool belicoHit(vec3 ro, vec3 rd, vec3 c, float Rb, out vec3 hp) {
  vec3 oc = ro - c;
  float b = dot(oc, rd);
  float h = b * b - dot(oc, oc) + Rb * Rb;
  if (h < 0.0) return false;
  float t = -b - sqrt(h);
  float tEnd = -b + sqrt(h);
  float tPrevB = t;
  for (int i = 0; i < BELICO_STEPS; i++) {
    vec3 p = ro + rd * t - c;
    float d = belicoSdf(p, Rb);
    if (d < 0.0) {
      // Refina entre o passo anterior e este: tira as estrias de ângulo rasante.
      float lo = tPrevB;
      float hi = t;
      for (int j = 0; j < 6; j++) {
        float mt = 0.5 * (lo + hi);
        if (belicoSdf(ro + rd * mt - c, Rb) < 0.0) hi = mt; else lo = mt;
      }
      hp = ro + rd * (0.5 * (lo + hi)) - c;
      return true;
    }
    tPrevB = t;
    t += max(d * 0.5, 0.002 * Rb);
    if (t > tEnd) return false;
  }
  hp = ro + rd * t - c;
  return true;
}

// ---- A mão que segura o mundo bélico ----
// Coordenadas em raios do planeta, com o centro dele na origem: x para a direita da tela,
// y para cima, z para a câmera.
// Mão modelada (malha do WebXR Input Profiles, licença MIT), posada de palma para cima e
// convertida num campo de distância 3D guardado em fatias numa imagem (public/mao-sdf.png).
const vec3 HAND_MIN = vec3(-1.8261, -2.5457, -1.3209);
const vec3 HAND_MAX = vec3(2.4539, 0.2143, 2.0391);
const vec3 HAND_DIM = vec3(215.0, 139.0, 169.0);
const vec2 HAND_ATLAS = vec2(2795.0, 1807.0);
const float HAND_COLS = 13.0;
const float HAND_BAND = 0.300;
const vec3 ARM_A = vec3(-1.0829, -1.8941, 0.5139);
const vec3 ARM_D = vec3(-0.8840, -0.2809, 0.3737);
float hSeamAt(vec3 p, vec3 a, vec3 d) {
  vec3 pa = p - a;
  return length(pa) < 0.25 ? abs(dot(pa, d)) : 1.0;
}
// Juntas dos dedos e do polegar: anéis de ouro.
float handSeams(vec3 p) {
  float m = 1.0;
  m = min(m, hSeamAt(p, vec3(0.7310, -1.6559, 0.3336), vec3(0.9168, 0.3818, -0.1173)));
  m = min(m, hSeamAt(p, vec3(1.5624, -1.3096, 0.2272), vec3(0.7167, 0.6966, 0.0321)));
  m = min(m, hSeamAt(p, vec3(1.9108, -0.9710, 0.2429), vec3(0.6331, 0.7736, 0.0256)));
  m = min(m, hSeamAt(p, vec3(0.6200, -1.6000, -0.1000), vec3(0.8322, 0.4914, -0.2568)));
  m = min(m, hSeamAt(p, vec3(1.4004, -1.1392, -0.3408), vec3(0.6132, 0.7881, -0.0535)));
  m = min(m, hSeamAt(p, vec3(1.7383, -0.7050, -0.3703), vec3(0.5399, 0.8415, -0.0205)));
  m = min(m, hSeamAt(p, vec3(0.3426, -1.4243, -0.3553), vec3(0.6935, 0.5655, -0.4463)));
  m = min(m, hSeamAt(p, vec3(0.9372, -0.9394, -0.7379), vec3(0.4894, 0.8521, -0.1853)));
  m = min(m, hSeamAt(p, vec3(1.1973, -0.4865, -0.8364), vec3(0.3893, 0.9211, 0.0039)));
  m = min(m, hSeamAt(p, vec3(0.0061, -1.2097, -0.5332), vec3(0.5882, 0.6414, -0.4925)));
  m = min(m, hSeamAt(p, vec3(0.4129, -0.7661, -0.8738), vec3(0.3499, 0.8948, -0.2772)));
  m = min(m, hSeamAt(p, vec3(0.5550, -0.4026, -0.9864), vec3(0.3315, 0.9385, -0.0966)));
  m = min(m, hSeamAt(p, vec3(0.3585, -1.4512, 1.1531), vec3(0.8629, 0.2176, 0.4561)));
  m = min(m, hSeamAt(p, vec3(0.9417, -1.3041, 1.4614), vec3(0.7086, 0.3430, 0.6166)));
  return m;
}
float hNailAt(vec3 p, vec3 c, vec3 ax, vec3 dn) {
  vec3 l = p - c;
  float al = dot(l, ax);
  float sd = dot(l, dn);
  float lat = length(l - ax * al - dn * sd);
  return smoothstep(1.0, 0.75, length(vec2((al - 0.03) / 0.14, lat / 0.09))) * step(0.0, sd) * 0.85;
}
// Unhas: polidas, do lado de fora das pontas dos dedos.
float handNails(vec3 p) {
  float m = 0.0;
  m = max(m, hNailAt(p, vec3(2.0062, -0.8545, 0.2467), vec3(0.6331, 0.7736, 0.0256), vec3(0.7674, -0.6317, 0.1096)));
  m = max(m, hNailAt(p, vec3(1.8239, -0.5715, -0.3735), vec3(0.5399, 0.8415, -0.0205), vec3(0.8237, -0.5332, -0.1932)));
  m = max(m, hNailAt(p, vec3(1.2577, -0.3436, -0.8358), vec3(0.3893, 0.9211, 0.0039), vec3(0.7741, -0.3249, -0.5434)));
  m = max(m, hNailAt(p, vec3(0.6064, -0.2573, -1.0013), vec3(0.3315, 0.9385, -0.0966), vec3(0.4909, -0.2590, -0.8318)));
  m = max(m, hNailAt(p, vec3(1.0787, -1.2378, 1.5806), vec3(0.7086, 0.3430, 0.6166), vec3(0.0791, -0.9070, 0.4136)));
  return m;
}
float handTile(vec3 q, float zi) {
  float col = mod(zi, HAND_COLS);
  float row = floor(zi / HAND_COLS);
  vec2 px = clamp(q.xy * (HAND_DIM.xy - 1.0) + 0.5, vec2(0.5), HAND_DIM.xy - 0.5);
  return texture2D(uHand, (vec2(col, row) * HAND_DIM.xy + px) / HAND_ATLAS).r;
}
float hSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
// Caixa que envolve a mão e o antebraço (para a marcha só entrar onde precisa).
const vec3 HAND_BMIN = min(HAND_MIN, ARM_A + ARM_D * 3.0 - 0.6);
const vec3 HAND_BMAX = max(HAND_MAX, ARM_A + ARM_D * 3.0 + 0.6);
float handSdf(vec3 p) {
  vec3 q = (p - HAND_MIN) / (HAND_MAX - HAND_MIN);
  vec3 dq = max(max(-q, q - 1.0), 0.0) * (HAND_MAX - HAND_MIN);
  float outside = length(dq);
  float d;
  if (outside > 0.0) d = outside + HAND_BAND * 0.5;
  else {
    float z = q.z * (HAND_DIM.z - 1.0);
    float z0 = floor(z);
    float v = mix(handTile(q, z0), handTile(q, min(z0 + 1.0, HAND_DIM.z - 1.0)), z - z0);
    // Um pouco mais grossa que a malha original: mão de estátua colossal.
    d = (v - 0.5) * 2.0 * HAND_BAND - 0.035;
  }
  // O antebraço continua o punho para fora da tela.
  vec3 a = ARM_A;
  vec3 b = a + ARM_D * 3.0;
  vec3 pa = p - a;
  vec3 ba = b - a;
  float hh = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float arm = length(pa - ba * hh) - mix(0.5, 0.62, hh);
  return hSmin(d, arm, 0.3);
}

// Chão da primeira Terra modelado por código: campo de altura com ruído "ridged"
// (cristas de cordilheira), domínio distorcido para os vales não ficarem regulares,
// e a curvatura do planeta (o horizonte cai de verdade).
float terrainH(vec2 x) {
  vec2 wv = vec2(noise(x * 0.6 + 3.1), noise(x * 0.6 - 7.4)) - 0.5;
  x += wv * 1.6;
  float h = 0.0;
  float a = 0.55;
  float prev = 1.0;
  for (int i = 0; i < 6; i++) {
    float n = 1.0 - abs(noise(x) * 2.0 - 1.0);
    n = n * n;
    h += a * n * prev;
    prev = clamp(n * 1.6, 0.0, 1.0);
    x = rot(0.6) * x * 2.05 + 1.3;
    a *= 0.48;
  }
  // Planícies baixas entre as serras.
  return h * smoothstep(0.15, 0.55, noise(x * 0.07 + 2.0) * 0.6 + 0.35);
}

float terrainFast(vec2 x) {
#if BAKE == 0
  return unpack2(texture2D(uTerrainTex, x / 32.0 + 0.5));
#else
  return terrainH(x);
#endif
}

vec3 terrainView(vec3 ro, vec3 rd, vec3 c, float R, vec3 up, vec3 lig, vec3 skyCol, out float hitT) {
  vec3 tx = normalize(cross(up, vec3(0.0, 0.0, 1.0)));
  vec3 tz = cross(tx, up);
  float S = 9.0;
  float A = 0.06;
  hitT = -1.0;
  float t = 0.002;
  float tPrev = t;
  for (int i = 0; i < TERRAIN_STEPS; i++) {
    vec3 p = ro + rd * t - c;
    float hgt = length(p) - R;
    vec2 xz = vec2(dot(p, tx), dot(p, tz)) * S;
    float d = hgt - terrainFast(xz) * A;
    if (d < 0.0) { hitT = t; break; }
    tPrev = t;
    t += max(d * 0.4, 0.001 + t * 0.008);
    if (t > 1.6) break;
  }
  if (hitT < 0.0) return vec3(0.0);
  // Refina o ponto de contato entre o último passo fora e o primeiro dentro (sem degraus).
  float lo = tPrev;
  float hi = hitT;
  for (int i = 0; i < 6; i++) {
    float mt = 0.5 * (lo + hi);
    vec3 p = ro + rd * mt - c;
    vec2 xz = vec2(dot(p, tx), dot(p, tz)) * S;
    if (length(p) - R - terrainFast(xz) * A < 0.0) hi = mt; else lo = mt;
  }
  hitT = 0.5 * (lo + hi);
  vec3 p = ro + rd * hitT - c;
  vec2 xz = vec2(dot(p, tx), dot(p, tz)) * S;
  float e = 0.02;
  // Perto: normal pela função completa (detalhe fino). Longe: só pela textura (LOD).
  float h0;
  float hx;
  float hz;
  if (hitT < 0.35) {
    h0 = terrainH(xz);
    hx = terrainH(xz + vec2(e, 0.0));
    hz = terrainH(xz + vec2(0.0, e));
  } else {
    e = 0.06;
    h0 = terrainFast(xz);
    hx = terrainFast(xz + vec2(e, 0.0));
    hz = terrainFast(xz + vec2(0.0, e));
  }
  vec3 upL = normalize(p);
  vec3 n = normalize(upL - (tx * (hx - h0) + tz * (hz - h0)) / e * A * S);
  // Sombra: anda em direção ao sol e vê se o relevo tampa.
  float sh = 1.0;
  float ts = 0.004;
  for (int i = 0; i < TERRAIN_SHADOW; i++) {
    vec3 q = p + lig * ts;
    vec2 qx = vec2(dot(q, tx), dot(q, tz)) * S;
    float dd = length(q) - R - terrainFast(qx) * A;
    sh = min(sh, 14.0 * dd / ts);
    ts += max(dd, 0.006);
    if (sh < 0.02) break;
  }
  sh = clamp(sh, 0.0, 1.0);
  float slope = 1.0 - dot(n, upL);
  vec3 grass = mix(vec3(0.05, 0.08, 0.035), vec3(0.11, 0.12, 0.06), noise(xz * 3.0));
  vec3 rock = mix(vec3(0.16, 0.14, 0.12), vec3(0.3, 0.27, 0.24), noise(xz * 9.0));
  vec3 alb = mix(grass, rock, smoothstep(0.08, 0.3, slope + h0 * 0.25));
  alb = mix(alb, vec3(0.8, 0.83, 0.88), smoothstep(0.85, 1.0, h0 + (noise(xz * 6.0) - 0.5) * 0.15) * smoothstep(0.45, 0.2, slope));
  float dif = max(dot(n, lig), 0.0) * sh;
  float sky = 0.5 + 0.5 * dot(n, upL);
  vec3 col = alb * (dif * vec3(1.25, 1.05, 0.85) * 1.4 + sky * vec3(0.1, 0.16, 0.28));
  // Perspectiva aérea: longe, o chão some na cor do céu.
  float fog = 1.0 - exp(-hitT * 2.4);
  col = mix(col, skyCol, fog);
  return col;
}

// Rachaduras de lava que se espalham a partir do ponto de contato conforme a rolagem:
// poucas fendas grandes com ramos (como uma Terra se partindo), crosta em volta escurecendo
// e avermelhando, brilho que vaza da fenda.
vec3 lavaCracks(vec3 col, vec3 n, vec3 p, vec3 contact, float spread, float fiss, float seed, out float glow) {
  glow = 0.0;
  if (spread < 0.001 && fiss < 0.001) return col;
  // Primeiro: fissuras finas e escuras, quase invisíveis, só no lado voltado para a outra Terra.
  if (spread < 0.001) {
    vec3 qf = n * 1.7 + seed * 4.0;
    float frontF = 1.0 - smoothstep(fiss * 2.4, fiss * 4.0, length(p - contact));
    float bigF = abs(fbm3(qf * 0.9 + (vec3(noise3(qf * 1.3 + 2.0), noise3(qf * 1.3 - 5.0), noise3(qf * 1.3 + 9.0)) - 0.5) * 0.8) - 0.5);
    float lineF = smoothstep(0.006 * fiss + 0.001, 0.0, bigF) * frontF;
    return col * (1.0 - lineF * 0.65);
  }
  float reach = spread * 7.5;
  float dist = length(p - contact);
  float front = 1.0 - smoothstep(reach * 0.55, reach, dist);
  if (front < 0.001) return col;
  vec3 q = n * 1.7 + seed * 4.0;
  vec3 w = vec3(noise3(q * 1.3 + 2.0), noise3(q * 1.3 - 5.0), noise3(q * 1.3 + 9.0)) - 0.5;
  float big = abs(fbm3(q * 0.9 + w * 0.8) - 0.5);
  float branch = crack3(q * 2.6 + w * 1.4);
  float width = (0.018 + 0.045 * spread) * front;
  float main = smoothstep(width, width * 0.2, big);
  float side = smoothstep(width * 0.9, 0.0, branch) * smoothstep(0.55, 0.85, noise3(q * 2.0 + 7.0)) * front;
  float crack = max(main, side * 0.8);
  float halo = smoothstep(width * 9.0, 0.0, min(big, branch * 1.2)) * front;
  // Crosta em volta: escurece e avermelha com o calor.
  float hot = spread * front;
  col = mix(col, col * vec3(0.55, 0.28, 0.2), hot * 0.75);
  col += vec3(0.7, 0.12, 0.02) * halo * halo * hot * 1.1;
  float pulse = 0.8 + 0.2 * sin(uTime * 2.0 + dist * 3.0);
  col = mix(col, heatColor(0.55 + 0.3 * main) * 1.5 * pulse, crack);
  glow = max(crack, halo * 0.4) * hot;
  return col;
}

// Cidade procedural vista da rua, ao anoitecer: quarteirões numa grade (percorrida célula a
// célula, só o necessário), prédios com janelas acesas, ruas com postes e faróis, névoa
// entre os prédios. A luz azulada vem da outra Terra no céu.
float cityHeight(vec2 cell) {
  float h1 = hash2(cell + 3.7);
  float h = 0.35 + 1.1 * h1 * h1;
  if (hash2(cell + 11.3) > 0.9) h += 1.0 + 1.8 * hash2(cell + 5.1);
  // Mais alto ao longe (o centro da cidade), sem tampar o céu perto da câmera.
  return h * (1.0 + 0.05 * clamp(cell.y - 4.0, 0.0, 20.0));
}

bool cityStreet(vec2 cell) {
  // Praça aberta em volta da câmera, para ver o céu; em volta, quarteirões e avenidas.
  if (abs(cell.x) < 4.5 && cell.y > -4.5 && cell.y < 3.5) return true;
  return mod(cell.x, 4.0) < 0.5 || mod(cell.y, 6.0) < 0.5;
}

// Interseção de raio com caixa; devolve a entrada e a normal.
float boxHit(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, out vec3 n) {
  vec3 t0 = (bmin - ro) / rd;
  vec3 t1 = (bmax - ro) / rd;
  vec3 tn = min(t0, t1);
  vec3 tf = max(t0, t1);
  float tEnter = max(max(tn.x, tn.y), tn.z);
  float tExit = min(min(tf.x, tf.y), tf.z);
  n = tEnter == tn.x ? vec3(-sign(rd.x), 0.0, 0.0) : (tEnter == tn.y ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, -sign(rd.z)));
  return tExit > max(tEnter, 0.0) ? tEnter : 1e5;
}

vec3 cityView(vec3 rdW, vec3 up, vec3 toward, vec3 lightDir, vec3 skyCol, float camH, out float hitT) {
  vec3 fz = normalize(toward - up * dot(toward, up));
  vec3 fx = cross(up, fz);
  vec3 rd = vec3(dot(rdW, fx), dot(rdW, up), dot(rdW, fz));
  vec3 ld = normalize(vec3(dot(lightDir, fx), dot(lightDir, up), dot(lightDir, fz)));
  vec3 ro = vec3(0.5, camH, 0.2);
  hitT = -1.0;
  vec2 cell = floor(ro.xz);
  vec2 sgn = vec2(rd.x >= 0.0 ? 1.0 : -1.0, rd.z >= 0.0 ? 1.0 : -1.0);
  vec2 inv = 1.0 / max(abs(rd.xz), vec2(1e-4));
  vec2 tMax = ((cell + max(sgn, 0.0)) - ro.xz) * sgn * inv;
  float tHit = 1e5;
  vec3 nHit = vec3(0.0);
  vec2 cHit = vec2(0.0);
  float hHit = 0.0;
  vec3 bMinHit = vec3(0.0);
  vec3 bMaxHit = vec3(1.0);
  for (int i = 0; i < CITY_STEPS; i++) {
    if (!cityStreet(cell)) {
      float h = cityHeight(cell);
      // Cada lote tem largura própria; prédios altos têm um recuo (corpo mais fino em cima)
      // e as torres mais altas ganham uma antena.
      vec2 hz = vec2(hash2(cell + 21.0), hash2(cell + 37.0));
      vec2 ins = 0.06 + 0.16 * hz;
      vec3 bmin = vec3(cell.x + ins.x, 0.0, cell.y + ins.y);
      vec3 bmax = vec3(cell.x + 1.0 - ins.y, h, cell.y + 1.0 - ins.x);
      float split = h > 1.3 ? h * (0.55 + 0.2 * hz.x) : h;
      vec3 n1;
      vec3 n2;
      vec3 n3;
      float tA = boxHit(ro, rd, bmin, vec3(bmax.x, split, bmax.z), n1);
      float tB = 1e5;
      float tC = 1e5;
      vec3 umin = bmin + vec3(0.14, 0.0, 0.14);
      vec3 umax = bmax - vec3(0.14, 0.0, 0.14);
      if (split < h) tB = boxHit(ro, rd, vec3(umin.x, split, umin.z), umax, n2);
      vec3 mc = vec3(0.5 * (bmin.x + bmax.x), h, 0.5 * (bmin.z + bmax.z));
      if (h > 3.2) tC = boxHit(ro, rd, mc - vec3(0.018, 0.0, 0.018), mc + vec3(0.018, 0.5 + 0.4 * hz.y, 0.018), n3);
      float tm = min(tA, min(tB, tC));
      if (tm < 1e4) {
        tHit = tm;
        nHit = tm == tA ? n1 : (tm == tB ? n2 : n3);
        bMinHit = tm == tA ? bmin : umin;
        bMaxHit = tm == tA ? vec3(bmax.x, split, bmax.z) : umax;
        if (tm == tC) bMaxHit = mc + vec3(0.018, 0.5 + 0.4 * hz.y, 0.018);
        cHit = cell;
        hHit = h;
        if (tm == tC) hHit = -1.0;
        break;
      }
    }
    float tNext = min(tMax.x, tMax.y);
    // Já passou por cima de tudo subindo: céu.
    if (ro.y + rd.y * tNext > 14.0 && rd.y >= 0.0) break;
    if (tNext > 70.0) break;
    if (tMax.x < tMax.y) { tMax.x += inv.x; cell.x += sgn.x; } else { tMax.y += inv.y; cell.y += sgn.y; }
  }
  // Morros no horizonte, atrás da cidade, com luzes de bairros espalhadas pelas encostas.
  float az = atan(rd.x, rd.z);
  float hillH = 0.02 + 0.045 * noise(vec2(az * 3.0, 1.7)) + 0.02 * noise(vec2(az * 7.0, 5.3)) + 0.008 * noise(vec2(az * 22.0, 3.1));
  float hillT = 1e5;
  if (rd.y < hillH && rd.y > -0.02) hillT = 60.0;
  // Chão da rua.
  float tg = rd.y < 0.0 ? -ro.y / rd.y : 1e5;
  vec3 col;
  float t;
  if (tg < tHit && tg < hillT) {
    t = tg;
    vec3 p = ro + rd * t;
    // Asfalto molhado, postes em fila e faróis andando pelas avenidas.
    vec2 g = p.xz;
    float onAveX = 1.0 - smoothstep(0.0, 0.08, abs(fract(g.x / 4.0 + 0.5) - 0.5) * 4.0 - 0.32);
    float onAveZ = 1.0 - smoothstep(0.0, 0.08, abs(fract(g.y / 6.0 + 0.5) - 0.5) * 6.0 - 0.32);
    col = vec3(0.016, 0.018, 0.026);
    float lampZ = smoothstep(0.08, 0.0, abs(fract(g.y * 1.5) - 0.5) - 0.38) * onAveX;
    float lampX = smoothstep(0.08, 0.0, abs(fract(g.x * 1.5) - 0.5) - 0.38) * onAveZ;
    col += vec3(1.0, 0.62, 0.28) * (lampZ + lampX) * 0.55;
    float lane = fract(g.x / 4.0 + 0.5) - 0.5;
    float carsA = step(0.82, fract(g.y * 0.9 - uTime * 0.7 + floor(g.x / 4.0) * 0.37)) * smoothstep(0.03, 0.0, abs(lane - 0.03));
    float carsB = step(0.82, fract(g.y * 0.9 + uTime * 0.55 + floor(g.x / 4.0) * 0.71)) * smoothstep(0.03, 0.0, abs(lane + 0.03));
    col += (vec3(1.0, 0.92, 0.8) * carsA * 1.6 + vec3(1.0, 0.15, 0.08) * carsB * 1.2) * onAveX;
    // Sombra suave dos prédios na rua: a luz da Terra no céu, bloqueada por quem está no caminho.
    float shG = 0.0;
    for (int j = 1; j <= 3; j++) {
      vec3 ps = p + ld * (0.3 * float(j) * float(j));
      vec2 cs = floor(ps.xz);
      if (!cityStreet(cs) && ps.y < cityHeight(cs)) shG += 1.0;
    }
    col += vec3(0.1, 0.16, 0.36) * (1.0 - shG / 3.0) * 0.4 * max(ld.y, 0.2);
    // Reflexo do céu azul no asfalto molhado.
    col += skyCol * 0.18 * pow(1.0 - abs(rd.y), 6.0);
  } else if (tHit < 1e4 && tHit < hillT) {
    t = tHit;
    vec3 p = ro + rd * t;
    vec3 n = nHit;
    float bh = hash2(cHit + 2.0);
    vec3 base = mix(vec3(0.05, 0.058, 0.08), vec3(0.12, 0.115, 0.12), bh);
    // Luz azul da Terra no céu, mais forte nas arestas (contorno).
    float earth = max(dot(n, ld), 0.0);
    // Sombra de um prédio no outro (duas sondas na direção da Terra, borda macia).
    float shF = 0.0;
    for (int j = 1; j <= 2; j++) {
      vec3 ps = p + n * 0.02 + ld * (0.45 * float(j));
      vec2 cs = floor(ps.xz);
      if (cs != cHit && !cityStreet(cs) && ps.y < cityHeight(cs)) shF += 0.5;
    }
    earth *= 1.0 - shF * 0.8;
    float u = abs(n.x) > 0.5 ? p.z : p.x;
    float u0 = abs(n.x) > 0.5 ? bMinHit.z : bMinHit.x;
    float u1 = abs(n.x) > 0.5 ? bMaxHit.z : bMaxHit.x;
    float edgeD = min(u - u0, u1 - u);
    float topD = bMaxHit.y - p.y;
    float rimE = smoothstep(0.035, 0.0, min(edgeD, topD)) * (n.y < 0.5 ? 1.0 : 0.0);
    col = base * (0.45 + 0.55 * max(n.y, 0.0)) + vec3(0.3, 0.45, 0.9) * (earth * 0.32 + rimE * (0.25 + earth * 0.6));
    if (hHit < 0.0) {
      // Antena: fina, com luz vermelha piscando na ponta.
      col = vec3(0.06, 0.065, 0.08) + vec3(1.0, 0.1, 0.05) * smoothstep(0.06, 0.0, bMaxHit.y - p.y) * step(0.5, fract(uTime * 0.8 + bh)) * 2.0;
    } else if (n.y < 0.5) {
      // Fachada: tipo de janela por prédio (grade ou faixas), andares, janelas apagadas,
      // luz quente ou fria, e um interior com fundo mais escuro.
      float kind = step(0.6, hash2(cHit + 9.0));
      float floors = mix(18.0, 22.0, bh);
      vec2 wv = vec2(u * mix(14.0, 4.0, kind), p.y * floors);
      vec2 wid = floor(wv);
      vec2 wf = fract(wv);
      float win = smoothstep(0.1, 0.18, wf.x) * smoothstep(0.9, 0.82, wf.x) * smoothstep(0.2, 0.28, wf.y) * smoothstep(0.86, 0.78, wf.y);
      win = mix(win, smoothstep(0.2, 0.3, wf.y) * smoothstep(0.86, 0.76, wf.y), kind);
      float occ = 0.35 + 0.45 * hash2(cHit + 5.5);
      float on = step(1.0 - occ, hash2(wid + cHit * 13.7));
      float floorOn = step(0.15, hash2(vec2(wid.y, cHit.x * 3.1 + cHit.y)));
      float hv = hash2(wid * 1.3 + cHit);
      vec3 wc = hv > 0.78 ? vec3(0.7, 0.85, 1.0) : (hv > 0.65 ? vec3(1.0, 0.85, 0.6) : vec3(1.0, 0.66, 0.34));
      float interior = 0.55 + 0.45 * smoothstep(0.2, 0.8, wf.y) * (0.7 + 0.3 * hash2(wid + 7.0));
      float far = smoothstep(4.0, 16.0, t);
      float lit = mix(win * on * floorOn * interior, 0.25 * occ, far);
      col += wc * lit * 0.95 * smoothstep(bMaxHit.y, bMaxHit.y - 0.1, p.y);
      // Vidro: reflexo do céu e da Terra.
      col += skyCol * (0.12 + 0.35 * pow(1.0 - abs(dot(rd, n)), 3.0)) * (1.0 - win * on * 0.6);
    } else {
      // Teto com equipamento escuro e luz vermelha nas torres altas.
      vec2 c = p.xz - 0.5 * (bMinHit.xz + bMaxHit.xz);
      float beacon = smoothstep(0.06, 0.0, length(c)) * step(4.0, hHit) * (0.5 + 0.5 * sin(uTime * 3.0 + cHit.x));
      col += vec3(1.0, 0.1, 0.05) * beacon * 2.0;
    }
  } else if (hillT < 1e4) {
    t = hillT;
    // Encosta escura e azulada, com bairros acesos.
    vec2 hp = vec2(az * 40.0, rd.y * 160.0);
    float spots = step(0.86, hash2(floor(hp))) * smoothstep(hillH, hillH - 0.012, rd.y);
    col = vec3(0.025, 0.035, 0.06) + vec3(1.0, 0.7, 0.4) * spots * 0.5 * smoothstep(0.3, 0.8, noise(vec2(az * 6.0, 2.0)));
    col += skyCol * 0.25 * smoothstep(hillH - 0.03, hillH, rd.y);
  } else {
    return vec3(0.0);
  }
  hitT = t;
#if FOG_STEPS > 0
  // Névoa em volume com raios de luz: a luz da Terra passa entre os prédios e acende a
  // névoa só onde nenhum prédio fica entre o ponto e ela.
  float tv = min(t, 26.0);
  float stp = tv / float(FOG_STEPS);
  float jit = hash2(gl_FragCoord.xy + fract(uTime) * 17.0);
  float shafts = 0.0;
  for (int i = 0; i < FOG_STEPS; i++) {
    vec3 pv = ro + rd * stp * (float(i) + jit);
    float lit = 1.0;
    for (int j = 1; j <= 2; j++) {
      vec3 pl = pv + ld * (0.55 * float(j) * float(j));
      vec2 cl = floor(pl.xz);
      if (!cityStreet(cl) && pl.y < cityHeight(cl)) lit = 0.0;
    }
    shafts += lit * exp(-pv.y * 0.7) * stp;
  }
  float phS = 0.6 + 1.4 * pow(max(dot(rd, ld), 0.0), 4.0);
  col += vec3(0.22, 0.34, 0.7) * shafts * 0.03 * phS;
#endif
  // Névoa em camadas: perto nítido, longe azulado e esmaecido; quente perto do chão.
  vec3 haze = mix(vec3(0.32, 0.22, 0.17) * 0.4, skyCol * 0.9, smoothstep(0.0, 0.22, rd.y + 0.02));
  float fog = 1.0 - exp(-max(t - 1.5, 0.0) * 0.05);
  fog *= mix(1.0, 0.55, smoothstep(0.5, 3.0, (ro + rd * t).y));
  col = mix(col, haze, clamp(fog, 0.0, 0.9));
  return col;
}

// Pessoa em silhueta (pés na origem, altura ~0,16): cabeça, tronco, pernas e braços em
// três poses: apontando para o céu, mãos na cabeça ou braços caídos.
float seg2(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float personSdf(vec2 p, float pose, float t) {
  float w = 0.8 + 0.4 * fract(pose * 7.3);
  // Cabeça, pescoço, ombros, tronco afinando na cintura, casaco abrindo e pernas.
  float d = length((p - vec2(0.0, 0.153)) * vec2(1.0, 0.9)) - 0.0125;
  d = min(d, seg2(p, vec2(0.0, 0.14), vec2(0.0, 0.132)) - 0.006);
  d = min(d, seg2(p, vec2(-0.016 * w, 0.128), vec2(0.016 * w, 0.128)) - 0.007);
  d = min(d, seg2(p, vec2(0.0, 0.124), vec2(0.0, 0.085)) - 0.014 * w);
  float coat = seg2(p, vec2(0.0, 0.09), vec2(0.0, 0.055)) - (0.012 + 0.006 * smoothstep(0.09, 0.055, p.y)) * w;
  d = min(d, coat);
  d = min(d, seg2(p, vec2(-0.006, 0.06), vec2(-0.009, 0.0)) - 0.0062);
  d = min(d, seg2(p, vec2(0.006, 0.06), vec2(0.01, 0.0)) - 0.0062);
  vec2 shL = vec2(-0.017 * w, 0.126);
  vec2 shR = vec2(0.017 * w, 0.126);
  vec2 elL;
  vec2 elR;
  vec2 hL;
  vec2 hR;
  if (pose < 0.35) {
    // Apontando para a outra Terra; a outra mão na boca.
    elR = shR + vec2(0.016, 0.022);
    hR = elR + vec2(0.016, 0.026 + 0.003 * sin(t * 2.0));
    elL = shL + vec2(0.002, -0.03);
    hL = vec2(-0.003, 0.147);
  } else if (pose < 0.7) {
    // Mãos na cabeça.
    elL = shL + vec2(-0.016, 0.022);
    elR = shR + vec2(0.016, 0.022);
    hL = vec2(-0.008, 0.162);
    hR = vec2(0.008, 0.162);
  } else {
    // Parado, olhando, braços caídos.
    elL = shL + vec2(-0.004, -0.032);
    elR = shR + vec2(0.004, -0.032);
    hL = elL + vec2(0.002, -0.03);
    hR = elR + vec2(-0.002, -0.03);
  }
  d = min(d, seg2(p, shL, elL) - 0.0055);
  d = min(d, seg2(p, elL, hL) - 0.0045);
  d = min(d, seg2(p, shR, elR) - 0.0055);
  d = min(d, seg2(p, elR, hR) - 0.0045);
  return d;
}

// Duas esferas que se fundem (união suave): o raio de suavização cresce até virar uma só.
float fuseSdf(vec3 p, vec3 cA, vec3 cB, float R, float kb) {
  float a = length(p - cA) - R;
  float b = length(p - cB) - R;
  float h = clamp(0.5 + 0.5 * (b - a) / kb, 0.0, 1.0);
  return mix(b, a, h) - kb * h * (1.0 - h);
}

vec3 sceneCollision(vec2 uv, float k) {
  bool wide = uRes.x > uRes.y * 1.1;
  float R = 2.6;
  // Linha do tempo (k, de 0 a 1 nesta cena):
  //  0.00–0.30 do chão, a outra Terra cresce no céu e já começa a rachar em vermelho;
  //  0.18–0.34 a câmera sai para o espaço;
  //  0.36      contato; daí até 0.66 uma Terra entra dentro da outra, com cinturão de fogo;
  //  0.45–0.66 as duas viram uma bola de magma;
  //  0.64–0.80 o magma esfria: a crosta vira pedra branca e as fendas viram ouro;
  //  0.81–0.86 tudo apaga para o fechamento.
  float pull = smoothstep(0.18, 0.34, k);
  float contactT = smoothstep(0.34, 0.37, k);
  float mergeT = smoothstep(0.36, 0.66, k);
  float spread = 0.0;
  float melt = smoothstep(0.45, 0.66, k);
  float form = smoothstep(0.62, 0.7, k);
  float cool = smoothstep(0.64, 0.8, k);
  float fireT = smoothstep(0.35, 0.42, k) * (1.0 - smoothstep(0.62, 0.74, k));
  float fade = 0.0;

  vec3 dirAB = normalize(vec3(0.0, 0.34, 1.0));
  // A outra Terra cresce devagar e no fim avança de uma vez; depois do contato, afunda na primeira.
  float rush = smoothstep(0.24, 0.36, k);
  float D = mix(10.5, 7.0, smoothstep(0.0, 0.26, k));
  D = mix(D, 2.0 * R, rush * rush * rush);
  // A força de maré rasga a crosta: as rachaduras só crescem quando as duas se aproximam.
  // Até quase se tocarem: só fissuras finas e escuras. A lava acesa vem nos últimos instantes.
  float gap = D - 2.0 * R;
  float fiss = smoothstep(1.4, 0.25, gap);
  float pre = smoothstep(0.55, 0.0, gap);
  spread = max(pre * pre * 0.6, smoothstep(0.36, 0.58, k));
  float sink = mergeT * mergeT * (3.0 - 2.0 * mergeT);
  D = mix(D, 0.0, sink);
  vec3 cA = vec3(0.0);
  vec3 cB = dirAB * D;
  vec3 mid = 0.5 * (cA + cB);
  vec3 side = normalize(cross(dirAB, vec3(0.0, 1.0, 0.0)));
  // Centro do contato e raio do anel onde as duas superfícies se cruzam.
  vec3 seamC = mid;
  float ringR = sqrt(max(R * R - D * D * 0.25, 0.0));

  // Câmera: no chão da primeira Terra, depois de lado, no espaço; no fim, perto como numa foto.
  // Câmera numa rua da primeira Terra, com a outra Terra a uns 40 graus acima do horizonte.
  vec3 n0 = normalize(dirAB * 0.7 + vec3(0.0, 0.7, 0.0));
  vec3 cam0 = n0 * R * 1.012;
  float close = smoothstep(0.68, 0.82, k);
  // Quando a mão chega, a câmera recua e desce o olhar para caber o planeta e a mão.
  float holdK = smoothstep(0.72, 0.86, k);
  vec3 cam1 = mid - side * (16.0 + 2.0 * contactT * (1.0 - mergeT) - 5.5 * close + 8.5 * holdK) + vec3(0.0, 1.2 - close * 0.8, 0.0);
  // Câmera em três tempos: na rua olhando a outra Terra; sobe por cima da cidade e sai da
  // primeira Terra (o horizonte dela embaixo, a outra Terra à frente, cada vez maior);
  // depois abre de lado para mostrar as duas se chocando.
  float rise = smoothstep(0.1, 0.25, k);
  rise = rise * rise * (3.0 - 2.0 * rise);
  float swing = smoothstep(0.24, 0.35, k);
  swing = swing * swing * (3.0 - 2.0 * swing);
  float e = swing;
  vec3 camMid = cA + normalize(n0 * 0.45 - side * 0.8 - dirAB * 0.25) * R * 1.3;
  vec3 ro = mix(mix(cam0, camMid, rise), cam1, swing) + vec3(uPointer * 0.2, 0.0) * max(e, rise * 0.5);
  vec3 towardB = normalize(cB - cam0);
  vec3 hz = normalize(towardB - n0 * dot(towardB, n0));
  vec3 look0 = cam0 + normalize(hz * 0.88 + n0 * 0.47) * 10.0;
  // Olhando a outra Terra com a borda da nossa embaixo do quadro.
  vec3 tgt = mix(mix(look0, mix(cB, cA, 0.3), rise), mid + vec3(0.0, R * 0.3 * holdK * (wide ? 1.0 : 0.0), 0.0), swing);
  vec3 fw = normalize(tgt - ro);
  vec3 upRef = normalize(mix(mix(n0, normalize(camMid - cA), rise), vec3(0.0, 1.0, 0.0), swing));
  vec3 rt = normalize(cross(upRef, fw));
  vec3 up = cross(fw, rt);
  float focal = mix(1.25, 1.7, e);
  // Zoom curto de impacto no contato.
  focal *= 1.0 + 0.09 * exp(-pow((k - 0.372) * 26.0, 2.0));

  if (!wide) uv = rot(-1.5708 * e) * uv;
  vec3 vm = mid - ro;
  vec2 pc = vec2(dot(vm, rt), dot(vm, up)) / dot(vm, fw) * focal;

  // Tranco no contato e tremor contínuo enquanto uma entra na outra.
  float shake = fireT;
  float jolt = 1.4 * exp(-pow((k - 0.365) * 40.0, 2.0)) + 0.5 * exp(-pow((k - 0.5) * 30.0, 2.0)) + 0.3 * exp(-pow((k - 0.7) * 30.0, 2.0));
  uv += (vec2(noise(vec2(uTime * 23.0 + k * 400.0, 1.0)), noise(vec2(1.0, uTime * 19.0 + k * 300.0))) - 0.5) * (0.012 * shake + 0.07 * jolt);
  // Onda de choque curta saindo do contato.
  float shockT = smoothstep(0.36, 0.5, k);
  vec2 dv0 = uv - pc;
  float dl0 = length(dv0) + 1e-4;
  float ringP = exp(-pow((dl0 - shockT * 2.2) * 9.0, 2.0)) * shockT * (1.0 - shockT);
  uv -= dv0 / dl0 * ringP * 0.06;

  vec3 rd = normalize(fw * focal + uv.x * rt + uv.y * up);
  // Sol de lado (vem da esquerda da câmera): relevo e nuvens ganham sombra e terminador.
  vec3 lig = normalize(vec3(0.42, 0.45, -0.79));
  // Do chão, o Sol bate de lado na outra Terra: metade acesa com relevo e sombra,
  // terminador nítido e luzes de cidade no lado da noite.
  vec3 ligG = normalize(cross(n0, towardB) * 0.7 - towardB * 0.6 + n0 * 0.55);
  lig = normalize(mix(ligG, lig, smoothstep(0.0, 0.6, e)));
  vec2 dv = uv - pc;
  float dc = length(dv);

  vec3 col = starField(rd);
  float skyAmt = 1.0 - smoothstep(0.3, 0.6, rise);
  float elevS = dot(rd, n0);
  col = mix(col, mix(vec3(0.13, 0.26, 0.52), vec3(0.02, 0.035, 0.085), smoothstep(-0.02, 0.5, elevS)) + col * 0.6, skyAmt);

  // ---- Terras (separadas, depois fundidas) ----
  float tSolid = 1e5;
  float planetOn = 1.0 - form;
  if (planetOn > 0.001) {
    vec3 hit;
    bool got = false;
    float tA = 1e5;
    float tB = 1e5;
    if (k < 0.355) {
      // Antes do contato: duas esferas, interseção exata (barato e sem erro rasante no chão).
      bool hA = sphereHit(ro, rd, cA, R, tA);
      bool hB = sphereHit(ro, rd, cB, R, tB);
      if (!hA) tA = 1e5;
      if (!hB) tB = 1e5;
      if (hA || hB) { tSolid = min(tA, tB); got = true; }
    } else {
      // Depois do contato: marcha na união suave das duas.
      float kb = mix(0.15, 2.2, melt);
      vec3 oc = ro - mid;
      float bb = dot(oc, rd);
      float Rbig = R + D * 0.5 + 0.2;
      float hh = bb * bb - dot(oc, oc) + Rbig * Rbig;
      if (hh > 0.0) {
        float t = max(-bb - sqrt(hh), 0.0);
        float tEnd = -bb + sqrt(hh);
        for (int i = 0; i < 48; i++) {
          float d = fuseSdf(ro + rd * t, cA, cB, R, kb);
          if (d < 0.002) { got = true; break; }
          t += d;
          if (t > tEnd) break;
        }
        if (got) tSolid = t;
      }
    }
    if (got) {
      hit = ro + rd * tSolid;
      float dA = length(hit - cA) - R;
      float dB = length(hit - cB) - R;
      vec3 nA = normalize(hit - cA);
      vec3 nB = normalize(hit - cB + 1e-4);
      // Quem domina este ponto (com mistura na emenda).
      float wB = smoothstep(-0.25, 0.25, dA - dB);
      vec3 surf;
      float glowA;
      // As rachaduras nascem no lado de cada Terra que olha para a outra.
      vec3 faceA = cA + dirAB * R;
      vec3 faceB = cB - dirAB * R;
      // Um só cálculo de superfície por pixel (o da Terra que domina o ponto); a emenda
      // entre as duas fica coberta pelo magma logo abaixo. Isso mantém o shader pequeno.
      bool onB = wB > 0.5;
      vec3 nS = onB ? nB : nA;
      float seedS = onB ? 1.7 : 0.0;
      surf = lavaCracks(earthWorld(nS, rd, lig, uTime, seedS), nS, hit, onB ? faceB : faceA, spread, fiss, seedS, glowA);
      // Emenda: onde uma Terra entra na outra, magma exposto e crosta revirada.
      float seam = exp(-abs(dA - dB) * mix(3.0, 1.2, melt)) * contactT;
      vec3 nf = normalize(hit - mid);
      float churn = fbm3(nf * 3.0 + vec3(0.0, uTime * 0.25, 0.0) + mergeT * 2.0);
      vec3 magma = heatColor(0.55 + 0.45 * churn) * (1.2 + churn);
      surf = mix(surf, magma, clamp(seam * (0.6 + churn * 0.6), 0.0, 1.0));
      // O fogo da emenda ilumina as duas Terras.
      float nearS = exp(-length(hit - seamC) / (0.5 + ringR * 0.45));
      surf += heatColor(0.82) * nearS * (0.25 + max(dot(nS, normalize(seamC - hit + 1e-4)), 0.0)) * fireT * 1.3;
      // Fundindo: tudo vira magma com placas de crosta escura boiando.
      vec3 pw = (vec3(noise3(nf * 3.0), noise3(nf * 3.0 + 4.0), noise3(nf * 3.0 + 8.0)) - 0.5) * 0.9;
      float plates = smoothstep(0.06 + 0.05 * noise3(nf * 9.0), 0.0, crack3(nf * 2.6 + pw + vec3(uTime * 0.05, 0.0, 0.0)));
      vec3 molten = mix(vec3(0.07, 0.03, 0.025) * (0.4 + max(dot(nf, lig), 0.0)), heatColor(0.6 + 0.4 * churn) * 1.4, max(plates, smoothstep(0.55, 0.8, churn)));
      surf = mix(surf, molten, melt);
      float rimF = pow(1.0 - max(dot(nf, -rd), 0.0), 3.0);
      surf += heatColor(0.6) * rimF * (spread * 0.25 + melt * 0.6);
      col = mix(col, surf, planetOn);
    }
    // Atmosfera em volume (na frente da superfície ou como halo no espaço), um cálculo por Terra.
    float atmoK = 1.0 - smoothstep(0.36, 0.5, k);
    if (atmoK > 0.01) {
      float trA;
      float trB;
      vec3 atA = atmosphere(ro, rd, cA, R, lig, tSolid, trA) * (1.0 - skyAmt * 0.85);
      vec3 atB = atmosphere(ro, rd, cB, R, lig, tSolid, trB);
      col = mix(col, col * trA * trB + atA + atB, atmoK);
    }
    // Vista do chão: horizonte, perspectiva aérea e a outra Terra atrás do nosso céu.
    col += vec3(0.3, 0.48, 0.85) * exp(-abs(elevS) * 14.0) * skyAmt * 0.35;
    col = mix(col, col * 0.75 + vec3(0.12, 0.25, 0.5) * 0.25, skyAmt * 0.3 * float(got));
  }

  // A cidade em volta da câmera enquanto estamos no chão.
  if (skyAmt > 0.01) {
    float tC;
    vec3 sky = mix(vec3(0.12, 0.22, 0.45), vec3(0.02, 0.03, 0.08), smoothstep(0.0, 0.6, elevS));
    vec3 city = cityView(rd, n0, towardB, normalize(cB - cam0), sky, 0.32 + 9.0 * smoothstep(0.0, 0.6, rise), tC);
    if (tC > 0.0) {
      // O céu avermelha com a outra Terra rachando lá em cima.
      city += vec3(0.25, 0.06, 0.02) * spread * 0.25;
      col = mix(col, city, skyAmt);
      tSolid = min(tSolid, 0.5);
    }
  }

  // ---- Enredo da chegada: pássaros, gente no terraço e a câmera furando as nuvens ----
  // Bando de pássaros em V cruzando o céu; quando a câmera sobe, eles passam por ela.
  float birdT = (1.0 - smoothstep(0.45, 0.8, rise)) * skyAmt;
  if (birdT > 0.01) {
    vec2 lead = vec2(1.15 - fract(k * 3.5 + uTime * 0.012) * 2.4, 0.2 - rise * 1.1);
    float bird = 0.0;
    for (int i = 0; i < 13; i++) {
      float fi = float(i);
      float side2 = fi < 6.5 ? -1.0 : 1.0;
      float rank = abs(fi - 6.0);
      vec2 c = lead + vec2(-rank * 0.045, side2 * rank * 0.022) + (vec2(hash2(vec2(fi, 31.0)), hash2(vec2(fi, 37.0))) - 0.5) * 0.02;
      float sz = (0.015 + 0.005 * hash2(vec2(fi, 41.0))) * (1.0 + rise * 2.5);
      vec2 q2 = (uv - c) / sz;
      if (abs(q2.x) > 1.6 || abs(q2.y) > 1.6) continue;
      float flap = sin(uTime * 9.0 + fi * 1.7) * 0.6;
      float db = min(seg2(q2, vec2(0.0), vec2(-1.0, flap)), seg2(q2, vec2(0.0), vec2(1.0, flap)));
      bird = max(bird, smoothstep(0.16, 0.06, db));
    }
    col = mix(col, vec3(0.012, 0.014, 0.022), bird * birdT);
  }
  // Gente num terraço em primeiro plano, recortada contra o céu aceso, com o contorno do
  // lado da Terra pegando a luz azul dela. Uma fileira mais ao fundo, menor e na névoa,
  // dá profundidade. Some quando a câmera sobe.
  float crowdT = (1.0 - smoothstep(0.15, 0.45, rise)) * skyAmt;
  if (crowdT > 0.01) {
    float ledgeY = -0.4 - rise * 1.3;
    if (uv.y < ledgeY + 0.36) {
      vec2 lgt = normalize(vec2(0.6, 0.8));
      // Fileira do fundo, num prédio vizinho mais baixo.
      float backY = ledgeY + 0.07;
      float silB = smoothstep(0.003, -0.001, uv.y - backY) * smoothstep(-0.9, -0.2, uv.x) * (1.0 - smoothstep(0.6, 0.95, uv.x));
      for (int i = 0; i < 5; i++) {
        float fi = float(i) + 10.0;
        float x0 = -0.45 + float(i) * 0.24 + (hash2(vec2(fi, 3.0)) - 0.5) * 0.1;
        float sc = 0.7 + 0.15 * hash2(vec2(fi, 7.0));
        vec2 pp = (uv - vec2(x0, backY)) / sc;
        if (abs(pp.x) > 0.06 || pp.y > 0.19) continue;
        silB = max(silB, smoothstep(0.0025, -0.001, personSdf(pp, hash2(vec2(fi, 11.0)), uTime + fi) * sc));
      }
      col = mix(col, mix(vec3(0.02, 0.03, 0.06), col, 0.45), silB * crowdT);
      // Fileira da frente.
      float sil = smoothstep(0.003, -0.001, uv.y - ledgeY);
      float rimA = 0.0;
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float x0 = -0.5 + fi * 0.27 + (hash2(vec2(fi, 3.0)) - 0.5) * 0.08;
        float sc = 1.35 + 0.45 * hash2(vec2(fi, 7.0));
        vec2 pp = (uv - vec2(x0, ledgeY)) / sc;
        if (abs(pp.x) > 0.07 || pp.y > 0.2) continue;
        pp.x += sin(uTime * 0.8 + fi) * 0.02 * pp.y;
        float pose = hash2(vec2(fi, 11.0));
        float dp = personSdf(pp, pose, uTime + fi) * sc;
        float a = smoothstep(0.0018, -0.0012, dp);
        // Contorno só do lado de onde vem a luz da Terra.
        float dl = personSdf(pp + lgt * 0.004, pose, uTime + fi) * sc;
        float rim = a * smoothstep(0.0, 0.003, dl);
        sil = max(sil, a);
        rimA = max(rimA, rim);
      }
      vec3 silCol = vec3(0.006, 0.008, 0.014) + vec3(0.35, 0.52, 1.0) * rimA * 0.75;
      col = mix(col, silCol, sil * crowdT);
    }
  }
  // A câmera atravessa uma camada de nuvens a caminho da estratosfera.
  float passC = smoothstep(0.3, 0.48, rise) * (1.0 - smoothstep(0.6, 0.8, rise));
  if (passC > 0.01) {
    vec2 cq = uv * vec2(1.4, 2.6) + vec2(uTime * 0.02, -rise * 8.0);
    float cd = noise(cq * 1.5) * 0.55 + noise(cq * 3.1 + 7.0) * 0.3 + noise(cq * 7.0 + 3.0) * 0.15;
    float dens = smoothstep(0.32, 0.72, cd) * passC;
    vec3 cc = mix(vec3(0.42, 0.5, 0.7), vec3(0.95, 0.96, 1.0), smoothstep(-0.4, 0.5, uv.y));
    col = mix(col, cc * (0.55 + 0.45 * cd), dens * 0.9);
    gCoc = max(gCoc, dens * 0.5);
  }
  // Estratosfera: logo acima das nuvens, uma faixa azul fina no horizonte da nossa Terra.
  float strato = smoothstep(0.55, 0.7, rise) * (1.0 - smoothstep(0.85, 1.0, rise)) * (1.0 - swing);
  col += vec3(0.25, 0.45, 1.0) * strato * exp(-abs(dot(rd, normalize(camMid - cA))) * 9.0) * 0.35;

  // ---- Cinturão de fogo na emenda: volume em forma de anel em volta do contato ----
  if (fireT > 0.01) {
    vec3 N = dirAB;
    vec3 b1 = normalize(cross(N, vec3(1.0, 0.0, 0.0)));
    vec3 b2 = cross(N, b1);
    float tube = 0.35 + 1.4 * fireT;
    float Rb0 = ringR + tube * 1.6;
    vec3 oc = ro - seamC;
    float bb = dot(oc, rd);
    float hh = bb * bb - dot(oc, oc) + Rb0 * Rb0;
    if (hh > 0.0) {
      float t0 = max(-bb - sqrt(hh), 0.0);
      float t1 = min(-bb + sqrt(hh), tSolid);
      if (t1 > t0) {
        float st = (t1 - t0) / float(SYN_STEPS);
        float tr = 1.0;
        vec3 acc = vec3(0.0);
        for (int i = 0; i < SYN_STEPS; i++) {
          vec3 p = ro + rd * (t0 + st * (float(i) + 0.5)) - seamC;
          float hgt = dot(p, N);
          vec2 pl = vec2(dot(p, b1), dot(p, b2));
          float r = length(pl);
          // O fogo sobe para fora do anel, em rolos.
          float outward = r - ringR;
          vec3 fq = vec3(pl * 0.9, hgt * 1.6) - vec3(normalize(pl + 1e-4) * uTime * 0.6, 0.0);
          float billow = noise3(fq * 1.2) * 0.6 + noise3(fq * 2.7 + 3.0) * 0.4;
          float shape = exp(-(hgt * hgt) / (tube * tube * 0.5)) * smoothstep(-0.4, 0.2, outward) * exp(-max(outward, 0.0) / tube);
          float dens = shape * smoothstep(0.32, 0.72, billow) * 3.6 * fireT;
          float temp = clamp(1.0 - max(outward, 0.0) / (tube * 1.2) + (billow - 0.5) * 0.6, 0.0, 1.0);
          acc += tr * heatColor(temp) * dens * st * (0.3 + 2.6 * temp);
          tr *= exp(-dens * st * (0.6 + 1.6 * (1.0 - temp)));
          if (tr < 0.02) break;
        }
        col = col * tr + acc;
        gCoc = max(gCoc, (1.0 - tr) * 0.15);
      }
    }
  }

  // ---- Destroços: rochas saindo da emenda e, no fim, orbitando o mundo novo ----
  float ej = smoothstep(0.37, 0.6, k);
  if (ej > 0.001) {
    for (int i = 0; i < PARTICLES; i++) {
      float fi = float(i);
      vec3 hd = vec3(hash2(vec2(fi, 3.0)), hash2(vec2(fi, 9.0)), hash2(vec2(fi, 17.0))) - 0.5;
      vec3 d3 = normalize(hd - dirAB * dot(hd, dirAB) * 0.85 + 1e-4);
      float sp = 0.4 + hash2(vec2(fi, 5.0)) * 1.6;
      vec3 P = seamC + d3 * (ringR + ej * sp * 5.0);
      vec3 orb = mid + normalize(d3 + vec3(0.0, sin(fi) * 0.2, 0.0)) * (R * 1.15 + hash2(vec2(fi, 21.0)) * 1.4);
      orb = mid + vec3(rot(cool * (2.0 + sp) + uTime * 0.1) * (orb - mid).xz, (orb - mid).y).xzy;
      P = mix(P, orb, cool);
      vec3 v = P - ro;
      float z = dot(v, fw);
      if (z > 0.3 && z < tSolid + 0.5) {
        vec2 sp2 = vec2(dot(v, rt), dot(v, up)) / z * focal;
        float rad = (0.06 + 0.2 * pow(hash2(vec2(fi, 13.0)), 2.0)) * focal / z;
        vec2 qd = (uv - sp2) / rad;
        float ang = dot(normalize(qd + 1e-4), vec2(0.8, 0.6)) * 3.0 + fi;
        float edge = 1.0 + 0.5 * (noise(vec2(ang, fi)) - 0.5) + 0.3 * (noise(qd * 2.5 + fi) - 0.5);
        float l = length(qd);
        if (l < edge) {
          vec3 nr = normalize(vec3(qd / edge, sqrt(max(0.0, 1.0 - l * l / (edge * edge)))) + vec3(noise(qd * 5.0 + fi) - 0.5, noise(qd * 5.0 - fi) - 0.5, 0.0) * 0.6);
          vec3 nw = normalize(nr.x * rt + nr.y * up - nr.z * fw);
          vec3 toFire = normalize(seamC - P);
          float hot = 1.0 - smoothstep(0.0, 0.7, ej + cool * 0.5);
          vec3 rockC = vec3(0.09, 0.08, 0.075) * (max(dot(nw, lig), 0.0) * 1.4 + 0.08);
          rockC += heatColor(0.7) * max(dot(nw, toFire), 0.0) * (0.4 + hot * 1.4) * (1.0 - cool * 0.6);
          rockC += heatColor(0.6 + hot * 0.3) * hot * smoothstep(0.55, 1.0, l / edge) * 1.6;
          float a = smoothstep(edge, edge * 0.85, l) * (1.0 - fade);
          col = mix(col, rockC, a);
          gCoc = max(gCoc, a * smoothstep(6.0, 2.0, z) * 0.7);
        }
      }
    }
  }

  // ---- Anel de destroços em brasa abrindo no plano do choque (o disco de impacto) ----
  float diskT = smoothstep(0.356, 0.372, k) * (1.0 - smoothstep(0.56, 0.7, k));
  if (diskT > 0.01) {
    float dn = dot(rd, dirAB);
    float tp = abs(dn) > 1e-3 ? dot(seamC - ro, dirAB) / dn : -1.0;
    if (tp > 0.0 && tp < tSolid) {
      vec3 pp = ro + rd * tp - seamC;
      float rr = length(pp);
      float grow = smoothstep(0.356, 0.6, k);
      float front = ringR + grow * 9.0;
      float band = exp(-pow((rr - front) / (0.35 + front * 0.1), 2.0));
      float inner = smoothstep(ringR * 0.9, front, rr) * (1.0 - smoothstep(front, front + 0.4, rr));
      vec3 e1 = normalize(cross(dirAB, vec3(1.0, 0.0, 0.0)));
      vec3 e2 = cross(dirAB, e1);
      float ang = atan(dot(pp, e2), dot(pp, e1));
      float grit = noise(vec2(ang * 9.0, rr * 2.5 - grow * 6.0)) * 0.6 + noise(vec2(ang * 31.0, rr * 7.0)) * 0.4;
      float lumD = (band * 1.6 + inner * 0.35) * smoothstep(0.35, 0.75, grit) * diskT;
      col += heatColor(0.55 + 0.45 * band * (1.0 - grow * 0.6)) * lumD * 1.5;
      gCoc = max(gCoc, lumD * 0.2);
    }
  }

  // ---- Jatos de material incandescente espirrando da emenda em arcos, com rastro ----
  float jetT = smoothstep(0.355, 0.39, k) * (1.0 - smoothstep(0.56, 0.68, k));
  if (jetT > 0.01) {
    vec3 N = dirAB;
    vec3 b1 = normalize(cross(N, vec3(1.0, 0.0, 0.0)));
    vec3 b2 = cross(N, b1);
    vec3 sparkAcc = vec3(0.0);
    for (int i = 0; i < SPARKS; i++) {
      float fi = float(i);
      float h1 = hash2(vec2(fi, 31.0));
      float h2 = hash2(vec2(fi, 47.0));
      float h3 = hash2(vec2(fi, 59.0));
      float age = fract(uTime * (0.2 + 0.2 * h3) + h1);
      float a = h2 * 6.2832;
      vec3 radial = cos(a) * b1 + sin(a) * b2;
      vec3 start = seamC + radial * ringR * (0.92 + 0.15 * h3);
      vec3 vel = radial * (3.4 + 4.2 * h1) + N * (h3 - 0.5) * 4.0;
      float t1 = age * 1.5;
      float t0 = max(t1 - 0.17, 0.0);
      // Sai rápido e cai de volta para a massa: arco.
      vec3 P1 = start + vel * t1 - radial * t1 * t1 * 2.6;
      vec3 P0 = start + vel * t0 - radial * t0 * t0 * 2.6;
      vec3 v1 = P1 - ro;
      float z1 = dot(v1, fw);
      if (z1 < 0.4) continue;
      vec2 s1 = vec2(dot(v1, rt), dot(v1, up)) / z1 * focal;
      // Longe da faísca na tela: nem calcula o rastro.
      if (abs(uv.x - s1.x) > 0.16 || abs(uv.y - s1.y) > 0.16) continue;
      vec3 v0 = P0 - ro;
      float z0 = dot(v0, fw);
      if (z0 > 0.4 && length(v1) < tSolid + 0.3) {
        vec2 s0 = vec2(dot(v0, rt), dot(v0, up)) / z0 * focal;
        vec2 ab = s1 - s0;
        float hseg = clamp(dot(uv - s0, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
        float dseg = length(uv - s0 - ab * hseg);
        float w = 0.004 + 0.03 / z1;
        float life = pow(1.0 - age, 1.4) * smoothstep(0.0, 0.05, age);
        float core = exp(-dseg * dseg / (w * w)) * (0.35 + 0.65 * hseg);
        float glowS = exp(-dseg / (w * 5.0)) * 0.18;
        sparkAcc += heatColor(1.0 - age * 0.45) * (core * 3.0 + glowS * 1.5) * life;
      }
    }
    col += sparkAcc * jetT;
  }

  // Onda de choque visível atravessando o espaço e as atmosferas.
  col += heatColor(0.9) * ringP * 0.55;

  // ---- Brasas e faíscas passando perto da câmera (desfocadas, dão escala) ----
  float emberT = smoothstep(0.36, 0.4, k) * (1.0 - smoothstep(0.64, 0.74, k));
  if (emberT > 0.01) {
    for (int i = 0; i < 10; i++) {
      float fi = float(i);
      float sp = 0.04 + 0.05 * hash2(vec2(fi, 71.0));
      float ph = fract(uTime * sp + hash2(vec2(fi, 73.0)));
      vec2 ep = vec2(hash2(vec2(fi, 79.0)) * 2.4 - 1.2 + sin(uTime * 0.7 + fi) * 0.05, ph * 1.8 - 0.9);
      float rr = 0.012 + 0.04 * hash2(vec2(fi, 83.0));
      float de = length(uv - ep);
      float a = exp(-de * de / (rr * rr)) * smoothstep(0.0, 0.15, ph) * (1.0 - smoothstep(0.8, 1.0, ph));
      col += heatColor(0.75 + 0.2 * hash2(vec2(fi, 89.0))) * a * 0.9 * emberT;
      gCoc = max(gCoc, a * emberT * 0.9);
    }
  }

  // ---- O magma esfria em pedra branca com ouro nas fendas: o mundo bélico ----
  if (form > 0.001) {
    float Rb = R;
    float studio = smoothstep(0.72, 0.8, k);
    vec3 rdS = rd;
    rdS.xz = rot(uTime * 0.004) * rdS.xz;
    vec3 space = starField(rdS) * 0.9 + vec3(0.012, 0.012, 0.016) + vec3(0.09, 0.075, 0.06) * exp(-dc * 1.6);
    col = mix(col, space, studio * 0.85);
    vec3 hp;
    // O raio entra no referencial do planeta: relevo, silhueta e textura giram juntos.
    // Parado, como na foto: o ângulo que mostra as duas grandes fendas de ouro.
    mat2 spinB = rot(BELICO_ANGLE);
    vec3 roO = ro - mid;
    roO.xz = spinB * roO.xz;
    vec3 rdO = rd;
    rdO.xz = spinB * rdO.xz;
    vec3 ligO = lig;
    ligO.xz = spinB * ligO.xz;
    // Quando a mão segura o planeta, ele gira um pouco e o Brasil sobe acima dos dedos.
    mat2 pitchB = rot(BELICO_PITCH * smoothstep(0.72, 0.86, k));
    roO.yz = pitchB * roO.yz;
    rdO.yz = pitchB * rdO.yz;
    ligO.yz = pitchB * ligO.yz;
    // Frente de formação: o mapa se forma a partir do Brasil, devagar e pesado.
    float formK = smoothstep(0.63, 0.82, k);
    gFront = mix(1.05, -1.15, formK * formK * (3.0 - 2.0 * formK));
    // A mão sobe de baixo depois que o mundo se forma e fecha os dedos em volta dele.
    float handK = holdK;
    float handOff = (1.0 - handK) * (1.0 - handK) * 4.5;
    // No celular o quadro gira 90 graus; a mão continua vindo de baixo da tela.
    vec3 hX = wide ? rt : up;
    vec3 hY = wide ? up : -rt;
    vec3 hRo = vec3(dot(ro - mid, hX), dot(ro - mid, hY), -dot(ro - mid, fw)) / Rb + vec3(0.0, handOff, 0.0);
    vec3 hRd = normalize(vec3(dot(rd, hX), dot(rd, hY), -dot(rd, fw)));
    float tBel = 1e9;
    bool hitB = belicoHit(roO, rdO, vec3(0.0), Rb, hp);
    if (hitB) tBel = dot(hp - roO, rdO);
    if (hitB) {
      vec3 st = belicoShade(hp, rdO, Rb, 0.15 + (1.0 - cool) * 0.9, spinB);
      // A mão faz sombra e ocupa o céu de baixo do planeta.
      if (handK > 0.01) {
        vec3 hw = hp;
        hw.yz = hw.yz * pitchB;
        hw.xz = hw.xz * spinB;
        vec3 hq = vec3(dot(hw, hX), dot(hw, hY), -dot(hw, fw)) / Rb + vec3(0.0, handOff, 0.0);
        float hd = handSdf(hq);
        st *= mix(1.0, mix(0.3, 1.0, smoothstep(0.0, 0.4, hd)), handK);
        st += vec3(1.0, 0.6, 0.25) * exp(-max(hd, 0.0) * 9.0) * 0.12 * handK;
      }
      // Ainda quente: crosta escura com lava nas mesmas fendas que depois viram ouro.
      vec3 n0b = normalize(hp);
      vec4 det = belicoDetail(n0b);
      float cutH = belicoCutFast(n0b);
      float lavaM = max(smoothstep(0.04, 0.0, det.x), smoothstep(0.3, 0.6, cutH));
      float churn = fbm3(n0b * 3.0 + vec3(0.0, uTime * 0.25, 0.0));
      vec3 hotCol = mix(vec3(0.08, 0.035, 0.03) * (0.5 + max(dot(n0b, ligO), 0.0)), heatColor(0.65 + 0.35 * churn) * 1.5, lavaM);
      float fd = dot(n0b, NBRAZIL);
      float solid = smoothstep(gFront - 0.04, gFront + 0.22, fd);
      st = mix(hotCol, st, solid * smoothstep(0.62, 0.66, k));
      // Borda da frente: crosta nascendo em brasa, com pulsos pesados.
      float edgeF = exp(-pow((fd - gFront - 0.08) * 14.0, 2.0)) * (1.0 - formK * 0.3);
      st += heatColor(0.9 + 0.1 * sin(uTime * 5.0)) * edgeF * 1.6 * step(0.001, formK) * (1.0 - smoothstep(0.8, 0.84, k));
      float ndv = max(dot(n0b, -rdO), 0.0);
      st += heatColor(0.8) * pow(1.0 - ndv, 3.0) * (1.0 - cool) * 0.8;
      col = mix(col, st, form);
    }
#if HAND_STEPS > 0
    if (handK > 0.01) {
      // Esfera que envolve a mão inteira: só marcha quem passa por ela.
      vec3 ivd = 1.0 / hRd;
      vec3 ta = (HAND_BMIN - hRo) * ivd;
      vec3 tb = (HAND_BMAX - hRo) * ivd;
      vec3 tmn = min(ta, tb);
      vec3 tmx = max(ta, tb);
      float tIn = max(max(tmn.x, tmn.y), tmn.z);
      float tOut = min(min(tmx.x, tmx.y), tmx.z);
      if (tOut > max(tIn, 0.0)) {
        float th0 = max(tIn, 0.0);
        float th1 = min(tOut, tBel / Rb);
        float th = th0;
        bool hitH = false;
        for (int i = 0; i < HAND_STEPS; i++) {
          if (th > th1) break;
          float dh = handSdf(hRo + hRd * th);
          if (dh < 0.0012 * th + 0.0015) { hitH = true; break; }
          th += max(dh * 0.85, 0.004);
        }
        if (hitH) {
          vec3 hp2 = hRo + hRd * th;
          vec2 e = vec2(0.022, -0.022);
          vec3 hn = normalize(e.xyy * handSdf(hp2 + e.xyy) + e.yyx * handSdf(hp2 + e.yyx) +
                              e.yxy * handSdf(hp2 + e.yxy) + e.xxx * handSdf(hp2 + e.xxx));
          // Luz de estúdio do mesmo lado do planeta, em coordenadas da mão.
          vec3 keyW = normalize(vec3(0.62, 0.62, -0.48));
          vec3 hk = normalize(vec3(dot(keyW, hX), dot(keyW, hY), -dot(keyW, fw)));
          vec3 hv = -hRd;
          float ao = 0.0;
          float sc = 1.0;
          for (int a = 1; a <= 3; a++) {
            float hg = 0.06 * float(a);
            ao += (hg - handSdf(hp2 + hn * hg)) * sc;
            sc *= 0.6;
          }
          ao = clamp(1.0 - ao * 3.0, 0.0, 1.0);
          // O planeta faz sombra na palma e nos dedos de dentro.
          vec3 hpc = hp2 - vec3(0.0, handOff, 0.0);
          float occP = smoothstep(1.02, 1.5, length(hpc + hk * max(-dot(hpc, hk), 0.0)));
          float sh = mix(0.35, 1.0, dot(hpc, hk) > 0.0 ? 1.0 : occP);
          vec3 mq = hp2 * 2.2;
          float vein = smoothstep(0.03, 0.0, abs(fbm3(mq + vec3(fbm3(mq * 0.7), 0.0, 0.0)) - 0.5));
          vec3 stone = vec3(0.95, 0.94, 0.92) * (0.94 + 0.06 * noise3(mq * 3.0)) * (1.0 - vein * 0.18);
          float dif = max(dot(hn, hk), 0.0);
          float wrap = dot(hn, hk) * 0.5 + 0.5;
          vec3 hc = stone * (dif * sh + wrap * 0.35 + 0.05 + max(dot(hn, hv), 0.0) * 0.22) * mix(0.35, 1.0, ao);
          hc += vec3(1.0, 0.97, 0.92) * pow(max(dot(reflect(-hk, hn), hv), 0.0), 24.0) * 0.18 * sh;
          // O planeta acende a palma: luz quente vinda de cima, caindo com a distância.
          vec3 toW = -hpc;
          float dW = length(toW);
          hc += vec3(1.0, 0.72, 0.38) * max(dot(hn, toW / dW), 0.0) * 0.55 / (1.0 + (dW - 1.0) * (dW - 1.0) * 1.5) * mix(0.4, 1.0, ao);
          // Brasa vindo de baixo: luz quente nas faces viradas para o chão.
          hc += vec3(1.0, 0.42, 0.12) * max(-hn.y, 0.0) * 0.35 * (0.7 + 0.3 * sin(uTime * 1.3));
          // Kintsugi: juntas e algumas rachaduras em ouro.
          float seam = smoothstep(0.016, 0.004, handSeams(hpc));
          float nail = handNails(hpc);
          float crk = smoothstep(0.012, 0.0, abs(fbm3(mq * 1.3 + 7.0) - 0.5)) * smoothstep(0.35, 0.6, noise3(mq * 0.8));
          float goldA = max(seam, crk * 0.9);
          vec3 gr = reflect(hRd, hn);
          vec3 goldC = vec3(0.85, 0.6, 0.22) * (0.25 + dif * 0.7 + smoothstep(0.2, 0.9, gr.y) * 0.8) + vec3(1.0, 0.85, 0.55) * pow(max(dot(gr, hk), 0.0), 40.0) * 2.0;
          hc = mix(hc, goldC, goldA);
          // Unhas em ouro polido.
          hc = mix(hc, goldC * 1.15 + vec3(1.0, 0.9, 0.7) * pow(max(dot(gr, hk), 0.0), 80.0) * 1.5, nail);
          hc += vec3(1.0, 0.97, 0.92) * pow(1.0 - max(dot(hn, hv), 0.0), 3.0) * 0.2;
          // O antebraço some no escuro: a mão parece sair do vazio.
          hc *= 1.0 - smoothstep(0.6, 2.2, dot(hpc - ARM_A, ARM_D));
          col = mix(col, hc, handK * studio);
          gCoc = max(gCoc, 0.0);
        }
      }
      // Brasas subindo de baixo, entre os dedos.
      for (int i = 0; i < 8; i++) {
        float fi = float(i);
        float ph = fract(uTime * (0.05 + 0.04 * hash2(vec2(fi, 5.0))) + hash2(vec2(fi, 9.0)));
        vec2 ep = vec2((hash2(vec2(fi, 13.0)) - 0.5) * 1.1, -0.95 + ph * 1.1);
        vec3 ew = mid + (hX * ep.x * 2.2 + hY * (ep.y * 2.2 - 0.6)) * Rb;
        vec3 ev = ew - ro;
        float ez = dot(ev, fw);
        if (ez < 0.5) continue;
        vec2 es = vec2(dot(ev, rt), dot(ev, up)) / ez * focal;
        float de = length(uv - es);
        float a = exp(-de * de / 0.00002) * sin(ph * 3.14159);
        col += heatColor(0.8) * a * 1.4 * handK * studio;
      }
    }
#endif
    float gS = length(cross(mid - ro, rd)) - Rb;
    col += vec3(1.0, 0.6, 0.25) * exp(-max(gS, 0.0) * 3.0) * 0.3 * form * (1.0 - studio * 0.85);
    // Atmosfera fina, branca e dourada, mais forte no lado do sol.
    vec3 cpB = ro + rd * dot(mid - ro, rd) - mid;
    float sunSide = smoothstep(-0.3, 0.6, dot(normalize(cpB + 1e-4), normalize(vec3(0.62, 0.62, -0.48))));
    float halo = exp(-abs(gS) / (0.035 * Rb)) * (gS > 0.0 ? 1.0 : 0.35) + exp(-max(gS, 0.0) / (0.12 * Rb)) * 0.25;
    col += vec3(1.0, 0.88, 0.66) * halo * sunSide * studio * 0.55;
  }

  // Clarão curto no contato.
  float flash = smoothstep(0.355, 0.365, k) * (1.0 - smoothstep(0.365, 0.4, k));
  col += heatColor(0.95) * flash * (0.04 + exp(-dc * 2.4) * 0.9);
  col *= 1.0 - fade;
  return col;
}

#endif
/* ------------------------------------------------------- montagem ---- */

// Cada cena é um programa separado: a placa de vídeo só carrega o código da cena da vez.
vec3 scene(vec2 uv) {
#if SCENE_ID == 0
  return sceneTesseract(uv, clamp(uP / B0, 0.0, 1.0));
#elif SCENE_ID == 1
  return sceneCube(uv, clamp((uP - B0) / (B1 - B0), 0.0, 1.0));
#elif SCENE_ID == 2
  return sceneWormhole(uv, clamp((uP - B1) / (B2 - B1), 0.0, 1.0));
#elif SCENE_ID == 3
  return sceneBlackHole(uv, clamp((uP - B2) / (B3 - B2), 0.0, 1.0));
#elif SCENE_ID == 4
  return sceneCollision(uv, clamp((uP - B3) / (1.0 - B3), 0.0, 1.0));
#else
  return vec3(0.0);
#endif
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
  // Fechamento: o mundo bélico vai para o lado e a frase ocupa o outro.
  f = max(f, smoothstep(0.935, 0.955, p));
  return f;
}

// Poeira em três planos que passam em velocidades diferentes com a rolagem (paralaxe).
// O plano mais perto é grande, suave e marcado para desfocar.
vec3 dustLayer(vec2 uv, float p) {
  vec3 c = vec3(0.0);
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    vec2 q = uv * (2.2 + fl * 2.8) + vec2(uTime * 0.02 * (3.0 - fl), -p * (16.0 - fl * 5.0));
    vec2 id = floor(q);
    vec2 f = fract(q) - 0.5;
    float h = hash2(id + fl * 17.0);
    if (h > 0.84) {
      vec2 o = (vec2(hash2(id + 3.1), hash2(id + 7.7)) - 0.5) * 0.7;
      float size = mix(0.14, 0.035, fl * 0.5);
      float a = smoothstep(size, 0.0, length(f - o)) * (0.55 + 0.45 * sin(uTime * 1.1 + h * 40.0));
      c += vec3(1.0, 0.95, 0.88) * a * mix(0.07, 0.22, fl * 0.5);
      if (L == 0) gCoc = max(gCoc, a);
    }
  }
  return c;
}

#if BAKE == 0
void main() {
  gCoc = 0.0;
  vec2 screen = gl_FragCoord.xy / uRes;
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  bool wide = uRes.x > uRes.y * 1.1;
  float focus = textFocus(uP);
  // Com texto, o objeto sai de trás das letras: para a direita no computador, para cima no celular.
  vec2 shift = wide ? vec2(0.42 * uRes.x / uRes.y - 0.3, 0.06) : vec2(0.0, 0.3);
  uv -= shift * focus;
  // e a cena recua um pouco para dar ar às letras.
  uv *= 1.0 + 0.3 * focus;

  // Na travessia, a próxima cena é desenhada à parte já se aproximando (uWarp < 1);
  // a mistura e o clarão acontecem na composição.
  vec3 col = scene(uv * uWarp);

  // Poeira por cima de tudo, menos no fechamento preto.
  col += dustLayer(uv, uP) * (1.0 - smoothstep(0.92, 0.95, uP));
  col = 1.0 - exp(-col * 1.25);

  // Zona do texto fica escura e calma: à esquerda e embaixo no computador, embaixo no celular.
  float zone = wide
    ? 1.0 - smoothstep(0.18, 0.62, length((screen - vec2(0.12, 0.3)) * vec2(1.0, 0.85)))
    : 1.0 - smoothstep(0.25, 0.62, screen.y);
  col *= 1.0 - zone * focus * 0.94;
  col *= 1.0 - 0.12 * focus;
  gl_FragColor = vec4(col, clamp(gCoc, 0.0, 1.0));
}
#elif BAKE == 1
// Pré-cálculo do relevo do bélico (mapa equirretangular da esfera).
void main() {
  vec2 st = gl_FragCoord.xy / uRes;
  float lon = (st.x - 0.5) * 6.2831853;
  float lat = st.y * 3.14159265;
  vec3 n = vec3(cos(lon) * sin(lat), cos(lat), sin(lon) * sin(lat));
  float v = clamp(belicoCut(n) / 1.5, 0.0, 0.9999);
  float hi = floor(v * 255.0) / 255.0;
  gl_FragColor = vec4(hi, fract(v * 255.0), 0.0, 1.0);
}
#elif BAKE == 3
void main() {
  vec2 st = gl_FragCoord.xy / uRes;
  float lon = (st.x - 0.5) * 6.2831853;
  float lat = st.y * 3.14159265;
  vec3 n = vec3(cos(lon) * sin(lat), cos(lat), sin(lon) * sin(lat));
  vec4 d = belicoDetailRaw(n);
  gl_FragColor = clamp(vec4(d.x * 1.6, d.y, d.z * 1.6, d.w * 1.6), 0.0, 1.0);
}
#else
// Pré-cálculo da altura do chão da Terra (quadrado de 32 x 32 unidades de ruído).
void main() {
  vec2 x = (gl_FragCoord.xy / uRes - 0.5) * 32.0;
  float v = clamp(terrainH(x) / 1.5, 0.0, 0.9999);
  float hi = floor(v * 255.0) / 255.0;
  gl_FragColor = vec4(hi, fract(v * 255.0), 0.0, 1.0);
}
#endif
`
}

const TIERS = {
  ultra: { bhSteps: 120, cubeSteps: 64, particles: 56, synSteps: 36, belicoSteps: 72, shadowSteps: 16, relief: 1, terrainSteps: 80, terrainShadow: 12, scale: 0.7, maxScale: 1.0, fps: 60 },
  high: { bhSteps: 90, cubeSteps: 48, particles: 48, synSteps: 28, belicoSteps: 56, shadowSteps: 12, relief: 1, terrainSteps: 64, terrainShadow: 10, scale: 0.5, maxScale: 1.0, fps: 60 },
  medium: { bhSteps: 60, cubeSteps: 40, particles: 28, synSteps: 18, belicoSteps: 32, shadowSteps: 8, relief: 1, terrainSteps: 28, terrainShadow: 6, scale: 0.42, fps: 30 },
  low: { bhSteps: 44, cubeSteps: 30, particles: 20, synSteps: 14, belicoSteps: 40, shadowSteps: 0, relief: 0, terrainSteps: 24, terrainShadow: 4, scale: 0.34, fps: 0 },
}


// Pós-processamento: brilho (bloom) em duas passadas de desfoque a 1/4 da resolução,
// aberração cromática sutil, profundidade de campo, desfoque radial nas travessias,
// vinheta e grão de filme.
const BLUR_FRAG = `
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uOut;
uniform vec2 uDir;
uniform float uThreshold;
vec3 pick(vec2 uv) {
  vec3 c = texture2D(uTex, uv).rgb;
  if (uThreshold > 0.0) c = max(c - uThreshold, 0.0) / (1.0 - uThreshold);
  return c;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uOut;
  vec3 s = pick(uv) * 0.227;
  s += (pick(uv + uDir * 1.385) + pick(uv - uDir * 1.385)) * 0.316;
  s += (pick(uv + uDir * 3.231) + pick(uv - uDir * 3.231)) * 0.07;
  gl_FragColor = vec4(s, 1.0);
}
`

const COMPOSITE_FRAG = `
precision mediump float;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uRes;
uniform float uTime;
uniform float uTrans;
uniform float uBloomAmt;
uniform float uFx;
uniform sampler2D uNext;
uniform float uMix;
uniform float uFlash;
uniform float uImpact;
vec3 sceneAt(vec2 uv) {
  vec3 c = texture2D(uScene, uv).rgb;
  if (uMix > 0.001) c = mix(c, texture2D(uNext, uv).rgb, uMix);
  return c;
}
// Suaviza o serrilhado nas bordas (FXAA simplificado, a partir do brilho dos vizinhos).
vec3 fxaa(vec2 uv, vec3 c) {
  vec2 px = 1.0 / uRes;
  vec3 W = vec3(0.299, 0.587, 0.114);
  float lN = dot(sceneAt(uv + vec2(0.0, px.y)), W);
  float lS = dot(sceneAt(uv - vec2(0.0, px.y)), W);
  float lE = dot(sceneAt(uv + vec2(px.x, 0.0)), W);
  float lW = dot(sceneAt(uv - vec2(px.x, 0.0)), W);
  float lM = dot(c, W);
  float range = max(max(lN, lS), max(max(lE, lW), lM)) - min(min(lN, lS), min(min(lE, lW), lM));
  // Nitidez leve onde não há borda forte (recupera detalhe da resolução reduzida).
  if (range < 0.06) return c * (1.0 + clamp((lM - (lN + lS + lE + lW) * 0.25) / max(lM, 0.02), -0.25, 0.25) * 0.55);
  vec2 dir = normalize(vec2(-(lN - lS), lE - lW) + 1e-4);
  vec3 a = sceneAt(uv + dir * px * 0.5) + sceneAt(uv - dir * px * 0.5);
  vec3 b = sceneAt(uv + dir * px * 1.5) + sceneAt(uv - dir * px * 1.5);
  return mix(c, (a + b) * 0.25, 0.85);
}
float grain(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 d = uv - 0.5;
  vec4 base = texture2D(uScene, uv);
  vec2 off = d * (0.0025 + 0.012 * uTrans + 0.03 * uImpact) * uFx;
  vec3 col = vec3(sceneAt(uv - off).r, sceneAt(uv).g, sceneAt(uv + off).b);
  col = fxaa(uv, col);
  float coc = base.a;
  if (coc > 0.02) {
    vec3 acc = col;
    vec2 r = vec2(uRes.y / uRes.x, 1.0) * coc * 0.012;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.785398;
      acc += sceneAt(uv + vec2(cos(a), sin(a)) * r);
    }
    col = mix(col, acc / 9.0, clamp(coc * 1.4, 0.0, 1.0));
  }
  if (uTrans > 0.02) {
    vec3 acc = col;
    for (int i = 1; i <= 6; i++) acc += sceneAt(uv - d * uTrans * 0.035 * float(i));
    col = mix(col, acc / 7.0, uTrans);
  }
  col += texture2D(uBloom, uv).rgb * uBloomAmt;
  vec2 cuv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  col += vec3(0.9, 0.8, 1.0) * uFlash * exp(-length(cuv) * 1.5);
  // Impacto: clarão branco e um rastro de luz horizontal, como lente de cinema.
  col += vec3(1.0, 0.9, 0.75) * uImpact * (exp(-length(cuv) * 2.2) * 1.2 + exp(-abs(cuv.y) * 70.0) * exp(-abs(cuv.x) * 0.9) * 1.4);
  float vig = smoothstep(1.25, 0.35, length(d * vec2(uRes.x / uRes.y, 1.0)));
  col *= mix(0.45, 1.0, vig);
  col += (grain(gl_FragCoord.xy + fract(uTime * 7.0) * 91.0) - 0.5) * 0.05 * uFx;
  gl_FragColor = vec4(col, 1.0);
}
`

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

export function getFragmentSource(tier = 'high', bake = 0, sceneId = 4) {
  return fragmentSource(TIERS[tier] ?? TIERS.high, bake, sceneId)
}

export const VERTEX_SOURCE = VERTEX
export const POST_SOURCES = { blur: BLUR_FRAG, composite: COMPOSITE_FRAG }

function transitionAmount(p) {
  let t = 0
  for (const b of SCENE_BOUNDS) t = Math.max(t, 1 - Math.abs(p - b) / 0.025)
  return Math.max(0, t)
}

// O renderizador em si: cena, pré-cálculo e pós. Usado pelo site e pelos testes fora do navegador.
export function createRenderer(gl, tier = 'medium') {
  const config = { ...(TIERS[tier] ?? TIERS.medium) }

  // Compila sem esperar: com KHR_parallel_shader_compile o navegador compila em paralelo
  // e a página não trava; o programa só é usado quando estiver pronto.
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  function makeProgram(fragment) {
    const prog = gl.createProgram()
    const vs = gl.createShader(gl.VERTEX_SHADER)
    gl.shaderSource(vs, VERTEX)
    gl.compileShader(vs)
    const fs = gl.createShader(gl.FRAGMENT_SHADER)
    gl.shaderSource(fs, fragment)
    gl.compileShader(fs)
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.bindAttribLocation(prog, 0, 'aPos')
    gl.linkProgram(prog)
    return { prog, vs, fs, u: null, failed: false }
  }
  function ready(entry) {
    if (entry.u) return true
    if (entry.failed) return false
    if (parallel && !gl.getProgramParameter(entry.prog, parallel.COMPLETION_STATUS_KHR)) return false
    if (!gl.getProgramParameter(entry.prog, gl.LINK_STATUS)) {
      entry.failed = true
      return false
    }
    const u = {}
    const count = gl.getProgramParameter(entry.prog, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(entry.prog, i).name
      u[name] = gl.getUniformLocation(entry.prog, name)
    }
    entry.u = u
    return true
  }
  function waitReady(entry) {
    // Sem a extensão, a primeira consulta já espera a compilação terminar.
    if (!ready(entry) && !parallel) throw new Error('link')
    return entry
  }

  // Todas as cenas compiladas logo no início (uma por programa).
  const scenePrograms = [0, 1, 2, 3, 4].map(id => makeProgram(fragmentSource(config, 0, id)))
  // Se uma cena não compilar nesta placa, tenta de novo com a versão mais leve dela.
  const safeConfig = { ...TIERS.low }
  const sceneSafe = [false, false, false, false, false]
  function sceneReady(i) {
    if (ready(scenePrograms[i])) return true
    if (scenePrograms[i].failed && !sceneSafe[i]) {
      sceneSafe[i] = true
      scenePrograms[i] = makeProgram(fragmentSource(safeConfig, 0, i))
      return ready(scenePrograms[i])
    }
    return false
  }
  let blurP = makeProgram(BLUR_FRAG)
  let compP = makeProgram(COMPOSITE_FRAG)
  const sceneP = scenePrograms[0]
  if (!parallel) {
    waitReady(sceneP)
    try {
      waitReady(blurP)
      waitReady(compP)
    } catch {
      blurP = null
    }
  }

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  function makeTarget(repeatS = false) {
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeatS ? gl.REPEAT : gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const fbo = gl.createFramebuffer()
    return { tex, fbo, w: 0, h: 0 }
  }
  function sizeTarget(t, w, h) {
    if (t.w === w && t.h === h) return true
    t.w = w
    t.h = h
    gl.bindTexture(gl.TEXTURE_2D, t.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0)
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return ok
  }

  // Texturas pré-calculadas: relevo do bélico (esfera) e do chão (quadrado).
  const belicoT = makeTarget(true)
  const terrainT = makeTarget()
  const detailT = makeTarget(true)
  const bakeSize = tier === 'ultra' ? 2048 : tier === 'high' ? 1024 : 512
  let baked = false
  // Mapa-múndi (continentes em R, Brasil em G, plataforma continental em B). Até a imagem
  // chegar, fica um pixel de "tudo terra", e o bélico sai sem o mapa.
  const landTex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, landTex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 255, 255]))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  // Campo de distância da mão em fatias (public/mao-sdf.png); até chegar, a mão não aparece.
  const handTex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, handTex)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([255]))
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  function setHand(src) {
    gl.bindTexture(gl.TEXTURE_2D, handTex)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    if (src && src.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, src.width, src.height, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, src.data)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, src)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  }
  function setLand(src) {
    gl.bindTexture(gl.TEXTURE_2D, landTex)
    if (src && src.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, src.width, src.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
    baked = false
  }

  function bake() {
    if (baked) return
    baked = true
    gl.activeTexture(gl.TEXTURE6)
    gl.bindTexture(gl.TEXTURE_2D, landTex)
    gl.activeTexture(gl.TEXTURE0)
    for (const [target, mode, w, h] of [
      [belicoT, 1, bakeSize * 2, bakeSize],
      [terrainT, 2, bakeSize, bakeSize],
      [detailT, 3, bakeSize * 2, bakeSize],
    ]) {
      sizeTarget(target, w, h)
      const prog = makeProgram(fragmentSource(config, mode))
      if (parallel) while (!ready(prog) && !prog.failed) gl.getProgramParameter(prog.prog, gl.LINK_STATUS)
      if (!ready(prog)) continue
      gl.useProgram(prog.prog)
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo)
      gl.viewport(0, 0, w, h)
      gl.uniform2f(prog.u.uRes, w, h)
      gl.uniform1f(prog.u.uTime, 0)
      if (prog.u.uLand) gl.uniform1i(prog.u.uLand, 6)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.deleteProgram(prog.prog)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  let post = Boolean(blurP)
  const sceneT = post ? makeTarget() : null
  const nextT = post ? makeTarget() : null
  const bloomA = post ? makeTarget() : null
  const bloomB = post ? makeTarget() : null
  const fxAmount = tier === 'low' ? 0.6 : 1
  const bloomAmount = tier === 'high' || tier === 'ultra' ? 0.9 : tier === 'medium' ? 0.8 : 0.6
  let width = 1
  let height = 1

  function resize(w, h) {
    width = w
    height = h
    if (post) {
      const bw = Math.max(1, Math.round(w / 4))
      const bh = Math.max(1, Math.round(h / 4))
      post = sizeTarget(sceneT, w, h) && sizeTarget(nextT, w, h) && sizeTarget(bloomA, bw, bh) && sizeTarget(bloomB, bw, bh)
    }
  }

  function blurPass(src, dst, dx, dy, threshold) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo)
    gl.viewport(0, 0, dst.w, dst.h)
    gl.bindTexture(gl.TEXTURE_2D, src.tex)
    gl.uniform2f(blurP.u.uOut, dst.w, dst.h)
    gl.uniform2f(blurP.u.uDir, dx, dy)
    gl.uniform1f(blurP.u.uThreshold, threshold)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const BW = 0.03
  function sceneIndex(p) {
    let i = 0
    while (i < SCENE_BOUNDS.length && p >= SCENE_BOUNDS[i]) i += 1
    return i
  }
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }

  function drawScene(entry, target, w, h, progress, time, px, py, warp) {
    gl.useProgram(entry.prog)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.viewport(0, 0, w, h)
    const u = entry.u
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, belicoT.tex)
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(gl.TEXTURE_2D, terrainT.tex)
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(gl.TEXTURE_2D, detailT.tex)
    gl.activeTexture(gl.TEXTURE6)
    gl.bindTexture(gl.TEXTURE_2D, landTex)
    gl.activeTexture(gl.TEXTURE7)
    gl.bindTexture(gl.TEXTURE_2D, handTex)
    gl.activeTexture(gl.TEXTURE0)
    if (u.uLand) gl.uniform1i(u.uLand, 6)
    if (u.uHand) gl.uniform1i(u.uHand, 7)
    if (u.uBelicoTex) gl.uniform1i(u.uBelicoTex, 2)
    if (u.uTerrainTex) gl.uniform1i(u.uTerrainTex, 3)
    if (u.uBelicoDetail) gl.uniform1i(u.uBelicoDetail, 4)
    gl.uniform2f(u.uRes, w, h)
    gl.uniform1f(u.uTime, time)
    gl.uniform1f(u.uP, progress)
    if (u.uPointer) gl.uniform2f(u.uPointer, px, py)
    if (u.uWarp) gl.uniform1f(u.uWarp, warp)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  let lastIdx = 0
  function draw(progress, time, px = 0, py = 0) {
    if (!baked && progress > SCENE_BOUNDS[2] - 0.05) bake()
    const w = width
    const h = height
    const idx = sceneIndex(progress)
    lastIdx = idx
    // Cena ainda compilando: não desenha nada (a página mostra a imagem dessa cena),
    // para o texto e a cena nunca ficarem desencontrados.
    if (!sceneReady(idx)) return false
    const usePost = post && ready(blurP) && ready(compP)
    drawScene(scenePrograms[idx], usePost ? sceneT.fbo : null, w, h, progress, time, px, py, 1)
    if (!usePost) return true

    // Travessia: a próxima cena entra por cima, já vindo em direção à câmera.
    let mixAmt = 0
    let flash = 0
    const edge = SCENE_BOUNDS[idx]
    if (idx < 4 && edge - progress < BW && sceneReady(idx + 1)) {
      const m = smooth(BW, 0, edge - progress)
      drawScene(scenePrograms[idx + 1], nextT.fbo, w, h, progress, time, px, py, 1 - 0.35 * m)
      mixAmt = m * 0.85
      flash += m * m * m * 0.6
    }
    if (idx > 0 && progress - SCENE_BOUNDS[idx - 1] < BW) flash += smooth(BW, 0, progress - SCENE_BOUNDS[idx - 1]) * 0.35

    gl.useProgram(blurP.prog)
    gl.activeTexture(gl.TEXTURE0)
    gl.uniform1i(blurP.u.uTex, 0)
    blurPass(sceneT, bloomA, 1 / bloomA.w, 0, 0.55)
    blurPass(bloomA, bloomB, 0, 1 / bloomB.h, 0)
    blurPass(bloomB, bloomA, 2 / bloomA.w, 0, 0)
    blurPass(bloomA, bloomB, 0, 2 / bloomB.h, 0)

    gl.useProgram(compP.prog)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, w, h)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, sceneT.tex)
    gl.uniform1i(compP.u.uScene, 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, bloomB.tex)
    gl.uniform1i(compP.u.uBloom, 1)
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(gl.TEXTURE_2D, nextT.tex)
    gl.uniform1i(compP.u.uNext, 5)
    gl.activeTexture(gl.TEXTURE0)
    gl.uniform2f(compP.u.uRes, w, h)
    gl.uniform1f(compP.u.uTime, time)
    gl.uniform1f(compP.u.uTrans, transitionAmount(progress))
    gl.uniform1f(compP.u.uBloomAmt, bloomAmount)
    gl.uniform1f(compP.u.uFx, fxAmount)
    gl.uniform1f(compP.u.uMix, mixAmt)
    gl.uniform1f(compP.u.uFlash, flash)
    const kc = (progress - SCENE_BOUNDS[3]) / (1 - SCENE_BOUNDS[3])
    if (compP.u.uImpact) gl.uniform1f(compP.u.uImpact, idx === 4 ? Math.exp(-(((kc - 0.368) * 30) ** 2)) : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return true
  }

  // Desenha cada programa uma vez num pedaço minúsculo: o driver termina de preparar tudo
  // agora, e não no meio da rolagem quando a cena aparece pela primeira vez.
  let warmed = false
  function warm() {
    if (warmed || !post) return
    if (![...scenePrograms, blurP, compP].every(e => ready(e) || e.failed)) return
    warmed = true
    for (const entry of scenePrograms) {
      if (entry.u) drawScene(entry, nextT.fbo, 2, 2, 0.5, 0, 0, 0, 1)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  // Força a compilação de tudo (para quem precisa do quadro na hora, como os testes).
  function finishCompile() {
    for (const entry of [...scenePrograms, blurP, compP]) {
      if (!entry) continue
      while (!ready(entry) && !entry.failed) gl.getProgramParameter(entry.prog, gl.LINK_STATUS)
    }
  }

  function info() {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    const states = scenePrograms
      .map((e, i) => (e.u ? (sceneSafe[i] ? 'L' : 'ok') : e.failed ? 'ERRO' : '...'))
      .map((st, i) => `${i}:${st}`)
      .join(' ')
    return {
      states,
      gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      parallel: Boolean(parallel),
      post: Boolean(post),
      scene: lastIdx,
    }
  }

  return { config, resize, draw, bake, warm, finishCompile, info, setLand, setHand }
}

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

  // Placa de vídeo dedicada e forte no computador: nível ultra (mais passos, mais camadas
  // de nuvem e névoa, relevo pré-calculado em resolução dobrada).
  if (tier === 'high') {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    const gpu = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
    if (/RTX|GTX 1[06-9]|GTX 16|Radeon RX ?[5-9]\d{3}|RX ?[67]\d{3}|Radeon Pro|Arc A|Apple M\d (Pro|Max|Ultra)/i.test(gpu)) tier = 'ultra'
  }
  // Celular e tablet: a resolução conta em pixels físicos (até 2x), não em pixels da página,
  // senão a imagem fica borrada nas telas de alta densidade.
  const touch = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)')?.matches || window.innerWidth < 768)
  const pixelBase = touch ? Math.min(window.devicePixelRatio || 1, 2) : 1

  const renderer = createRenderer(gl, tier)
  const config = renderer.config
  // O mapa-múndi do mundo bélico chega como imagem; quando chega, refaz o pré-cálculo.
  if (typeof Image !== 'undefined') {
    const mapImg = new Image()
    mapImg.onload = () => {
      renderer.setLand(mapImg)
      renderer.bake()
    }
    mapImg.src = '/mapa-mundi.png'
    const handImg = new Image()
    handImg.onload = () => renderer.setHand(handImg)
    handImg.src = '/mao-sdf.png'
  }
  // No celular parte de ~0,64 do pixel da página (em pixels físicos) e pode subir até ~0,9.
  if (touch) config.maxScale = Math.max(config.maxScale ?? config.scale, 0.45)
  let scale = touch ? Math.min(config.scale, 0.32) : config.scale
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

  // No fechamento a cena é quase parada: vale mais resolução para o mundo bélico ficar nítido.
  let boost = 1
  function resize() {
    const s = Math.min(pixelBase, scale * boost * pixelBase)
    const width = Math.max(1, Math.round(window.innerWidth * s))
    const height = Math.max(1, Math.round(window.innerHeight * s))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    renderer.resize(width, height)
  }

  const debug = typeof location !== 'undefined' && new URLSearchParams(location.search).get('debug') === '1'
  let hud = null
  let frames = 0
  const recent = []
  let hudTimer = 0

  function draw(now) {
    if (frozen) {
      progress = progressTarget
    } else {
      // A rolagem já chega suavizada pelo Lenis; aqui só tira o tremido que sobra.
      progress += (progressTarget - progress) * 0.22
      pointer.x += (pointer.tx - pointer.x) * 0.05
      pointer.y += (pointer.ty - pointer.y) * 0.05
    }
    const wantBoost = progress > 0.9 && tier !== 'low' ? 1.45 : 1
    if (wantBoost !== boost) {
      boost = wantBoost
      resize()
    }
    const drawn = renderer.draw(progress, frozen ? 8 : (now - startTime) / 1000, pointer.x, pointer.y)
    frames += 1
    // Cena ainda compilando: esconde o canvas e mostra a imagem dessa cena por baixo.
    const box = canvas.parentElement
    if (box) {
      if (drawn) {
        if (box.dataset.waiting) delete box.dataset.waiting
      } else {
        box.dataset.waiting = String(renderer.info().scene)
      }
    }
    if (!drawn && frozen) window.setTimeout(() => draw(performance.now()), 120)
  }

  // Quadro parado: desenha só quando a rolagem muda (no máximo ~15 por segundo).
  function requestStatic() {
    if (pendingStatic) return
    pendingStatic = window.setTimeout(() => {
      pendingStatic = 0
      draw(performance.now())
    }, 66)
  }

  // Ajuste de resolução pela mediana de 30 quadros (um pico isolado não conta).
  // Abaixo de ~40 FPS reduz 15%; com folga por um tempo, sobe de volta.
  // No computador nunca congela: no pior caso fica na resolução mínima, animando.
  const minScale = tier === 'high' || tier === 'ultra' ? 0.3 : 0.25
  let calm = 0
  // Teto por cena: se uma resolução já pesou demais numa cena, não volta a subir até ela
  // (evita a imagem ficar trocando de nitidez, o que faz o detalhe sumir e voltar).
  const ceilings = {}
  function adapt(delta) {
    frameTimes.push(delta)
    if (frameTimes.length < 30) return
    const sorted = [...frameTimes].sort((a, b) => a - b)
    const typical = sorted[Math.floor(sorted.length / 2)]
    frameTimes.length = 0
    const budget = 1000 / config.fps
    const sceneNow = renderer.info().scene
    const top = Math.min(config.maxScale ?? config.scale, ceilings[sceneNow] ?? Infinity)
    // No computador forte a régua é mais apertada: abaixo de ~48 FPS já reduz a resolução.
    if (typical > budget * (tier === 'high' || tier === 'ultra' ? 1.3 : 1.5)) {
      calm = 0
      if (scale > minScale + 0.001) {
        ceilings[sceneNow] = Math.max(minScale, scale * 0.97)
        scale = Math.max(minScale, scale * 0.85)
        resize()
      } else if (tier !== 'high' && tier !== 'ultra' && typical > budget * 2.5) {
        stop()
        frozen = true
        draw(performance.now())
        onFallback?.('static')
      }
    } else if (typical < budget * 1.1 && scale < top - 0.001) {
      calm += 1
      if (calm >= 3) {
        calm = 0
        scale = Math.min(top, scale * 1.1)
        resize()
      }
    }
  }

  function updateHud(now, delta) {
    if (!debug) return
    if (!hud) {
      hud = document.createElement('div')
      hud.setAttribute('aria-hidden', 'true')
      hud.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;padding:8px 10px;font:12px/1.45 ui-monospace,monospace;color:#e3bd6a;background:rgba(0,0,0,.78);border:1px solid rgba(227,189,106,.35);border-radius:6px;pointer-events:none;white-space:pre'
      document.body.appendChild(hud)
    }
    if (delta) recent.push(delta)
    if (recent.length > 90) recent.shift()
    if (now - hudTimer < 400) return
    hudTimer = now
    const sorted = [...recent].sort((a, b) => a - b)
    const med = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0
    const worst = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 0
    const inf = renderer.info()
    hud.textContent =
      `FPS ${med ? (1000 / med).toFixed(0) : '-'}  quadro ${med.toFixed(1)} ms  pior ${worst.toFixed(1)} ms\n` +
      `cena ${inf.scene}  nível ${tier}  escala ${scale.toFixed(2)}  ${canvas.width}x${canvas.height}\n` +
      `modo ${frozen ? 'parado' : 'animado'}  pós ${inf.post ? 'sim' : 'não'}  compilação paralela ${inf.parallel ? 'sim' : 'não'}\n` +
      `cenas ${inf.states}  quadros ${frames}\n` +
      `(o FPS para no limite da tela; quadro igual ao pior = sobra de folga)\n` +
      `GPU ${String(inf.gpu).slice(0, 70)}`
  }

  function loop(now) {
    raf = requestAnimationFrame(loop)
    const delta = now - lastFrame
    if (delta < 1000 / config.fps - 2) return
    if (lastFrame) {
      adapt(delta)
      updateHud(now, delta)
    }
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
  if (debug) updateHud(performance.now(), 0)
  // O relevo pré-calculado sai quando o navegador estiver livre, longe da colisão.
  const idle = window.requestIdleCallback ?? (cb => window.setTimeout(cb, 1500))
  const prepare = () => {
    renderer.warm()
    renderer.bake()
  }
  idle(prepare, { timeout: 4000 })
  // Se a compilação paralela ainda não acabou, tenta aquecer de novo um pouco depois.
  window.setTimeout(() => renderer.warm(), 2500)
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
      hud?.remove()
      if (canvas.parentElement) delete canvas.parentElement.dataset.waiting
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
