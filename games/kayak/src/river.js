// 급류 카약의 물길: 숲 골짜기를 굽이쳐 내려가 호숫가 마을에 닿는 강. 물 높이·폭·유속을 0.5m 표로 만들어 물리와 화면이 같이 쓴다.
// 구간(순서 고정, 배치만 판마다 바뀜): 0 여울(물결) · 1 바위 여울 · 2 폭포 · 3 협곡 급류 · 4 소용돌이. 마지막은 잔잔한 호수와 마을.
import * as THREE from "three";
import { lit, U } from "../../../engine/scenery.js";
import { spruce, boulder } from "../../../engine/props.js";
import { makeVillage } from "../../../engine/extras.js";
import { makeFinish } from "../../../engine/finish.js";

const hash = (x, y) => {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
function vnoise(x, y) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  let fx = x - ix,
    fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy),
    b = hash(ix + 1, iy),
    c = hash(ix, iy + 1),
    d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y, o = 4) {
  let s = 0,
    a = 0.5;
  for (let i = 0; i < o; i++) {
    s += a * vnoise(x, y);
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
    a *= 0.5;
  }
  return s;
}
export const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

// 강 가운데의 x. s = 내려온 거리(= -z)
export const cx = (s) =>
  58 * Math.sin(s * 0.0031 + 0.4) +
  24 * Math.sin(s * 0.0083 + 2.0) +
  6 * Math.sin(s * 0.021);
export const dcx = (s) =>
  58 * 0.0031 * Math.cos(s * 0.0031 + 0.4) +
  24 * 0.0083 * Math.cos(s * 0.0083 + 2.0) +
  6 * 0.021 * Math.cos(s * 0.021);

export const START = 30,
  FIRST = 300,
  GAP = 110,
  ORDER = [0, 1, 2, 4, 3],
  ROUNDS = 2,
  TOTAL = ORDER.length * ROUNDS;
export const NAMES = ["여울", "바위 여울", "폭포", "협곡 급류", "소용돌이"];
const LEN = [280, 290, 230, 280, 250],
  STEP = 0.5,
  DROPW = 2.6;
let secs = [],
  fin = null,
  R = rng(1),
  N = 0,
  WY,
  CUR,
  HW,
  RAP,
  GOR,
  TAU,
  FALL;
export let rocks = [],
  pools = [],
  drops = [],
  holes = [];

const tab = (T, s) => {
  const f = Math.min(N - 1.001, Math.max(0, s / STEP)),
    i = f | 0,
    t = f - i;
  return T[i] + (T[i + 1] - T[i]) * t;
};
export const waterY = (s) => tab(WY, s),
  halfW = (s) => tab(HW, s),
  current = (s) => tab(CUR, s),
  rapid = (s) => tab(RAP, s),
  gorge = (s) => tab(GOR, s),
  tau = (s) => tab(TAU, s),
  fall = (s) => tab(FALL, s);
export function secAt(s) {
  for (const S of secs) if (s >= S.a && s < S.b) return S;
  return fin && s >= fin.a ? fin : null;
}
export const cleared = (s) => {
  let n = 0;
  for (const S of secs) if (s > S.b) n++;
  return n;
};
export const sections = () => secs,
  village = () => fin,
  goalS = () => fin.gate;

