// 구름 위 질주의 코스: 구름 바다 위로 솟은 고층 건물 옥상을 하나씩 뛰어 건넌다.
// 건물마다 곧은 상자(옥상 = 길이·반폭·높이). 옥상 끝에는 낮은 난간이 있어 점프하지 않으면 걸린다.
// 구간마다 모양이 다르다: 보통 옥상, 작은 건물이 줄지은 연속 점프, 나무 도약대, 옆으로 엇갈린 옥상, 장애물이 많은 긴 옥상.
// 옥상 밖은 까마득한 아래(FLOOR, 숲과 개울)다.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { lit, U } from "../../../engine/scenery.js";
import { makeProps } from "./roofprops.js";
import { pushBox, pushPost } from "../../../engine/ragdoll.js";

export const FLOOR = -320; // 땅(숲)의 높이
export const CLOUD_Y = -36; // 구름 바다 윗면
export const PAR_H = 0.55, // 옥상 끝 난간 높이
  PAR_T = 0.3, // 난간 두께
  RAMP_LEN = 6.5, // 나무 도약대 길이·높이·반폭
  RAMP_H = 0.95,
  RAMP_W = 1.35;
const { sin, cos, abs, min, max, floor, atan, PI } = Math;

// 건물들이 늘어선 큰 줄기(조금씩 휘어진다)
export const centerX = (s) => 34 * sin(s * 0.0011) + 11 * sin(s * 0.0031 + 1.0);
export const dcx = (s) =>
  34 * 0.0011 * cos(s * 0.0011) + 11 * 0.0031 * cos(s * 0.0031 + 1.0);

export const SECTIONS = [
  { name: "첫 옥상", a: -100, b: 230 },
  { name: "옥상 건너기", a: 230, b: 850 },
  { name: "연속 점프", a: 850, b: 1450 },
  { name: "도약대", a: 1450, b: 2150 },
  { name: "엇갈린 옥상", a: 2150, b: 2800 },
  { name: "장애물 옥상", a: 2800, b: 3500 },
  { name: "마지막 질주", a: 3500, b: 4300 },
  { name: "결승 옥상", a: 4300, b: 99999 },
];
export const sectionAt = (s) => SECTIONS.find((k) => s >= k.a && s < k.b);

// { a, b: 앞뒤 끝(달린 거리), h: 옥상 높이, w: 반폭, cx: 가운데 x, th: 방향, gap: 다음 건물까지,
//   ramp: 끝에 나무 도약대, long: 장애물 옥상, kind: 바닥 0 나무 판 / 1 콘크리트 / 2 방수 시트 }
export const BUILDINGS = [];
export let GOAL = 4000;
{
  let seed = 23;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (a, b) => a + (b - a) * rand();
  let s = -60,
    h = 0,
    side = 1;
  const push = (len, w, gap, dh, ox, o = {}) => {
    const mid = s + len / 2;
    BUILDINGS.push({
      a: s,
      b: s + len,
      len,
      mid,
      h,
      w,
      gap,
      cx: centerX(mid) + ox,
      th: atan(dcx(mid)) + (o.tilt || 0),
      i: BUILDINGS.length,
      tone: rand(),
      kind: o.kind ?? (rand() < 0.45 ? 0 : rand() < 0.6 ? 1 : 2),
      ramp: !!o.ramp,
      long: !!o.long,
    });
    s += len + gap;
    h = min(1.5, max(-14, h + dh));
  };
  const drift = (a, b) => min(0.6, max(-2.6, R(a, b) + (-5 - h) * 0.25)); // 높이는 -5m 둘레를 오르내린다
  const normal = () => push(R(40, 65), R(4.5, 6), R(4, 7), drift(-2, 0.4), R(-1, 1));
  const chain = () => {
    const n = 3 + floor(rand() * 3);
    for (let i = 0; i < n; i++) push(R(23, 32), R(3.4, 4.6), R(3.5, 5.5), R(-0.8, 0.2), R(-0.8, 0.8), { kind: i % 2 ? 1 : 0 });
  };
  const ramp = () => {
    push(R(60, 80), R(4.6, 5.8), R(37, 42), -R(2.5, 3.5), R(-0.6, 0.6), { ramp: true, kind: 0 });
    push(R(70, 85), R(5, 6), R(4, 6), drift(-1, 0.2), R(-0.5, 0.5)); // 도약대 뒤는 넉넉한 옥상
  };
  const offset = () => {
    const n = 3 + floor(rand() * 2);
    for (let i = 0; i < n; i++) {
      side = -side;
      push(R(32, 44), R(3.8, 4.6), R(4.5, 6.0), min(0, drift(-1, 0)), side * R(1.8, 2.4), { tilt: side * 0.035 });
    }
  };
  const long = () => push(R(170, 230), R(5.2, 6.4), R(4.5, 6.5), drift(-1.5, 0.2), R(-0.8, 0.8), { long: true, kind: 1 + floor(rand() * 2) });
  push(170, 6, 5, -1.2, 0, { kind: 0 }); // 출발 옥상: 달려서 빠르기를 올린다
  normal();
  normal();
  ramp(); // 초반에 도약대 하나
  while (s < 4300) {
    const k = SECTIONS.indexOf(sectionAt(s + 20));
    if (k === 1) normal();
    else if (k === 2) {
      chain();
      normal();
    } else if (k === 3) {
      normal();
      ramp();
    } else if (k === 4) {
      offset();
      normal();
    } else if (k === 5) {
      long();
      normal();
    } else {
      const r = rand();
      if (r < 0.25) chain();
      else if (r < 0.45) ramp();
      else if (r < 0.65) offset();
      else if (r < 0.8) long();
      else normal();
    }
  }
  push(260, 6, 0, 0, 0, { kind: 0 }); // 결승 옥상
  const L = BUILDINGS[BUILDINGS.length - 1];
  GOAL = L.a + 160;
}

// 건물 안 좌표: along(앞쪽 +), side(오른쪽 +)
export function local(B, x, z) {
  const rx = x - B.cx,
    rz = z + B.mid,
    sn = sin(B.th),
    cs = cos(B.th);
  return { along: rx * sn - rz * cs, side: rx * cs + rz * sn };
}
function nearIndex(s) {
  let lo = 0,
    hi = BUILDINGS.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (BUILDINGS[m].a <= s) lo = m;
    else hi = m - 1;
  }
  return lo;
}
// 그 자리 아래에 있는 옥상(없으면 null)
export function roofAt(x, z, pad = 0) {
  const i = nearIndex(-z);
  for (let j = max(0, i - 2); j <= min(BUILDINGS.length - 1, i + 1); j++) {
    const B = BUILDINGS[j],
      L = local(B, x, z);
    if (abs(L.along) <= B.len / 2 + pad && abs(L.side) <= B.w + pad) return B;
  }
  return null;
}
// 넘어진 몸·자전거와 세상의 부딪힘: 건물 몸통, 난간, 옥상 위 물건. 공 p(반지름 r)를 밖으로 밀어내고 n 에 면 방향을 적는다
const _lp = new THREE.Vector3(),
  _bc = new THREE.Vector3(),
  _bh = new THREE.Vector3();
