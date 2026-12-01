// 구간(레벨): 처음 600m 뒤부터 다섯 종류가 순서대로 나오고, 한 바퀴 돌 때마다 어려워진다(tier). 순서는 고정, 배치는 판마다 씨앗으로 바뀐다.
//  0 가파른 내리막 · 1 개울 점프 · 2 돌밭 지그재그 · 3 통나무길 · 4 징검돌 연속 점프
// 구간은 길 가운데 높이를 바꾼다(가파르게 / 물가는 평평하게). 그 차이를 0.5m 간격 표(dy)로 갖고, 지나간 구간의 차이는 뒤로 계속 쌓인다(cum).
import { cx, dcx, base, dbase, sstep, rng } from "./path.js";

export const START = 30,
  INTRO = 600,
  FIRST = START + INTRO,
  GAP = 165,
  TOTAL = 15; // 15구간(3바퀴) 뒤가 완주 지점(산 아래 호숫가 마을)
export const BANK = 0.55,
  DEPTH = 1.5,
  HOP_SPEED = 15,
  HOP_VY = 3.4; // 물가 높이, 물길 깊이, 징검돌 구간의 고정 속도와 점프 세기
export const NAMES = [
  "가파른 내리막",
  "개울 점프",
  "돌밭",
  "통나무길",
  "징검돌",
];
let secs = [],
  R = rng(1),
  hint = 0;

