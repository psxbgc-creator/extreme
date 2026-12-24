// 사람 몸(공용): 거리 함수로 한 덩어리로 빚어 뼈대에 입힌다(스키닝 — 관절에 이음매가 없다). 게임은 관절 자리만 계산해 뼈를 세우면 된다.
// 얼굴은 만들지 않는다 — 헬멧·고글·마스크. 손은 장갑: 손바닥 + 네 손가락 한 덩어리(마디에서 굽는다) + 엄지.
// 쉬는 자세는 정면(-z)을 보고 팔을 40도 벌려 내린 모습. 오른쪽이 +x, 위가 +y. 키는 약 1.8m(머리 포함).
// 손 쥐기·옷감 결·관절 사잇뼈 같은 기법은 Cold Smoke(MIT)의 사람 만드는 방식을 참고해 다시 구현했다.
import * as THREE from "three";
import { lit, rim } from "./scenery.js";
import { sd, meshSDF } from "./sdf.js";

const BASE = {
  jacket: 0xe5562a,
  jacket2: 0xd24b22,
  trim: 0xf3efe6,
  pants: 0x2a2f38,
  pants2: 0x22262e,
  helmet: 0xf1eee8,
  dark: 0x17191d,
  lens: 0xffa22e,
  lens2: 0xff4d7a,
  mask: 0x23272e,
  glove: 0x1b1d22, // 장갑 손등(나일론)
  leather: 0x3a2c22, // 장갑 손바닥·손가락(가죽)
  band: 0x4a4e57,
  cuff: 0x2a2d34,
  pack: 0x2c6f8f,
  vest: 0x1f8f6a,
  vest2: 0x16684e,
  skin: 0xa98676,
  sock: 0xf2f0ea,
};
const { abs, min, max, sin, cos, hypot } = Math;
const BACK = new THREE.Vector3(0, 0, 1),
  UP = new THREE.Vector3(0, 1, 0),
  _d = new THREE.Vector3(),
  _p = new THREE.Vector3(),
  _x = new THREE.Vector3(),
  _y = new THREE.Vector3(),
  _z = new THREE.Vector3(),
  _m = new THREE.Matrix4();
// a에서 b를 향해 세우고(y축), 등 쪽(z축)은 back을 향하게
export function orient(m, a, b, back = BACK) {
  _y.subVectors(b, a).normalize();
  _z.copy(back).addScaledVector(_y, -back.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  _m.makeBasis(_x, _y, _z);
  m.quaternion.setFromRotationMatrix(_m);
  m.position.copy(a);
}
// 두 마디 관절: a(뿌리)와 b(끝) 사이에서 무릎·팔꿈치가 pole 쪽으로 꺾인 자리를 구한다
export function joint(out, a, b, l1, l2, pole) {
  _d.subVectors(b, a);
  const Lr = _d.length(),
    Lc = min(max(Lr, 0.05), l1 + l2 - 0.005);
  _d.multiplyScalar(1 / (Lr || 1));
  const x = (l1 * l1 - l2 * l2 + Lc * Lc) / (2 * Lc),
    h = Math.sqrt(max(0, l1 * l1 - x * x));
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  return out.copy(a).addScaledVector(_d, x).addScaledVector(_p, h);
}
// 옷감: 가까이에서는 직물 결이 보이고, 가죽(aMat 1)은 매끈하게 빛난다
const cloth = (sh) => {
  rim(sh);
  sh.vertexShader = sh.vertexShader
    .replace(
      "#include <common>",
      "#include <common>\nattribute vec3 aRest; attribute float aMat; varying vec3 vRest; varying float vMat;",
    )
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvRest = aRest; vMat = aMat;",
    );
  sh.fragmentShader = sh.fragmentShader
    .replace(
      "#include <common>",
      "#include <common>\nvarying vec3 vRest; varying float vMat;",
    )
    .replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      { float cNear = 1.0 - smoothstep(2.5, 8.0, length(vViewPosition)), cl = 1.0 - vMat;
        float wv = sin((vRest.x + vRest.z) * 560.0) * sin(vRest.y * 560.0);
        diffuseColor.rgb *= 1.0 + wv * 0.13 * cNear * cl;
        roughnessFactor = mix(0.82, 0.36, vMat); }`,
    );
};
// 달릴 때 저지 등판과 밑단, 소매 끝이 바람에 떨린다(쉬는 자세 좌표에서 밀고, 그 뒤에 뼈를 따라간다)
export const FLAP = { value: 0 };
const FLAP_MASK = `vec3 r = aRest; float ax = abs(r.x);
        float back = smoothstep(0.0, 0.07, r.z) * smoothstep(1.0, 1.12, r.y) * smoothstep(1.62, 1.4, r.y) * smoothstep(0.26, 0.1, ax);
        float hem = smoothstep(1.17, 1.05, r.y) * smoothstep(0.97, 1.04, r.y) * smoothstep(0.27, 0.1, ax) * (1.0 - aMat);
        float slv = smoothstep(0.22, 0.3, ax) * smoothstep(1.42, 1.28, r.y) * smoothstep(1.14, 1.24, r.y) * (1.0 - aMat);
        float ph = uTime * 34.0 + r.y * 46.0 + r.x * 19.0;
        float w = sin(ph) * 0.6 + sin(ph * 1.7 + 1.3) * 0.4, dw = cos(ph) * 0.6 + cos(ph * 1.7 + 1.3) * 0.68;`;
const flap = (sh) => {
  sh.uniforms.uFlap = FLAP;
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", "#include <common>\nuniform float uFlap; uniform float uTime;")
    .replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
      { ${FLAP_MASK}
        // 물결에 맞춰 면의 방향도 흔들어 빛과 그늘이 일렁이게 한다
        objectNormal = normalize(objectNormal + vec3(dw * 0.12, dw * 0.28, 0.0) * uFlap * (back + hem + slv)); }`,
    )
    .replace(
      "vRest = aRest; vMat = aMat;",
      `vRest = aRest; vMat = aMat;
      { ${FLAP_MASK}
        transformed.z += uFlap * (back * (0.008 + 0.014 * w) + hem * (0.022 + 0.016 * w) + slv * 0.018 * (0.6 + w));
        transformed.y -= uFlap * hem * (0.012 + 0.012 * w);
        transformed.x += uFlap * slv * sign(r.x) * 0.012 * w; }`,
    );
};
export const mat = (hook = rim) =>
  lit(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0,
    }),
    "std",
    hook,
  );