export function collideRoof(p, r, n, obstacles) {
  let hit = false;
  const i0 = nearIndex(-p.z);
  for (let j = max(0, i0 - 1); j <= min(BUILDINGS.length - 1, i0 + 1); j++) {
    const B = BUILDINGS[j],
      L = local(B, p.x, p.z);
    if (abs(L.along) > B.len / 2 + 1 || abs(L.side) > B.w + 1 || p.y - r > B.h + 1.2) continue;
    // 건물 좌표(side, y, along)에서 상자들과
    _lp.set(L.side, p.y, L.along);
    let h = false;
    const box = (cx, cy, cz, hx, hy, hz) => {
      if (pushBox(_lp, r, _bc.set(cx, cy, cz), _bh.set(hx, hy, hz), n)) h = true;
    };
    const top = roofHeight(B, L);
    box(0, (top + FLOOR) / 2, 0, B.w + 0.3, (top - FLOOR) / 2, B.len / 2 + 0.3);
    const ph = PAR_H + 0.07;
    for (const sg of [-1, 1]) box(sg * (B.w - PAR_T / 2), B.h + ph / 2, 0, PAR_T / 2 + 0.05, ph / 2, B.len / 2);
    if (B.gap > 0) {
      const z = B.len / 2 - PAR_T / 2;
      if (!B.ramp) box(0, B.h + ph / 2, z, B.w, ph / 2, PAR_T / 2 + 0.05);
      else for (const sg of [-1, 1]) box((sg * (B.w + RAMP_W)) / 2, B.h + ph / 2, z, (B.w - RAMP_W) / 2, ph / 2, PAR_T / 2 + 0.05);
    }
    if (h) {
      const cs = cos(B.th),
        sn = sin(B.th),
        nx = n.x * cs + n.z * sn,
        nz = n.x * sn - n.z * cs;
      n.set(nx, n.y, nz);
      p.set(B.cx + _lp.z * sn + _lp.x * cs, _lp.y, -B.mid - _lp.z * cs + _lp.x * sn);
      hit = true;
    }
  }
  for (const o of obstacles) {
    if (abs(o.z - p.z) > 2 || abs(o.x - p.x) > 2 || p.y < o.top - 3.5) continue;
    if (pushPost(p, r, o.x, o.z, o.r, o.top, n)) hit = true;
  }
  return hit;
}
export const buildingAt = (s) => {
  const B = BUILDINGS[nearIndex(s)];
  return s >= B.a && s <= B.b ? B : null;
};
// 옥상 위 높이(도약대 포함)
export function roofHeight(B, L) {
  if (B.ramp && abs(L.side) < RAMP_W) {
    const t = (L.along - (B.len / 2 - RAMP_LEN)) / RAMP_LEN;
    if (t > 0) return B.h + RAMP_H * min(1, t) ** 1.25;
  }
  return B.h;
}
export function ground(x, z) {
  const B = roofAt(x, z);
  return B ? roofHeight(B, local(B, x, z)) : FLOOR;
}
// 난간에 걸리는 자리인가(도약대 길은 난간이 없다)
export const inParapet = (B, L, pad = 0) =>
  abs(L.side) > B.w - PAR_T - pad || (B.gap > 0 && L.along > B.len / 2 - PAR_T - pad && !(B.ramp && abs(L.side) < RAMP_W + 0.05));

