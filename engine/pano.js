// 먼 산맥: 산 지형(침식 흉내를 낸 잡음)을 시작할 때 한 번 빙 둘러 훑어, 방향마다 "면이 보는 쪽 + 거리"를 그림 한 장에 적어 둔다.
// 그릴 때는 그 그림을 읽어 해와 하늘색으로 빛을 입힌다. 그래서 시간대가 바뀌면 산의 빛과 그늘도 함께 바뀐다.
import * as THREE from "three";

const h2 = (x, y) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export const T0 = -0.3,
  T1 = 0.36, // 그림에 담는 높이각(탄젠트) 범위
  FAR = 18; // km
const FRONT = 1.75, // 앞쪽(코스가 향하는 쪽) 반각. 그림 너비의 3/4 를 여기에 쓴다
  SHARE = 0.75;
// 방위각 ↔ 그림 가로 자리(0~1). 셰이더의 panoU 와 같은 식
const azOf = (u) => {
  const c = u * 2 - 1,
    a = Math.abs(c);
  return Math.sign(c) * (a < SHARE ? (a / SHARE) * FRONT : FRONT + ((a - SHARE) / (1 - SHARE)) * (Math.PI - FRONT));
};
export const PANO_GLSL = `
float panoU(float az){ float a = abs(az); float c = a < ${FRONT.toFixed(4)} ? a / ${FRONT.toFixed(4)} * ${SHARE.toFixed(4)} : ${SHARE.toFixed(4)} + (a - ${FRONT.toFixed(4)}) / (3.14159265 - ${FRONT.toFixed(4)}) * ${(1 - SHARE).toFixed(4)}; return 0.5 + 0.5 * sign(az) * c; }
float panoV(float t){ return (t - (${T0.toFixed(3)})) / ${(T1 - T0).toFixed(3)}; }`;

// 높이(km). 기울기가 쌓인 곳은 다음 잡음을 눌러, 능선은 날카롭고 골짜기는 매끈한 산이 된다
function height(x, z, r) {
  let a = 0.5,
    f = 0.33,
    s = 0,
    dx = 0,
    dz = 0,
    px = x + 31.7,
    pz = z + 12.3;
  const oct = r < 8 ? 7 : 6;
  for (let i = 0; i < oct; i++) {
    const X = px * f,
      Z = pz * f,
      ix = Math.floor(X),
      iz = Math.floor(Z),
      u = X - ix,
      v = Z - iz,
      A = h2(ix, iz),
      B = h2(ix + 1, iz),
      C = h2(ix, iz + 1),
      D = h2(ix + 1, iz + 1),
      su = u * u * (3 - 2 * u),
      sv = v * v * (3 - 2 * v),
      k1 = B - A,
      k2 = C - A,
      k3 = A - B - C + D;
    dx += 6 * u * (1 - u) * (k1 + k3 * sv) * a * 1.9;
    dz += 6 * v * (1 - v) * (k2 + k3 * su) * a * 1.9;
    const n = A + k1 * su + k2 * sv + k3 * su * sv;
    s += (a * (i === 0 ? n : 0.45 * n + 0.55 * (1 - Math.abs(2 * n - 1)))) / (1 + (dx * dx + dz * dz) * 0.42); // 너무 세게 누르면 격자점마다 기둥 봉우리가 남는다
    a *= 0.5;
    f *= 2.03;
    const t = 0.8 * px - 0.6 * pz; // 옥타브마다 돌려 격자무늬를 없앤다
    pz = 0.6 * px + 0.8 * pz;
    px = t;
  }
  const sm = (p, q, v) => {
    const t = Math.min(1, Math.max(0, (v - p) / (q - p)));
    return t * t * (3 - 2 * t);
  };
  // 가까이는 낮은 골짜기, 5km 부터 솟고 11km 너머는 더 큰 산줄기
  const amp = 0.35 + 2.7 * sm(3.2, 7.5, r) + 1.7 * sm(9, 14, r);
  return -0.95 + amp * Math.pow(1 - Math.exp(-s * s * 1.9), 1.15);
}

let cache = null;
export function mountainPano() {
  if (cache) return cache;
  const W = 3072,
    H = 320,
    N = 300,
    R0 = 2.6,
    q = Math.pow(FAR / R0, 1 / (N - 1)),
    rs = new Float32Array(N),
    az = new Float32Array(W),
    hs = new Float32Array(W * N);
  for (let i = 0; i < N; i++) rs[i] = R0 * Math.pow(q, i);
  for (let c = 0; c < W; c++) {
    az[c] = azOf((c + 0.5) / W);
    const sx = Math.sin(az[c]),
      cz = -Math.cos(az[c]);
    for (let i = 0; i < N; i++) hs[c * N + i] = height(sx * rs[i], cz * rs[i], rs[i]);
  }
  const D = new Uint8Array(W * H * 4),
    row = (t) => ((t - T0) / (T1 - T0)) * H;
  for (let c = 0; c < W; c++) {
    const cl = c ? c - 1 : 0,
      cr = c < W - 1 ? c + 1 : c,
      da = az[cr] - az[cl];
    let top = 0,
      nt = 0,
      nr = 0,
      ds = 0;
    const put = (y, cov) => {
      const o = (y * W + c) * 4;
      D[o] = 127.5 + 127 * nt;
      D[o + 1] = 127.5 + 127 * nr;
      D[o + 2] = 255 * ds;
      D[o + 3] = cov;
    };
    let py = -1;
    for (let i = 1; i < N - 1; i++) {
      const o = c * N + i,
        r = rs[i],
        y = row(hs[o] / r);
      if (y <= Math.max(py, 0)) continue;
      const gr = (hs[o + 1] - hs[o - 1]) / (rs[i + 1] - rs[i - 1]),
        ga = (hs[cr * N + i] - hs[cl * N + i]) / (r * da),
        l = 1 / Math.hypot(gr, ga, 1);
      nt = -ga * l;
      nr = -gr * l;
      ds = r / FAR;
      const y1 = Math.min(H, y);
      for (; top < Math.floor(y1); top++) put(top, 255);
      py = y;
    }
    if (top < H) put(top, 255 * Math.min(1, Math.max(0, py - top))), top++;
    for (; top < H; top++) put(top, 0); // 하늘 칸에도 능선의 값을 채워 가장자리가 번지지 않게
  }
  const t = new THREE.DataTexture(D, W, H, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return (cache = t);
}