function make(n, a) {
  const fin = n === TOTAL,
    type = fin ? 5 : n % 5,
    tier = Math.floor(n / 5),
    S = {
      n,
      type,
      tier,
      a,
      wa: null,
      wb: null,
      rocks: [],
      logs: [],
      stones: [],
      extra: 0,
      ctrlA: 1e9,
      ctrlB: -1e9,
    };
  if (fin) {
    S.flat = true;
    S.len = 560;
    S.fa = a + 24;
    S.fb = a + 560;
    S.gate = a + 90;
    S.lake = { s0: a + 135, s1: a + 360, d0: 20, d1: 80 };
  } // 마을: 평평한 풀밭, 결승 문, 오른쪽 호수
  else if (type === 0) {
    S.len = 255 + 45 * Math.min(tier, 4);
    S.extra = Math.min(0.3 + 0.04 * tier, 0.44);
  } else if (type === 1) {
    S.W = Math.min(8.5 + 2 * tier + R() * 1.2, 17);
    S.lip = a + 72;
    S.wa = S.lip + 0.4;
    S.wb = S.lip + S.W;
    S.len = 72 + S.W + 90;
  } // 착지 뒤 달릴 길을 넉넉히
  else if (type === 2) {
    S.len = Math.min(210 + 30 * tier, 330);
    S.ra = a + 62;
    S.rb = a + S.len - 24;
  } else if (type === 3) {
    const P = Math.min(50 + 15 * tier, 110);
    S.wa = a + 62;
    S.wb = S.wa + P;
    S.len = 62 + P + 44;
  } else {
    // 징검돌: 고정 속도(15m/s) × 고정 점프(0.69초) = 10.4m 를 날아간다. 돌 간격은 그에 맞춘 12.9m 안팎, 돌 길이 6m에서 단계마다 줄어든다
    const N = Math.min(4 + tier, 8),
      hl = Math.max(2.2, 3.0 - 0.21 * tier);
    S.wa = a + 64;
    let c = S.wa - 3.0;
    for (let i = 0; i < N; i++) {
      c +=
        12.9 + (tier > 0 ? (R() - 0.5) * Math.min(1.35, 0.3 + 0.3 * tier) : 0);
      const pd = i ? S.stones[i - 1].d : 0,
        nd = Math.max(
          -1.2,
          Math.min(1.2, pd + (R() - 0.5) * Math.min(1.6, 0.6 + 0.3 * tier)),
        );
      S.stones.push({ s: c, d: nd, hl, hw: 2.2 });
    }
    S.wb = c + 9.0;
    S.len = 64 + (S.wb - S.wa) + 44;
    S.ctrlA = S.wa - 50;
    S.ctrlB = S.wb + 6;
  }
  S.b = a + S.len;
  return S;
}
function finish(S) {
  const n = Math.ceil(S.len / 0.5) + 1,
    t = (S.dy = new Float32Array(n));
  if (S.type === 0)
    for (let i = 0; i < n; i++) {
      const u = Math.min(i * 0.5, S.len);
      t[i] =
        -S.extra *
        (u / 2 - (S.len / (4 * Math.PI)) * Math.sin((2 * Math.PI * u) / S.len));
    }
  else if (S.wa !== null || S.flat) {
    // 물가·마을은 평평하게: 그 구간에서 원래 내리막을 지운다
    if (!S.flat) {
      S.fa = (S.type === 1 ? S.lip : S.wa) - 16;
      S.fb = S.wb + (S.type === 1 ? 10 : 12);
    }
    for (let i = 1; i < n; i++) {
      const u = S.a + (i - 0.5) * 0.5,
        bump = sstep(S.fa - 10, S.fa, u) * (1 - sstep(S.fb, S.fb + 10, u));
      t[i] = t[i - 1] - dbase(u) * bump * 0.5;
    }
  }
  S.dyEnd = t[n - 1];
  if (S.wa !== null) {
    S.top = yOf(S, S.wa);
    S.waterY = S.top - BANK;
    S.bed = S.top - DEPTH;
  }
  if (S.flat) {
    S.top = yOf(S, S.gate);
    S.waterY = S.top - 0.55;
  }
  const R2 = rng(S.n * 7919 + Math.floor(R() * 1e6));
  if (S.type === 2) {
    // 문마다 한쪽을 바위로 막는다. 열린 쪽은 대체로 번갈아 바뀐다
    const g = Math.max(19, 30 - 2.5 * S.tier);
    let o = R2() < 0.5 ? 1 : -1;
    const rock = (s, d, r) => S.rocks.push({ x: cx(s) + d, z: -s, r, s, d });
    for (let s = S.ra; s < S.rb; s += g) {
      if (R2() > 0.2) o = -o;
      rock(s + (R2() - 0.5) * 2, -o * (1.6 + R2() * 0.3), 1.25 + R2() * 0.25);
      rock(s + (R2() - 0.5) * 3, -o * (4.3 + R2() * 0.5), 1.3 + R2() * 0.35);
      rock(s + (R2() - 0.5) * 4, o * (5.9 + R2() * 0.6), 1.15 + R2() * 0.35);
    }
  } else if (S.type === 3) {
    // 통나무를 이어 놓은 길: 통나무마다 옆으로 조금씩 어긋나고, 겹치는 데서 옮겨 탄다
    // 통나무길: 곧은 통나무를 길의 굽이를 따라 이어 놓는다. 통나무 끝점은 길 가운데에서 좌우로 번갈아 벗어나게 잡아 지그재그가 되고,
    // 이웃한 통나무는 그 끝점에서 X자로 엇갈려 겹친다(겹친 곳에서 방향을 틀어 옮겨 탄다). 마지막 통나무는 건너편 길 가운데에 닿는다
    const P = S.wb - S.wa,
      rad = Math.max(0.6, 0.8 - 0.04 * S.tier),
      hw = rad * 0.85,
      cnt = Math.max(2, Math.round(P / 22)),
      seg = (P + 11) / cnt,
      ov = 5.4,
      zig = Math.min(1.2, 0.8 + 0.1 * S.tier);
    let sM = S.wa - 8,
      mx = cx(sM),
      mz = -sM,
      sg = R2() < 0.5 ? -1 : 1,
      prev = Math.atan(dcx(sM));
    for (let i = 0; i < cnt; i++) {
      const sE = sM + seg,
        last = i === cnt - 1;
      let best = null;
      // 끝점을 좌우 어느 쪽으로 뺄지: 번갈아 가는 쪽을 먼저 보되, 꺾이는 각이 0.28rad를 넘으면 덜 꺾이는 쪽을 고른다(굽은 길에서 못 돌 만큼 꺾이지 않게)
      for (const dz of last ? [0] : [sg * zig, 0, -sg * zig]) {
        const ex = cx(sE) + dz,
          ez = -sE,
          yaw = Math.atan2(ex - mx, -(ez - mz)),
          turn = Math.abs(yaw - prev);
        if (!best || (best.turn > 0.28 && turn < best.turn))
          best = { ex, ez, yaw, turn, dz };
      }
      if (best.dz) sg = -Math.sign(best.dz);
      const ux = Math.sin(best.yaw),
        uz = -Math.cos(best.yaw),
        b0 = i ? ov : 0,
        b1 = last ? 0.5 : ov;
      S.logs.push({
        x1: mx - ux * b0,
        z1: mz - uz * b0,
        x2: best.ex + ux * b1,
        z2: best.ez + uz * b1,
        hw,
        hw1: hw + Math.max(0.35, 0.6 - 0.04 * S.tier),
        rad,
        yaw: best.yaw,
        b0,
      });
      mx = best.ex;
      mz = best.ez;
      sM = sE;
      prev = best.yaw;
    }
  } else if (S.type === 4)
    for (const st of S.stones) {
      const th = Math.atan(dcx(st.s));
      st.x = cx(st.s) + st.d;
      st.z = -st.s;
      st.ux = Math.sin(th);
      st.uz = -Math.cos(th);
    }
}
const yOf = (S, s) => {
  const u = Math.min(Math.max(s - S.a, 0), S.len) * 2,
    i = Math.min(Math.floor(u), S.dy.length - 2),
    f = u - i;
  return base(s) + S.cum + S.dy[i] + (S.dy[i + 1] - S.dy[i]) * f;
};

