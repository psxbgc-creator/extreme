// 윙슈트 코스: 산꼭대기에서 호숫가 마을까지 이어지는 긴 골짜기. 높이 함수 하나(ground)를 물리와 화면이 같이 쓴다.
// 구간(판마다 배치가 바뀜): 0 급경사 · 1 고개(옆에 낮은 틈) · 2 협곡 · 3 바위기둥 숲 · 4 바위 문. 마지막은 평평한 마을(착지).
import * as THREE from "three";
import { pushGround, pushPost } from "../../../engine/ragdoll.js";
import { lit, U, rockHook, groundDetail } from "../../../engine/scenery.js";
import { spruce, boulder } from "../../../engine/props.js";
import { waterMaterial, makeVillage } from "../../../engine/extras.js";
import { makeFinish } from "../../../engine/finish.js";

// ---- 잡음·뼈대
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
// 골짜기 가운데의 x, 높이. s = 내려온 수평 거리(= -z). 평균 기울기 0.36 은 윙슈트의 보통 활공각과 비슷하다
export const cx = (s) =>
  190 * Math.sin(s * 0.00105 + 0.4) +
  75 * Math.sin(s * 0.0029 + 2.0) +
  24 * Math.sin(s * 0.0079);
export const dcx = (s) =>
  190 * 0.00105 * Math.cos(s * 0.00105 + 0.4) +
  75 * 0.0029 * Math.cos(s * 0.0029 + 2.0) +
  24 * 0.0079 * Math.cos(s * 0.0079);
const SL = 0.36;
const base = (s) => -(SL * s - (0.05 / 0.0017) * Math.cos(s * 0.0017 + 1));
const dbase = (s) => -(SL + 0.05 * Math.sin(s * 0.0017 + 1));

// ---- 구간
export const START = 60,
  FIRST = 900,
  GAP = 380,
  ORDER = [0, 3, 1, 2, 4],
  ROUNDS = 2,
  TOTAL = ORDER.length * ROUNDS,
  CEIL = 115;
export const NAMES = ["급경사", "고개", "협곡", "바위기둥 숲", "바위 문"];
let secs = [],
  R = rng(1),
  hint = 0;