// parts: [거리 함수, 색, 딱 붙이기(부드럽게 잇지 않음)]
export function buildGeo(parts, k, lo, hi, cell, paint) {
  const f = (x, y, z) => {
    let d = parts[0][0](x, y, z);
    for (let i = 1; i < parts.length; i++)
      d = parts[i][2]
        ? min(d, parts[i][0](x, y, z))
        : sd.smin(d, parts[i][0](x, y, z), k);
    return d;
  };
  const col = (x, y, z) => {
    let b = 1e9,
      c = 0;
    for (const p of parts) {
      const v = p[0](x, y, z);
      if (v < b) {
        b = v;
        c = p[1];
      }
    }
    return paint ? paint(c, x, y, z) : c;
  };
  return meshSDF(f, lo, hi, cell, col);
}
export function build(parts, k, lo, hi, cell, paint) {
  const mesh = new THREE.Mesh(buildGeo(parts, k, lo, hi, cell, paint), mat());
  mesh.castShadow = true;
  return mesh;
}

// ───────── 몸(쉬는 자세: 정면 -z, 팔은 40도 벌려 내림). 오른쪽이 +x
const A = [0.6428, -0.766, 0]; // 오른팔이 뻗는 방향
export const J = {
  pelvis: [0, 1.04, 0],
  chest: [0, 1.23, 0],
  neck: [0, 1.61, 0],
  hip: [0.1, 1.04, 0],
  knee: [0.15, 0.575, 0],
  ank: [0.19, 0.108, 0],
  shd: [0.185, 1.488, 0],
};
const along = (p, d) => [p[0] + A[0] * d, p[1] + A[1] * d, p[2]];
J.elb = along(J.shd, 0.31);
J.wri = along(J.elb, 0.3);
J.knu = along(J.wri, 0.095);
J.tip = along(J.knu, 0.088);
const dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const THIGH = dist(J.hip, J.knee),
  SHIN = dist(J.knee, J.ank),
  UPPER = 0.31,
  FORE = 0.3;
// 자세를 잡을 때 쓰는 치수: 골반→가슴 관절, 가슴 관절→목, 가슴 관절→어깨선, 어깨 반폭, 엉덩이 반폭
export const PR = {
  cOff: J.chest[1] - J.pelvis[1],
  neck: J.neck[1] - J.chest[1],
  shUp: J.shd[1] - J.chest[1],
  shW: J.shd[0],
  hipW: J.hip[0],
};
const ty = (y) => 1.04 + (y - 1.0) * 1.1176, // 몸통 높이를 새 비율로 옮긴다
  TS = 1.1176;