export function resetSections(seed) {
  secs = [];
  R = rng((seed * 2654435761) >>> 0 || 7);
  hint = 0;
  ensureSections(Infinity);
} // 25구간 + 마을을 한 번에 짠다
export function ensureSections(sMax) {
  while (
    secs.length <= TOTAL &&
    (!secs.length || secs[secs.length - 1].b + GAP < sMax)
  ) {
    const p = secs[secs.length - 1],
      S = make(secs.length, p ? p.b + GAP : FIRST);
    S.cum = p ? p.cum + p.dyEnd : 0;
    finish(S);
    secs.push(S);
  }
}
// s 앞에서 시작한 마지막 구간의 번호(없으면 -1)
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
} // 지나온 구간 수
export function nextSec(s) {
  const i = find(s);
  return secs[i >= 0 && s <= secs[i].b ? i : i + 1] || null;
}
export const around = (s0, s1) => secs.filter((S) => S.b > s0 && S.a < s1);
// 길 가운데 높이
export function centerY(s) {
  const i = find(s);
  if (i < 0) return base(s);
  const S = secs[i];
  return s <= S.b ? yOf(S, s) : base(s) + S.cum + S.dyEnd;
}
// 발판(통나무·징검돌) 위면 그 높이, 아니면 -Infinity
// 통나무는 넓적하고 윗면이 둥글다. 가운데(hw 안)는 안전하고, 그 밖 hw1 까지의 어깨에서는 바로 빠지지 않고 천천히 바깥으로 미끄러진다
export function platTop(S, x, z) {
  let best = -Infinity;
  for (const l of S.logs) {
    const ax = l.x2 - l.x1,
      az = l.z2 - l.z1,
      t = ((x - l.x1) * ax + (z - l.z1) * az) / (ax * ax + az * az);
    if (t < 0 || t > 1) continue;
    const px = x - l.x1 - ax * t,
      pz = z - l.z1 - az * t,
      dd = Math.sqrt(px * px + pz * pz);
    if (dd < l.hw1) {
      const q = dd / l.hw1,
        y = S.top - l.rad * 0.9 * (1 - Math.sqrt(1 - q * q));
      if (y > best) best = y;
    }
  } // 넓적한 통나무의 둥근 윗면을 그대로 따른다
  for (const st of S.stones) {
    const dx = x - st.x,
      dz = z - st.z,
      al = dx * st.ux + dz * st.uz,
      la = -dx * st.uz + dz * st.ux;
    if (Math.abs(al) < st.hl && Math.abs(la) < st.hw) return S.top;
  }
  return best;
}
// 통나무 어깨에 걸쳤는가: 걸쳤으면 얼마나 바깥인지(u: 0~1)와 바깥 방향. 평평한 데 있거나 통나무 밖이면 null
export function logSlip(S, x, z) {
  let r = null,
    bd = 1e9;
  for (const l of S.logs) {
    const ax = l.x2 - l.x1,
      az = l.z2 - l.z1,
      t = ((x - l.x1) * ax + (z - l.z1) * az) / (ax * ax + az * az);
    if (t < 0 || t > 1) continue;
    const px = x - l.x1 - ax * t,
      pz = z - l.z1 - az * t,
      dd = Math.sqrt(px * px + pz * pz);
    if (dd < l.hw) return null;
    if (dd < l.hw1 && dd < bd) {
      bd = dd;
      r = { u: (dd - l.hw) / (l.hw1 - l.hw), nx: px / dd, nz: pz / dd };
    }
  }
  return r;
}
// 징검돌 구간에서 따라갈 옆 위치: 다음 돌의 가운데
export function hopLine(S, s, air) {
  for (const st of S.stones) if ((air ? st.s : st.s + st.hl) > s) return st.d;
  return 0;
}
// 통나무 위에서: 지금 탈 통나무의 방향(yaw)과 그 축에서 옆으로 벗어난 거리(off, 오른쪽이 +)
export function logGuide(S, x, z) {
  let g = null;
  for (const l of S.logs) {
    const ax = l.x2 - l.x1,
      az = l.z2 - l.z1,
      len = Math.hypot(ax, az),
      al = ((x - l.x1) * ax + (z - l.z1) * az) / len;
    if (g && al < l.b0 - 2.5) break;
    g = {
      yaw: l.yaw,
      off: (x - l.x1) * Math.cos(l.yaw) + (z - l.z1) * Math.sin(l.yaw),
    };
  }
  return g;
}
// 결승 문의 위치(내려온 거리)와 마을 구간
export const goalS = () => (secs[TOTAL] ? secs[TOTAL].gate : 1e9);
export const village = () => secs[TOTAL] || null;