// ── 옥상과 건물, 주변 고층 건물, 옥상 위 물건
export function buildCourse(scene) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const obstacles = [];
  const bins = new Map();
  // 옥상 물건은 300m 마디마다 따로 묶는다: 화면 밖·먼 마디는 그리지 않는다
  const props = makeProps(),
    CH = 300,
    chunks = [];
  let sd2 = 101;
  const rand2 = () => (sd2 = (sd2 * 16807) % 2147483647) / 2147483647; // 겉모습용 난수(장애물 자리를 정하는 난수는 건드리지 않는다)
  const add = (key, geo) => {
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const o = new THREE.Object3D();
  const place = (geo, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => {
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz, "YXZ");
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    return geo.clone().applyMatrix4(o.matrix);
  };
  const box = new THREE.BoxGeometry(1, 1, 1),
    disc = new THREE.CircleGeometry(0.5, 18).rotateX(-PI / 2); // 바닥에 깔리는 얼룩
  // 건물 좌표(along, side) → 세상 좌표
  const at = (B, al, sd) => [
    B.cx + al * sin(B.th) + sd * cos(B.th),
    -B.mid - al * cos(B.th) + sd * sin(B.th),
  ];
  const put = (key, geo, B, al, sd, y, sx, sy, sz, rot = 0, rx = 0, rz = 0) => {
    const [x, z] = at(B, al, sd);
    add(key, place(geo, x, y, z, -B.th + rot, sx, sy, sz, rx, rz));
    return [x, z];
  };
  const putP = (name, B, al, sd, y, sx = 1, sy = 1, sz = 1, rot = 0, rx = 0, rz = 0) => {
    const [x, z] = at(B, al, sd),
      i = max(0, floor(-z / CH));
    (chunks[i] = chunks[i] || []).push(place(props[name], x, y, z, -B.th + rot, sx, sy, sz, rx, rz));
  };
  const block = (B, al, sd, r, top) => {
    const [x, z] = at(B, al, sd);
    obstacles.push({ x, z, r, top });
  };
  const H = (B) => B.h - FLOOR;
  const DECK = ["deck", "deckC", "deckT"];
  for (const B of BUILDINGS) {
    const W = B.w * 2,
      L = B.len,
      y0 = B.h;
    // 몸통: 옥상보다 살짝 넓은 상자를 땅까지. 꼭대기 한 층은 띠를 두른다
    put("tower", box, B, 0, 0, FLOOR + H(B) / 2 - 0.4, W + 0.6, H(B), L + 0.6);
    put("cap", box, B, 0, 0, y0 - 0.55, W + 0.9, 0.5, L + 0.9);
    put(DECK[B.kind], box, B, 0, 0, y0 - 0.12, W, 0.24, L);
    // 난간: 양옆과 달려 나가는 끝. 들어오는 쪽은 낮은 턱만. 도약대 길은 비운다
    for (const sg of [-1, 1]) {
      put("par", box, B, 0, sg * (B.w - PAR_T / 2), y0 + PAR_H / 2 - 0.1, PAR_T, PAR_H + 0.2, L);
      put("capstone", box, B, 0, sg * (B.w - PAR_T / 2), y0 + PAR_H + 0.03, PAR_T + 0.1, 0.07, L);
    }
    if (B.gap > 0) {
      const segs = B.ramp
        ? [
            [-B.w, -RAMP_W],
            [RAMP_W, B.w],
          ]
        : [[-B.w, B.w]];
      for (const [p, q] of segs) {
        put("par", box, B, L / 2 - PAR_T / 2, (p + q) / 2, y0 + PAR_H / 2 - 0.1, q - p, PAR_H + 0.2, PAR_T);
        put("capstone", box, B, L / 2 - PAR_T / 2, (p + q) / 2, y0 + PAR_H + 0.03, q - p + 0.1, 0.07, PAR_T + 0.1);
      }
    }
    put("par", box, B, -L / 2 + 0.15, 0, y0 + 0.06, W, 0.2, 0.3);
    // 나무 도약대: 판자를 비스듬히 깔고 밑을 막았다. 앞에 노란 화살표
    if (B.ramp) {
      const N = 7,
        a0 = L / 2 - RAMP_LEN,
        ang = atan(RAMP_H / RAMP_LEN);
      for (let k = 0; k < N; k++) {
        const sd = -RAMP_W + ((k + 0.5) * 2 * RAMP_W) / N;
        put("plank", box, B, a0 + RAMP_LEN / 2, sd, y0 + RAMP_H / 2 + 0.02, (2 * RAMP_W) / N - 0.04, 0.06, RAMP_LEN / cos(ang) + 0.1, (rand() - 0.5) * 0.03, ang);
      }
      for (const sg of [-1, 1]) {
        put("plankD", box, B, L / 2 - 0.15, sg * (RAMP_W - 0.1), y0 + RAMP_H / 2, 0.12, RAMP_H, 0.25);
        put("plankD", box, B, L / 2 - RAMP_LEN * 0.45, sg * (RAMP_W - 0.1), y0 + RAMP_H * 0.25, 0.12, RAMP_H * 0.5, 0.2);
      }
      put("plankD", box, B, L / 2 - 0.12, 0, y0 + RAMP_H / 2, RAMP_W * 2, RAMP_H, 0.06);
      for (let k = 0; k < 3; k++) put("arrow", box, B, a0 - 4 - k * 2.4, 0, y0 + 0.015, 0.5, 0.02, 1.2);
    }
    // ── 옥상 살림살이(부딪히지 않는 것): 난간 밑 배관, 쌓인 벽돌, 양동이, 화분, 접이 의자, 위성 안테나, 태양판, 덮개
    for (const sg of [-1, 1])
      if (rand() < 0.7) {
        const pl = L * (0.4 + rand() * 0.5);
        for (let a = -pl / 2 + 1; a <= pl / 2 - 1; a += 2) putP("pipe", B, a, sg * (B.w - PAR_T - 0.12), y0);
      }
    for (let al = -L / 2 + 3; al < L / 2 - 3; al += 3 + rand() * 7) {
      const sg = rand() < 0.5 ? -1 : 1,
        sd = sg * (B.w - PAR_T - 0.35 - rand() * 0.25),
        r = rand();
      if (r < 0.18) {
        for (let k = 0; k < 3 + floor(rand() * 4); k++)
          {
            // 바닥에 한 켜, 그 위에 한 장(떠 있지 않게 아래 벽돌에 얹는다)
            const da = (rand() - 0.5) * 0.6,
              ds = (rand() - 0.5) * 0.3;
            const ro = rand();
            putP("brick", B, al + (k === 3 ? 0.06 : (k % 3) * 0.26 - 0.26 + da * 0.08), sd + (k > 3 ? 0.16 : 0) + ds * 0.15, y0 + (k === 3 ? 0.137 : 0.046), 1, 1, 1, PI / 2 + (ro - 0.5) * 0.3);
          }
      } else if (r < 0.3) putP("bucket", B, al, sd, y0, 1, 1, 1, rand2() * 6);
      else if (r < 0.4) {
        putP(rand2() < 0.5 ? "pot0" : "pot1", B, al, sd, y0, 1, 1, 1, rand2() * 6);
      } else if (r < 0.48) {
        putP("chair", B, al, sd, y0, 1, 1, 1, rand() * 2 + rand() * 0.2);
      } else if (r < 0.56) {
        putP("dish", B, al, sd, y0, 1, 1, 1, sg * 1.2);
      } else if (r < 0.64 && B.w > 4) {
        putP("solar", B, al, sd - sg * 0.3, y0 + 0.36, 1, 1, 1, sg > 0 ? 0 : PI, 0, 0.5);
        putP("solarF", B, al, sd - sg * 0.3, y0, 1, 1, 1, sg > 0 ? 0 : PI);
      } else if (r < 0.7) {
        const ro = rand();
        rand();
        putP(rand2() < 0.6 ? "tarp0" : "tarp1", B, al, sd - sg * 0.35, y0, 1, 1, 1, PI / 2 + (ro - 0.5) * 0.3);
      }
    }
    // 바닥 얼룩·물웅덩이(장식)
    for (let k = 0; k < L / 9; k++) {
      const al = (rand() - 0.5) * L * 0.9,
        sd = (rand() - 0.5) * (W - 1.5),
        s2 = 0.6 + rand() * 2.2;
      put(rand() < 0.55 ? "puddle" : "patch", disc, B, al, sd, y0 + 0.004 + k * 0.0001, s2 * (0.6 + rand()), 1, s2 * (0.7 + rand()), rand() * 3);
    }
    // ── 부딪히는 물건
    const first = B.i === 0;
    const landing = (al) => al < -L / 2 + (B.len < 30 ? 14 : 30); // 내려앉는 자리
    const kick = (al) => B.ramp && al > L / 2 - RAMP_LEN - 16; // 도약대 앞은 비운다
    const thing = (al, sd, kind) => {
      if (kind === 0) {
        // 환기구: 갓을 씌운 낮은 원통(뛰어넘을 수 있다)
        const rr = 0.2 + rand() * 0.1;
        putP("vent", B, al, sd, y0, rr, 0.59, rr, rand2());
        block(B, al, sd, rr + 0.05, y0 + 0.64);
      } else if (kind === 1) {
        // 실외기
        const sx = 0.9 + rand() * 0.4,
          sz = 0.6 + rand() * 0.25,
          sy = 0.62 + rand() * 0.2,
          ro = (rand() - 0.5) * 0.3;
        putP(rand2() < 0.5 ? "unit0" : "unit1", B, al, sd, y0, sx, (sy + 0.05) / 0.945, sz, ro);
        block(B, al, sd, max(sx, sz) * 0.55, y0 + sy + 0.05);
      } else if (kind === 2) {
        // 벽돌 굴뚝 둘
        for (const d of [-0.33, 0.33]) {
          putP("chimney", B, al + d, sd, y0, 1, 0.93, 1, d > 0 ? PI / 2 : 0);
        }
        block(B, al, sd, 0.72, y0 + 1.75);
      } else if (kind === 3) {
        // 나무 궤짝 더미
        const r1 = rand();
        putP("crate0", B, al - 0.12, sd, y0, 0.9, 0.6, 0.9, (r1 - 0.5) * 0.3);
        const o2 = (rand() - 0.5) * 0.4,
          r2 = rand();
        putP("crate1", B, al + 0.72, sd + o2, y0, 0.6, 0.5, 0.6, (r2 - 0.5) * 0.3); // 두 궤짝이 서로 파고들지 않게 떼어 놓는다
        if (rand() < 0.5) putP("crate1", B, al - 0.14, sd, y0 + 0.59, 0.6, 0.45, 0.6, (rand() - 0.5) * 0.6);
        block(B, al + 0.2, sd, 0.85, y0 + 1.05);
      } else if (kind === 4) {
        // 계단실: 문 달린 큰 상자(반드시 피한다)
        putP(rand2() < 0.5 ? "hut0" : "hut1", B, al, sd, y0, 1, 1, 1, sd < 0 ? PI : 0); // 문은 안쪽을 본다
        for (const k of [-1, 0, 1]) block(B, al + k * 1.1, sd, 1.35, y0 + 2.7);
      } else if (kind === 5) {
        // 물탱크: 네 다리 위 원통
        putP(rand2() < 0.6 ? "tank0" : "tank1", B, al, sd, y0, 1, 1, 1, rand2() < 0.5 ? 0 : PI);
        block(B, al, sd, 0.85, y0 + 2.35);
      }
    };
    if (B.long) {
      // 장애물 옥상: 좌우로 엇갈려 막고, 가끔 옥상을 가로지르는 낮은 덕트(뛰어넘는다)
      let lane = 1;
      for (let al = -L / 2 + 34; al < L / 2 - 26; al += 30 + rand() * 8) {
        if (rand() < 0.22 && al > -L / 2 + 50 && al < L / 2 - 60) {
          const nd = Math.round((W - 0.7) / 1.1);
          for (let q = 0; q < nd; q++) putP("duct", B, al, -(W - 0.7) / 2 + ((q + 0.5) * (W - 0.7)) / nd, y0, (W - 0.7) / nd, 1, 1);
          for (let sd = -B.w + 0.5; sd < B.w - 0.4; sd += 0.55) block(B, al, sd, 0.42, y0 + 0.45);
          al += 12; // 뛰어넘은 뒤 자리를 잡을 틈
          continue;
        }
        lane = -lane;
        // 빠져나갈 틈(폭 3.2m)이 왼쪽·오른쪽으로 번갈아 난다. 나머지는 막는다
        const c = lane * (1.2 + rand() * 1.0);
        for (let sd = -B.w + 0.75; sd <= B.w - 0.75; sd += 1.5)
          if (abs(sd - c) > 1.6 + 0.85) thing(al + (rand() - 0.5) * 1.2, sd, [1, 3, 5, 2, 1][floor(rand() * 5)]);
      }
    } else {
      // 보통 옥상: 가장자리에 많이, 가운데는 드물게(빠져나갈 길은 늘 남긴다)
      for (let al = -L / 2 + (first ? 90 : 8); al < L / 2 - 10; al += 7 + rand() * 11) {
        if (kick(al)) continue;
        const land = landing(al),
          sg = rand() < 0.5 ? -1 : 1,
          edge = land || B.w < 4 || rand() < 0.7;
        let sd = edge ? sg * (B.w - 0.95 - (land ? 0 : rand() * 0.4)) : (rand() * 2 - 1) * (B.w - 2.4);
        let kind = floor(rand() * (land ? 2 : 4));
        if (!land && !edge && B.w > 4.4 && rand() < 0.3) {
          kind = rand() < 0.5 ? 4 : 5;
          sd = sg * (B.w - 2.0);
        }
        thing(al, sd, kind);
      }
    }
    // 안테나(난간 바로 안쪽, 길게 그림자를 드리운다)
    if (rand() < 0.6) {
      const al = (rand() - 0.3) * L * 0.6,
        sd = (rand() < 0.5 ? -1 : 1) * (B.w - 0.6);
      putP("mast", B, al, sd, y0);
      block(B, al, sd, 0.2, y0 + 3.2);
    }
  }
  // ── 둘레의 고층 건물들: 구름 바다 위로 여기저기 솟아 있다
  {
    const N = 170;
    for (let i = 0; i < N; i++) {
      const s = -200 + rand() * 4900,
        side = rand() < 0.5 ? -1 : 1,
        off = side * (30 + Math.pow(rand(), 1.6) * 650),
        w = 12 + rand() * 26,
        d = 12 + rand() * 30,
        x = centerX(s) + off,
        z = -s,
        Bn = buildingAt(s),
        top = (Bn ? Bn.h : -5) - 70 + rand() * 95 - abs(off) * 0.03;
      if (top < CLOUD_Y + 4) continue;
      const ry = (rand() - 0.5) * 0.3,
        hh = top - FLOOR;
      add("tower", place(box, x, FLOOR + hh / 2, z, ry, w, hh, d));
      add("cap", place(box, x, top + 0.2, z, ry, w + 0.4, 0.5, d + 0.4));
      add("roofTop", place(box, x, top + 0.46, z, ry, w - 0.6, 0.05, d - 0.6));
      // 옥상 난간 띠, 모서리 기둥, 기계실. 큰 건물은 위에 한 단 물러난 층을 얹는다
      const ca = cos(ry),
        sa = sin(ry),
        on = (u, v) => [x + u * ca + v * sa, z - u * sa + v * ca];
      for (const sg of [-1, 1]) {
        let q = on((sg * w) / 2, 0);
        add("cap", place(box, q[0], top + 0.85, q[1], ry, 0.4, 1.0, d + 0.4));
        q = on(0, (sg * d) / 2);
        add("cap", place(box, q[0], top + 0.85, q[1], ry, w + 0.4, 1.0, 0.4));
        for (const s2 of [-1, 1]) {
          q = on((sg * w) / 2, (s2 * d) / 2);
          add("cap", place(box, q[0], top - 30 + 0.7, q[1], ry, 1.5, 62, 1.5));
        }
      }
      let ty = top + 0.4;
      if (rand() < 0.6 && w > 20) {
        const h2 = 6 + rand2() * 12,
          w2 = w * (0.5 + rand2() * 0.2),
          d2 = d * (0.5 + rand2() * 0.2);
        add("tower", place(box, x, ty + h2 / 2, z, ry, w2, h2, d2));
        add("cap", place(box, x, ty + h2, z, ry, w2 + 0.7, 0.8, d2 + 0.7));
        ty += h2 + 0.4;
      }
      if (rand() < 0.8) add("far", place(props.farHut, x - 1, ty, z, ry + (rand2() < 0.5 ? PI : 0), 1, 1, 1));
      if (rand2() < 0.45) {
        const q = on(w * 0.36, -d * 0.34);
        add("far", place(props.tank0, q[0], top + 0.45, q[1], ry, 2, 2, 2));
      }
    }
  }
  // ── 재질
  const towerM = lit(
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    "std_tower",
    (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
      { vec3 wp = vFogV + cameraPosition; vec3 wn = inverseTransformDirection(normal, viewMatrix);
        // 옆면: 층마다 발코니 띠, 창문 격자, 세로 기둥, 빗물 자국. 꼭대기는 해를 받아 밝고 아래는 안개 속 파랑
        float side = 1.0 - step(0.6, abs(wn.y));
        vec2 g = vec2(abs(wn.x) > abs(wn.z) ? wp.z : wp.x, wp.y);
        vec2 cell = vec2(2.7, 3.1), c = fract(g / cell), id = floor(g / cell);
        float win = step(0.16, c.x) * step(c.x, 0.84) * step(0.3, c.y) * step(c.y, 0.86) * side;
        float slab = smoothstep(0.0, 0.04, c.y) * smoothstep(0.17, 0.12, c.y) * side;
        float pil = step(0.92, fract(g.x / 10.8)) * side;
        float r = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
        float on = step(0.86, r), rec = win * (1.0 - smoothstep(0.86, 0.68, c.y) * smoothstep(0.16, 0.26, c.x)); // 창은 벽보다 들어가 있어 위와 한쪽에 그늘이 진다
        float mul = win * max(smoothstep(0.03, 0.015, abs(c.x - 0.5)), smoothstep(0.03, 0.015, abs(c.y - 0.66))); // 창살
        float sill = step(0.12, c.x) * step(c.x, 0.88) * smoothstep(0.24, 0.26, c.y) * smoothstep(0.31, 0.295, c.y) * side;
        float cur = win * step(0.45, fract(r * 7.3)) * step(0.86 - 0.5 * fract(r * 13.1), c.y); // 반쯤 내린 블라인드
        vec3 con = mix(vec3(0.56, 0.57, 0.62), vec3(0.7, 0.68, 0.66), vnoise(id * 0.37)) * (0.88 + 0.12 * vnoise(wp.xz * 0.2 + wp.y * 0.07));
        con *= 1.0 - 0.18 * smoothstep(0.55, 0.9, vnoise(vec2(g.x * 0.9, g.y * 0.05))); // 빗물 자국
        vec3 glass = mix(vec3(0.1, 0.13, 0.22), vec3(0.42, 0.5, 0.66), r * 0.6);
        glass = mix(glass, vec3(1.0, 0.66, 0.34), on);
        glass = mix(glass, vec3(0.62, 0.58, 0.52) * (0.8 + 0.2 * step(0.5, fract(c.y * 22.0))), cur * 0.8);
        vec3 col = mix(con, glass, win * 0.9); col = mix(col, vec3(0.2, 0.2, 0.23), mul * 0.8); col *= 1.0 - 0.6 * rec; col = mix(col, con * 1.2, sill);
        col = mix(col, con * 1.18, slab);
        col *= 1.0 - pil * 0.25;
        diffuseColor.rgb = col;
        totalEmissiveRadiance += win * on * vec3(1.0, 0.6, 0.28) * 0.3; }`,
      );
    },
  );
  // 옥상 바닥 셋: 나무 판 / 콘크리트 / 방수 시트. 모두 얼룩·이끼·때가 낀다
  const floorM = (key, body) =>
    lit(new THREE.MeshLambertMaterial({ color: 0xffffff }), key, (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
      { vec3 wp = vFogV + cameraPosition; vec3 col;
        ${body}
        float dirt = vnoise(wp.xz * 0.35) * 0.6 + vnoise(wp.xz * 1.7) * 0.4;
        col *= 0.8 + 0.3 * dirt;
        col = mix(col, vec3(0.28, 0.32, 0.16), smoothstep(0.72, 0.9, vnoise(wp.xz * 0.6 + 4.0)) * 0.55); // 이끼
        col = mix(col, col * 0.55, smoothstep(0.68, 0.82, vnoise(wp.xz * 0.22 + 9.0)) * 0.6); // 젖은 얼룩
        diffuseColor.rgb = col; }`,
      );
    });
  const deckM = floorM(
    "std_deck",
    `float k = wp.x * 5.0, plank = floor(k), sx = fract(k);
        float tone = fract(sin(plank * 91.7) * 4375.5);
        float fw = fwidth(k), far = clamp(fw * 1.5, 0.0, 1.0); // 멀어지면 판 틈은 한데 뭉개진다(어른거리지 않게)
        float joint = mix(smoothstep(0.02, 0.09 + fw, sx) * smoothstep(0.98, 0.91 - fw, sx), 0.86, far);
        float cl = 2.2 + tone * 1.6, cz = fract(wp.z / cl + tone * 7.0), cut = smoothstep(0.0, 0.008 + fwidth(wp.z) / cl, cz);
        float nail = smoothstep(0.018, 0.01, length(vec2((abs(sx - 0.5) - 0.27) / 5.0, (min(cz, 1.0 - cz) - 0.014) * cl))); // 판 이음매가 자주 지나가 빠르기가 보인다
        col = mix(vec3(0.8, 0.62, 0.26), vec3(0.95, 0.8, 0.38), tone);
        col = mix(col, vec3(0.55, 0.58, 0.32), vnoise(wp.xz * 0.15) * 0.45);
        col *= (0.84 + 0.24 * vnoise(vec2(wp.x * 4.0, wp.z * 0.18))) * mix(0.4, 1.0, joint * cut);
        col *= 0.86 + 0.28 * vnoise(vec2(wp.x * 38.0, wp.z * 1.1 + tone * 40.0)) * (1.0 - far); col = mix(col, vec3(0.16, 0.13, 0.11), nail * (1.0 - far)); // 결과 못
        col = mix(col, vec3(0.62, 0.6, 0.56), smoothstep(0.55, 0.85, vnoise(vec2(plank * 0.7, wp.z * 0.12))) * 0.35); // 볕에 바랜 판
        normal = normalize(normal + (viewMatrix * vec4((0.5 - sx) * 0.16 * (1.0 - far) * smoothstep(0.3, 0.5, abs(sx - 0.5)), 0.0, 0.0, 0.0)).xyz);`,
  );
  const deckCM = floorM(
    "std_deckC",
    `vec2 t = fract(wp.xz / 2.4); float seam = smoothstep(0.0, 0.03, t.x) * smoothstep(0.0, 0.03, t.y);
        // 금: 비스듬히 꺾이며 가는 선. 군데군데만 난다(고리 모양으로 돌지 않게 한 방향으로 흐른다)
        vec2 cq = wp.xz + (vec2(vnoise(wp.xz * 1.3), vnoise(wp.xz * 1.3 + 9.0)) - 0.5) * 0.9 + (vec2(vnoise(wp.xz * 5.0), vnoise(wp.xz * 5.0 + 4.0)) - 0.5) * 0.2;
        float cw = 0.012 + fwidth(cq.x), cl1 = abs(fract(dot(cq, vec2(0.16, 0.07))) - 0.5) * 5.7, cl2 = abs(fract(dot(cq, vec2(-0.06, 0.13))) - 0.5) * 7.0;
        float crack = max(smoothstep(cw, 0.0, cl1) * step(0.55, vnoise(wp.xz * 0.21 + 3.0)), smoothstep(cw, 0.0, cl2) * step(0.6, vnoise(wp.xz * 0.19 + 8.0)));
        float grit = vnoise(wp.xz * 31.0) * 0.6 + vnoise(wp.xz * 13.0) * 0.4;
        col = vec3(0.98, 0.82, 0.56) * (0.9 + 0.2 * vnoise(floor(wp.xz / 2.4) * 1.7)) * mix(0.55, 1.0, seam) * (1.0 - crack * 0.6) * (0.84 + 0.3 * grit);
        col = mix(col, vec3(0.14, 0.13, 0.12), smoothstep(0.035, 0.0, abs(fract(wp.x * 0.13 + vnoise(wp.xz * 0.05)) - 0.5)) * 0.7); // 타르로 메운 줄`,
  );
  const deckTM = floorM(
    "std_deckT",
    `float roll = fract(wp.x / 1.05); float lap = smoothstep(0.0, 0.04, roll) * smoothstep(1.0, 0.97, roll);
        float grit = vnoise(wp.xz * 34.0);
        col = (0.8 + 0.38 * grit) * mix(vec3(0.6, 0.5, 0.38), vec3(0.78, 0.64, 0.46), vnoise(wp.xz * 0.9)) * mix(0.62, 1.0, lap);
        col = mix(col, vec3(0.62, 0.6, 0.55), smoothstep(0.6, 0.8, vnoise(wp.xz * 2.5)) * 0.35); // 자갈`,
  );
  const grime = (c) =>
    lit(new THREE.MeshLambertMaterial({ color: c }), "std_grime", (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
      { vec3 wp = vFogV + cameraPosition;
        vec3 wn = inverseTransformDirection(normal, viewMatrix); float sd = step(abs(wn.y), 0.6), al = abs(wn.x) > abs(wn.z) ? wp.z : wp.x;
        float gr = vnoise(vec2(al * 9.0, wp.y * 11.0)) * 0.6 + vnoise(vec2(al * 27.0, wp.y * 29.0)) * 0.4;
        diffuseColor.rgb *= (0.70 + 0.3 * vnoise(wp.xz * 1.3 + wp.y * 2.0) + 0.24 * gr) * (1.0 - 0.32 * sd * smoothstep(0.5, 0.85, vnoise(vec2(al * 3.1, wp.y * 0.7)))); // 거친 미장 + 흘러내린 빗물 자국
        float jt = fract(al / 1.8), fw = fwidth(al) / 1.8; diffuseColor.rgb *= 1.0 - 0.5 * sd * smoothstep(0.008 + fw, 0.0, min(jt, 1.0 - jt)); // 줄눈
        float pat = smoothstep(0.66, 0.7, vnoise(vec2(al * 0.7, wp.y * 2.4) + 5.0)) * sd; // 미장이 떨어져 벽돌이 드러난 자리
        vec2 bq = vec2(al / 0.24, wp.y / 0.085); bq.x += 0.5 * mod(floor(bq.y), 2.0); vec2 bf = fract(bq); float mo = step(0.07, bf.x) * step(0.14, bf.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.4, 0.36, 0.31), vec3(0.42, 0.17, 0.11) * (0.8 + 0.4 * hash21(floor(bq))), mo), pat * 0.85); }`,
      );
    });
  const M = (c, o = {}) => lit(new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o }), "std");
  // 얼룩·웅덩이: 둥근 판의 가장자리를 들쭉날쭉 흐리게
  const blot = (c, a, o) => {
    const m = lit(new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...o }), "std_blot", (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <opaque_fragment>",
        `{ vec3 wp = vFogV + cameraPosition; float r = length(vUv - 0.5) * 2.0 + (vnoise(wp.xz * 2.3) - 0.5) * 0.55;
          diffuseColor.a = ${a.toFixed(2)} * smoothstep(1.0, 0.55, r); }
        #include <opaque_fragment>`,
      );
    });
    m.defines = { USE_UV: "" };
    return m;
  };
  const mats = {
    tower: towerM,
    deck: deckM,
    deckC: deckCM,
    deckT: deckTM,
    cap: grime(0x9c9a98),
    par: grime(0xb6ac96),
    capstone: M(0xd3cbb8),
    roofTop: M(0x6e6a5e),
    far: null,
    plank: grime(0xb58a52),
    plankD: M(0x6e5134),
    arrow: lit(new THREE.MeshLambertMaterial({ color: 0xf2c230, emissive: 0x6a4a00 }), "std"),
    puddle: blot(0x2a2c36, 0.6, { roughness: 0.05, metalness: 0.6 }),
    patch: blot(0x3e3a34, 0.45, {}),
  };
  // 물건 재질: 꼭짓점 색 + 때·녹 얼룩. aM 은 쇠붙이 정도
  const propM = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }), "std_props", (sh) => {
    sh.vertexShader = "attribute float aM; varying float vM;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vM = aM;");
    sh.fragmentShader =
      "varying float vM;\n" +
      sh.fragmentShader
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(0.86, 0.42, vM);")
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n metalnessFactor = vM * 0.7;")
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
      { vec3 wp = vFogV + cameraPosition; float a = vnoise(wp.xz * 2.1 + wp.y * 1.7), b = vnoise(vec2((wp.x + wp.z) * 9.0, wp.y * 2.3)), c = vnoise(vec2(wp.x * 23.0 + wp.y * 17.0, wp.z * 23.0 - wp.y * 11.0));
        diffuseColor.rgb *= 0.72 + 0.26 * a + 0.16 * b + 0.12 * c;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.10, 0.045), smoothstep(0.62, 0.86, a * 0.6 + b * 0.5) * vM * 0.6); }`,
        );
  });
  mats.far = propM;
  const meshes = {};
  chunks.forEach((l, i) => {
    const m = new THREE.Mesh(mergeGeometries(l), propM);
    m.castShadow = m.receiveShadow = true;
    m.geometry.computeBoundingSphere();
    m.userData.s = i * CH;
    scene.add(m);
    meshes["props" + i] = m;
  });
  const lod = (s) => {
    for (let i = 0; i < chunks.length; i++) if (meshes["props" + i]) meshes["props" + i].visible = i * CH < s + 520 && (i + 1) * CH > s - 40;
  };
  const noShadow = new Set(["tower", "deck", "deckC", "deckT", "roofTop", "puddle", "patch", "far"]);
  for (const [k, list] of bins) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mats[k]);
    mesh.castShadow = !noShadow.has(k);
    mesh.receiveShadow = k !== "tower" && k !== "far";
    if (k === "puddle" || k === "patch") mesh.renderOrder = 2;
    scene.add(mesh);
    meshes[k] = mesh;
  }

  // ── 아래 땅: 숲·들판·개울·길(구름 사이로 보인다)
  {
    const g = new THREE.PlaneGeometry(6000, 8000, 1, 1);
    g.rotateX(-PI / 2);
    g.translate(0, FLOOR, -2500);
    const m = lit(
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      "std_forest",
      (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
        { vec3 wp = vFogV + cameraPosition; vec2 p = wp.xz;
          float n = fbm(p * 0.006), n2 = vnoise(p * 0.05), tr = vnoise(p * 0.55), tr2 = vnoise(p * 1.7);
          // 나무 꼭대기가 촘촘한 숲: 밝은 점(햇빛 받은 우듬지)과 어두운 틈
          vec3 f = mix(vec3(0.03, 0.12, 0.06), vec3(0.12, 0.26, 0.08), n) * (0.55 + 0.7 * tr * tr2 + 0.2 * n2);
          float field = smoothstep(0.62, 0.68, vnoise(p * 0.004 + 7.0));
          f = mix(f, vec3(0.32, 0.4, 0.14) * (0.8 + 0.3 * n2), field * 0.8);
          float rv = abs(p.x - 140.0 * sin(p.y * 0.0021) - 50.0 * sin(p.y * 0.007 + 2.0));
          f = mix(f, vec3(0.62, 0.55, 0.4), smoothstep(16.0, 11.0, rv) * smoothstep(5.0, 8.0, rv) * 0.8);
          f = mix(f, vec3(0.25, 0.42, 0.62), smoothstep(7.0, 4.5, rv));
          float rd = abs(p.x + 260.0 + 90.0 * sin(p.y * 0.0017 + 1.0));
          f = mix(f, vec3(0.55, 0.52, 0.47), smoothstep(3.0, 1.8, rd));
          diffuseColor.rgb = f * 1.7; }`,
        );
      },
    );
    scene.add(new THREE.Mesh(g, m));
  }
  return { obstacles, meshes, lod };
}