// 뼈: [이름, 뿌리, 끝, 굵기(가중치 계산용), 좌우(0 가운데, 1 양쪽)]
const BONES = [
  ["pelvis", J.pelvis, [0, 1.2, 0], 0.17, 0, [0, 0.93, 0]], // 가랑이까지 골반이 잡는다(두 허벅지 사이가 찢어지지 않게)
  ["chest", [0, 1.27, 0], [0, 1.57, 0], 0.19, 0],
  ["thigh", J.hip, J.knee, 0.103, 1],
  ["shin", J.knee, J.ank, 0.092, 1],
  ["upper", J.shd, J.elb, 0.073, 1],
  ["fore", J.elb, J.wri, 0.062, 1],
  ["hand", J.wri, J.knu, 0.046, 1],
  ["fing", J.knu, J.tip, 0.042, 1],
];
const geoCache = {};
// outfit: { key, colors: {...}, pack: true|false, hood: true|false }
function bodyGeometry(outfit = {}) {
  const key = outfit.key || "snow";
  if (geoCache[key]) return geoCache[key];
  const K = { ...BASE, ...(outfit.colors || {}) },
    PACK = outfit.pack !== false,
    HOOD = outfit.hood !== false,
    VEST = !!outfit.vest, // 구명조끼(카약)
    W = outfit.slim || 1, // 몸통·팔다리 굵기 비율(1 보다 작으면 날씬하다)
    SHORTS = !!outfit.shorts, // 반바지·반소매(맨살이 드러난다)
    BIB = !!outfit.bib, // 등번호
    GW = W < 0.9 ? 0.72 : 1; // 장갑 크기
  // 손 좌표: u(팔 방향), n(손바닥이 보는 쪽), w(앞뒤 — 엄지가 앞 -z)
  const hu = (x, y, c) => (x - c[0]) * A[0] + (y - c[1]) * A[1],
    hn = (x, y, c) => (x - c[0]) * -A[1] * -1 + (y - c[1]) * A[0] * -1; // 손바닥 법선 (-0.766, -0.643)
  const oell = (x, y, z, c, ru, rn, rw) => {
    const k = hypot(hu(x, y, c) / ru, hn(x, y, c) / rn, z / rw);
    return (k - 1) * min(ru, rn, rw);
  };
  const mid = (a, b, t = 0.5) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    0,
  ];
  const palmC = mid(J.wri, J.knu, 0.55),
    fingC = mid(J.knu, J.tip, 0.5),
    th0 = [J.wri[0] + A[0] * 0.035, J.wri[1] + A[1] * 0.035],
    th1 = [J.wri[0] + A[0] * 0.1, J.wri[1] + A[1] * 0.1];
  const tArm = (x, y, a, b) =>
    ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) /
    ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
  const foldT = (x, y, z) =>
    0.0045 *
    sin(y * 46 + sin(x * 17) * 1.6 + z * 9) *
    Math.exp(-((y - 1.2) ** 2) / 0.014); // 허리 주름
  const foldE = (t) => 0.004 * sin(t * 60) * Math.exp(-((t - 0.5) ** 2) / 0.03); // 팔꿈치·무릎 주름
  const P = [
    [(x, y, z) => sd.ell(x, y, z, 0, 1.03, SHORTS ? -0.004 : 0.01, (SHORTS ? 0.156 : 0.172) * W, 0.14, (SHORTS ? 0.118 : 0.148) * W), K.pants],
    [
      (x, y, z) => sd.ell(x, y, z, 0, ty(1.07), 0, (SHORTS ? 0.158 : 0.18) * W, 0.095, (SHORTS ? 0.12 : 0.154) * W),
      K.jacket,
    ], // 재킷 밑단(퍼진다)
    [
      (x, y, z) =>
        sd.ell(x, y, z, 0, ty(1.19), 0.012, 0.172 * W * (W < 0.9 ? 0.9 : 1), 0.2 * TS, 0.142 * W * (W < 0.9 ? 0.92 : 1)) -
        foldT(x, y, z),
      K.jacket,
    ],
    [
      (x, y, z) =>
        sd.ell(x, y, z, 0, ty(1.36), -0.012, 0.186 * W, 0.16 * TS, 0.132 * W),
      K.jacket,
    ], // 가슴
    [
      (x, y, z) => sd.ell(x, y, z, 0, ty(1.36), 0.058, 0.15 * W, 0.15 * TS, 0.084 * W),
      K.jacket,
    ], // 둥근 등
    [
      (x, y, z) =>
        sd.cap(abs(x), y, z, 0.03, 1.572, 0, 0.165, 1.5, 0, 0.046 * W, 0.056 * W),
      K.jacket,
      0,
      "shoulder",
    ], // 어깨
    [
      (x, y, z) => sd.ell(x, y, z, 0, ty(1.5), 0.072, 0.11, 0.07, 0.066),
      K.jacket,
      0,
      "hood",
    ], // 뒤로 접힌 후드
    [
      (x, y, z) => sd.ell(x, y, z, 0, ty(1.545), 0.004, 0.08, 0.06, 0.086),
      K.mask,
    ], // 목 가리개
    [
      (x, y, z) =>
        sd.box(x, y, z, -0.085, ty(1.39), -0.128, 0.042, 0.038, 0.012, 0.012),
      K.jacket,
    ], // 가슴 주머니
    [
      (x, y, z) =>
        sd.box(x, y, z, 0, ty(1.33), 0.155, 0.105, 0.175, 0.052, 0.045),
      K.pack,
      1,
      "pack",
    ], // 배낭
    [
      (x, y, z) =>
        sd.box(x, y, z, 0, ty(1.25), 0.203, 0.065, 0.065, 0.02, 0.02),
      K.pack,
      1,
      "pack",
    ], // 배낭 앞주머니
    [
      (x, y, z) =>
        sd.box(abs(x), y, z, 0.092, ty(1.36), 0.018, 0.02, 0.21, 0.146, 0.02),
      K.dark,
      1,
      "pack",
    ], // 배낭 끈
    [
      (x, y, z) =>
        sd.box(x, y, z, 0, ty(1.3), -0.132, 0.092, 0.012, 0.012, 0.008),
      K.dark,
      1,
      "pack",
    ], // 가슴 끈
    // 구명조끼: 가슴을 두툼하게 감싸고 어깨끈과 앞주머니가 달렸다
    [
      (x, y, z) =>
        max(
          sd.ell(x, y, z, 0, ty(1.33), 0.005, 0.212, 0.22, 0.17),
          ty(1.165) - y,
          y - ty(1.475),
        ) - 0.012,
      K.vest,
      1,
      "vest",
    ],
    [
      (x, y, z) =>
        sd.box(abs(x), y, z, 0.108, ty(1.49), 0.0, 0.036, 0.05, 0.125, 0.025),
      K.vest,
      1,
      "vest",
    ],
    [
      (x, y, z) =>
        sd.box(x, y, z, 0, ty(1.27), -0.175, 0.095, 0.062, 0.018, 0.016),
      K.vest,
      1,
      "vest",
    ],
    // 다리
    [
      (x, y, z) =>
        sd.cap(abs(x), y, z, ...J.hip, ...J.knee, (SHORTS ? 0.094 : 0.113) * W, 0.093 * W * (SHORTS ? 0.84 : 1)) -
        foldE((1.04 - y) / 0.66),
      K.pants,
    ],
    [
      (x, y, z) =>
        sd.ell(
          abs(x),
          y,
          z,
          J.knee[0],
          J.knee[1] + 0.005,
          -0.03,
          0.06,
          0.078,
          0.062,
        ),
      K.pants2,
      0,
      "long",
    ], // 무릎 보호대
    [
      (x, y, z) =>
        sd.cap(abs(x), y, z, ...J.knee, J.ank[0], 0.14, 0, 0.092 * W * (SHORTS ? 0.82 : 1), 0.081 * W * (SHORTS ? 0.72 : 1)),
      K.pants,
    ],
    [
      (x, y, z) =>
        sd.cap(
          abs(x),
          y,
          z,
          J.ank[0] - 0.012,
          0.3,
          0,
          J.ank[0],
          0.17,
          0,
          0.088 * (SHORTS ? 0.62 : 1),
          0.093 * (SHORTS ? 0.62 : 1),
        ),
      K.pants,
    ], // 바짓단(부츠를 덮는다)
    [
      (x, y, z) =>
        sd.box(abs(x), y, z, 0.212, 0.85, 0.0, 0.014, 0.065, 0.05, 0.013),
      K.pants,
      0,
      "long",
    ], // 건빵 주머니
    // 팔
    [
      (x, y, z) => sd.cap(abs(x), y, z, ...J.shd, ...J.elb, 0.073 * W, 0.062 * W),
      K.jacket,
    ],
    [
      (x, y, z) =>
        sd.cap(abs(x), y, z, ...J.elb, ...J.wri, 0.061 * W, 0.052 * W) -
        foldE(tArm(abs(x), y, J.elb, J.wri) + 0.42),
      K.jacket,
    ],
    // 장갑: 손목 토시, 손바닥, 손가락 덩어리(네 손가락 골), 엄지
    [
      (x, y, z) =>
        sd.cap(
          abs(x),
          y,
          z,
          ...along(J.wri, -0.07),
          ...along(J.wri, 0.012),
          0.06 * GW,
          0.056 * GW,
        ),
      K.glove,
    ],
    [(x, y, z) => oell(abs(x), y, z, palmC, 0.064 * GW, 0.03 * GW, 0.05 * GW), K.glove],
    [
      (x, y, z) =>
        oell(abs(x), y, z, fingC, 0.055 * GW, (0.023 + 0.003 * cos(z * 270)) * GW, 0.047 * GW),
      K.glove,
    ],
    [
      (x, y, z) =>
        sd.cap(
          abs(x),
          y,
          z,
          th0[0],
          th0[1],
          -0.036,
          th1[0],
          th1[1],
          -0.07,
          0.02 * GW,
          0.016 * GW,
        ),
      K.glove,
    ],
  ].filter(
    (p) =>
      !(p[3] === "pack" && !PACK) &&
      !(p[3] === "hood" && !HOOD) &&
      !(p[3] === "vest" && !VEST) &&
      !(p[3] === "long" && SHORTS) &&
      !(p[3] === "shoulder" && W < 0.9), // 날씬한 몸은 어깨 덩어리를 빼서 매끈하게
  );
  // 가까운 것만 계산하도록 덩어리마다 대략의 범위를 잰다(빚는 시간을 줄인다)
  const geo = buildGeo(
    P,
    0.045,
    [-0.8, 0.06, -0.24],
    [0.8, 1.74, 0.28],
    0.0125,
    (c, x, y, z) => {
      const ax = abs(x);
      if (c === K.jacket) {
        if (!(ax > 0.205 && ax > 0.13 + (1.488 - y) * 0.5)) {
          // 몸통
          if (outfit.stripe && z < 0 && abs(y - ty(1.37) + x * 0.5) < 0.04) return K.trim; // 가슴을 비스듬히 가로지르는 흰 띠
          if (BIB && z > 0.05 && ax < 0.085 && abs(y - ty(1.3)) < 0.06) {
            // 등번호: 흰 바탕에 굵은 숫자 두 개
            const lx = abs(x) - 0.034,
              ly = y - ty(1.3);
            if (abs(lx) < 0.009 && abs(ly) < 0.04) return K.dark;
            if (x > 0 && abs(ly - 0.03) < 0.008 && lx > -0.022 && lx < 0.004) return K.dark;
            return K.trim;
          }
          if (y < 1.068) return K.jacket2; // 밑단
          if (ax > 0.14 && y < 1.487) return K.jacket2; // 옆판
          if (ax < 0.008 && z < 0) return K.dark; // 지퍼
          if (
            z < -0.095 &&
            x < -0.038 &&
            x > -0.132 &&
            abs(y - ty(1.39)) < 0.045 &&
            (abs(x + 0.085) > 0.04 || abs(y - ty(1.39)) > 0.035)
          )
            return K.jacket2; // 주머니 테두리
          if (z > 0.02 && y > 1.565 && ax < 0.1) return K.jacket2; // 후드
        } else {
          const tu = tArm(ax, y, J.shd, J.elb),
            tf = tArm(ax, y, J.elb, J.wri);
          if (SHORTS && (tu > 0.5 || tf > 0)) return abs(tu - 0.5) < 0.04 ? K.trim : K.skin; // 반소매
          if (abs(tu - 0.62) < 0.035) return K.trim; // 소매의 가는 띠
        }
      }
      if (c === K.glove) {
        const tw = tArm(ax, y, J.wri, J.knu);
        if (tw < -0.55 && tw > -0.72) return K.cuff; // 토시 끝단
        if (abs(tw + 0.05) < 0.1 && hn(ax, y, J.wri) > -0.02) return K.band; // 손목 밴드
        if (tw > 0.05 && hn(ax, y, palmC) < -0.004) return K.leather; // 손바닥 쪽은 가죽
        if (tw > 1.02 && abs(cos(z * 131)) < 0.16) return K.dark; // 손가락 사이
        if (tw > -0.3 && tw < -0.12 && z > 0.03) return K.trim; // 당김 고리
      }
      if (c === K.pants) {
        if (SHORTS) {
          if (y > J.knee[1] + 0.12) return abs(y - (J.knee[1] + 0.135)) < 0.012 ? K.pants2 : K.pants;
          return y < 0.27 ? K.sock : K.skin;
        }
        if (y < 0.19) return K.pants2;
        if (
          ax > 0.202 &&
          abs(y - 0.85) < 0.075 &&
          abs(z) < 0.056 &&
          (abs(y - 0.85) > 0.055 || abs(z) > 0.04)
        )
          return K.pants2;
      }
      if (c === K.pack && abs(y - ty(1.33)) < 0.012) return K.trim;
      if (c === K.vest) {
        if (z < -0.15 && abs(y - ty(1.27)) < 0.075 && ax < 0.105)
          return abs(y - ty(1.31)) < 0.008 ? K.dark : K.vest2; // 앞주머니
        if (abs(y - ty(1.2)) < 0.014 || abs(y - ty(1.4)) < 0.014) return K.dark; // 조임 끈
        if (ax < 0.01 && z < 0) return K.dark; // 지퍼
        if (z > 0.12 && abs(y - ty(1.36)) < 0.05 && ax < 0.1) return K.trim; // 등의 반사 띠
        if (ax > 0.17) return K.vest2;
      }
      return c;
    },
  );
  // 살 붙이기: 꼭짓점마다 가장 가까운 뼈 둘을 골라, 관절 가까이에서만 섞는다
  const pos = geo.attributes.position,
    n = pos.count,
    si = new Uint16Array(n * 4),
    sw = new Float32Array(n * 4),
    rest = new Float32Array(n * 3),
    am = new Float32Array(n);
  const seg = [];
  BONES.forEach(([name, a, b, r, two, a2]) => {
    if (!two) seg.push({ a, b, r, wa: a2 || a });
    else
      for (const s of [-1, 1])
        seg.push({ a: [a[0] * s, a[1], a[2]], b: [b[0] * s, b[1], b[2]], r });
  });
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    let b1 = 0,
      s1 = 1e9,
      b2 = 0,
      s2 = 1e9;
    for (let j = 0; j < seg.length; j++) {
      const { b, r } = seg[j],
        a = seg[j].wa || seg[j].a,
        ex = b[0] - a[0],
        ey = b[1] - a[1],
        ez = b[2] - a[2],
        t = min(
          1,
          max(
            0,
            ((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) /
              (ex * ex + ey * ey + ez * ez),
          ),
        ),
        sc = hypot(x - a[0] - ex * t, y - a[1] - ey * t, z - a[2] - ez * t) / r;
      if (sc < s1) {
        b2 = b1;
        s2 = s1;
        b1 = j;
        s1 = sc;
      } else if (sc < s2) {
        b2 = j;
        s2 = sc;
      }
    }
    let w = min(1, 0.5 + (s2 - s1) / 1.5);
    w = w * w * (3 - 2 * w);
    // 무릎·팔꿈치: 두 뼈를 곧장 섞으면 굽힐 때 살이 납작해진다. 사이에 '반쯤 돈' 뼈를 하나 두고 그 뼈를 거쳐 넘어간다
    const lo = min(b1, b2),
      hi = max(b1, b2),
      ball =
        (lo === 0 && (hi === 2 || hi === 3)) ||
        (lo === 1 && (hi === 6 || hi === 7)),
      hinge =
        ball ||
        (hi - lo === 2 && (lo === 2 || lo === 3 || lo === 6 || lo === 7));
    if (hinge) {
      if (!ball) {
        w = min(1, 0.5 + (s2 - s1) / 0.7);
        w = w * w * (3 - 2 * w);
      }
      const t = b1 === hi ? w : 1 - w, // 아래쪽 뼈(정강이·아래팔)의 몫
        mid = ball
          ? lo === 0
            ? 16 + hi
            : 14 + hi
          : 14 + (lo < 4 ? lo - 2 : lo - 4); // 18·19 엉덩이, 20·21 어깨
      if (t < 0.5) {
        si[i * 4] = lo;
        sw[i * 4] = 1 - 2 * t;
        si[i * 4 + 1] = mid;
        sw[i * 4 + 1] = 2 * t;
      } else {
        si[i * 4] = mid;
        sw[i * 4] = 2 - 2 * t;
        si[i * 4 + 1] = hi;
        sw[i * 4 + 1] = 2 * t - 1;
      }
    } else {
      si[i * 4] = b1;
      si[i * 4 + 1] = b2;
      sw[i * 4] = w;
      sw[i * 4 + 1] = 1 - w;
    }
    rest[i * 3] = x;
    rest[i * 3 + 1] = y;
    rest[i * 3 + 2] = z;
    const tw = tArm(abs(x), y, J.wri, J.knu);
    am[i] = abs(x) > 0.5 && tw > 0.05 && hn(abs(x), y, palmC) < -0.004 ? 1 : 0;
    if (SHORTS) {
      // 맨살은 매끈하게(직물 결을 넣지 않는다)
      const ax = abs(x),
        arm = ax > 0.205 && ax > 0.13 + (1.488 - y) * 0.5;
      if (!arm && y < J.knee[1] + 0.11 && y > 0.28) am[i] = 1;
      if (arm && (tArm(ax, y, J.shd, J.elb) > 0.52 || tArm(ax, y, J.elb, J.wri) > 0) && tw < -0.75) am[i] = 1;
    }
  }
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  geo.setAttribute("aRest", new THREE.BufferAttribute(rest, 3));
  geo.setAttribute("aMat", new THREE.BufferAttribute(am, 1));
  geo.userData.seg = seg;
  return (geoCache[key] = geo);
}
// 뼈대를 세운다. 뼈는 모두 rig 바로 아래에 두고(부모-자식으로 잇지 않는다) 자리와 방향을 직접 넣는다
export function makeBody(rig, outfit) {
  const geo = bodyGeometry(outfit),
    seg = geo.userData.seg,
    bones = [],
    inv = [],
    restQ = [],
    o = new THREE.Object3D(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  for (const s of seg) {
    const bn = new THREE.Bone();
    bn.position.set(...s.a);
    rig.add(bn);
    bones.push(bn);
    inv.push(new THREE.Matrix4().makeTranslation(-s.a[0], -s.a[1], -s.a[2]));
    orient(o, a.set(...s.a), b.set(...s.b), BACK);
    restQ.push(o.quaternion.clone().invert());
  }
  // 사잇뼈 넷: 무릎 둘(14·15), 팔꿈치 둘(16·17). 쉬는 자리는 관절
  for (const j of [4, 5, 8, 9, 2, 3, 6, 7]) {
    const bn = new THREE.Bone(),
      c = seg[j].a;
    bn.position.set(...c);
    rig.add(bn);
    bones.push(bn);
    inv.push(new THREE.Matrix4().makeTranslation(-c[0], -c[1], -c[2]));
  }
  const FL = outfit && outfit.flap;
  const mesh = new THREE.SkinnedMesh(
    geo,
    mat(
      FL
        ? (sh) => {
            cloth(sh);
            flap(sh);
          }
        : cloth,
    ),
  );
  if (FL) mesh.material.customProgramCacheKey = () => "lit:std_flap";
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  rig.add(mesh);
  mesh.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4());
  // i번 뼈를 a→b 방향으로 세운다
  const set = (i, pa, pb, back) => {
    orient(o, pa, pb, back);
    bones[i].position.copy(pa);
    bones[i].quaternion.copy(o.quaternion).multiply(restQ[i]);
    return bones[i];
  };
  // 사잇뼈는 위아래 뼈의 가운데 방향으로 돌려 관절 자리에 둔다
  const mids = () => {
    for (let k = 0; k < 8; k++) {
      // 무릎·팔꿈치는 위아래 팔다리 사이, 엉덩이·어깨는 몸통과 팔다리 사이
      const up = k < 2 ? 2 + k : k < 4 ? 4 + k : k < 6 ? 0 : 1,
        dn = k < 4 ? up + 2 : k < 6 ? k - 2 : k;
      bones[14 + k].position.copy(bones[dn].position);
      bones[14 + k].quaternion
        .copy(bones[up].quaternion)
        .slerp(bones[dn].quaternion, 0.5);
    }
  };
  return { mesh, bones, set, mids };
}
// 뼈 번호: 0 골반, 1 가슴, 그 뒤로 [왼쪽(-x), 오른쪽(+x)] 쌍 — 허벅지 2·3, 정강이 4·5, 위팔 6·7, 아래팔 8·9, 손 10·11, 손가락 12·13