function make(n, a) {
  const fin = n === TOTAL,
    type = fin ? 5 : ORDER[n % 5],
    tier = Math.floor(n / 5),
    S = { n, type, tier, a, rows: [], dn: 0 };
  if (fin) {
    S.len = 1300;
    S.flat = true;
    S.fa = a + 260;
    S.fb = a + 1300;
    S.gate = a + 620;
    S.lake = { s0: a + 520, s1: a + 900, d0: 60, d1: 240 };
  } else if (type === 0) {
    S.len = 720;
    S.extra = 0.3 + 0.06 * tier;
  } else if (type === 1) {
    S.len = 660;
    S.H = 48 + 6 * tier;
    S.peak = a + 330;
    S.dn = (R() < 0.5 ? -1 : 1) * (95 + R() * 60);
    S.nw = 38 - 4 * tier;
  } else if (type === 2) {
    S.len = 980;
    S.w = Math.max(34, 52 - 7 * tier);
    S.amp = 30 + 10 * tier;
    S.f = 0.0165 + R() * 0.004;
    S.ph = R() * 6.28;
  } else if (type === 3) {
    S.len = 860;
    const gap = tier ? 66 : 82;
    let g = (R() - 0.5) * 60;
    for (let s = a + 130; s < a + S.len - 90; s += gap) {
      g = Math.max(-75, Math.min(75, g + (R() - 0.5) * 2 * (tier ? 19 : 22)));
      const hw = 23 - 2 * tier,
        sp = [];
      if (!tier) {
        sp.push(
          { d: g - hw - 7 - R() * 6, r: 7 + R() * 3, h: 95 + R() * 40 },
          { d: g + hw + 7 + R() * 6, r: 7 + R() * 3, h: 95 + R() * 40 },
        );
        const far = (R() < 0.5 ? -1 : 1) * (hw + 55 + R() * 45);
        sp.push({ d: g + far, r: 8 + R() * 4, h: 100 + R() * 45 });
        if (R() < 0.6)
          sp.push({
            d: g - far * (0.8 + R() * 0.5),
            r: 7 + R() * 4,
            h: 90 + R() * 40,
          });
      } else {
        // 2바퀴째: 1바퀴째와 같은 식이되 훨씬 빽빽하다. 기둥 사이 틈이 여러 가지 — 넉넉한 틈, 조절을 잘해야 하는 틈, 지나갈 수 있어 보이지만 사실상 안 되는 틈
        const open = 13 + R() * 3,
          push = (d, r) =>
            sp.push({ d, r, h: 95 + R() * 45, ds: (R() - 0.5) * 10 }),
          ef = 0.86; // ef: 나는 높이에서의 기둥 굵기 비율
        for (const sg of [-1, 1]) {
          let r = 7 + R() * 3,
            d = g + sg * (open + r * ef);
          push(d, r);
          while (Math.abs(d - g) < 105) {
            const u = R(),
              w =
                u < 0.3
                  ? 2 + R() * 1.6
                  : u < 0.58
                    ? 7 + R() * 4
                    : u < 0.78
                      ? 13 + R() * 6
                      : 26 + R() * 14,
              r2 = 7 + R() * 3.5;
            d += sg * (r * ef + w + r2 * ef);
            r = r2;
            push(d, r);
          }
        }
      }
      S.rows.push({ s: s + (R() - 0.5) * 8, g, sp });
    }
  } else {
    S.len = 560;
    S.wall = a + 360;
    S.od = (R() - 0.5) * 56;
    S.ow = Math.max(14, 22 - 4 * tier);
    S.oh = Math.max(26, 38 - 5 * tier);
  }
  S.b = a + S.len;
  return S;
}
function finish(S) {
  const n = Math.ceil(S.len / 2) + 1,
    t = (S.dy = new Float32Array(n));
  if (S.type === 0)
    for (let i = 0; i < n; i++) {
      const u = Math.min(i * 2, S.len);
      t[i] =
        -S.extra *
        (u / 2 - (S.len / (4 * Math.PI)) * Math.sin((2 * Math.PI * u) / S.len));
    }
  else if (S.flat)
    for (let i = 1; i < n; i++) {
      const u = S.a + (i - 0.5) * 2,
        bump = sstep(S.fa - 240, S.fa, u);
      t[i] = t[i - 1] - dbase(u) * bump * 2;
    } // 마을: 내리막을 지워 평평하게
  S.dyEnd = t[n - 1];
  if (S.flat) {
    S.top = yOf(S, S.gate);
    S.waterY = S.top - 1.2;
  }
  for (const r of S.rows) {
    const th = Math.atan(dcx(r.s));
    for (const p of r.sp) {
      const ps = r.s + (p.ds || 0);
      p.x = cx(ps) + p.d;
      p.z = -ps;
    }
  }
  if (S.type === 4) {
    const th = Math.atan(dcx(S.wall));
    S.wx = cx(S.wall);
    S.wz = -S.wall;
    S.ux = Math.sin(th);
    S.uz = -Math.cos(th);
    S.rx = Math.cos(th);
    S.rz = Math.sin(th);
    S.wy = yOf(S, S.wall) - 3;
  }
}
const yOf = (S, s) => {
  const u = Math.min(Math.max(s - S.a, 0), S.len) / 2,
    i = Math.min(Math.floor(u), S.dy.length - 2),
    f = u - i;
  return base(s) + S.cum + S.dy[i] + (S.dy[i + 1] - S.dy[i]) * f;
};
export function resetSections(seed) {
  secs = [];
  R = rng((seed * 2654435761) >>> 0 || 7);
  hint = 0;
  while (secs.length <= TOTAL) {
    const p = secs[secs.length - 1],
      S = make(secs.length, p ? p.b + GAP : FIRST);
    S.cum = p ? p.cum + p.dyEnd : 0;
    finish(S);
    secs.push(S);
  }
}
function find(s) {
  if (!secs.length || s < secs[0].a) return -1;
  let i = Math.min(hint, secs.length - 1);
  while (i > 0 && secs[i].a > s) i--;
  while (i < secs.length - 1 && secs[i + 1].a <= s) i++;
  hint = i;
  return i;
}
export function secAt(s) {
  const i = find(s);
  return i >= 0 && s <= secs[i].b ? secs[i] : null;
}
export function cleared(s) {
  const i = find(s);
  return i < 0 ? 0 : s > secs[i].b ? i + 1 : i;
}
export const around = (s0, s1) => secs.filter((S) => S.b > s0 && S.a < s1);
export const village = () => secs[TOTAL];
export const goalS = () => secs[TOTAL].gate;
export function centerY(s) {
  const i = find(s);
  if (i < 0) return base(s);
  const S = secs[i];
  return s <= S.b ? yOf(S, s) : base(s) + S.cum + S.dyEnd;
}
const canyonC = (S, s) =>
  S.amp *
  Math.sin((s - S.a) * S.f + S.ph) *
  sstep(S.a + 60, S.a + 260, s) *
  (1 - sstep(S.b - 220, S.b - 40, s));
// 길잡이(제목 화면의 자동 비행과 시험용 봇이 쓴다): 그 자리에서 노릴 옆 위치와 땅 위 높이
export function guide(s) {
  const S = secAt(s + 40) || secAt(s);
  let d = 0,
    agl = 34;
  if (S) {
    if (S.type === 1 && s < S.peak + 60) {
      d = S.dn * sstep(S.a - 60, S.a + 180, s);
      agl = 30;
    } else if (S.type === 2) {
      d = canyonC(S, s + 30);
      agl = 26;
    } else if (S.type === 3) {
      for (const r of S.rows)
        if (r.s > s - 6) {
          d = r.g;
          break;
        }
      agl = 38;
    } else if (S.type === 4 && s < S.wall + 20) {
      d = S.od * sstep(S.a, S.a + 160, s);
      agl = s > S.wall - 260 ? S.oh * 0.5 + 3 : 34;
    } else if (S.flat) {
      d = 0;
      agl = 60;
    }
  }
  return { d, agl };
}