export function resetSections(seed) {
  R = rng(seed * 2654435761 + 77);
  secs = [];
  rocks = [];
  pools = [];
  drops = [];
  holes = [];
  let a = FIRST;
  // 처음 잔잔한 물에도 바위 몇 개(조종 익히기)
  for (let s = 185; s < FIRST - 40; s += 60)
    rocks.push({ s: s + R() * 20, d: (R() - 0.5) * 12, r: 1.1 + R() * 0.4 });
  for (let n = 0; n < TOTAL; n++) {
    const type = ORDER[n % ORDER.length],
      tier = Math.floor(n / ORDER.length),
      S = { n, type, tier, a, b: a + LEN[type], len: LEN[type] };
    secs.push(S);
    if (type === 0) {
      for (let s = a + 60; s < S.b - 30; s += 46 - 8 * tier)
        rocks.push({
          s: s + R() * 14,
          d: (R() - 0.5) * 11,
          r: 1.0 + R() * 0.5,
        });
      // 물마루. 2바퀴째는 더 촘촘하다. 높이는 대부분 1바퀴째와 같고, 크게 높은 것은 서너 개에 하나꼴 — 그 뒤에는 바위를 숨겨 둔다(멀리서 미리 봐 둬야 한다)
      let k = 0,
        hid = 0;
      for (let s = a + 78; s < S.b - 45; s += tier ? 40 : 64, k++) {
        const big = tier && k % 3 === 1,
          h = {
            s: s + R() * 8,
            d: (R() - 0.5) * 7,
            w: 4.0 + (big ? 1.2 : tier * 0.4),
            A: big ? 1.5 : 0.85,
          };
        holes.push(h);
        if (big && hid < 3) {
          hid++;
          rocks.push({
            s: h.s + 9 + R() * 2.5,
            d: h.d + (R() - 0.5) * h.w * 1.3,
            r: 1.0 + R() * 0.25,
            hidden: 1,
          });
        }
      }
    } else if (type === 1) {
      let g = (R() - 0.5) * 8;
      const gap = 27 - 4 * tier;
      for (let s = a + 45; s < S.b - 30; s += gap) {
        g = Math.max(-7, Math.min(7, g + (R() - 0.5) * 2 * (5 + tier)));
        const half = 3.5 - 0.35 * tier;
        for (const sg of [-1, 1]) {
          let d = g + sg * half;
          for (let k = 0; k < 2; k++) {
            const r = 1.2 + R() * 0.8;
            d += sg * (r + (k ? 1.2 + R() * 2.5 : 0));
            if (Math.abs(d) > 11.2 || (k && R() < 0.35)) break;
            rocks.push({ s: s + (R() - 0.5) * 5, d, r, row: 1 });
            d += sg * r;
          }
        }
        S.gaps = S.gaps || [];
        S.gaps.push({ s, g });
      }
      if (tier)
        for (let k = 0; k < 3; k++) {
          const s = a + 70 + k * 70 + R() * 20;
          holes.push({
            s,
            d: (R() - 0.5) * 12,
            w: 4.6,
            A: k === 1 ? 1.4 : 0.85,
          });
        }
    } else if (type === 2) {
      S.lip = a + 150;
      S.H = tier ? 3.2 : 3.0;
      drops.push({ s: a + 62, H: 1.3, need: false });
      drops.push({ s: S.lip, H: tier ? 2.6 : S.H, need: true, S });
      if (tier) {
        drops.push({ s: S.lip + 27, H: 2.6, need: true, S });
        drops.push({ s: S.lip + 55, H: 3.2, need: true, S });
      } // 2바퀴째: 폭포 셋이 잇달아 — 떨어질 때마다 다시 힘껏 젓기
      rocks.push({
        s: a + 100 + R() * 15,
        d: (R() < 0.5 ? -1 : 1) * (3 + R() * 3),
        r: 1.2,
      });
    } else if (type === 4) {
      const cnt = 2 + tier;
      let sg = R() < 0.5 ? -1 : 1;
      for (let i = 0; i < cnt; i++) {
        pools.push({
          s: a + 70 + i * (150 / cnt) + R() * 16,
          d: sg * (3.5 + R() * 3.5),
          r: 6 + tier * 0.6,
        });
        sg = -sg;
      }
      for (let i = 0; i < 2 + tier; i++)
        rocks.push({
          s: a + 50 + R() * 160,
          d: (R() < 0.5 ? -1 : 1) * (10 + R() * 3),
          r: 1.3 + R() * 0.6,
        });
    } else if (type === 3) {
      for (let s = a + 110; s < S.b - 60; s += 95 - 20 * tier)
        holes.push({ s: s + R() * 10, d: (R() - 0.5) * 3, w: 3.2 });
      let sg = R() < 0.5 ? -1 : 1;
      for (let s = a + 60; s < S.b - 40; s += 40 - 6 * tier) {
        rocks.push({
          s: s + R() * 10,
          d: sg * (2.4 + R() * 1.6),
          r: 0.95 + R() * 0.3,
        });
        sg = R() < 0.7 ? -sg : sg;
      }
    }
    a = S.b + GAP + (type === 2 ? 30 : 0);
  }
  fin = {
    n: TOTAL,
    type: 5,
    tier: 0,
    a,
    b: a + 460,
    gate: a + 330,
    flat: true,
  };
  const total = fin.b + 400;
  N = Math.ceil(total / STEP) + 4;
  WY = new Float32Array(N);
  CUR = new Float32Array(N);
  HW = new Float32Array(N);
  RAP = new Float32Array(N);
  GOR = new Float32Array(N);
  TAU = new Float32Array(N);
  FALL = new Float32Array(N);
  let y = 0,
    t = 0;
  for (let i = 0; i < N; i++) {
    const s = i * STEP;
    let hw = 11,
      cur = 8.0,
      rap = 0.12,
      sl = 0.012,
      gor = 0,
      fl = 0;
    for (const S of secs) {
      if (s < S.a - 40 || s > S.b + 70) continue;
      const m =
          sstep(S.a - 25, S.a + 30, s) * (1 - sstep(S.b - 30, S.b + 25, s)),
        mix = (v, to) => v + (to - v) * m,
        T = S.tier;
      if (S.type === 0) {
        hw = mix(hw, 9);
        cur = mix(cur, 12.5 + T);
        rap = mix(rap, 0.9);
        sl = mix(sl, 0.042);
      } else if (S.type === 1) {
        hw = mix(hw, 12.5);
        cur = mix(cur, 9.8 + 0.8 * T);
        rap = mix(rap, 0.5);
        sl = mix(sl, 0.028);
      } else if (S.type === 2) {
        hw = mix(hw, 9.5);
        cur = mix(cur, 9.5);
        rap = mix(rap, 0.3);
        sl = mix(sl, 0.014);
      } else if (S.type === 4) {
        hw = mix(hw, 15.5);
        cur = mix(cur, 7.2);
        rap = mix(rap, 0.14);
        sl = mix(sl, 0.006);
      } else if (S.type === 3) {
        hw = mix(hw, 6.6 - 0.5 * T);
        cur = mix(cur, 14.0 + T);
        rap = mix(rap, 0.72);
        sl = mix(sl, 0.05);
        gor = mix(gor, 1);
      }
    }
    for (const D of drops) {
      const u = s - D.s;
      if (u < -30 || u > 70) continue;
      const k = sstep(0, DROPW, u),
        k0 = sstep(0, DROPW, u - STEP);
      y -= D.H * (k - k0);
      fl = Math.max(
        fl,
        sstep(-0.6, 0.4, u) * (1 - sstep(DROPW - 0.2, DROPW + 1.2, u)),
      );
      rap = Math.max(
        rap,
        Math.min(1, D.H / 3) * (sstep(-0.5, DROPW, u) * (1 - sstep(8, 46, u))),
      );
      if (u > -18 && u < 0) cur += 1.5 * sstep(-18, 0, u);
    }
    if (s > fin.a - 30) {
      const m = sstep(fin.a - 30, fin.a + 170, s);
      hw += 52 * m;
      cur += (2.2 - cur) * m;
      rap *= 1 - m;
      sl += (0.001 - sl) * m;
    }
    y -= sl * STEP;
    WY[i] = y;
    CUR[i] = cur;
    HW[i] = hw;
    RAP[i] = rap;
    GOR[i] = gor;
    FALL[i] = fl;
    t += STEP / cur;
    TAU[i] = t;
  }
}

// 물마루(홀): 물이 턱을 넘으며 푹 꺼졌다가 되말려 솟는 자리. 메시에 구워 넣고 물리도 같은 값을 쓴다. [높이, 거품]
export function holeAt(s, d, out) {
  let y = 0,
    f = 0;
  for (const h of holes) {
    const u = s - h.s;
    if (u < -8 || u > 9) continue;
    const lat = 1 - sstep(h.w * 0.7, h.w, Math.abs(d - h.d));
    if (lat <= 0) continue;
    const A = h.A || 0.85;
    y +=
      lat *
      (A * Math.exp(-((u / (1.2 + A * 0.4)) ** 2)) -
        0.45 * Math.exp(-(((u + 3.4) / 1.9) ** 2)));
    f = Math.max(f, lat * Math.exp(-(((u - 1.2) / 2.6) ** 2)) * 1.25);
  }
  out[0] = y;
  out[1] = f;
  return out;
}
const _ho = [0, 0];
// 물결 높이(셰이더와 같은 식): 여울의 서 있는 물결 + 소용돌이의 움푹 팬 자리
export function waveH(s, d, t) {
  const r = rapid(s),
    e = Math.min(1, Math.abs(d) / halfW(s));
  let h =
    r *
    (1 - e * e * e * e) *
    (1 - fall(s)) *
    (0.26 *
      Math.sin(s * 0.85 + 1.3 * Math.sin(d * 0.45)) *
      (0.6 + 0.4 * Math.sin(d * 0.7 + s * 0.13)) +
      0.1 * Math.sin(s * 2.3 + d * 1.1 - t * 3.0));
  for (const p of pools) {
    const ds = s - p.s;
    if (ds < -30 || ds > 30) continue;
    const q = Math.hypot(ds, d - p.d) / p.r;
    h -= 0.8 * Math.exp(-q * q * 2.5);
  }
  return h + holeAt(s, d, _ho)[0];
}

