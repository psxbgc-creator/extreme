// 오프로드 버기: 관(파이프)으로 짠 차대, 큰 깍두기 바퀴 넷, 헬멧 쓴 운전자. 앞이 -z.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { lit } from "../../../engine/scenery.js";
import { sd, blend, meshSDF } from "../../../engine/sdf.js";
import {
  makeBody,
  makeHead,
  orient,
  joint,
  J as BJ,
  PR,
  THIGH,
  SHIN,
  UPPER,
  FORE,
  BACK,
} from "../../../engine/body.js";

import { blockG } from "../../../engine/gear.js";
import { makeTumble } from "../../../engine/ragdoll.js";
// 바람에 물결치는 제비꼬리 깃발(가로 0.3, 끝으로 갈수록 크게 휜다)
function flagG() {
  const g = new THREE.PlaneGeometry(0.3, 0.17, 14, 6),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = 0.5 - p.getX(i) / 0.3, // 깃대 쪽이 0
      v = p.getY(i) / 0.17;
    p.setXYZ(i, 0.13 - u * 0.29 + u * u * (0.5 - Math.abs(v)) * 0.14, v * 0.17 * (1 - 0.18 * u) - u * u * 0.035, 0.035 * u * Math.sin(u * 8 + v * 1.2));
  }
  g.computeVertexNormals();
  return g;
}

// 바퀴 자리(차 기준): 앞 왼쪽, 앞 오른쪽, 뒤 왼쪽, 뒤 오른쪽. y 는 무게중심에서 서스펜션 위 끝까지
export const WHEELS = [
  [-0.82, -1.18],
  [0.82, -1.18],
  [-0.86, 1.06],
  [0.86, 1.06],
];
export const WR = 0.43; // 바퀴 반지름
export const MOUNT_Y = -0.02; // 서스펜션 위 끝의 높이(차 기준)
export const REST = 0.36; // 다 늘어났을 때 위 끝에서 바퀴 가운데까지

const RS = 0.9,
  ZAX = new THREE.Vector3(0, 0, 1),
  YAX = new THREE.Vector3(0, 1, 0),
  _q = new THREE.Quaternion();
const OUTFIT = {
  key: "buggy",
  head: "full",
  pack: false,
  hood: false,
  colors: {
    jacket: 0x2b4f8f,
    jacket2: 0x223f74,
    pants: 0x2a2d33,
    helmet: 0xf4f1ea,
    helmet2: 0xc9342a,
    peak: true,
    trim: 0xf3efe6,
    lens: 0xffa22e,
  },
};

// ── 차체: 거리 함수로 빚은 한 덩어리(코·보닛·옆구리·좌석·엔진). 색은 칠·줄무늬·번호판·아래쪽 흙때
const K = {
  paint: 0xf2a012,
  paint2: 0xd8611a,
  white: 0xf3efe6,
  dark: 0x1b1d21,
  seat: 0x24262b,
  seat2: 0xb7372c,
  metal: 0x9da2a9,
  steel: 0x5b6067,
  red: 0xc9342a,
  dirt: 0x4a3622,
};
const _ca = new THREE.Color(),
  _cb = new THREE.Color();