// ── 구름: 카메라를 향한 둥근 뭉게구름. 윗면은 노을빛(분홍·주황), 그늘은 짙은 파랑.
// near: 구름 바다(드문드문 구멍이 있어 숲이 보인다). far: 지평선의 커다란 적운(카메라 앞 먼 곳에 붙는다)
const CLOUD_VS = `attribute vec4 iP; attribute float iS; uniform vec3 uCam; uniform float uSpan; uniform float uFarMode; varying vec2 vUv; varying float vSeed; varying float vFar; varying vec3 vDir;
  void main(){ vec3 c = iP.xyz;
    if (uFarMode > 0.5) { c.xz += uCam.xz; }
    else { c.z = uCam.z - mod(uCam.z - c.z + 160.0, uSpan) + 160.0; c.x += uCam.x * 0.5; }
    vec4 mv = viewMatrix * vec4(c, 1.0); vec2 sz = vec2(iP.w * (uFarMode > 0.5 ? 1.15 : 1.9), iP.w);
    mv.xy += position.xy * sz; gl_Position = projectionMatrix * mv;
    vUv = position.xy; vSeed = iS; vFar = -mv.z; vDir = normalize(c - cameraPosition); }`;
const CLOUD_FS = `precision highp float; uniform float uDeep; uniform vec3 uSunDir; uniform vec3 uGlow; uniform vec3 uHor; uniform float uFarMode; varying vec2 vUv; varying float vSeed; varying float vFar; varying vec3 vDir;
  float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
  void main(){ vec2 q = vUv; q.y += 0.3;
    // 포도송이처럼 보이지 않게: 자리를 잡음으로 비틀고, 덩어리들을 더해 하나의 뭉치로 만든 뒤 가장자리를 잘게 뜯는다
    vec2 w1 = vec2(vn(vUv * 2.6 + vSeed * 17.0), vn(vUv * 2.6 + vSeed * 17.0 + 31.0)) - 0.5, w2 = vec2(vn(vUv * 7.0 + vSeed * 23.0), vn(vUv * 7.0 + vSeed * 23.0 + 13.0)) - 0.5;
    q += w1 * 0.34 + w2 * 0.13;
    float f = 0.0; vec3 nrm = vec3(0.0); int NK = uFarMode > 0.5 ? 9 : 7;
    for (int k = 0; k < 9; k++) { if (k >= NK) break; float fk = float(k);
      vec2 c = vec2((h1(vec2(vSeed, fk)) - 0.5) * 1.25, (h1(vec2(fk, vSeed)) - 0.2) * (uFarMode > 0.5 ? 0.8 : 0.36));
      c.y *= 1.0 - 0.75 * abs(c.x);
      float r = 0.3 + 0.24 * h1(vec2(vSeed * 3.1, fk)) * (1.0 - 0.45 * abs(c.x)); vec2 d = (q - c) / r; float m = max(0.0, 1.0 - dot(d, d)); m *= m; f += m; nrm += vec3(d * 1.1, 0.55) * m; }
    if (f < 0.12) discard; // 빈 자리는 일찍 버린다
    float e1 = vn(vUv * 6.0 + vSeed * 30.0), e2 = vn(vUv * 15.0 + vSeed * 9.0), e3 = vn(vUv * 34.0 + vSeed * 5.0), er = e1 * 0.5 + e2 * 0.32 + e3 * 0.18;
    float a = f * smoothstep(-0.12, 0.16, q.y + 0.05) * (1.0 - smoothstep(0.8, 1.0, max(abs(vUv.x), abs(vUv.y))));
    a = smoothstep(0.12 + 0.34 * er, 0.34 + 0.5 * er, a);
    if (a < 0.01) discard;
    nrm = normalize(nrm + vec3(0.0, 0.0, 0.25));
    // 해가 낮게 앞에 있다: 해 쪽(위·앞) 면은 뜨겁게, 반대는 전기처럼 파란 그늘
    // 겉면을 잘게 울퉁불퉁하게(콜리플라워 같은 적운)
    nrm.xy += w1 * -1.1 + w2 * -1.2 + (vec2(e2, vn(vUv * 17.0 + 3.0 + vSeed * 5.0)) - 0.5) * 0.7 + (vec2(e3, e2) - 0.5) * 0.35;
    nrm = normalize(nrm);
    // 화면 쪽 법선을 세상 쪽으로 돌려, 위에서 내려다봐도 윗면이 노을을 받게 한다
    vec3 nW = normalize((vec4(nrm, 0.0) * viewMatrix).xyz);
    vec3 L = normalize(vec3(uSunDir.x, 0.75, uSunDir.z));
    float lam = clamp(dot(nW, L) * 0.45 + nW.y * 0.75 + q.y * 0.25, 0.0, 1.0), up = clamp(q.y * 1.1 + 0.25, 0.0, 1.0);
    float toSun = pow(max(dot(vDir, normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0), 6.0);
    vec3 shade = mix(vec3(0.03, 0.04, 0.34), vec3(0.12, 0.2, 0.95), clamp(nW.y * 0.5 + 0.5, 0.0, 1.0) * 0.7 + 0.3 * lam);
    vec3 hot = mix(vec3(1.45, 0.42, 0.55), vec3(1.6, 0.72, 0.3), 0.35 + 0.55 * toSun + 0.2 * lam);
    float k = smoothstep(0.22, 0.86, lam * (0.75 + 0.35 * up));
    vec3 col = mix(shade, hot, k);
    col += vec3(1.3, 0.85, 0.45) * smoothstep(0.9, 1.0, lam) * up * (0.35 + toSun); // 해 쪽 테두리
    col += vec3(1.0, 0.5, 0.25) * toSun * (1.0 - a) * 0.6; // 해를 등진 얇은 가장자리가 빛난다
    col *= 0.82 + 0.2 * vn(vUv * 4.0 + vSeed * 7.0);
    float fog = uFarMode > 0.5 ? 0.15 : smoothstep(600.0, 1500.0, vFar);
    col = mix(col, uHor * 0.85, fog * 0.7);
    // 짙은 색감: 그늘은 검푸르게 가라앉고 밝은 윗면만 남는다
    col = mix(col, col * mix(vec3(0.22, 0.3, 0.62), vec3(0.75, 0.58, 0.68), k), uDeep);
    gl_FragColor = vec4(col, a); }`;