// 땅 높이: 강바닥 → 자갈 강가 → 숲 비탈. 협곡에서는 바로 벽이 선다
export function ground(x, z) {
  const s = -z,
    d = x - cx(s),
    a = Math.abs(d),
    hw = halfW(s),
    wy = waterY(s);
  if (a < hw) {
    const e = a / hw;
    return wy - 0.2 - 1.6 * (1 - e * e);
  }
  const t = a - hw,
    g = gorge(s),
    lk = fin ? sstep(fin.a, fin.a + 180, s) : 0;
  let y = wy - 0.2 + 1.2 * sstep(0, 5 - 3.5 * g, t);
  y +=
    (64 * (1 - Math.exp((-t * t) / (2 * 105 * 105))) + 0.15 * t) *
    (1 - lk * 0.75 * (1 - sstep(150, 420, t)));
  y +=
    g * 24 * sstep(0.2, 4.5, t) * (0.8 + 0.4 * vnoise(s * 0.05, d > 0 ? 3 : 9));
  y +=
    (fbm(x * 0.02 + 40, z * 0.02, 3) - 0.5) * 15 * sstep(5, 60, t) +
    (fbm(x * 0.1, z * 0.1, 2) - 0.5) * 1.3 * sstep(0.5, 6, t);
  return y;
}

// 길잡이(제목 화면과 시험 봇): 바위·소용돌이를 피해 갈 옆 위치, 그리고 지금 힘껏 저어야 하는지
export function guide(s, d, v) {
  const hw = halfW(s + 12);
  let best = 0,
    bs = -1e9;
  for (let k = -5; k <= 5; k++) {
    const c = (k / 5) * (hw - 2.2);
    let sc = -Math.abs(c - d) * 0.22 - Math.abs(c) * 0.05;
    for (const r of rocks) {
      const ds = r.s - s;
      if (ds < -3 || ds > 34) continue;
      const gap = Math.abs(c - r.d) - r.r - 1.0;
      if (gap < 1.4) sc -= (1.4 - gap) * 9 * (1.2 - ds / 40);
    }
    for (const p of pools) {
      const ds = p.s - s;
      if (ds < -8 || ds > 42) continue;
      const gap = Math.abs(c - p.d) - p.r * 1.25;
      if (gap < 2) sc -= (2 - gap) * 5;
    }
    if (sc > bs) {
      bs = sc;
      best = c;
    }
  }
  let tap = false;
  for (const D of drops) {
    const ds = D.s - s;
    if (D.need && ds > 0 && ds < v * 0.42) tap = true;
  }
  for (const p of pools)
    if (Math.hypot(p.s - s, p.d - d) < p.r * 1.1) tap = true;
  for (const h of holes) {
    const ds = h.s - s;
    if (ds > -1 && ds < v * 0.4 && Math.abs(d - h.d) < h.w + 0.5) tap = true;
  }
  return { d: best, tap };
}

// ---- 화면 조각
export const L = 128,
  NS = 56,
  NU = 60,
  NCH = 9,
  WR = 128,
  WC = 16;
const dOf = (u) => Math.sign(u) * (Math.abs(u) * 34 + Math.abs(u) ** 3 * 250);
const C = (hex) => new THREE.Color(hex);
const PAL = {
  grass: C("#5f8a3a"),
  grass2: C("#86a548"),
  floor: C("#3f5628"),
  rock: C("#7d7870"),
  rock2: C("#5e5a56"),
  gravel: C("#a39b88"),
  wet: C("#5d5a50"),
  bed: C("#3c4a40"),
  sand: C("#b9a983"),
};

