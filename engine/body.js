// 사람 몸(공용): 거리 함수로 한 덩어리로 빚어 뼈대에 입힌다(스키닝 — 관절에 이음매가 없다). 게임은 관절 자리만 계산해 뼈를 세우면 된다.
// 머리는 head.js(맨얼굴+선글라스 / 풀페이스 / 눈). 손은 따로 촘촘히 빚는다: 손바닥 + 손가락 넷 + 엄지.
// 쉬는 자세는 정면(-z)을 보고 팔을 40도 벌려 내린 모습. 오른쪽이 +x, 위가 +y. 키는 약 1.8m(머리 포함).
// 손 쥐기·옷감 결·관절 사잇뼈 같은 기법은 Cold Smoke(MIT)의 사람 만드는 방식을 참고해 다시 구현했다.
import * as THREE from "three";
import { lit, rim } from "./scenery.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sd, meshSDF } from "./sdf.js";
import { headParts, TAG } from "./head.js";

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
  pack2: 0x1f2a36,
  vest: 0x1f8f6a,
  vest2: 0x16684e,
  skin: 0xa98676,
  sock: 0xf2f0ea,
  hair: 0x2b1c14,
  lip: 0x9a5a4e,
};
const { abs, min, max, sin, cos, hypot } = Math,
  M4 = (...a) => max(...a),
  sst = (a, b, v) => {
    const t = min(1, max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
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
// 재질 표(aMat): 0 천, 1 살, 2 가죽·고무, 3 헬멧 껍데기, 4 렌즈, 5 뜨개
// 천에는 관절·허리로 몰리는 옷주름을 화면 단위로 새긴다(쉬는 자세 좌표라 몸을 따라다닌다). 껍데기와 렌즈에는 하늘이 비친다.
const cloth = (sh) => {
  rim(sh);
  sh.uniforms.uLens2 = sh.uniforms.uLens2 || { value: new THREE.Color(0xff4d7a) };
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
      "#include <common>\nvarying vec3 vRest; varying float vMat; uniform vec3 uLens2;",
    )
    .replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      float tg = floor(vMat + 0.5);
      roughnessFactor = tg < 0.5 ? 0.78 : tg < 1.5 ? 0.52 : tg < 2.5 ? 0.46 : tg < 3.5 ? 0.22 : tg < 4.5 ? 0.08 : 0.9;`,
    )
    .replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      { float vd = length(vViewPosition), nk = 1.0 - smoothstep(7.0, 16.0, vd), h = 0.0, cr = 0.0; vec3 r = vRest; float ax = abs(r.x);
        if (tg < 0.5 && nk > 0.0) {
          // 주름: 팔다리를 가로지르는 결. 팔꿈치·무릎·허리·겨드랑이에서 깊고 나머지는 옅다
          vec2 A = vec2(0.6428, -0.766), q = vec2(ax - 0.185, r.y - 1.488); float along, amp, around;
          bool arm = ax > 0.205 && ax > 0.13 + (1.488 - r.y) * 0.5;
          if (arm) { along = dot(q, A); around = r.z * 9.0 + (q.x * A.y - q.y * A.x) * 9.0; amp = 0.25 + exp(-pow((along - 0.31) / 0.085, 2.0)) + 0.8 * exp(-pow((along - 0.03) / 0.07, 2.0)) + 0.5 * exp(-pow((along - 0.55) / 0.05, 2.0)); }
          else if (r.y < 0.98) { along = r.y; around = r.z * 9.0 + (ax - 0.13) * 9.0; amp = 0.22 + exp(-pow((r.y - 0.575) / 0.095, 2.0)) + 0.8 * exp(-pow((r.y - 0.93) / 0.07, 2.0)) + 0.9 * exp(-pow((r.y - 0.2) / 0.07, 2.0)); }
          else { along = r.y + 0.45 * ax * sign(r.z + 0.02); around = r.x * 7.0 + r.z * 5.0; amp = 0.14 + 0.85 * exp(-pow((r.y - 1.16) / 0.07, 2.0)) + 0.6 * smoothstep(0.1, 0.17, ax) * smoothstep(1.56, 1.4, r.y); }
          if (r.y > 5.0) amp = 0.0;
          else { float bd = min(ax - 0.205, ax - 0.13 - (1.488 - r.y) * 0.5); if (r.y > 0.98) amp *= smoothstep(0.0, 0.022, abs(bd)); amp *= smoothstep(0.0, 0.02, abs(r.y - 0.98)); amp *= mix(1.0, smoothstep(0.0, 0.02, abs(r.z + 0.02)), step(0.98, r.y) * step(bd, 0.0)); } // 몸통과 팔의 주름이 만나는 줄에서는 사그라든다
          float w = vnoise(vec2(along * 7.0, around * 0.9) + 3.0), n = vnoise(vec2(along * 19.0 + w * 5.0, around * 1.3)), n2 = vnoise(vec2(along * 37.0 + w * 7.0, around * 2.1 + 9.0));
          float f = 1.0 - abs(n * 2.0 - 1.0), f2 = 1.0 - abs(n2 * 2.0 - 1.0); h = (f * f * 0.0072 + f2 * f2 * 0.0016) * amp; cr = (1.0 - f) * min(amp, 1.0);
          float wk = 1.0 - smoothstep(1.2, 3.2, vd); if (wk > 0.0) diffuseColor.rgb *= 1.0 + sin((r.x + r.z) * 700.0) * sin(r.y * 700.0) * 0.03 * wk;
          diffuseColor.rgb *= 1.0 - 0.26 * cr * nk; diffuseColor.rgb *= 0.95 + 0.1 * vnoise(r.xy * 13.0 + r.z * 9.0);
        } else if (tg > 4.5) { float k1 = 1.0 - smoothstep(1.5, 4.5, vd); float kn = sin(r.x * 900.0 + sin(r.y * 900.0) * 0.6); h = kn * 0.0006 * k1; diffuseColor.rgb *= 1.0 + kn * 0.1 * k1; }
        else if (tg > 0.5 && tg < 1.5) { diffuseColor.rgb *= 0.94 + 0.12 * vnoise(r.xy * 26.0 + r.z * 21.0); }
        else if (tg < 2.5 && tg > 1.5) { h = vnoise(r.xy * 210.0 + r.z * 170.0) * 0.0009 * (1.0 - smoothstep(1.5, 5.0, vd)); }
        if (h != 0.0) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1);
          vec3 g = sign(dt) * (dFdx(h) * r1 + dFdy(h) * r2); float gl = length(g), ad = abs(dt); g *= min(1.0, ad * 1.3 / max(gl, 1e-9)); normal = normalize(ad * normal - g * nk); } }`,
    )
    .replace(
      "#include <opaque_fragment>",
      `{ vec3 V = normalize(vViewPosition); float nv = clamp(dot(normal, V), 0.0, 1.0), fr = pow(1.0 - nv, 5.0);
        if (tg > 0.5 && tg < 1.5) outgoingLight += diffuseColor.rgb * vec3(0.30, 0.09, 0.05) * (0.35 + 0.9 * pow(1.0 - nv, 2.0)) * (0.3 + dot(uHor, vec3(0.33))); // 살갗에 비쳐 도는 붉은 기
        if (tg > 2.5 && tg < 4.5) { vec3 R = inverseTransformDirection(reflect(-V, normal), viewMatrix); vec3 e = atmos(normalize(vec3(R.x, abs(R.y) + 0.03, R.z))); if (R.y < 0.0) e *= 0.42; float hz = smoothstep(0.02, -0.05, abs(R.y - 0.05) - 0.05);
          if (tg < 3.5) outgoingLight += e * (0.045 + 0.55 * fr);
          else { vec3 tint = mix(diffuseColor.rgb, uLens2, smoothstep(-0.35, 0.65, R.y + R.x * 0.35)); outgoingLight = outgoingLight * 0.35 + e * tint * 1.5 + e * (0.05 + 0.6 * fr) - e * tint * hz * 0.6; } } }
      #include <opaque_fragment>`,
    );
};
// 달릴 때 저지 등판과 밑단, 소매 끝이 바람에 떨린다(쉬는 자세 좌표에서 밀고, 그 뒤에 뼈를 따라간다)
export const FLAP = { value: 0 };
const FLAP_MASK = `vec3 r = aRest; float ax = abs(r.x);
        float back = smoothstep(0.0, 0.07, r.z) * smoothstep(1.0, 1.12, r.y) * smoothstep(1.62, 1.4, r.y) * smoothstep(0.26, 0.1, ax);
        float hem = smoothstep(1.17, 1.05, r.y) * smoothstep(0.97, 1.04, r.y) * smoothstep(0.27, 0.1, ax) * step(aMat, 0.5);
        float slv = smoothstep(0.22, 0.3, ax) * smoothstep(1.42, 1.28, r.y) * smoothstep(1.14, 1.24, r.y) * step(aMat, 0.5);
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
        objectNormal = normalize(objectNormal + vec3(dw * 0.06, dw * 0.14, 0.0) * uFlap * (back + hem + slv)); }`,
    )
    .replace(
      "vRest = aRest; vMat = aMat;",
      `vRest = aRest; vMat = aMat;
      { ${FLAP_MASK}
        transformed.z += uFlap * (back * (0.004 + 0.006 * w) + hem * (0.010 + 0.007 * w) + slv * 0.010 * (0.6 + w));
        transformed.y -= uFlap * hem * 0.005 * w;
        transformed.x += uFlap * slv * sign(r.x) * 0.006 * w; }`,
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
export function buildGeo(parts, k, lo, hi, cell, paint, fine = 1) {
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
  return meshSDF(f, lo, hi, cell, col, fine);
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
  // 재질 표를 단 색
  const T = {};
  for (const k in K) T[k] = K[k];
  T.skin = K.skin | TAG.skin;
  T.lip = K.lip | TAG.skin;
  T.glove = K.glove | TAG.leather;
  T.leather = K.leather | TAG.leather;
  T.dark = K.dark | TAG.leather;
  T.mask = K.mask | TAG.knit;
  T.sock = K.sock | TAG.knit;
  T.cuff = K.cuff | TAG.knit;
  // 천의 두께: 맨몸에 붙는 저지는 얇고, 겨울 재킷은 두툼하다
  const TH = outfit.thick ?? (SHORTS ? 0.003 : 0.013),
    TL = outfit.thickLeg ?? (SHORTS ? 0.002 : 0.014),
    sm = sd.smin;
  // 손 좌표: u(팔 방향), n(손바닥이 보는 쪽 +), w(앞뒤 — 엄지가 앞 -z)
  const hu = (x, y, c) => (x - c[0]) * A[0] + (y - c[1]) * A[1],
    hn = (x, y, c) => (x - c[0]) * A[1] - (y - c[1]) * A[0];
  const tArm = (x, y, a, b) =>
    ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) /
    ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
  const at = (o, u, n) => [o[0] + A[0] * u + A[1] * n, o[1] + A[1] * u - A[0] * n]; // 손 좌표 → 몸 좌표
  const torso = (x, y, z) => {
    const ax = abs(x);
    let d = sd.ell(x, y, z, 0, 1.0, 0.004, 0.15 * W, 0.115, 0.108 * W);
    d = sm(d, sd.ell(x, y, z, 0, 1.17, 0.0, 0.132 * W, 0.15, 0.1 * W), 0.05); // 허리
    d = sm(d, sd.ell(x, y, z, 0, 1.36, 0.004, 0.163 * W, 0.19, 0.116 * W), 0.05); // 갈비
    d = sm(d, sd.ell(ax, y, z, 0.066, 1.425, -0.062, 0.082 * W, 0.066, 0.052 * W), 0.035); // 가슴
    d = sm(d, sd.ell(ax, y, z, 0.092, 1.36, 0.04, 0.08 * W, 0.15, 0.075 * W), 0.04); // 등
    d = sm(d, sd.cap(ax, y, z, 0.02, 1.572, 0.02, 0.165, 1.5, 0.01, 0.044, 0.046 * W), 0.045); // 목덜미 → 어깨
    return d;
  };
  const armS = (x, y, z) => {
    const ax = abs(x);
    let d = sd.ell(ax, y, z, 0.2, 1.474, 0, 0.066 * W, 0.074, 0.064 * W); // 어깨 근육
    d = sm(d, sd.cap(ax, y, z, ...J.shd, ...J.elb, 0.052 * W, 0.043 * W), 0.03);
    const b = along(J.shd, 0.16);
    return sm(d, sd.ell(ax, y, z, b[0], b[1], -0.01, 0.046 * W, 0.07, 0.05 * W), 0.03);
  };
  const foreS = (x, y, z) => {
    const ax = abs(x),
      b = along(J.elb, 0.085);
    return sm(sd.cap(ax, y, z, ...J.elb, ...J.wri, 0.042 * W, 0.0275), sd.cap(ax, y, z, ...along(J.elb, 0.03), b[0] + A[0] * 0.04, b[1] + A[1] * 0.04, 0.004, 0.044 * W, 0.041 * W), 0.03);
  };
  const thighS = (x, y, z) => {
    const ax = abs(x);
    let d = sd.cap(ax, y, z, ...J.hip, ...J.knee, 0.086 * W, 0.053);
    d = sm(d, sd.ell(ax, y, z, 0.118, 0.85, -0.022, 0.07 * W, 0.17, 0.066 * W), 0.04); // 앞 허벅지
    d = sm(d, sd.ell(ax, y, z, 0.112, 0.84, 0.03, 0.06 * W, 0.16, 0.055 * W), 0.04); // 뒤 허벅지
    return sm(d, sd.ell(ax, y, z, 0.076, 0.985, 0.045, 0.086 * W, 0.095, 0.078 * W), 0.05); // 엉덩이
  };
  const shinS = (x, y, z) => {
    const ax = abs(x);
    let d = sd.cap(ax, y, z, ...J.knee, ...J.ank, 0.047, 0.032);
    d = sm(d, sd.ell(ax, y, z, 0.158, 0.44, 0.022, 0.046, 0.105, 0.046), 0.03); // 종아리
    return sm(d, sd.ell(ax, y, z, J.knee[0], J.knee[1] + 0.004, -0.02, 0.041, 0.048, 0.04), 0.022); // 무릎뼈
  };
  const hem = SHORTS ? 1.022 : 0.995; // 윗옷 밑단의 높이
  const P = [
    [(x, y, z) => max(torso(x, y, z) - TH, 1.05 - y), T.jacket],
    [(x, y, z) => max(torso(x, y, z) - TL * 0.7, y - 1.08), T.pants],
    // 재킷 밑단: 엉덩이를 덮고 살짝 떠서 끝난다
    [(x, y, z) => M4(sm(torso(x, y, z), thighS(x, y, z), 0.05) - TL - 0.004 - (0.004 + TH * 0.5) * sst(1.16, 1.02, y), hem + 0.008 - y - 0.012 * sst(0, 0.1, z), y - 1.17), T.jacket],
    [(x, y, z) => armS(x, y, z) - TH, T.jacket],
    [(x, y, z) => foreS(x, y, z) - (SHORTS ? 0 : TH * 0.85), T.jacket],
    [(x, y, z) => (outfit.legs === false ? max(thighS(x, y, z) - TL, 0.94 - y) : thighS(x, y, z) - TL), T.pants],
    [(x, y, z) => (outfit.legs === false ? 1 : shinS(x, y, z) - (SHORTS ? 0 : TL * 0.9)), T.pants],
    // 긴 바지: 무릎 아래로 통이 곧게 떨어지고 부츠 위에서 접힌다
    [(x, y, z) => sd.cap(abs(x), y, z, 0.152, 0.52, 0.004, J.ank[0], 0.19, 0.002, 0.066, 0.068) - 0.0035 * sin(y * 95 + x * 9) * Math.exp(-((y - 0.2) ** 2) / 0.004), T.pants, 0, "long"],
    [(x, y, z) => sd.ell(abs(x), y, z, J.knee[0], J.knee[1] + 0.005, -0.04, 0.05, 0.07, 0.038), T.pants2, 0, "long"], // 무릎 덧댐
    [(x, y, z) => sd.box(abs(x), y, z, 0.202, 0.84, 0.0, 0.012, 0.062, 0.048, 0.011), T.pants, 0, "long"], // 건빵 주머니
    // 옷깃
    [(x, y, z) => M4(abs(hypot(x * 0.98, z - 0.012 + (y - 1.56) * 0.12) - (0.066 + TH)) - 0.006, abs(y - (SHORTS ? 1.58 : 1.6)) - (SHORTS ? 0.03 : 0.034)) - 0.003, T.jacket, 1],
    [(x, y, z) => sm(sd.ell(x, y, z, 0, 1.565, 0.088, 0.098, 0.052, 0.046), sd.cap(abs(x), y, z, 0.085, 1.6, 0.06, 0.078, 1.575, -0.045, 0.026, 0.014), 0.03), T.jacket, 0, "hood"],
    // 배낭: 몸판 + 앞주머니 + 옆 그물주머니 + 어깨끈
    [(x, y, z) => sd.box(x, y, z, 0, 1.4, 0.158 + TH, 0.108 - abs(y - 1.4) * 0.08, 0.18, 0.052, 0.045), T.pack, 1, "pack"],
    [(x, y, z) => sd.box(x, y, z, 0, 1.33, 0.212 + TH, 0.076, 0.085, 0.022, 0.02), T.pack, 1, "pack"],
    [(x, y, z) => sd.cap(abs(x), y, z, 0.112, 1.27, 0.15, 0.108, 1.36, 0.15, 0.024, 0.02), T.pack2, 1, "pack"],
    [(x, y, z) => M4(abs(torso(x, y, z) - TH - 0.006) - 0.007, abs(abs(x) - 0.088 - 0.1 * max(0, 1.4 - y)) - 0.018, 1.22 - y), T.dark, 1, "pack"],
    [(x, y, z) => M4(abs(torso(x, y, z) - TH - 0.004) - 0.005, abs(y - 1.4) - 0.008, z), T.dark, 1, "pack"],
    // 구명조끼: 앞뒤 부력판이 두툼하고, 어깨끈이 어깨를 넘어간다
    [
      (x, y, z) =>
        M4(torso(x, y, z) - TH - 0.034 * (1 - Math.exp(-((z / 0.05) ** 2))) - 0.006, 1.155 - y, y - 1.5 + 2.2 * max(0, abs(x) - 0.085) * (abs(x) > 0.13 ? 1 : 0.4), abs(x) - 0.19) - 0.006,
      T.vest,
      1,
      "vest",
    ],
    [(x, y, z) => M4(abs(torso(x, y, z) - TH - 0.012) - 0.012, abs(abs(x) - 0.094) - 0.028, 1.42 - y) - 0.003, T.vest, 1, "vest"],
    [(x, y, z) => sd.box(abs(x), y, z, 0.058, 1.265, -0.148 - TH, 0.044, 0.052, 0.018, 0.012), T.vest2, 1, "vest"],
  ].filter(
    (p) =>
      !(p[3] === "pack" && !PACK) &&
      !(p[3] === "hood" && !HOOD) &&
      !(p[3] === "vest" && !VEST) &&
      !(p[3] === "long" && SHORTS) &&
      !(p[3] === "long" && outfit.legs === false),
  );
  const paint = (c, x, y, z) => {
    const ax = abs(x);
    if (c === T.jacket) {
      if (!(ax > 0.205 && ax > 0.13 + (1.488 - y) * 0.5)) {
        // 몸통
        if (outfit.stripe && z < 0 && abs(y - 1.44 + x * 0.5) < 0.034) return T.trim; // 가슴을 비스듬히 가로지르는 띠
        if (BIB && z > 0.03 && ax < 0.082 && abs(y - 1.36) < 0.062) {
          // 등번호 27: 흰 바탕에 굵은 숫자
          const ly = (y - 1.36) / 0.042,
            seg = (cx, hz, vt) => {
              const lx = (x - cx) / 0.024; // 뒤에서 보면 +x 가 오른쪽
              for (const h of hz) if (abs(ly - h) < 0.2 && abs(lx) < 1) return true;
              for (const [sx, a, b] of vt) if (abs(lx - sx * 0.76) < 0.26 && ly > a - 0.2 && ly < b + 0.2) return true;
              return false;
            };
          if (seg(-0.036, [0.85, 0, -0.85], [[1, 0, 0.85], [-1, -0.85, 0]]) || seg(0.036, [0.85], [[1, -1, 0.85]])) return K.dark;
          return T.trim;
        }
        if (y < hem + 0.022 + 0.012 * sst(0, 0.1, -z)) return T.jacket2; // 밑단
        if (ax > 0.118 && abs(z) < 0.052 + (1.4 - y) * 0.1 && y < 1.47) return T.jacket2; // 옆판
        if (ax < 0.0042 && z < 0) return K.dark; // 지퍼
        if (!SHORTS && y > 1.455 && y < 1.462 && z < 0.02) return T.jacket2; // 어깨 이음선
        if (!SHORTS && y > 1.47 && z > -0.02) return T.jacket2; // 어깨 덧댐(요크)
        if (SHORTS && z > 0.05 && abs(y - 1.17) < 0.0035 && ax < 0.11) return T.jacket2; // 등 주머니 입구
        if (!SHORTS && z < -0.05 && ax > 0.045 && ax < 0.1 && abs(y - 1.2 - (ax - 0.07) * 1.2) < 0.0035) return K.dark; // 손주머니 지퍼
        if (y > 1.618 && !SHORTS) return T.jacket2; // 옷깃 끝
      } else {
        const tu = tArm(ax, y, J.shd, J.elb),
          tf = tArm(ax, y, J.elb, J.wri);
        if (SHORTS && (tu > 0.56 || tf > 0)) return tu < 0.6 && tf < 0.02 ? T.trim : T.skin; // 반소매
        if (SHORTS && tu > 0.42) return T.jacket2;
        if (abs(tu - 0.62) < 0.028) return T.trim; // 소매 띠
        if (tf > 0.18 && tf < 0.62 && hn(ax, y, J.elb) < 0.0 && !SHORTS) return T.jacket2; // 아래팔 덧댐
        if (tf > 0.9 && !SHORTS) return T.jacket2; // 소맷단
      }
    }
    if (c === T.pants) {
      if (SHORTS) {
        const cut = J.knee[1] + 0.115 + 0.02 * (z / 0.06);
        if (y > cut) return y < cut + 0.026 ? T.pants2 : ax > 0.17 && y < 0.97 && abs(z) < 0.02 ? T.pants2 : T.pants;
        return y < 0.26 ? (y > 0.236 ? T.pants2 | TAG.knit : T.sock) : T.skin;
      }
      if (y < 0.165) return T.pants2;
      if (ax > 0.13 && abs(z - 0.004) < 0.0038 && y < 1.0 && abs(y - 0.84) > 0.066) return T.pants2; // 옆 솔기
      if (ax > 0.196 && abs(y - 0.888) < 0.0035 && abs(z) < 0.047) return K.dark; // 주머니 덮개
      if (z > 0.05 && y > 0.9 && y < 1.0 && ax < 0.13 && abs(y - 0.9 - (0.13 - ax) * 0.4) < 0.0035) return T.pants2; // 엉덩이 덧댐
    }
    if (c === T.pack) {
      if (abs(y - 1.468) < 0.004 || (z > 0.21 && abs(y - 1.385) < 0.003)) return K.dark; // 지퍼
      if (abs(y - 1.5) < 0.008 && z > 0.16) return T.trim;
      if (ax > 0.093 && y > 1.24) return T.pack2;
    }
    if (c === T.vest) {
      if (abs(y - 1.19) < 0.011 || abs(y - 1.365) < 0.011) return ax < 0.022 && z < 0 ? T.trim : K.dark; // 조임 끈과 버클
      if (ax < 0.0045 && z < 0) return K.dark; // 지퍼
      if (z > 0.06 && abs(y - 1.42) < 0.016 && ax < 0.09) return T.trim; // 등의 반사 띠
      if (z > 0.05 && abs(ax - 0.07) < 0.003) return T.vest2;
      if (ax > 0.155) return T.vest2;
    }
    if (c === T.vest2 && abs(y - 1.297) < 0.0035) return K.dark; // 앞주머니 덮개
    return c;
  };
  const main = buildGeo(P, 0.024, [-0.74, 0.06, -0.24], [0.74, 1.66, 0.3], 0.0118, paint);
  // 손: 몸보다 두 배 촘촘하게. 손가락은 쉬는 자세에서 살짝 말려 있어, 마디에서 굽히면 막대를 감아 쥔 모양이 된다
  const gb = 0.0012 + (GW < 1 ? 0 : 0.0032), // 장갑 두께
    fingers = [
      [-0.031, 0.036, 0.034, 0.0088],
      [-0.0105, 0.04, 0.038, 0.0092],
      [0.0105, 0.038, 0.036, 0.0089],
      [0.031, 0.031, 0.03, 0.0078],
    ].map(([w, l1, l2, r]) => {
      const a = at(J.knu, -0.006, -0.003),
        b = at(J.knu, l1, 0.006),
        c = at(J.knu, l1 + l2 * 0.72, 0.006 + l2 * 0.72);
      return [w, a, b, c, r + gb];
    }),
    th = [at(J.wri, 0.03, 0.006), at(J.wri, 0.066, 0.016), at(J.wri, 0.094, 0.022)],
    pc = at(J.wri, 0.055, 0.0);
  const gloveOn = !outfit.bareHands;
  const HP = [
    [
      (x, y, z) => {
        // 손바닥: 손목에서 넓어지는 납작한 덩어리 + 엄지 두덩
        const u = hu(x, y, pc),
          n = hn(x, y, pc),
          hw = 0.036 + 0.1 * max(-0.05, min(0.04, u)),
          d = hypot(max(abs(u) - 0.042, 0), max(abs(n) - 0.004, 0), max(abs(z) - hw + 0.012, 0)) - 0.0125 - gb;
        let r = sm(d, sd.cap(x, y, z, ...th[0], -0.024, ...th[1], -0.046, 0.017 + gb, 0.012 + gb), 0.014);
        r = sm(r, sd.cap(x, y, z, ...th[1], -0.046, ...th[2], -0.054, 0.0115 + gb, 0.0092 + gb), 0.006);
        return r;
      },
      T.glove,
    ],
    ...fingers.map(([w, a, b, c, r]) => [(x, y, z) => min(sd.cap(x, y, z, ...a, w, ...b, w * 0.97, r * 1.08, r), sd.cap(x, y, z, ...b, w * 0.97, ...c, w * 0.93, r, r * 0.86)), T.glove, 0]),
    [(x, y, z) => sd.cap(x, y, z, ...along(J.wri, SHORTS ? -0.012 : -0.055), 0, ...along(J.wri, 0.014), 0, (SHORTS ? 0.031 : 0.04) + gb, 0.03 + gb), T.glove], // 손목·토시
  ];
  const hand = buildGeo(HP, 0.0065, [J.wri[0] - 0.09, J.tip[1] - 0.06, -0.075], [J.tip[0] + 0.05, J.wri[1] + 0.085, 0.06], 0.0052, (c, x, y, z) => {
    const u = tArm(x, y, J.wri, J.knu),
      n = hn(x, y, pc);
    if (u < -0.42) return T.cuff;
    if (abs(u + 0.02) < 0.09) return n < 0 ? T.trim : T.cuff; // 손목 띠
    if (u > 0.78 && u < 0.98 && n < -0.006) return T.band | TAG.leather; // 손등 마디 보호대
    if (n > 0.006) return T.leather;
    return T.glove;
  });
  const mirror = hand.clone();
  {
    const p = mirror.attributes.position,
      m = mirror.attributes.normal,
      ix = mirror.index.array;
    for (let i = 0; i < p.count; i++) (p.setX(i, -p.getX(i)), m.setX(i, -m.getX(i)));
    for (let t = 0; t < ix.length; t += 3) [ix[t], ix[t + 1]] = [ix[t + 1], ix[t]];
  }
  const hexes = [main, hand, hand].flatMap((g) => g.userData.hex);
  for (const g of [main, hand, mirror]) g.userData = {};
  const geo = mergeGeometries([main, hand, mirror]);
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
    // 윗옷 밑단과 엉덩이는 골반이 잡는다. 허벅지에 붙여 두면 페달을 밟을 때마다 좌우로 부풀며 실룩거린다
    let hold = 0;
    if (y > 0.86 && y < 1.2 && abs(x) < 0.24 && abs(x) < 0.2 + (y - 0.86)) {
      const h = hexes[i];
      hold = h === T.jacket || h === T.jacket2 ? 0.92 : sst(0.88, 0.99, y) * sst(-0.02, 0.05, z) * 0.85;
    }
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
    if (hold > 0 && (b1 === 2 || b1 === 3 || b2 === 2 || b2 === 3)) {
      sw[i * 4] *= 1 - hold;
      sw[i * 4 + 1] *= 1 - hold;
      si[i * 4 + 2] = 0;
      sw[i * 4 + 2] = hold;
    }
    rest[i * 3] = x;
    rest[i * 3 + 1] = y;
    rest[i * 3 + 2] = z;
    am[i] = hexes[i] >> 24;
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
  mesh.material.customProgramCacheKey = () => (FL ? "lit:std_flap" : "lit:std_body");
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

// ── 머리(목 0 → 정수리 0.29, 얼굴 -z). outfit.head: road | water | full | snow
export function makeHead(outfit = {}) {
  const K = { ...BASE, ...(outfit.colors || {}) },
    h = headParts(outfit.head || "snow", K),
    g = buildGeo(h.parts, h.k, h.lo, h.hi, h.cell, h.paint, outfit.head === "full" ? 1 : 0),
    n = g.translate(0, -0.016, 0).attributes.position.count,
    am = new Float32Array(n),
    rest = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    am[i] = g.userData.hex[i] >> 24;
    rest.set([g.attributes.position.getX(i), g.attributes.position.getY(i) + 10, g.attributes.position.getZ(i)], i * 3); // +10: 몸의 주름 자리와 겹치지 않게
  }
  g.userData = {};
  g.setAttribute("aMat", new THREE.BufferAttribute(am, 1));
  g.setAttribute("aRest", new THREE.BufferAttribute(rest, 3));
  const l2 = { value: new THREE.Color(K.lens2) },
    m = new THREE.Mesh(
      g,
      mat((sh) => {
        sh.uniforms.uLens2 = l2;
        cloth(sh);
      }),
    );
  m.material.customProgramCacheKey = () => "lit:std_head";
  m.castShadow = true;
  return m;
}
export { BASE as BODY_COLORS, BACK, UP };