// ── 머리(목 0 → 정수리 0.29). 얼굴은 -z. 헬멧 + 큰 고글 + 마스크
export function makeHead(outfit = {}) {
  const K = { ...BASE, ...(outfit.colors || {}) };
  if (outfit.aero) return aeroHead(K);
  const parts = [
    [
      (x, y, z) => sd.cap(x, y, z, 0, -0.01, 0.005, 0, 0.08, 0.0, 0.062, 0.066),
      K.mask,
    ], // 목
    [(x, y, z) => sd.ell(x, y, z, 0, 0.072, -0.03, 0.09, 0.078, 0.098), K.mask], // 얼굴 아래(마스크)
    [
      (x, y, z) => sd.ell(x, y, z, 0, 0.082, -0.118, 0.026, 0.03, 0.026),
      K.mask,
    ], // 코
    [
      (x, y, z) => sd.ell(x, y, z, 0, 0.158, 0.008, 0.131, 0.133, 0.148),
      K.helmet,
      1,
    ],
    [
      (x, y, z) => sd.ell(x, y, z, 0, 0.212, -0.118, 0.094, 0.02, 0.05),
      K.helmet,
    ], // 챙
    [
      (x, y, z) => sd.ell(abs(x), y, z, 0.118, 0.105, 0.01, 0.03, 0.06, 0.062),
      K.dark,
      1,
    ], // 귀 덮개
    [
      (x, y, z) =>
        max(abs(hypot(x, z - 0.008) - 0.138) - 0.009, abs(y - 0.14) - 0.024),
      K.dark,
      1,
    ], // 고글 끈
    [
      (x, y, z) => sd.ell(x, y, z, 0, 0.138, -0.1, 0.112, 0.062, 0.055),
      K.dark,
      1,
    ], // 고글 테
    [
      (x, y, z) => sd.ell(x, y, z, 0, 0.14, -0.117, 0.098, 0.049, 0.047),
      K.lens,
      1,
    ], // 렌즈
  ];
  const m = build(
    parts,
    0.03,
    [-0.17, -0.03, -0.2],
    [0.17, 0.31, 0.18],
    0.0085,
    (c, x, y, z) => {
      if (c === K.lens) {
        const g = (y - 0.1) / 0.08 + x * 1.6; // 비스듬한 빛 반사 느낌
        return abs(g - 0.55) < 0.07 ? 0xfff0c8 : g > 0.5 ? K.lens : K.lens2;
      }
      if (c === K.helmet && y > 0.2 && z > -0.08 && abs(abs(x) - 0.045) < 0.011)
        return K.dark; // 통풍구
      if (c === K.helmet && abs(x) < 0.01 && y > 0.2) return K.jacket;
      return c;
    },
  );
  m.material.roughness = 0.4;
  return m;
}
// 도로 경기용 헬멧: 낮고 뒤로 길게 빠진 껍데기에 길쭉한 통풍구, 얼굴을 감싸는 날렵한 선글라스
function aeroHead(K) {
  const parts = [
    [(x, y, z) => sd.cap(x, y, z, 0, -0.01, 0.005, 0, 0.08, 0.0, 0.046, 0.05), K.mask], // 목
    [(x, y, z) => sd.ell(x, y, z, 0, 0.075, -0.025, 0.082, 0.085, 0.095), K.mask], // 얼굴
    [(x, y, z) => sd.ell(x, y, z, 0, 0.08, -0.112, 0.022, 0.03, 0.024), K.mask], // 코
    [(x, y, z) => sd.ell(x, y, z, 0, 0.158, 0.012, 0.116, 0.1, 0.148), K.helmet, 1], // 껍데기(이마까지 덮는다)
    [(x, y, z) => sd.cap(x, y, z, 0, 0.17, 0.05, 0, 0.14, 0.19, 0.08, 0.022), K.helmet, 1], // 뒤로 빠진 꼬리
    [(x, y, z) => sd.ell(x, y, z, 0, 0.095, 0.085, 0.07, 0.035, 0.04), K.dark, 1], // 뒤통수 조임쇠
    [(x, y, z) => max(abs(hypot(x, z + 0.005) - 0.1) - 0.006, abs(y - 0.075) - 0.006), K.dark, 1], // 턱끈
    [(x, y, z) => max(sd.ell(x, y, z, 0, 0.118, -0.088, 0.106, 0.04, 0.06), -0.112 - z), K.lens, 1], // 얼굴을 감싸는 선글라스
    [(x, y, z) => max(abs(hypot(x, z) - 0.1) - 0.006, abs(y - 0.125) - 0.007, z - 0.04, -z - 0.03), K.dark, 1], // 안경다리
  ];
  const m = build(parts, 0.025, [-0.16, -0.03, -0.17], [0.16, 0.3, 0.25], 0.0075, (c, x, y, z) => {
    if (c === K.lens) {
      const g = (y - 0.085) / 0.07 + x * 1.6;
      return abs(g - 0.55) < 0.07 ? 0xffe6c0 : g > 0.5 ? K.lens2 : K.lens;
    }
    if (c === K.helmet) {
      // 앞에서 뒤로 길게 난 통풍구 넷, 가운데 띠는 저지 색
      const ax = abs(x);
      if (y > 0.17 && z > -0.11 && z < 0.15 && (abs(ax - 0.035) < 0.009 || abs(ax - 0.078) < 0.008)) return K.dark;
      if (ax < 0.012 && y > 0.2) return K.jacket;
      if (y < 0.1) return K.jacket; // 아래 테두리
    }
    return c;
  });
  m.material.roughness = 0.3;
  return m;
}
export { BASE as BODY_COLORS, BACK, UP };