export function riverMaterial() {
  const m = new THREE.ShaderMaterial({
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...U,
      uW0: { value: new THREE.Vector4(0, 0, 1, 0) },
      uW1: { value: new THREE.Vector4(0, 0, 1, 0) },
      uBoat: { value: new THREE.Vector4(0, 0, 0, 1) },
      uBoatK: { value: 0 },
      uRain: { value: 0 },
      uRip: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 99, 0)) },
    },
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      attribute vec3 aQ; attribute vec4 aF; attribute vec3 aB; varying vec3 vQ; varying vec4 vF; varying vec3 vB; varying float vH; uniform float uTime; uniform vec4 uW0; uniform vec4 uW1;
      float wv(float s, float d){ return 0.26 * sin(s * 0.85 + 1.3 * sin(d * 0.45)) * (0.6 + 0.4 * sin(d * 0.7 + s * 0.13)) + 0.1 * sin(s * 2.3 + d * 1.1 - uTime * 3.0); }
      void main(){ vQ = aQ; vF = aF; vB = aB; vec3 p = position; float e = aF.y;
        float h = aF.x * (1.0 - e*e*e*e) * (1.0 - aF.w) * wv(aQ.z, aQ.x); p.y += h; vH = h;
        float q0 = length(p.xz - uW0.xy) / uW0.z, q1 = length(p.xz - uW1.xy) / uW1.z; p.y -= 0.8 * (uW0.w * exp(-q0*q0*2.5) + uW1.w * exp(-q1*q1*2.5));
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      varying vec3 vQ; varying vec4 vF; varying vec3 vB; varying float vH; uniform vec4 uW0; uniform vec4 uW1; uniform vec4 uBoat; uniform float uBoatK; uniform vec4 uRip[4]; uniform float uRain;
      // 빗방울 자국: 칸마다 한 점에서 제각각의 박자로 고리가 퍼졌다 사라진다. 크기가 다른 두 겹을 겹쳐 격자가 드러나지 않게
      float rainRing(vec2 p, float size, float sp){ vec2 g = p / size, id = floor(g); float h = hash21(id), ph = fract(uTime * sp + h * 7.0); vec2 c = (vec2(hash21(id + 3.7), hash21(id + 9.1)) - 0.5) * 0.5;
        float dd = length(fract(g) - 0.5 - c), rr = ph * 0.42; return smoothstep(0.05, 0.0, abs(dd - rr)) * (1.0 - ph) * (1.0 - ph) * step(0.35, h); }
      float wv(float s, float d){ return 0.26 * sin(s * 0.85 + 1.3 * sin(d * 0.45)) * (0.6 + 0.4 * sin(d * 0.7 + s * 0.13)) + 0.1 * sin(s * 2.3 + d * 1.1 - uTime * 3.0); }
      float wav(vec2 q){ return vnoise(q * 0.9) * 0.55 + vnoise(q * 2.3 + 7.0) * 0.3 + vnoise(q * 5.5 + 3.0) * 0.15; }
      float pool(vec4 w, vec2 p, out float dip){ vec2 q = p - w.xy; float r = length(q) / w.z, ang = atan(q.y, q.x); float sp = sin(ang * 3.0 + log(max(r, 0.04)) * 7.0 + uTime * 4.0);
        dip = exp(-r*r*2.5) * w.w; return w.w * (smoothstep(0.0, 0.8, sp) * exp(-r*r*0.55) * 1.25 + exp(-r*r*14.0)); }
      void main(){
        vec3 wp = vFogV + cameraPosition, V = normalize(-vFogV);
        float rap = vF.x, edge = vF.y, rock = vF.z, fal = vF.w, s = vQ.z, d = vQ.x, hw = vB.y, gor = vB.z;
        vec2 tng = normalize(vec2(vB.x, -1.0)), rgt = vec2(-tng.y, tng.x);
        vec2 fc = vec2(d, (vQ.y - uTime) * 7.0);
        // 잔물결(흐름을 따라 흘러간다) + 여울의 큰 물결 기울기(꼭짓점과 같은 식을 미분) → 법선
        float e = 0.12, h0 = wav(fc), hx = wav(fc + vec2(e, 0.0)), hz = wav(fc + vec2(0.0, e));
        float amp = 0.10 + rap * 0.22 + uRain * 0.07, kk = rap * (1.0 - edge*edge*edge*edge) * (1.0 - fal);
        vec2 gr = vec2((hx - h0) / e * amp + (wv(s, d + 0.25) - wv(s, d - 0.25)) * 2.0 * kk, (hz - h0) / e * amp + (wv(s + 0.25, d) - wv(s - 0.25, d)) * 2.0 * kk);
        vec2 gw = rgt * gr.x + tng * gr.y; vec3 n = normalize(vec3(-gw.x, 1.0, -gw.y));
        float light = 0.30 + dot(uHor, vec3(0.5));
        // 반사: 하늘 + 강가 숲(또는 협곡 벽). 반사된 눈길이 강가 나무 꼭대기보다 낮으면 숲이 비친다
        float fr = 0.03 + 0.97 * pow(clamp(1.0 - dot(n, V), 0.0, 1.0), 5.0);
        vec3 rd = reflect(-V, n); rd.y = abs(rd.y) + 0.02; rd = normalize(rd);
        float hl = max(length(rd.xz), 1e-3); vec2 hdir = rd.xz / hl; float la = dot(hdir, rgt);
        float tB = (hw - sign(la) * d) / max(abs(la), 0.07);
        float jc = dot(wp.xz + hdir * tB, tng);
        float jag = vnoise(vec2(jc * 0.33, 2.0)) * 0.65 + vnoise(vec2(jc * 1.3, 7.0)) * 0.35;
        float Hb = mix(5.0 + 12.0 * jag, 30.0, gor), tanE = max(Hb / (tB + 5.0), abs(la) * 0.33), rt = rd.y / hl;
        float hit = 1.0 - smoothstep(tanE * 0.82, tanE * 1.04, rt);
        vec3 bankC = mix(vec3(0.035, 0.085, 0.035) + vec3(0.07, 0.13, 0.03) * jag, vec3(0.19, 0.18, 0.17) * (0.6 + 0.6 * jag), gor) * (0.25 + dot(uHor, vec3(0.62)));
        bankC = mix(bankC, uHor * 0.85, 1.0 - exp(-tB * 0.0035));
        vec3 refl = mix(atmos(rd), bankC, hit) * 0.92;
        float spec = pow(max(dot(rd, uSunDir), 0.0), 160.0) * step(0.0, uSunDir.y) * (1.0 - hit);
        float glit = step(0.86, vnoise(wp.xz * 7.0 + h0 * 5.0 + uTime * 0.6)) * pow(max(dot(rd, uSunDir), 0.0), 14.0) * (1.0 - hit);
        // 물속: 얕은 곳은 자갈 바닥이 굴절되어 비치고 빛그물이 일렁인다. 깊어질수록 청록에 묻힌다
        float depth = 0.22 + 1.7 * (1.0 - edge * edge);
        vec2 bp = wp.xz + n.xz * depth * 0.7 - V.xz / max(V.y, 0.3) * depth * 0.45;
        float cA = vnoise(bp * 1.9), cB = vnoise(bp * 5.3 + 3.0);
        vec3 bed = mix(vec3(0.46, 0.40, 0.29), vec3(0.17, 0.19, 0.17), smoothstep(0.32, 0.68, cA)) * (0.72 + 0.56 * cB);
        float ca = pow(clamp(1.0 - abs(2.0 * vnoise(bp * 1.4 + vec2(h0 * 2.4, uTime * 0.35)) - 1.0), 0.0, 1.0), 6.0);
        bed *= 0.75 + ca * 1.1;
        vec3 trans = exp(-depth * vec3(1.9, 0.62, 0.72));
        vec3 scat = mix(vec3(0.012, 0.15, 0.18), vec3(0.03, 0.31, 0.29), h0);
        vec3 body = (bed * trans + scat * (1.0 - trans)) * light;
        body += vec3(0.04, 0.34, 0.30) * light * clamp(vH * 2.4, 0.0, 1.0);
        body = mix(body, vec3(dot(body, vec3(0.33))) * vec3(0.72, 0.90, 0.90), uRain * 0.5); spec *= 1.0 - uRain * 0.9; glit *= 1.0 - uRain;
        vec3 col = mix(body, refl, clamp(fr, 0.0, 1.0)) + uGlow * (spec * 7.0 + glit * 1.6) + vec3(0.9, 1.0, 1.0) * spec * 1.5;
        // 흰 물살: 흐름을 따라 길게 늘어지는 거품. 물마루·바위 둘레·폭포·물가
        float streak = vnoise(vec2(fc.x * 2.0, fc.y * 0.22)) * 0.48 + vnoise(vec2(fc.x * 4.6, fc.y * 0.6) + 5.0) * 0.32 + vnoise(vec2(fc.x * 10.0, fc.y * 1.7) + 9.0) * 0.2;
        float crest = clamp(0.5 + vH / max(kk * 0.5, 0.02), 0.0, 1.0);
        float f = rap * (0.20 + 0.36 * crest * crest) + rock * 1.15 + smoothstep(0.955, 1.0, edge) * 0.32 + fal * 1.3;
        float d0, d1; f += pool(uW0, wp.xz, d0) + pool(uW1, wp.xz, d1);
        vec2 rb = wp.xz - uBoat.xy; float al = dot(rb, uBoat.zw), sd = abs(rb.x * uBoat.w - rb.y * uBoat.z);
        float wake = smoothstep(0.32, 0.0, abs(sd - 0.3 - al * 0.3)) * smoothstep(0.5, 2.2, al) * smoothstep(11.0, 2.0, al) + smoothstep(1.0, 0.2, length(rb - uBoat.zw * 1.6)) * 0.7;
        f += wake * uBoatK;
        // 물 튄 자리에서 퍼져 나가는 둥근 물결
        for (int i = 0; i < 4; i++) { vec4 rp = uRip[i]; float life = max(0.0, 1.0 - rp.z / 1.8); float r = length(wp.xz - rp.xy), R = 0.4 + rp.z * 4.5;
          f += (smoothstep(0.55, 0.0, abs(r - R)) + 0.6 * smoothstep(0.4, 0.0, abs(r - R * 0.55)) + smoothstep(R * 0.5, 0.0, r) * 0.5) * rp.w * life; }
        float rr = uRain > 0.01 ? (rainRing(wp.xz, 0.9, 1.6) + rainRing(wp.xz + 5.3, 0.55, 2.1) * 0.7) * uRain * smoothstep(60.0, 8.0, length(vFogV)) : 0.0;
        col = col * (1.0 + rr * 0.5) + rr * vec3(0.10, 0.13, 0.14) * light; f += rr * 0.22;
        float foam = smoothstep(1.02 - f, 1.24 - f, streak + (h0 - 0.5) * 0.5);
        col = mix(col, vec3(0.40, 0.80, 0.75) * light, clamp(f, 0.0, 1.0) * 0.40);
        col *= 1.0 - (d0 + d1) * 0.6;
        vec3 fcol = vec3(0.94, 0.98, 0.99) * (0.36 + dot(uHor, vec3(0.40))) * (0.82 + 0.3 * clamp(dot(n, uSunDir) + 0.4, 0.0, 1.0)) * (0.86 + 0.28 * streak) + uGlow * 0.08;
        col = mix(col, fcol, clamp(foam, 0.0, 1.0) * 0.94);
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
        bool bad = !(gl_FragColor.r == gl_FragColor.r) || !(gl_FragColor.g == gl_FragColor.g) || !(gl_FragColor.b == gl_FragColor.b) || gl_FragColor.r > 1e4;
        if (bad) gl_FragColor = vec4(scat * light, 1.0);
      }`,
  });
  return m;
}

export class Course {
  constructor(scene, opt = {}) {
    this.scene = scene;
    this.chunks = new Map();
    this.pool = [];
    this.low = !!opt.low;
    this.nTree = opt.low ? 150 : 230;
    this.nRock = 44;
    this.total = 4000;
    this.terrMat = lit(
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      "terrain",
      (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec3 wp = vFogV + cameraPosition; float fd = length(vFogV);
        float dn = vnoise(wp.xz * 1.1) * 0.5 + vnoise(wp.xz * 4.3) * 0.3 + vnoise(wp.xz * 0.23) * 0.2;
        diffuseColor.rgb *= mix(1.0, 0.68 + 0.64 * dn, smoothstep(420.0, 30.0, fd));
        diffuseColor.rgb *= 0.88 + 0.26 * vnoise(wp.xz * 0.05);
        vec3 twn = inverseTransformDirection(normalize(vNormal), viewMatrix); float steep = smoothstep(0.78, 0.45, twn.y);
        float strata = vnoise(vec2(wp.y * 1.5 + vnoise(wp.xz * 0.12) * 4.0, (wp.x + wp.z) * 0.06)), crack = vnoise(vec2((wp.x - wp.z) * 0.8, wp.y * 0.1));
        diffuseColor.rgb *= mix(1.0, (0.5 + 0.8 * strata) * (0.7 + 0.5 * smoothstep(0.25, 0.6, crack)), steep);`,
        );
      },
    );
    const sway = (sh) => {
      sh.vertexShader =
        "uniform float uTime;\n" +
        sh.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29, bend = pow(max(position.y, 0.0) * 0.1, 2.0) * 0.10;
        transformed.x += (sin(uTime * 1.7 + ph) + 0.5 * sin(uTime * 3.1 + ph * 1.7)) * bend; transformed.z += cos(uTime * 1.3 + ph) * bend * 0.6;
        #endif`,
        );
    };
    this.treeMat = lit(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        alphaToCoverage: true,
      }),
      "tree",
      (sh) => {
        sway(sh);
        sh.vertexShader =
          "attribute vec2 aBr; varying vec2 vBr;\n" +
          sh.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n vBr = aBr;",
          );
        sh.fragmentShader =
          "varying vec2 vBr;\n" +
          sh.fragmentShader
            .replace(
              "#include <normal_fragment_begin>",
              "#include <normal_fragment_begin>\n normal = normalize(vNormal);",
            )
            .replace(
              "#include <color_fragment>",
              `#include <color_fragment>
        float nearD = length(vFogV), fade = smoothstep(140.0, 50.0, nearD), cov = 1.0; vec3 twp = vFogV + cameraPosition;
        if (vBr.y > 0.001) { float m = vBr.x * 5.6 - vBr.y * 1.7, id = floor(m), dt = abs(fract(m) - 0.5), vend = 0.72 + 0.28 * hash21(vec2(id, 3.0));
          float hw = 0.34 * (1.0 - smoothstep(vend - 0.3, vend, vBr.y)); hw = max(hw, 0.5 * (1.0 - smoothstep(0.06, 0.2, vBr.y)));
          float aa = fwidth(m) * 0.9 + 1e-4; cov = mix(1.0, 1.0 - smoothstep(hw - aa, hw + aa, dt), fade);
          diffuseColor.rgb *= mix(1.0, (0.66 + 0.6 * clamp(dt / max(hw, 0.05), 0.0, 1.0)) * (0.8 + 0.4 * hash21(vec2(id, 7.0))), fade); }
        if (cov < 0.06) discard; diffuseColor.a = cov;
        if (vBr.x < -0.5) diffuseColor.rgb *= 0.5 + 0.9 * vnoise(vec2((twp.x + twp.z) * 9.0, twp.y * 1.4));
        else diffuseColor.rgb *= mix(1.0, 0.66 + 0.7 * vnoise(twp.xz * 3.0 + twp.y * 2.0), smoothstep(300.0, 30.0, nearD));`,
            )
            .replace(
              "#include <opaque_fragment>",
              `float thru = pow(max(dot(normalize(vFogV), uSunDir), 0.0), 3.0);
        outgoingLight += diffuseColor.rgb * (uGlow * thru * 0.9 + uHor * 0.10);
        #include <opaque_fragment>`,
            );
      },
    );
    this.rockMat = lit(
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      "rock",
      (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec3 rwp = vFogV + cameraPosition; vec3 rwn = inverseTransformDirection(normalize(vNormal), viewMatrix);
        float mot = vnoise(rwp.xz * 0.9 + rwp.y * 0.7) * 0.5 + vnoise(rwp.xy * 2.6 + rwp.z * 1.9) * 0.3 + vnoise(rwp.zy * 7.0) * 0.2;
        diffuseColor.rgb *= (0.6 + 0.8 * mot);
        float moss = smoothstep(0.5, 0.88, rwn.y) * smoothstep(0.36, 0.6, vnoise(rwp.xz * 0.5 + 3.0) * 0.6 + mot * 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.27, 0.08) * (0.7 + 0.6 * mot), moss * 0.7);`,
        );
      },
    );
    this.gHi = spruce(1);
    this.gLo = spruce(0);
    this.gRock = boulder(3, opt.low ? 2 : 3);
    this.waterMat = riverMaterial();
    this.vil = makeVillage();
    this.vil.group.visible = false;
    scene.add(this.vil.group);
    this.fin = makeFinish({
      width: 24,
      height: 8.5,
      flags: 14,
      flagScale: 1.35,
    });
    this.fin.group.visible = false;
    scene.add(this.fin.group);
    this.fin.line.visible = false;
    this.buoys = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.42, 12, 8),
      lit(new THREE.MeshLambertMaterial({ color: 0xf2611f }), "plain"),
      40,
    );
    this.buoys.frustumCulled = false;
    this.fin.group.add(this.buoys);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._e = new THREE.Euler();
    this._c = new THREE.Color();
    this.cur = 0;
  }
  _new() {
    const g = new THREE.BufferGeometry(),
      n = (NS + 1) * (NU + 1);
    for (const k of ["position", "normal", "color"])
      g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const idx = new Uint16Array(NS * NU * 6);
    let k = 0;
    for (let i = 0; i < NS; i++)
      for (let j = 0; j < NU; j++) {
        const a = i * (NU + 1) + j,
          b = a + 1,
          c = a + NU + 1,
          d = c + 1;
        idx[k++] = a;
        idx[k++] = b;
        idx[k++] = c;
        idx[k++] = b;
        idx[k++] = d;
        idx[k++] = c;
      }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const terr = new THREE.Mesh(g, this.terrMat);
    terr.receiveShadow = true;
    terr.frustumCulled = false;
    const wg = new THREE.BufferGeometry(),
      wn = (WR + 1) * (WC + 1);
    wg.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(wn * 3), 3),
    );
    wg.setAttribute(
      "aQ",
      new THREE.BufferAttribute(new Float32Array(wn * 3), 3),
    );
    wg.setAttribute(
      "aF",
      new THREE.BufferAttribute(new Float32Array(wn * 4), 4),
    );
    wg.setAttribute(
      "aB",
      new THREE.BufferAttribute(new Float32Array(wn * 3), 3),
    );
    const wi = new Uint16Array(WR * WC * 6);
    k = 0;
    for (let i = 0; i < WR; i++)
      for (let j = 0; j < WC; j++) {
        const a = i * (WC + 1) + j,
          b = a + 1,
          c = a + WC + 1,
          d = c + 1;
        wi[k++] = a;
        wi[k++] = b;
        wi[k++] = c;
        wi[k++] = b;
        wi[k++] = d;
        wi[k++] = c;
      }
    wg.setIndex(new THREE.BufferAttribute(wi, 1));
    const water = new THREE.Mesh(wg, this.waterMat);
    water.frustumCulled = false;
    const mk = (geo, mat, cnt, cast) => {
      const m = new THREE.InstancedMesh(geo, mat, cnt);
      m.frustumCulled = false;
      m.castShadow = cast;
      m.receiveShadow = true;
      return m;
    };
    const ch = {
      terr,
      water,
      hi: mk(this.gHi, this.treeMat, this.nTree, true),
      lo: mk(this.gLo, this.treeMat, this.nTree, false),
      rock: mk(this.gRock, this.rockMat, this.nRock, true),
      i: -1,
    };
    this.scene.add(ch.terr, ch.water, ch.hi, ch.lo, ch.rock);
    return ch;
  }
  _build(ch, ci) {
    ch.i = ci;
    const s0 = ci * L,
      g = ch.terr.geometry,
      P = g.attributes.position.array,
      Nn = g.attributes.normal.array,
      Cc = g.attributes.color.array,
      W = NU + 1,
      ds = L / NS;
    const hs = this._hs || (this._hs = new Float32Array((NS + 3) * W)),
      xs = this._xs || (this._xs = new Float32Array((NS + 3) * W));
    for (let i = -1; i <= NS + 1; i++) {
      const s = s0 + i * ds,
        c = cx(s),
        hw = halfW(s);
      for (let j = 0; j < W; j++) {
        const u = (j / NU) * 2 - 1,
          x =
            c +
            Math.sign(u) * hw * Math.min(1, Math.abs(u) * 6) +
            dOf(Math.sign(u) * Math.max(0, Math.abs(u) - 1 / 6) * 1.2),
          o = (i + 1) * W + j;
        xs[o] = x;
        hs[o] = ground(x, -s);
      }
    }
    const col = this._c;
    let v = 0;
    for (let i = 0; i <= NS; i++) {
      const s = s0 + i * ds,
        wy = waterY(s),
        hw = halfW(s),
        gg = gorge(s);
      for (let j = 0; j < W; j++, v += 3) {
        const o = (i + 1) * W + j,
          x = xs[o],
          y = hs[o],
          z = -s,
          d = x - cx(s),
          a = Math.abs(d),
          t = a - hw;
        P[v] = x;
        P[v + 1] = y;
        P[v + 2] = z;
        const jl = Math.max(0, j - 1),
          jr = Math.min(NU, j + 1),
          dydx =
            (hs[(i + 1) * W + jr] - hs[(i + 1) * W + jl]) /
            Math.max(0.01, xs[(i + 1) * W + jr] - xs[(i + 1) * W + jl]),
          dyds =
            (hs[(i + 2) * W + j] - hs[i * W + j]) / (2 * ds) - dydx * dcx(s);
        let nx = -dydx,
          ny = 1,
          nz = dyds;
        const nl = 1 / Math.hypot(nx, ny, nz);
        nx *= nl;
        ny *= nl;
        nz *= nl;
        Nn[v] = nx;
        Nn[v + 1] = ny;
        Nn[v + 2] = nz;
        const n1 = fbm(x * 0.02, z * 0.02, 3),
          n2 = vnoise(x * 0.3, z * 0.3);
        col
          .copy(PAL.grass)
          .lerp(PAL.grass2, sstep(0.35, 0.65, n1))
          .lerp(PAL.floor, sstep(8, 40, t) * 0.75);
        col.lerp(
          n2 > 0.5 ? PAL.rock : PAL.rock2,
          Math.max(
            sstep(0.8, 0.6, ny),
            gg * sstep(0, 2, t) * (1 - sstep(22, 30, y - wy)),
          ),
        );
        col.lerp(PAL.gravel, (1 - sstep(2.5, 6.5, t + n2 * 2)) * (1 - gg));
        col.lerp(PAL.wet, 1 - sstep(0.0, 1.2, y - wy));
        if (t < 0) col.copy(PAL.bed);
        Cc[v] = col.r;
        Cc[v + 1] = col.g;
        Cc[v + 2] = col.b;
      }
    }
    g.attributes.position.needsUpdate =
      g.attributes.normal.needsUpdate =
      g.attributes.color.needsUpdate =
        true;
    // 바위: 물속의 것(부딪히는 것)과 강가의 것
    const r = rng(ci * 7919 + 13),
      m = this._m,
      q = this._q,
      p = this._p,
      sc = this._s,
      e = this._e;
    let nr = 0;
    const mine = [];
    for (const k of rocks) {
      if (k.s < s0 - 6 || k.s >= s0 + L + 6) continue;
      mine.push(k);
      if (k.s < s0 || k.s >= s0 + L || nr >= this.nRock) continue;
      const x = cx(k.s) + k.d,
        wy = waterY(k.s);
      p.set(x, wy - k.r * 0.35, -k.s);
      e.set(hash(k.s, 1) * 0.5, hash(k.s, 2) * 6.28, hash(k.s, 3) * 0.5);
      q.setFromEuler(e);
      sc.set(k.r * 1.12, k.r * (1.0 + hash(k.s, 4) * 0.5), k.r * 1.12);
      m.compose(p, q, sc);
      ch.rock.setMatrixAt(nr++, m);
    }
    for (let t = 0; t < 26 && nr < this.nRock; t++) {
      const s = s0 + r() * L,
        hw = halfW(s),
        gg = gorge(s),
        u = r(),
        d = (r() < 0.5 ? -1 : 1) * (hw + 0.6 + u * u * (gg > 0.5 ? 3 : 26)),
        x = cx(s) + d,
        big = 0.7 + r() * r() * 3.2,
        y = ground(x, -s);
      p.set(x, y - big * 0.3, -s);
      e.set((r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.6);
      q.setFromEuler(e);
      sc.set(big, big * (0.7 + r() * 0.6), big * (0.8 + r() * 0.4));
      m.compose(p, q, sc);
      ch.rock.setMatrixAt(nr++, m);
    }
    for (const D of drops) {
      if (D.s < s0 || D.s >= s0 + L) continue;
      const hw = halfW(D.s); // 폭포 턱 양옆의 큰 바위
      for (const sg of [-1, 1])
        for (let k = 0; k < 2 && nr < this.nRock; k++) {
          const big = 2.2 + D.H * 0.5 + k,
            x = cx(D.s) + sg * (hw + 0.8 + k * 2.6);
          p.set(x, waterY(D.s - 1) - 0.8, -(D.s + 0.6 + k));
          e.set(0.2 * k, sg + k, 0.2);
          q.setFromEuler(e);
          sc.set(big, big * 0.9, big);
          m.compose(p, q, sc);
          ch.rock.setMatrixAt(nr++, m);
        }
    }
    ch.rock.count = nr;
    ch.rock.instanceMatrix.needsUpdate = true;
    // 나무
    let nt = 0;
    const lk = fin && s0 > fin.a - L;
    for (let t = 0; t < this.nTree * 2.4 && nt < this.nTree; t++) {
      const s = s0 + r() * L,
        hw = halfW(s),
        gg = gorge(s),
        u = r(),
        d = (r() < 0.5 ? -1 : 1) * (hw + 5 + gg * 8 + u * u * 240),
        x = cx(s) + d,
        z = -s;
      if (fbm(x * 0.012 + 3, z * 0.012, 3) < 0.36) continue;
      if (lk && Math.abs(d) < hw + 46 && s > fin.a + 120) continue;
      const y = ground(x, z),
        sl = (ground(x + 2, z) - y) / 2;
      if (Math.abs(sl) > 1.5) continue;
      const scl = 0.75 + r() * 0.75;
      p.set(x, y - 0.4, z);
      e.set((r() - 0.5) * 0.08, r() * 6.28, (r() - 0.5) * 0.08);
      q.setFromEuler(e);
      sc.set(scl * (0.85 + r() * 0.3), scl, scl * (0.85 + r() * 0.3));
      m.compose(p, q, sc);
      ch.hi.setMatrixAt(nt, m);
      ch.lo.setMatrixAt(nt, m);
      const tint = 0.72 + r() * 0.5;
      this._c.setRGB(tint * (0.9 + r() * 0.25), tint, tint * (0.8 + r() * 0.2));
      ch.hi.setColorAt(nt, this._c);
      ch.lo.setColorAt(nt, this._c);
      nt++;
    }
    ch.hi.count = ch.lo.count = nt;
    ch.hi.instanceMatrix.needsUpdate = ch.lo.instanceMatrix.needsUpdate = true;
    if (ch.hi.instanceColor) ch.hi.instanceColor.needsUpdate = true;
    if (ch.lo.instanceColor) ch.lo.instanceColor.needsUpdate = true;
    // 물: 강 폭을 따라가는 띠. aQ = (옆 위치, 흘러온 시간, s), aF = (여울 세기, 가장자리 0~1, 바위 둘레 거품, 폭포)
    const wg = ch.water.geometry,
      WP = wg.attributes.position.array,
      AQ = wg.attributes.aQ.array,
      AF = wg.attributes.aF.array,
      AB = wg.attributes.aB.array,
      ho = [0, 0];
    let w = 0,
      f4 = 0;
    for (let i = 0; i <= WR; i++) {
      const s = s0 + i * (L / WR),
        c = cx(s),
        hw = halfW(s) + 0.5,
        wy = waterY(s),
        rp = rapid(s),
        ta = tau(s),
        fl = fall(s),
        dc = dcx(s),
        gg = gorge(s);
      for (let j = 0; j <= WC; j++, w += 3, f4 += 4) {
        const u = (j / WC) * 2 - 1,
          d = u * hw;
        holeAt(s, d, ho);
        WP[w] = c + d;
        WP[w + 1] = wy + ho[0];
        WP[w + 2] = -s;
        AQ[w] = d;
        AQ[w + 1] = ta;
        AQ[w + 2] = s;
        AB[w] = dc;
        AB[w + 1] = hw;
        AB[w + 2] = gg;
        let rk = 0;
        for (const k of mine) {
          const q2 = Math.hypot((s - k.s) * (s < k.s ? 1 : 0.45), d - k.d);
          rk = Math.max(rk, 1 - (q2 - k.r) / 2.4);
        }
        AF[f4] = rp;
        AF[f4 + 1] = Math.abs(u);
        AF[f4 + 2] = Math.min(1.3, Math.max(0, rk, ho[1]));
        AF[f4 + 3] = fl;
      }
    }
    wg.attributes.position.needsUpdate =
      wg.attributes.aQ.needsUpdate =
      wg.attributes.aF.needsUpdate =
      wg.attributes.aB.needsUpdate =
        true;
  }
  reset(seed) {
    resetSections(seed);
    this.total = fin.gate;
    for (const [i, ch] of this.chunks) {
      this.chunks.delete(i);
      this.pool.push(ch);
      this._show(ch, false);
    }
    this._village();
  }
  _show(ch, v) {
    ch.terr.visible =
      ch.water.visible =
      ch.hi.visible =
      ch.lo.visible =
      ch.rock.visible =
        v;
  }
  _village() {
    const V = this.vil,
      S = fin,
      at = (o, s, d, face = 0, k = 1, yo = 0) => {
        const x = cx(s) + d,
          wy = waterY(s);
        o.position.set(x, Math.max(ground(x, -s), wy - 0.3) + yo, -s);
        o.rotation.y = -Math.atan(dcx(s)) + face;
        o.scale.setScalar(k);
        o.visible = true;
      };
    const hwG = halfW(S.gate),
      F = this.fin;
    V.gate.visible = false;
    V.cabins.forEach((c) => {
      c.visible = false;
    });
    V.chim = [];
    this.hwG = hwG;
    V.lamps.forEach((l, i) => {
      const s = S.gate - 150 + i * 30,
        sg = i % 2 ? 1 : -1;
      at(l, s, sg * (halfW(s) + 2.5), sg > 0 ? -Math.PI / 2 : Math.PI / 2, 1.5);
    });
    // 도착: 물 위에 선 결승 문, 두 줄로 늘어선 깃발과 부표가 물길을 문으로 모아 준다
    at(F.arch, S.gate, 0, 0, 1, 0);
    F.arch.position.y = waterY(S.gate) - 0.8;
    const m = this._m,
      q = this._q,
      p = this._p,
      sc = this._s;
    let nb = 0;
    q.identity();
    sc.set(1, 1, 1);
    F.flags.forEach((f, i) => {
      const sg = i % 2 ? 1 : -1,
        k = i >> 1,
        s = S.gate - 165 + k * 30,
        lane = 13 + Math.max(0, S.gate - 20 - s) * 0.07;
      at(f, s, sg * lane, 0.3 * sg, 1, 0);
      f.position.y = waterY(s) - 0.9;
    });
    for (let k = 0; k < 20; k++)
      for (const sg of [-1, 1]) {
        const s = S.gate - 172 + k * 9.5,
          lane = 13 + Math.max(0, S.gate - 20 - s) * 0.07;
        p.set(cx(s) + sg * lane, waterY(s) + 0.05, -s);
        m.compose(p, q, sc);
        this.buoys.setMatrixAt(nb++, m);
      }
    this.buoys.count = nb;
    this.buoys.instanceMatrix.needsUpdate = true;
  }
  ripple(x, z, str = 1) {
    const u = this.waterMat.uniforms.uRip.value,
      i = (this._ri = ((this._ri || 0) + 1) % 4);
    u[i].set(x, z, 0, str);
  }
  tick(dt) {
    for (const v of this.waterMat.uniforms.uRip.value) v.z += dt;
  }
  setNight(n) {
    const k = 0.25 + 3.4 * n;
    this.vil.glow.color.setRGB(1.0 * k, 0.62 * k, 0.28 * k);
    this.vil.haloM.uniforms.uK.value = n;
  }
  update(s, budget = 1) {
    const i0 = Math.floor((s - 90) / L),
      i1 = i0 + NCH - 1;
    this.vil.group.visible = this.fin.group.visible = fin && s > fin.a - 900;
    for (const [i, ch] of this.chunks)
      if (i < i0 || i > i1) {
        this.chunks.delete(i);
        this.pool.push(ch);
        this._show(ch, false);
      }
    for (let i = i0; i <= i1 && budget > 0; i++)
      if (!this.chunks.has(i)) {
        const ch = this.pool.pop() || this._new();
        this._build(ch, i);
        this.chunks.set(i, ch);
        ch.terr.visible = ch.water.visible = ch.rock.visible = true;
        budget--;
      }
    const here = Math.floor(s / L);
    for (const [i, ch] of this.chunks) {
      const near = i - here;
      ch.hi.visible = near <= 1;
      ch.lo.visible = near > 1;
    }
    this.cur = here;
    // 가까운 소용돌이 둘을 물 셰이더에 알려 준다
    const u = this.waterMat.uniforms;
    let k = 0;
    u.uW0.value.w = u.uW1.value.w = 0;
    for (const p of pools) {
      if (p.s < s - 60 || p.s > s + 260 || k > 1) continue;
      (k ? u.uW1 : u.uW0).value.set(cx(p.s) + p.d, -p.s, p.r, 1);
      k++;
    }
  }
}