export const CLOUD_DEEP = { value: 0 };
function cloudMesh(scene, P, S, farMode, span) {
  const qg = new THREE.InstancedBufferGeometry();
  qg.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  qg.setIndex([0, 1, 2, 0, 2, 3]);
  qg.setAttribute("iP", new THREE.InstancedBufferAttribute(P, 4));
  qg.setAttribute("iS", new THREE.InstancedBufferAttribute(S, 1));
  qg.instanceCount = S.length;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...U, uCam: { value: new THREE.Vector3() }, uSpan: { value: span }, uFarMode: { value: farMode }, uDeep: CLOUD_DEEP },
    vertexShader: CLOUD_VS,
    fragmentShader: CLOUD_FS,
  });
  const mesh = new THREE.Mesh(qg, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = farMode ? 0 : 1;
  scene.add(mesh);
  return mat;
}
export function makeClouds(scene, count = 1800) {
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const SPAN = 1500,
    WIDE = 1100;
  // 구름 바다: 덩어리진 분포(구멍 사이로 숲이 보인다)
  const dens = (x, z) =>
    sin(x * 0.011 + 1.3) * sin(z * 0.009) + 0.6 * sin(x * 0.023 - z * 0.017 + 2.0) + 0.4 * sin(z * 0.031 + x * 0.004);
  const P = new Float32Array(count * 4),
    S = new Float32Array(count);
  for (let i = 0, tries = 0; i < count && tries < count * 20; tries++) {
    const x = (rand() * 2 - 1) * WIDE * (0.2 + 0.8 * rand()),
      z = -rand() * SPAN;
    const d = dens(x, z);
    if (d < -0.35 && rand() < 0.9) continue;
    if (abs(x - centerX(-z)) < 22) continue;
    const big = rand();
    P[i * 4] = x;
    P[i * 4 + 1] = CLOUD_Y - 26 + rand() * 14 + big * 16 + max(0, d) * 8;
    P[i * 4 + 2] = z;
    P[i * 4 + 3] = 12 + big * big * 46;
    S[i] = rand();
    i++;
  }
  const near = cloudMesh(scene, P, S, 0, SPAN);
  // 지평선의 적운: 해 쪽 멀리 높이 솟는다
  const NF = 70,
    PF = new Float32Array(NF * 4),
    SF = new Float32Array(NF);
  for (let i = 0; i < NF; i++) {
    const ang = (rand() * 2 - 1) * 1.2,
      dist = 1900 + rand() * 900,
      sz = 90 + rand() * rand() * 260;
    PF[i * 4] = sin(ang) * dist * 1.3;
    PF[i * 4 + 1] = CLOUD_Y - 40 + sz * (0.35 + rand() * 0.5);
    PF[i * 4 + 2] = -cos(ang) * dist;
    PF[i * 4 + 3] = sz;
    SF[i] = rand();
  }
  const far = cloudMesh(scene, PF, SF, 1, 0);
  return {
    update(cam) {
      near.uniforms.uCam.value.copy(cam.position);
      far.uniforms.uCam.value.copy(cam.position);
    },
  };
}