// 땅 높이
export function ground(x, z) {
  const s = -z,
    c = cx(s),
    d = x - c,
    a = Math.abs(d),
    S = secAt(s);
  let y = centerY(s),
    add = 0,
    fm = 0;
  if (S) {
    if (S.type === 1) {
      const t = Math.min(1, Math.max(0, (s - S.a) / S.len)),
        sh = Math.pow(Math.sin(Math.PI * t), 2.2);
      add +=
        S.H *
        sh *
        (1 - 0.76 * (1 - sstep(S.nw, S.nw + 34, Math.abs(d - S.dn))));
    } else if (S.type === 2) {
      const m =
          sstep(S.a + 20, S.a + 220, s) * (1 - sstep(S.b - 220, S.b - 20, s)),
        hw = 130 + (S.w / 2 - 130) * m;
      add += 195 * m * sstep(hw, hw + 18, Math.abs(d - canyonC(S, s)));
      fm = m * 0.7;
    } else if (S.type === 4) {
      const m =
        sstep(S.wall - 170, S.wall - 50, s) *
        (1 - sstep(S.wall + 30, S.wall + 100, s));
      add += 180 * m * sstep(72, 96, a);
      fm = m * 0.8 * (1 - sstep(60, 100, a));
    } else if (S.flat) {
      const sb = sstep(S.fa - 200, S.fa, s);
      fm = sb * (1 - sstep(260, 420, a));
      const L = S.lake,
        inS = sstep(L.s0, L.s0 + 50, s) * (1 - sstep(L.s1 - 50, L.s1, s)),
        inD = sstep(L.d0, L.d0 + 30, d) * (1 - sstep(L.d1 - 30, L.d1, d));
      add -= 4 * inS * inD;
    }
  }
  const fl = Math.max(0, a - 30);
  let lat = 250 * (1 - Math.exp((-fl * fl) / (2 * 240 * 240))) + 0.22 * fl;
  if (a > 50) {
    const r = fbm(x * 0.0035 + 9, z * 0.0035, 4);
    lat += (1 - Math.abs(2 * r - 1)) * 120 * sstep(50, 420, a);
  }
  lat += (fbm(x * 0.017 + 40, z * 0.017, 3) - 0.5) * 26 * sstep(12, 110, a);
  lat += (fbm(x * 0.085, z * 0.085, 2) - 0.5) * 1.8 - 3 * (1 - sstep(4, 16, a));
  return y + add + lat * (1 - fm);
}

// ---- 구간 조각
export const L = 256,
  NS = 48,
  NU = 64,
  NCH = 13;