const mixHex = (a, b, t) => _ca.setHex(a).lerp(_cb.setHex(b), t).getHex();
const nz = (x, y, z) => {
  const n = Math.sin(x * 37.1 + y * 19.3 + z * 11.7) * 43758.5453;
  return n - Math.floor(n);
};
function buildShell() {
  const { abs, max, min } = Math;
  const body = (x, y, z) => {
    const ax = abs(x);
    let d = sd.box(x, y, z, 0, -0.12, 0.0, 0.5, 0.19, 0.92, 0.13); // 몸통(욕조)
    d = sd.smin(d, sd.ell(x, y, z, 0, -0.1, -1.08, 0.43, 0.19, 0.5), 0.12); // 코
    d = sd.smin(d, sd.ell(x, y, z, 0, 0.05, -0.72, 0.4, 0.13, 0.36), 0.1); // 보닛
    d = sd.smin(d, sd.ell(ax, y, z, 0.47, -0.04, 0.72, 0.1, 0.2, 0.42), 0.08); // 뒤 옆구리
    d = sd.smin(d, sd.ell(ax, y, z, 0.3, 0.0, -1.2, 0.13, 0.1, 0.2), 0.06); // 전조등 볼록
    // 운전석과 엔진 자리를 파낸다
    d = max(d, -sd.box(x, y, z, 0, 0.2, 0.1, 0.4, 0.34, 0.56, 0.12));
    d = max(d, -sd.box(x, y, z, 0, 0.16, 1.08, 0.36, 0.3, 0.42, 0.08));
    d = max(d, -sd.box(ax, y, z, 0.62, 0.28, 0.1, 0.2, 0.3, 0.4, 0.1)); // 옆 타는 곳
    return d;
  };
  const seat = (x, y, z) => {
    const ax = abs(x);
    let d = sd.ell(x, y, z, 0, -0.17, 0.24, 0.27, 0.075, 0.27);
    d = sd.smin(d, sd.ell(x, y, z, 0, 0.2, 0.53, 0.25, 0.38, 0.085), 0.06);
    d = sd.smin(d, sd.ell(ax, y, z, 0.24, 0.12, 0.46, 0.055, 0.27, 0.11), 0.05); // 옆 받침
    d = sd.smin(d, sd.ell(ax, y, z, 0.25, -0.13, 0.2, 0.05, 0.07, 0.24), 0.04);
    d = sd.smin(d, sd.ell(x, y, z, 0, 0.66, 0.58, 0.13, 0.1, 0.06), 0.05); // 머리 받침
    return d;
  };
  const dash = (x, y, z) =>
    sd.smin(
      sd.ell(x, y, z, 0, 0.2, -0.47, 0.38, 0.085, 0.1),
      sd.cap(x, y, z, 0, 0.06, -0.62, 0, 0.36, -0.4, 0.028, 0.028),
      0.03,
    );
  const floor = (x, y, z) =>
    min(
      sd.box(x, y, z, 0, -0.31, 0.05, 0.46, 0.03, 1.36, 0.025),
      sd.box(x, y, z, 0, -0.27, -1.36, 0.34, 0.03, 0.2, 0.02),
    ); // 바닥·앞 보호판
  const engine = (x, y, z) => {
    const ax = abs(x);
    let d = sd.box(x, y, z, 0, -0.04, 1.02, 0.2, 0.15, 0.24, 0.04);
    d = sd.smin(d, sd.ell(ax, y, z, 0.24, 0.03, 1.02, 0.1, 0.085, 0.21), 0.04); // 실린더 머리
    d = sd.smin(d, sd.ell(x, y, z, 0, -0.14, 1.36, 0.14, 0.13, 0.2), 0.05); // 변속기
    d = min(d, sd.cap(ax, y, z, 0.24, 0.0, 1.2, 0.3, 0.3, 1.5, 0.042, 0.042)); // 배기관
    d = min(d, sd.cap(ax, y, z, 0.3, 0.3, 1.5, 0.31, 0.36, 1.56, 0.058, 0.058));
    return d;
  };
  const filter = (x, y, z) =>
    sd.box(x, y, z, 0, 0.19, 0.98, 0.13, 0.06, 0.13, 0.055);
  const tank = (x, y, z) => sd.box(x, y, z, 0, 0.3, 0.74, 0.3, 0.2, 0.05, 0.03); // 좌석 뒤 냉각기
  const roof = (x, y, z) =>
    sd.box(x, y, z, 0, 1.03, 0.03, 0.43, 0.022, 0.37, 0.02);
  const fr = blend(
    [
      [body, K.paint],
      [seat, K.seat],
      [dash, K.dark],
      [floor, K.dark],
      [engine, K.metal],
      [filter, K.red],
      [tank, K.steel],
      [roof, K.paint],
    ],
    0.012,
  );
  return meshSDF(
    fr.f,
    [-0.66, -0.38, -1.66],
    [0.66, 1.1, 1.66],
    0.0235,
    (x, y, z) => {
      let c = fr.col(x, y, z);
      const ax = abs(x);
      if (c === K.paint) {
        if (y > 0.9)
          c = abs(x) < 0.09 ? K.white : K.paint; // 지붕 줄
        else if (z < -0.3 && ax < 0.085)
          c = K.white; // 보닛 가운데 줄
        else if (z < -0.3 && ax < 0.115) c = K.paint2;
        else if (ax > 0.4 && y > -0.1 && y < -0.02)
          c = K.paint2; // 옆 띠
        else if (ax > 0.4 && Math.hypot(z + 0.62, y + 0.1) < 0.115)
          c = K.white; // 번호 동그라미
        else if (y < -0.2) c = K.paint2;
        if (ax > 0.2 && ax < 0.4 && z < -1.3 && y > -0.08 && y < 0.08)
          c = K.dark; // 전조등 자리
      } else if (c === K.seat) {
        if (ax < 0.1 && y > -0.05 && y < 0.5) c = K.seat2; // 좌석 가운데 덧댐
      } else if (c === K.steel) {
        if ((Math.floor(x * 28) + Math.floor(y * 28)) % 2 === 0) c = 0x3b3f45; // 냉각기 그물
      } else if (c === K.metal) {
        if (z > 1.48)
          c = K.dark; // 배기관 끝
        else if (
          ax > 0.17 &&
          ax < 0.33 &&
          z < 1.2 &&
          Math.floor(z * 30) % 2 === 0
        )
          c = K.steel; // 냉각 핀
      }
      // 아래쪽에 낀 흙때
      const dirt =
        Math.max(0, Math.min(1, (-0.02 - y) * 3.2)) *
        (0.45 +
          0.55 *
            nz(Math.floor(x * 40), Math.floor(y * 40), Math.floor(z * 40)));
      return dirt > 0.02 && y < 0.9
        ? mixHex(c, K.dirt, Math.min(0.75, dirt))
        : c;
    }, 0);
}
// ── 바퀴: 굵은 깍두기 타이어와 구멍 뚫린 휠. 축은 x
function buildWheel() {
  const { abs, max, min, hypot, atan2, PI } = Math;
  const N = 16,
    step = (2 * PI) / N;
  const rb = (qx, qy, r) =>
    hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r;
  const tyre = (x, y, z) => {
    const r = hypot(y, z),
      ax = abs(x);
    let d = rb(ax - (0.175 - 0.075), abs(r - 0.3) - (0.105 - 0.075), 0.075); // 몸통
    // 깍두기: 좌우가 반 칸씩 어긋난다
    let a = atan2(z, y) + (x > 0 ? step / 2 : 0);
    a = a - Math.round(a / step) * step;
    const t = a * r,
      lug = max(
        rb(abs(ax - 0.09) - 0.066, abs(t + (ax - 0.09) * 0.25) - 0.03, 0.012),
        r - WR,
        0.36 - r,
      );
    d = min(d, lug);
    // 어깨 깍두기
    let a2 = atan2(z, y) + (x > 0 ? 0 : step / 2);
    a2 = a2 - Math.round(a2 / step) * step;
    d = min(
      d,
      max(
        rb(ax - 0.19, abs(a2 * r) - 0.024, 0.01),
        r - 0.415,
        0.33 - r,
        0.13 - ax,
      ),
    );
    return max(d, 0.2 - r); // 가운데는 휠 자리
  };
  const rim = (x, y, z) => {
    const r = hypot(y, z),
      ax = abs(x);
    let d = max(r - 0.215, ax - 0.15); // 통
    d = max(d, -max(r - 0.185, 0.085 - ax)); // 양쪽을 접시처럼 판다
    // 구멍 여섯
    const st = PI / 3;
    let a = atan2(z, y);
    a = a - Math.round(a / st) * st;
    d = max(d, -(hypot(Math.cos(a) * r - 0.115, Math.sin(a) * r) - 0.04));
    d = min(d, max(r - 0.062, ax - 0.13)); // 가운데 덮개
    d = min(d, max(abs(r - 0.2) - 0.016, ax - 0.165)); // 테두리 고리
    return d;
  };
  const f = (x, y, z) => min(tyre(x, y, z), rim(x, y, z));
  return meshSDF(
    f,
    [-0.22, -0.46, -0.46],
    [0.22, 0.46, 0.46],
    0.0125,
    (x, y, z) => {
      const r = hypot(y, z);
      if (tyre(x, y, z) < rim(x, y, z))
        return r > 0.4
          ? mixHex(
              0x17181b,
              K.dirt,
              0.35 *
                nz(Math.floor(x * 60), Math.floor(y * 60), Math.floor(z * 60)),
            )
          : 0x17181b;
      if (abs(r - 0.2) < 0.02 && abs(x) > 0.14) return K.red; // 테두리 고리
      return r < 0.065 ? 0x2a2d32 : 0xb9bdc4;
    }, 0);
}
let _shell = null,
  _wheel = null;