const dOf = (u) => Math.sign(u) * (Math.abs(u) * 150 + Math.abs(u) ** 3 * 1150);
const C = (hex) => new THREE.Color(hex);
const PAL = {
  grass: C("#6f8d3b"),
  grass2: C("#93a34a"),
  dry: C("#b3a05a"),
  rock: C("#7c7772"),
  rock2: C("#5f5a58"),
  snow: C("#eef2f7"),
  floor: C("#4a5a2c"),
  scree: C("#8c8880"),
  sand: C("#b8a47c"),
  bed: C("#474b45"),
};
function spireGeo() {
  // 바위기둥: 밑이 넓고, 세로로 갈라진 몇 개의 기둥이 붙어 선 모양. 꼭대기는 잘린 면이 아니라 높이가 다른 봉우리들로 끝난다. 밑면 반지름 1, 높이 1
  const NA = 36,
    NY = 30,
    pos = [],
    col = [],
    idx = [],
    c0 = C("#4d4844"),
    c1 = C("#a29a8e"),
    tmp = new THREE.Color();
  // 기둥 줄기 다섯: [각도, 중심 거리, 굵기, 꼭대기 높이]
  const ribs = [
    [0.3, 0.2, 0.86, 1],
    [1.7, 0.42, 0.62, 0.9],
    [2.9, 0.46, 0.6, 0.8],
    [4.1, 0.4, 0.66, 0.94],
    [5.4, 0.46, 0.58, 0.72],
  ];
  for (let j = 0; j <= NY; j++) {
    const v = j / NY,
      y = v < 0.6 ? (v / 0.6) * 0.66 : 0.66 + ((v - 0.6) / 0.4) * 0.34;
    for (let i = 0; i <= NA; i++) {
      const a = ((i % NA) / NA) * Math.PI * 2;
      let R = 0;
      for (const [ra, d, w, top] of ribs) {
        const end = 1 - Math.pow(Math.min(1, Math.max(0, (y - top * 0.72) / (top * 0.28))), 2.6),
          ww = w * Math.sqrt(Math.max(0, end)),
          dc = Math.cos(a - ra) * d,
          q = ww * ww - d * d * Math.sin(a - ra) ** 2;
        if (q > 0) R = Math.max(R, dc + Math.sqrt(q));
      }
      const taper = 1.06 - 0.42 * Math.pow(y, 0.8),
        led = (y * 11 + 1.3 * vnoise(a * 1.2 + 3, y * 3)) % 1,
        n = vnoise(Math.cos(a) * 2.4 + 9, Math.sin(a) * 2.4 + y * 9),
        n2 = vnoise(Math.cos(a) * 6 + 2, Math.sin(a) * 6 + y * 24);
      R = Math.max(R, 0.02) * taper * (0.84 + 0.24 * n + 0.1 * n2 + 0.07 * led);
      if (j === NY) R = 0.02;
      pos.push(Math.cos(a) * R + 0.05 * Math.sin(y * 4.1), y, Math.sin(a) * R + 0.05 * Math.cos(y * 3.3));
      tmp.copy(c0).lerp(c1, Math.min(1, 0.12 + 0.55 * n + 0.2 * led + 0.25 * y));
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NA; i++) {
      const p = j * (NA + 1) + i,
        q = p + NA + 1;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal; // 이음매의 법선을 맞춘다
  for (let j = 0; j <= NY; j++) N.copyAt(j * (NA + 1) + NA, N, j * (NA + 1));
  return g;
}
function blockGeo(seed) {
  // 바위 문을 이루는 덩어리: 단위 상자를 잘게 나눠 울퉁불퉁하게
  const g = new THREE.BoxGeometry(1, 1, 1, 22, 28, 5),
    p = g.attributes.position,
    col = [],
    c0 = C("#5c5754"),
    c1 = C("#a59e93"),
    tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      n = vnoise(x * 5 + seed, y * 6 + z * 3) - 0.5,
      n2 = vnoise(x * 13 + z * 5, y * 15 + seed) - 0.5;
    const ex = Math.max(0, Math.abs(x) - 0.44) / 0.06,
      ey = Math.max(0, Math.abs(y) - 0.46) / 0.04, // 모서리는 깎여 둥글다
      rd = 1 - 0.55 * Math.min(1, ex * ex + ey * ey);
    p.setXYZ(i, x + n * 0.05, y + n2 * 0.03, z * rd + (n + n2 * 0.5) * 0.5);
    tmp.copy(c0).lerp(c1, 0.45 + n + n2 * 0.5 + 0.15 * Math.sin(y * 30));
    col.push(tmp.r, tmp.g, tmp.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export class Course {
  constructor(scene, opt = {}) {
    this.scene = scene;
    this.chunks = new Map();
    this.pool = [];
    this.low = !!opt.low;
    this.nTree = opt.low ? 230 : 340;
    this.nCrag = 22;
    this.total = 12000;
    this.terrMat = lit(
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      "terrain",
      (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec3 wp = vFogV + cameraPosition; float fd = length(vFogV);
        float dn = vnoise(wp.xz * 0.9) * 0.5 + vnoise(wp.xz * 3.7) * 0.3 + vnoise(wp.xz * 0.21) * 0.2;
        diffuseColor.rgb *= mix(1.0, 0.70 + 0.62 * dn, smoothstep(700.0, 60.0, fd));
        diffuseColor.rgb *= 0.88 + 0.26 * vnoise(wp.xz * 0.035) ;`,
        );
        groundDetail({ scale: 0.12, s0: 0.82, s1: 0.6, rock: [0.17, 0.155, 0.145], rock2: [0.4, 0.365, 0.33], far: 520, tuft: 0.8 })(sh);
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
      rockHook({ scale: 0.22, moss: 0.6, far: 900, bump: 0.8 }),
    );
    this.gHi = spruce(1);
    this.gLo = spruce(0);
    this.gRock = boulder(3, opt.low ? 2 : 3);
    this.spires = new THREE.InstancedMesh(spireGeo(), this.rockMat, 420);
    this.spires.frustumCulled = false;
    this.spires.castShadow = this.spires.receiveShadow = true;
    this.spires.count = 0;
    scene.add(this.spires);
    this.blocks = [0, 1, 2].map((i) => {
      const m = new THREE.Mesh(blockGeo(i * 7 + 2), this.rockMat);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.visible = false;
      scene.add(m);
      return m;
    });
    this.blocks2 = [0, 1, 2].map((i) => {
      const m = new THREE.Mesh(blockGeo(i * 5 + 31), this.rockMat);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.visible = false;
      scene.add(m);
      return m;
    });
    this.waterMat = waterMaterial();
    this.lake = new THREE.Mesh(new THREE.BufferGeometry(), this.waterMat);
    this.lake.frustumCulled = false;
    this.lake.visible = false;
    scene.add(this.lake);
    this.vil = makeVillage();
    this.vil.group.visible = false;
    scene.add(this.vil.group);
    this.fin = makeFinish({
      width: 30,
      height: 11,
      flags: 20,
      flagScale: 2.1,
      confetti: 420,
    });
    this.fin.group.visible = false;
    scene.add(this.fin.group);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._e = new THREE.Euler();
    this._c = new THREE.Color();
    this.cur = 0;
    this.secKey = "";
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
    const mk = (geo, mat, cnt, cast) => {
      const m = new THREE.InstancedMesh(geo, mat, cnt);
      m.frustumCulled = false;
      m.castShadow = cast;
      m.receiveShadow = true;
      return m;
    };
    const ch = {
      terr,
      hi: mk(this.gHi, this.treeMat, this.nTree, true),
      lo: mk(this.gLo, this.treeMat, this.nTree, false),
      rock: mk(this.gRock, this.rockMat, this.nCrag, true),
      col: [],
      i: -1,
    };
    this.scene.add(ch.terr, ch.hi, ch.lo, ch.rock);
    return ch;
  }
  _build(ch, ci) {
    ch.i = ci;
    const s0 = ci * L,
      g = ch.terr.geometry,
      P = g.attributes.position.array,
      N = g.attributes.normal.array,
      Cc = g.attributes.color.array,
      W = NU + 1,
      ds = L / NS;
    const hs = this._hs || (this._hs = new Float32Array((NS + 3) * W)),
      xs = this._xs || (this._xs = new Float32Array((NS + 3) * W));
    for (let i = -1; i <= NS + 1; i++) {
      const s = s0 + i * ds,
        c = cx(s);
      for (let j = 0; j < W; j++) {
        const x = c + dOf((j / NU) * 2 - 1),
          o = (i + 1) * W + j;
        xs[o] = x;
        hs[o] = ground(x, -s);
      }
    }
    const col = this._c,
      prog = Math.min(1, Math.max(0, s0 / this.total));
    let v = 0;
    for (let i = 0; i <= NS; i++) {
      const s = s0 + i * ds,
        cy = centerY(s),
        S = secAt(s);
      for (let j = 0; j < W; j++, v += 3) {
        const o = (i + 1) * W + j,
          x = xs[o],
          y = hs[o],
          z = -s,
          d = x - cx(s),
          a = Math.abs(d);
        P[v] = x;
        P[v + 1] = y;
        P[v + 2] = z;
        const jl = Math.max(0, j - 1),
          jr = Math.min(NU, j + 1),
          dydx =
            (hs[(i + 1) * W + jr] - hs[(i + 1) * W + jl]) /
            (xs[(i + 1) * W + jr] - xs[(i + 1) * W + jl]),
          dyds =
            (hs[(i + 2) * W + j] - hs[i * W + j]) / (2 * ds) - dydx * dcx(s);
        let nx = -dydx,
          ny = 1,
          nz = dyds;
        const nl = 1 / Math.hypot(nx, ny, nz);
        nx *= nl;
        ny *= nl;
        nz *= nl;
        N[v] = nx;
        N[v + 1] = ny;
        N[v + 2] = nz;
        // 색: 꼭대기는 눈과 바위, 내려올수록 풀밭 → 숲 바닥. 가파르면 바위
        const n1 = fbm(x * 0.012, z * 0.012, 3),
          n2 = vnoise(x * 0.11, z * 0.11),
          rel = y - cy;
        col
          .copy(PAL.grass)
          .lerp(PAL.grass2, sstep(0.35, 0.65, n1))
          .lerp(
            PAL.dry,
            sstep(0.5, 0.8, fbm(x * 0.004 + 5, z * 0.004, 2)) *
              (0.8 - 0.5 * prog),
          );
        col.lerp(
          PAL.floor,
          sstep(0.52, 0.4, fbm(x * 0.0026, z * 0.0026, 3)) * prog * 0.7,
        );
        col.lerp(PAL.scree, sstep(0.86, 0.72, ny) * 0.7);
        col.lerp(n2 > 0.5 ? PAL.rock : PAL.rock2, sstep(0.74, 0.56, ny));
        const snowAt = 30 + 300 * prog * 1.4;
        col.lerp(
          PAL.snow,
          sstep(snowAt, snowAt + 70, rel + n1 * 60 - 30) *
            sstep(0.45, 0.7, ny + 0.15),
        );
        if (S && S.flat) {
          const Lk = S.lake,
            inS =
              sstep(Lk.s0 - 10, Lk.s0 + 40, s) *
              (1 - sstep(Lk.s1 - 40, Lk.s1 + 10, s));
          col.lerp(
            PAL.sand,
            sstep(Lk.d0 - 14, Lk.d0 + 10, d) *
              (1 - sstep(Lk.d1 - 10, Lk.d1 + 14, d)) *
              inS *
              0.8,
          );
          col.lerp(
            PAL.bed,
            sstep(Lk.d0 + 12, Lk.d0 + 30, d) *
              (1 - sstep(Lk.d1 - 30, Lk.d1 - 12, d)) *
              inS,
          );
        }
        Cc[v] = col.r;
        Cc[v + 1] = col.g;
        Cc[v + 2] = col.b;
      }
    }
    g.attributes.position.needsUpdate =
      g.attributes.normal.needsUpdate =
      g.attributes.color.needsUpdate =
        true;
    // 나무(아래로 갈수록 빽빽), 큰 바위. 부딪히는 것들은 col 에: [x, 밑 높이, z, 높이, 반지름, 종류(0 나무 / 1 바위)]
    const r = rng(ci * 7919 + 13),
      m = this._m,
      q = this._q,
      p = this._p,
      sc = this._s,
      e = this._e;
    ch.col.length = 0;
    let nt = 0;
    const dens0 = 0.62 - 0.26 * Math.min(1, prog * 1.6);
    for (let t = 0; t < this.nTree * 2.6 && nt < this.nTree; t++) {
      const s = s0 + r() * L,
        u = r(),
        d = (r() < 0.5 ? -1 : 1) * (7 + u * u * 520),
        x = cx(s) + d,
        z = -s,
        S = secAt(s);
      if (fbm(x * 0.006 + 3, z * 0.006, 3) < dens0) continue;
      if (
        S &&
        ((S.type === 4 &&
          s > S.a + 40 &&
          s < S.wall + 70 &&
          Math.abs(d) < 80) ||
          (S.flat && s > S.a + 180 && Math.abs(d) < 300) ||
          (S.type === 2 && Math.abs(d) < 160) ||
          (S.type === 3 && Math.abs(d) < 130) ||
          (S.type === 1 && Math.abs(d - S.dn) < 55))
      )
        continue;
      const y = ground(x, z),
        sl = (ground(x + 3, z) - y) / 3;
      if (Math.abs(sl) > 0.95 || y - centerY(s) > 120 + 260 * prog) continue;
      const scl = 1.2 + r() * 1.3;
      p.set(x, y - 0.6, z);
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
      if (Math.abs(d) < 260) ch.col.push(x, y, z, 12 * scl, 2.7 * scl, 0);
      nt++;
    }
    ch.hi.count = ch.lo.count = nt;
    ch.hi.instanceMatrix.needsUpdate = ch.lo.instanceMatrix.needsUpdate = true;
    if (ch.hi.instanceColor) ch.hi.instanceColor.needsUpdate = true;
    if (ch.lo.instanceColor) ch.lo.instanceColor.needsUpdate = true;
    let nr = 0;
    for (let t = 0; t < this.nCrag; t++) {
      const s = s0 + r() * L,
        u = r(),
        d = (r() < 0.5 ? -1 : 1) * (14 + u * 300),
        x = cx(s) + d,
        z = -s,
        big = 3 + r() * r() * 11,
        S = secAt(s);
      if (
        S &&
        (S.flat ||
          S.type === 2 ||
          S.type === 4 ||
          (S.type === 3 && Math.abs(d) < 130) ||
          (S.type === 1 && Math.abs(d - S.dn) < 60))
      )
        continue;
      const y = ground(x, z);
      if (Math.abs(ground(x + 3, z) - ground(x - 3, z)) > 4.6) {
        r(), r(), r(), r(), r(); // 비탈이 가파르면 바위가 매달려 보이니 두지 않는다(난수 순서는 그대로)
        continue;
      }
      p.set(x, y - big * 0.25, z);
      e.set((r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.6);
      q.setFromEuler(e);
      sc.set(big, big * (0.8 + r() * 0.9), big * (0.8 + r() * 0.4));
      m.compose(p, q, sc);
      ch.rock.setMatrixAt(nr++, m);
      ch.col.push(
        x,
        y - big * 0.25,
        z,
        ((big * sc.y) / big) * 0.8 + big * 0.25,
        big * 0.9,
        1,
      );
    }
    ch.rock.count = nr;
    ch.rock.instanceMatrix.needsUpdate = true;
  }
  // 떨어진 몸이 부딪히는 것: 땅, 나무 줄기, 바위, 바위기둥, 바위 문
  collide(p, r, n) {
    let hit = pushGround(p, r, ground, n);
    const c = Math.floor(-p.z / L);
    for (let i = c - 1; i <= c + 1; i++) {
      const ch = this.chunks.get(i);
      if (!ch) continue;
      const a = ch.col;
      for (let k = 0; k < a.length; k += 6) {
        const dx = p.x - a[k],
          dz = p.z - a[k + 2];
        if (dx > 14 || dx < -14 || dz > 14 || dz < -14) continue;
        if (a[k + 5] === 0) {
          if (pushPost(p, r, a[k], a[k + 2], 0.42, a[k + 1] + a[k + 3], n)) hit = true;
        } else {
          const cy = a[k + 1] + a[k + 4] * 0.35,
            dy = p.y - cy,
            d = Math.hypot(dx, dy, dz) || 1e-5,
            R = a[k + 4] + r;
          if (d < R) (n.set(dx / d, dy / d, dz / d), p.addScaledVector(n, R - d), (hit = true));
        }
      }
    }
    const S = secAt(-p.z);
    if (S) {
      for (const row of S.rows)
        if (Math.abs(row.s + p.z) < 30)
          for (const k of row.sp) {
            const f = Math.min(1, Math.max(0, (p.y - k.y) / k.h));
            if (pushPost(p, r, k.x, k.z, k.r * (1.08 - 0.62 * f), k.y + k.h, n)) hit = true;
          }
      if (S.type === 4) {
        const ds = (p.x - S.wx) * S.ux + (p.z - S.wz) * S.uz,
          dl = (p.x - S.wx) * S.rx + (p.z - S.wz) * S.rz,
          e = 9.5 + r - Math.abs(ds);
        if (e > 0 && Math.abs(dl) < 118 && !(Math.abs(dl - S.od) < S.ow && p.y - S.wy < S.oh)) {
          const g = ds < 0 ? -1 : 1;
          n.set(S.ux * g, 0, S.uz * g);
          p.addScaledVector(n, e);
          hit = true;
        }
      }
    }
    return hit;
  }
  reset(seed) {
    resetSections(seed);
    this.total = village().b;
    for (const [i, ch] of this.chunks) {
      this.chunks.delete(i);
      this.pool.push(ch);
      ch.terr.visible = ch.hi.visible = ch.lo.visible = ch.rock.visible = false;
    }
    this.secKey = "x";
  }
  _sync(s) {
    const list = around(s - 300, s + 3400),
      key = list.map((S) => S.n).join(",");
    if (key === this.secKey) return;
    this.secKey = key;
    const m = this._m,
      q = this._q,
      p = this._p,
      sc = this._s,
      e = this._e;
    let n = 0,
      nb = 0;
    this.vil.group.visible = false;
    this.fin.group.visible = false;
    this.lake.visible = false;
    for (const S of list) {
      for (const row of S.rows)
        for (const k of row.sp) {
          if (n >= 420) break;
          k.y = ground(k.x, k.z) - 4;
          p.set(k.x, k.y, k.z);
          e.set(0, k.x * 0.7, 0);
          q.setFromEuler(e);
          sc.set(k.r, k.h + 4, k.r);
          m.compose(p, q, sc);
          this.spires.setMatrixAt(n++, m);
        }
      if (S.type === 4) {
        // 바위 문: 왼쪽·오른쪽 덩어리 + 위 덩어리. 가운데가 뚫린 문
        const B = nb ? this.blocks2 : this.blocks;
        nb++;
        const yaw = Math.atan2(S.rx, S.rz) - Math.PI / 2,
          T = 16,
          top = 175;
        const put = (mesh, l0, l1, y0, y1) => {
          const lc = (l0 + l1) / 2;
          mesh.position.set(
            S.wx + S.rx * lc,
            S.wy + (y0 + y1) / 2,
            S.wz + S.rz * lc,
          );
          mesh.rotation.set(0, -Math.atan2(S.rz, S.rx), 0);
          mesh.scale.set(l1 - l0, y1 - y0, T);
          mesh.visible = true;
        };
        put(B[0], -118, S.od - S.ow, -10, top);
        put(B[1], S.od + S.ow, 118, -10, top);
        put(B[2], S.od - S.ow - 4, S.od + S.ow + 4, S.oh + 3, top);
      }
      if (S.flat) this._village(S);
    }
    this.spires.count = n;
    this.spires.instanceMatrix.needsUpdate = true;
    if (nb < 2) this.blocks2.forEach((b) => (b.visible = false));
    if (nb < 1) this.blocks.forEach((b) => (b.visible = false));
  }
  _village(S) {
    const V = this.vil,
      at = (o, s, d, face = 0, k = 1) => {
        const x = cx(s) + d;
        o.position.set(x, ground(x, -s), -s);
        o.rotation.y = -Math.atan(dcx(s)) + face;
        o.scale.setScalar(k);
        o.visible = true;
      };
    V.gate.visible = false;
    V.cabins.forEach((c) => {
      c.visible = false;
    });
    V.chim = [];
    V.lamps.forEach((l, i) =>
      at(l, S.gate - 160 + i * 30, i % 2 ? 22 : -22, 0, 2),
    );
    // 착지장: 큰 결승 문과 바닥 체크 줄, 내려앉을 자리를 둥글게 둘러싼 깃발, 들어오는 길 양쪽의 깃발
    const F = this.fin;
    F.group.visible = true;
    at(F.arch, S.gate, 0);
    at(F.line, S.gate, 0);
    F.line.position.y += 0.12;
    F.line.rotation.set(-Math.PI / 2, 0, Math.atan(dcx(S.gate)));
    F.flags.forEach((f, i) => {
      if (i < 12) {
        const an = ((i + 0.5) / 12) * Math.PI * 2;
        at(f, S.gate + 6 + Math.cos(an) * 34, Math.sin(an) * 34, 0.4);
      } else {
        const k = i - 12,
          sg = k % 2 ? 1 : -1;
        at(f, S.gate - 70 - (k >> 1) * 42, sg * 30, 0.4 * sg);
      }
    });
    const Lk = S.lake,
      P = [],
      E = [],
      I = [],
      cols = 9;
    let r = 0;
    for (let u = Lk.s0 + 6; u <= Lk.s1 - 6; u += 12, r++)
      for (let j = 0; j < cols; j++) {
        const d = Lk.d0 + 8 + ((Lk.d1 - Lk.d0 - 16) * j) / (cols - 1);
        P.push(cx(u) + d, S.waterY, -u);
        E.push(0);
        if (r && j) {
          const k = r * cols + j;
          I.push(k - cols - 1, k - cols, k - 1, k - cols, k, k - 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("aEdge", new THREE.Float32BufferAttribute(E, 1));
    g.setIndex(I);
    this.lake.geometry.dispose();
    this.lake.geometry = g;
    this.lake.visible = true;
    V.group.visible = true;
  }
  setNight(n) {
    const k = 0.25 + 3.4 * n;
    this.vil.glow.color.setRGB(1.0 * k, 0.62 * k, 0.28 * k);
    this.vil.haloM.uniforms.uK.value = n;
  }
  update(s, budget = 1) {
    this._sync(s);
    const i0 = Math.floor((s - 200) / L),
      i1 = i0 + NCH - 1;
    for (const [i, ch] of this.chunks)
      if (i < i0 || i > i1) {
        this.chunks.delete(i);
        this.pool.push(ch);
        ch.terr.visible =
          ch.hi.visible =
          ch.lo.visible =
          ch.rock.visible =
            false;
      }
    for (let i = i0; i <= i1 && budget > 0; i++)
      if (!this.chunks.has(i)) {
        const ch = this.pool.pop() || this._new();
        this._build(ch, i);
        this.chunks.set(i, ch);
        ch.terr.visible = ch.rock.visible = true;
        budget--;
      }
    const here = Math.floor(s / L);
    for (const [i, ch] of this.chunks) {
      const near = i - here;
      ch.hi.visible = near <= 1;
      ch.lo.visible = near > 1;
    }
    this.cur = here;
  }
  // 그 자리의 여유 거리(가장 가까운 것까지)와 부딪혔는지. hit: 0 없음 / 1 땅 / 2 나무 / 3 바위
  probe(x, y, z, out) {
    const s = -z,
      g = ground(x, z);
    let c = y - g,
      hit = c < 0.9 ? 1 : 0,
      kind = 0;
    for (let i = this.cur - 1; i <= this.cur + 1; i++) {
      const ch = this.chunks.get(i);
      if (!ch) continue;
      const a = ch.col;
      for (let k = 0; k < a.length; k += 6) {
        const dx = a[k] - x,
          dz = a[k + 2] - z;
        if (dx > 40 || dx < -40 || dz > 40 || dz < -40) continue;
        const hy = y - a[k + 1],
          H = a[k + 3];
        let d;
        if (a[k + 5] === 0) {
          if (hy > H + 14) continue;
          const f = Math.min(1, Math.max(0, hy / H)),
            rr = a[k + 4] * (1 - f * 0.92) + 0.35;
          d = Math.hypot(dx, dz) - rr;
          if (hy > H) d = Math.hypot(d > 0 ? d : 0, hy - H);
          if (d < 0.7 && hy < H) hit = 2;
        } else {
          const cyy = a[k + 1] + a[k + 4] * 0.35;
          d = Math.hypot(dx, y - cyy, dz) - a[k + 4];
          if (d < 0.6) hit = 3;
        }
        if (d < c) {
          c = d;
          kind = a[k + 5] + 1;
        }
      }
    }
    const S = secAt(s);
    if (S) {
      for (const row of S.rows) {
        if (Math.abs(row.s - s) > 40) continue;
        for (const k of row.sp) {
          const hy = y - k.y;
          if (hy > k.h + 10) continue;
          const f = Math.min(1, Math.max(0, hy / k.h)),
            d = Math.hypot(k.x - x, k.z - z) - k.r * (1.08 - 0.62 * f);
          if (d < 0.8) hit = 3;
          if (d < c) {
            c = d;
            kind = 3;
          }
        }
      }
      if (S.type === 4) {
        const px = x - S.wx,
          pz = z - S.wz,
          ds = px * S.ux + pz * S.uz,
          dl = px * S.rx + pz * S.rz,
          hy = y - S.wy,
          inO = Math.abs(dl - S.od) < S.ow && hy < S.oh;
        if (Math.abs(ds) < 9.5) {
          if (!inO && Math.abs(dl) < 118) hit = 3;
          else if (inO) {
            const d = Math.min(S.ow - Math.abs(dl - S.od), S.oh - hy);
            if (d < c) {
              c = d;
              kind = 4;
            }
          }
        } else if (Math.abs(ds) < 40 && !inO) {
          const d = Math.abs(ds) - 9.5;
          if (d < c) c = d;
        }
      }
    }
    // 옆 벽(협곡·비탈)
    const th = Math.atan(dcx(s)),
      rx = Math.cos(th),
      rz = Math.sin(th);
    for (const off of [9, 18])
      for (const sg of [-1, 1]) {
        if (off >= c) continue;
        if (ground(x + rx * off * sg, z + rz * off * sg) > y - 1.5) {
          c = off * 0.9;
          kind = 5;
        }
      }
    out.c = c;
    out.hit = hit;
    out.kind = kind;
    out.g = g;
    return out;
  }
}