export function makeBuggy() {
  const root = new THREE.Group(),
    car = new THREE.Group();
  root.add(car);
  const shellM = lit(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.46,
        metalness: 0.18,
      }),
      "std",
    ),
    wheelM = lit(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.78,
        metalness: 0.1,
      }),
      "std",
    ),
    darkM = lit(
      new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.7 }),
      "std",
    ),
    tubeM = lit(
      new THREE.MeshStandardMaterial({
        color: 0x24272c,
        roughness: 0.38,
        metalness: 0.55,
      }),
      "std",
    ),
    metalM = lit(
      new THREE.MeshStandardMaterial({
        color: 0xa9adb3,
        roughness: 0.35,
        metalness: 0.8,
      }),
      "std",
    ),
    redM = lit(
      new THREE.MeshStandardMaterial({
        color: 0xd8342a,
        roughness: 0.45,
        metalness: 0.3,
      }),
      "std",
    ),
    lampM = lit(
      new THREE.MeshStandardMaterial({
        color: 0xfff3cf,
        emissive: 0xffe9a8,
        emissiveIntensity: 1.8,
      }),
      "std",
    );
  {
    const m = new THREE.Mesh((_shell = _shell || buildShell()), shellM);
    m.castShadow = m.receiveShadow = true;
    car.add(m);
  }
  const bins = new Map();
  const add = (mat, geo) => {
    if (!bins.has(mat)) bins.set(mat, []);
    bins.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const o = new THREE.Object3D(),
    va = new THREE.Vector3(),
    vb = new THREE.Vector3();
  const nodes = new Set();
  const ball = (mat, p, r) => {
    const key = p.map((v) => v.toFixed(2)).join();
    if (nodes.has(key)) return;
    nodes.add(key);
    const g = new THREE.SphereGeometry(r, 8, 6);
    g.translate(p[0], p[1], p[2]);
    add(mat, g);
  };
  const tube = (mat, a, b, r = 0.034) => {
    va.set(...a);
    vb.set(...b);
    const g = new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 10);
    g.translate(0, va.distanceTo(vb) / 2, 0);
    orient(
      o,
      va,
      vb,
      Math.abs(vb.z - va.z) > Math.abs(vb.y - va.y) ? YAX : BACK,
    );
    o.scale.set(1, 1, 1);
    o.updateMatrix();
    add(mat, g.applyMatrix4(o.matrix));
    ball(mat, a, r * 1.08); // 이음매를 둥글게 메운다
    ball(mat, b, r * 1.08);
  };
  const path = (mat, pts, r) => {
    for (let i = 0; i < pts.length - 1; i++) tube(mat, pts[i], pts[i + 1], r);
  };
  const both = (f) => {
    f(-1);
    f(1);
  };
  // 뼈대(롤 케이지): 굽은 관은 여러 토막으로
  both((s) => {
    path(tubeM, [
      [s * 0.52, -0.28, -0.66],
      [s * 0.5, 0.3, -0.58],
      [s * 0.46, 0.84, -0.42],
      [s * 0.44, 1.0, -0.3],
      [s * 0.44, 1.03, 0.3],
      [s * 0.46, 0.92, 0.5],
      [s * 0.5, 0.3, 0.58],
      [s * 0.52, -0.28, 0.6],
    ]); // 옆 고리
    path(tubeM, [
      [s * 0.46, 0.92, 0.5],
      [s * 0.42, 0.5, 1.1],
      [s * 0.38, 0.12, 1.42],
      [s * 0.38, -0.26, 1.4],
    ]); // 뒤 버팀
    path(tubeM, [
      [s * 0.52, -0.28, -0.66],
      [s * 0.4, -0.22, -1.3],
      [s * 0.38, -0.16, -1.56],
    ]); // 앞 아래
    tube(tubeM, [s * 0.5, 0.3, -0.58], [s * 0.4, 0.02, -1.3], 0.028); // 앞 대각
    tube(tubeM, [s * 0.5, 0.3, 0.58], [s * 0.42, 0.5, 1.1], 0.026);
    tube(tubeM, [s * 0.54, 0.02, -0.6], [s * 0.54, 0.02, 0.58], 0.028); // 옆 난간
    tube(tubeM, [s * 0.38, 0.12, 1.42], [s * 0.52, -0.28, 0.6], 0.026);
  });
  for (const [y, z, r] of [
    [1.0, -0.3, 0.034],
    [1.03, 0.3, 0.034],
    [0.92, 0.5, 0.034],
    [0.84, -0.42, 0.028],
    [0.12, 1.42, 0.034],
    [-0.26, 1.4, 0.03],
  ]) {
    const w = z > 1 ? 0.38 : z > 0.4 ? 0.46 : y < 0.9 ? 0.46 : 0.44;
    tube(tubeM, [-w, y, z], [w, y, z], r);
  }
  tube(tubeM, [-0.46, 0.92, 0.5], [0.5, 0.3, 0.58], 0.024); // 뒤 대각 버팀
  tube(tubeM, [0.46, 0.92, 0.5], [-0.5, 0.3, 0.58], 0.024);
  // 앞 범퍼(밀대)
  path(
    tubeM,
    [
      [-0.38, -0.16, -1.56],
      [-0.3, -0.12, -1.66],
      [0.3, -0.12, -1.66],
      [0.38, -0.16, -1.56],
    ],
    0.04,
  );
  both((s) => tube(tubeM, [s * 0.3, -0.12, -1.66], [s * 0.3, 0.1, -1.6], 0.03));
  tube(tubeM, [-0.3, 0.1, -1.6], [0.3, 0.1, -1.6], 0.03);
  // 등: 지붕 넷, 앞 둘
  const lamp = (x, y, z, r) => {
    const g = new THREE.SphereGeometry(r, 10, 8);
    g.scale(1, 1, 0.45);
    g.translate(x, y, z - r * 0.25);
    add(lampM, g);
    const h = new THREE.CylinderGeometry(r * 1.12, r * 0.9, r * 0.9, 10);
    h.rotateX(Math.PI / 2);
    h.translate(x, y, z + r * 0.3);
    add(darkM, h);
  };
  for (let i = 0; i < 4; i++) lamp(-0.3 + i * 0.2, 1.12, -0.3, 0.07);
  both((s) => lamp(s * 0.3, 0.0, -1.42, 0.075));
  // 예비 연료통, 뒤 번호판
  {
    // 눌러 찍은 X 무늬·손잡이 셋·주둥이가 있는 쇠 연료통
    const at = (m, g, x, y, z) => (g.translate(-0.3 + x, 0.42 + y, 0.98 + z), add(m, g));
    at(redM, blockG(0.15, 0.27, 0.2, 0.022), 0, -0.012, 0);
    for (const sx of [-1, 1]) {
      for (const r of [-1, 1]) at(redM, new THREE.CylinderGeometry(0.007, 0.007, 0.22, 6).rotateX(r * 0.62), sx * 0.075, -0.01, 0);
      at(darkM, new THREE.BoxGeometry(0.158, 0.022, 0.206), 0, sx * 0.075 - 0.01, 0); // 묶는 끈
    }
    for (const z of [-0.03, 0.01, 0.05]) at(redM, new THREE.TorusGeometry(0.035, 0.007, 6, 12, Math.PI), 0, 0.125, z);
    at(darkM, new THREE.CylinderGeometry(0.02, 0.024, 0.05, 10).rotateX(-0.5), 0, 0.14, -0.075);
    const g2 = blockG(0.26, 0.13, 0.014, 0.005);
    g2.translate(0, 0.18, 1.45);
    add(
      lit(
        new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.6 }),
        "std",
      ),
      g2,
    );
  }
  for (const [mat, list] of bins) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mat);
    mesh.castShadow = true;
    car.add(mesh);
  }
  // 깃발 달린 안테나(달리면 뒤로 휜다)
  const whip = new THREE.Group();
  {
    const g = new THREE.CylinderGeometry(0.008, 0.012, 1.5, 5);
    g.translate(0, 0.75, 0);
    whip.add(new THREE.Mesh(g, darkM));
    const f = new THREE.Mesh(
      flagG(),
      lit(
        new THREE.MeshLambertMaterial({
          color: 0xe8432a,
          side: THREE.DoubleSide,
        }),
        "plain",
      ),
    );
    f.position.set(0, 1.4, 0.14);
    f.rotation.y = Math.PI / 2;
    whip.add(f);
    whip.position.set(0.4, 0.2, 1.3);
    car.add(whip);
  }
  // 운전대
  const wheelS = new THREE.Group();
  {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 6, 18), darkM);
    wheelS.add(t);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.012), darkM);
    wheelS.add(sp);
    wheelS.position.set(0, 0.4, -0.31);
    car.add(wheelS);
  }
  const WAX = new THREE.Vector3(0, 0.72, 1).normalize(), // 운전대 축(운전자 쪽)
    wq0 = new THREE.Quaternion().setFromUnitVectors(ZAX, WAX);

  // 바퀴와 서스펜션: 삼각 팔 둘, 완충기와 눌리는 스프링
  const wheelG = (_wheel = _wheel || buildWheel());
  const armG = new THREE.CylinderGeometry(0.026, 0.026, 1, 8);
  armG.translate(0, 0.5, 0);
  const shockG = new THREE.CylinderGeometry(0.03, 0.03, 1, 8);
  shockG.translate(0, 0.5, 0);
  const springG = (() => {
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80,
        a = t * Math.PI * 2 * 6;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.058, t, Math.sin(a) * 0.058));
    }
    return new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts),
      90,
      0.013,
      5,
    );
  })();
  const wheels = WHEELS.map(([lx, lz], i) => {
    const hub = new THREE.Group(), // 조향·상하
      spin = new THREE.Group();
    hub.add(spin);
    const t = new THREE.Mesh(wheelG, wheelM);
    t.castShadow = true;
    spin.add(t);
    if (i < 2) spin.scale.setScalar(0.95);
    car.add(hub);
    const arms = [0, 1, 2].map(() => {
      const a = new THREE.Mesh(armG, tubeM);
      car.add(a);
      return a;
    });
    const shock = new THREE.Mesh(shockG, metalM),
      spring = new THREE.Mesh(springG, redM);
    car.add(shock, spring);
    return { hub, spin, arms, shock, spring, lx, lz, sx: Math.sign(lx) };
  });

  // 운전자
  const rg = new THREE.Group();
  rg.scale.setScalar(RS);
  car.add(rg);
  const B = makeBody(rg, OUTFIT),
    hd = makeHead(OUTFIT);
  hd.castShadow = true;
  rg.add(hd);
  const H = new THREE.Vector3(),
    T = new THREE.Vector3(),
    bk = new THREE.Vector3(),
    C = new THREE.Vector3(),
    N = new THREE.Vector3(),
    X = new THREE.Vector3(),
    Xp = new THREE.Vector3(),
    ve = new THREE.Vector3(),
    vc = new THREE.Vector3(),
    pole = new THREE.Vector3(),
    grip = new THREE.Vector3(),
    eu = new THREE.Euler();
  const st0 = { steer: 0, sway: 0, bob: 0, brace: 0 };
  let spinA = 0;

  // 뒤집혀 구를 때 땅에 닿는 자리: 바퀴 테, 지붕 네 모서리, 코, 엔진, 옆구리
  const pts = [
    [-0.44, 1.1, -0.36, 0.05],
    [0.44, 1.1, -0.36, 0.05],
    [-0.42, 1.08, 0.38, 0.05],
    [0.42, 1.08, 0.38, 0.05],
    [-0.25, 0.02, -1.5, 0.07],
    [0.25, 0.02, -1.5, 0.07],
    [-0.35, 0.3, 1.42, 0.07],
    [0.35, 0.3, 1.42, 0.07],
    [-0.55, -0.2, 0, 0.08],
    [0.55, -0.2, 0, 0.08],
  ];
  for (const [x, z] of WHEELS) for (let i = 0; i < 7; i++) pts.push([x, MOUNT_Y - REST + 0.13 + Math.sin((i / 7) * 6.2832) * (WR - 0.08), z + Math.cos((i / 7) * 6.2832) * (WR - 0.08), 0.08]);
  const fell = makeTumble(root, pts, [0, 0, 0], 0.95, 0.22, 0.6);
  return {
    root,
    fell,
    car,
    // comp: 바퀴마다 서스펜션이 눌린 길이, steer: -1~1, v: 앞으로 가는 빠르기, lat: 옆으로 쏠리는 힘(-1~1), jolt: 위아래 충격
    update(dt, s) {
      const st = s || st0;
      spinA -= ((st.v || 0) * dt) / WR;
      const sa = (st.steer || 0) * 0.42;
      wheels.forEach((w, i) => {
        const c = st.comp ? st.comp[i] : 0.12,
          y = MOUNT_Y - REST + Math.min(Math.max(c, 0), 0.5);
        w.hub.position.set(w.lx, y, w.lz);
        w.hub.rotation.set(0, i < 2 ? -sa : 0, 0);
        w.spin.rotation.x = spinA;
        // 삼각 팔(앞·뒤 가닥), 조향 막대, 완충기와 스프링
        const hx = w.lx - w.sx * 0.2;
        vb.set(hx, y - 0.1, w.lz);
        va.set(w.sx * 0.4, -0.26, w.lz - 0.22);
        orient(w.arms[0], va, vb, BACK);
        w.arms[0].scale.set(1, va.distanceTo(vb), 1);
        va.set(w.sx * 0.4, -0.26, w.lz + 0.22);
        orient(w.arms[1], va, vb, BACK);
        w.arms[1].scale.set(1, va.distanceTo(vb), 1);
        vb.set(hx, y + 0.1, w.lz);
        va.set(w.sx * 0.42, -0.04, w.lz - 0.12);
        orient(w.arms[2], va, vb, BACK);
        w.arms[2].scale.set(1, va.distanceTo(vb), 1);
        va.set(w.sx * 0.44, 0.34, w.lz + (i < 2 ? 0.1 : -0.1));
        vb.set(hx - w.sx * 0.06, y - 0.06, w.lz);
        const len = va.distanceTo(vb);
        orient(w.shock, va, vb, BACK);
        w.shock.scale.set(1, len, 1);
        w.spring.position
          .copy(w.shock.position)
          .addScaledVector(vc.subVectors(vb, va).normalize(), len * 0.14);
        w.spring.quaternion.copy(w.shock.quaternion);
        w.spring.scale.set(1, len * 0.72, 1);
      });
      wheelS.quaternion
        .copy(wq0)
        .multiply(_q.setFromAxisAngle(ZAX, -(st.steer || 0) * 1.5));
      whip.rotation.x =
        Math.min(0.9, (st.v || 0) * 0.022) + Math.sin((st.t || 0) * 9) * 0.04;
      whip.rotation.z = -(st.lat || 0) * 0.3;

      // 운전자: 몸은 꺾는 쪽으로 기울고 충격에 들썩인다
      const k = 1 / RS,
        lean = (st.lat || 0) * 0.16 + (st.steer || 0) * 0.07,
        bob = st.bob || 0;
      eu.set(0.05 - bob * 0.1, -(st.steer || 0) * 0.08, -lean);
      T.set(0, 1, 0).applyEuler(eu);
      bk.set(0, 0, 1).applyEuler(eu);
      H.set(0, -0.1 + bob * 0.05, 0.3).multiplyScalar(k);
      Xp.set(1, 0, 0).applyQuaternion(
        B.set(0, H, vc.copy(H).add(T), bk).quaternion,
      );
      C.copy(H).addScaledVector(T, PR.cOff);
      N.copy(C).addScaledVector(T, PR.neck);
      X.set(1, 0, 0).applyQuaternion(B.set(1, C, N, bk).quaternion);
      vc.set(lean * 0.4, 1, -0.06 + bob * 0.1).normalize();
      orient(hd, N, va.copy(N).add(vc), vb.set((st.steer || 0) * 0.3, 0.1, 1));
      for (let i = 0; i < 2; i++) {
        const sx = i ? 1 : -1;
        // 다리: 발판을 밟는다
        va.copy(H).addScaledVector(Xp, sx * PR.hipW);
        vb.set(sx * 0.17, -0.2, -0.72).multiplyScalar(k);
        joint(ve, va, vb, THIGH, SHIN, pole.set(sx * 0.35, 1, -0.3));
        B.set(2 + i, va, ve, vc.crossVectors(grip.subVectors(ve, va), Xp));
        B.set(4 + i, ve, vb, vc.crossVectors(grip.subVectors(vb, ve), Xp));
        // 팔: 운전대를 쥔다
        grip
          .set(sx * 0.16, 0.02, 0)
          .applyQuaternion(wheelS.quaternion)
          .add(wheelS.position)
          .multiplyScalar(k);
        vb.copy(grip);
        vb.z += 0.07;
        vb.y -= 0.02;
        va.copy(C)
          .addScaledVector(T, PR.shUp)
          .addScaledVector(X, sx * PR.shW);
        joint(ve, va, vb, UPPER, FORE, pole.set(sx * 0.8, -0.7, 0.3));
        B.set(6 + i, va, ve, vc.set(sx * 0.5, 0, 1));
        vc.subVectors(vb, ve).normalize();
        vb.copy(ve).addScaledVector(vc, FORE);
        B.set(8 + i, ve, vb, va.set(sx * 0.7, 0.3, 0.6));
        vc.subVectors(grip, vb).normalize();
        vc.y += 0.15;
        const hb = B.set(
          10 + i,
          vb,
          va.copy(vb).add(vc),
          ve.set(sx * 0.2, 0.5, 0.8),
        );
        const fb = B.bones[12 + i];
        fb.quaternion
          .copy(hb.quaternion)
          .multiply(_q.setFromAxisAngle(ZAX, sx * -1.4));
        fb.position
          .set((BJ.knu[0] - BJ.wri[0]) * sx, BJ.knu[1] - BJ.wri[1], 0)
          .applyQuaternion(hb.quaternion)
          .add(vb);
      }
      B.mids();
    },
  };
}
