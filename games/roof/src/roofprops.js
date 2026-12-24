// 옥상 살림살이의 모양. 크기는 1(가로·높이·깊이)에 맞춰 두고 놓을 때 늘린다. 부딪히는 크기는 course.js 가 정하고 여기서는 겉모습만 만든다.
// 모두 꼭짓점 색 + aM(쇠붙이 정도) 한 재질로 그린다.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const { sin, cos, abs, max, min, PI, floor } = Math;
const V = (x, y) => new THREE.Vector2(x, y);
const O = new THREE.Object3D();
const C = new THREE.Color();
let sd = 5;
const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

// 모서리를 깎은 상자(44면): 모서리에 빛이 걸린다
function chamfer(w, h, d, c) {
  const s = [w / 2, h / 2, d / 2],
    P = [],
    tri = (a, b, q) => {
      // 바깥을 보게 감는 방향을 맞춘다
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [q[0] - a[0], q[1] - a[1], q[2] - a[2]],
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      n[0] * (a[0] + b[0] + q[0]) + n[1] * (a[1] + b[1] + q[1]) + n[2] * (a[2] + b[2] + q[2]) >= 0 ? P.push(...a, ...b, ...q) : P.push(...a, ...q, ...b);
    },
    // k 축 쪽 면 위의 꼭짓점
    vt = (k, sg) => sg.map((g, i) => g * (i === k ? s[i] : s[i] - c));
  for (let k = 0; k < 3; k++) {
    const i = (k + 1) % 3,
      j = (k + 2) % 3;
    for (const g of [-1, 1]) {
      const q = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => {
        const e = [0, 0, 0];
        e[k] = g;
        e[i] = a;
        e[j] = b;
        return vt(k, e);
      });
      tri(q[0], q[1], q[2]);
      tri(q[0], q[2], q[3]);
      for (const g2 of [-1, 1]) {
        const e = (z) => {
            const r = [0, 0, 0];
            r[k] = g;
            r[i] = g2;
            r[j] = z;
            return r;
          },
          a = vt(k, e(-1)),
          b = vt(k, e(1)),
          c1 = vt(i, e(-1)),
          d1 = vt(i, e(1));
        tri(a, b, d1);
        tri(a, d1, c1);
      }
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(vt(0, [x, y, z]), vt(1, [x, y, z]), vt(2, [x, y, z]));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}

class Kit {
  constructor() {
    this.l = [];
  }
  add(g, col, metal = 0, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute("uv");
    O.position.set(x, y, z);
    O.rotation.set(rx, ry, rz, "YXZ");
    O.scale.set(1, 1, 1);
    O.updateMatrix();
    g.applyMatrix4(O.matrix);
    const n = g.attributes.position.count,
      c = new Float32Array(n * 3),
      m = new Float32Array(n).fill(metal);
    C.set(col);
    for (let i = 0; i < n; i++) C.toArray(c, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    g.setAttribute("aM", new THREE.BufferAttribute(m, 1));
    this.l.push(g);
    return this;
  }
  box(w, h, d, col, x, y, z, o = {}) {
    return this.add(o.c === 0 ? new THREE.BoxGeometry(w, h, d) : chamfer(w, h, d, o.c ?? min(0.018, min(w, h, d) * 0.28)), col, o.m || 0, x, y, z, o.rx, o.ry, o.rz);
  }
  tube(r0, r1, h, col, x, y, z, o = {}) {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, o.n || 12, 1, !!o.open), col, o.m || 0, x, y, z, o.rx, o.ry, o.rz);
  }
  lathe(pts, col, x, y, z, o = {}) {
    return this.add(new THREE.LatheGeometry(pts.map((p) => V(...p)), o.n || 18), col, o.m || 0, x, y, z, o.rx, o.ry, o.rz);
  }
  done(sx = 1, sy = 1, sz = 1) {
    const g = mergeGeometries(this.l);
    g.scale(sx, sy, sz);
    return g;
  }
}

const RUST = 0x7a4a30,
  STEEL = 0x9aa0a8,
  DARK = 0x2b2e35;

export function makeProps() {
  sd = 5;
  const P = {};
  // 환기구: 받침판·주름관·버섯 갓·새 막이 살. 갓 반지름이 1(×1.35)
  {
    const k = new Kit();
    k.box(2.5, 0.06, 2.5, 0x6d6a64, 0, 0.03, 0);
    k.lathe([[1.12, 0.05], [1.0, 0.12], [1.0, 0.3], [1.06, 0.32], [1.06, 0.36], [1.0, 0.38], [1.0, 0.62], [0.9, 0.64]], STEEL, 0, 0, 0, { m: 0.6 });
    for (let i = 0; i < 8; i++) k.box(0.1, 0.2, 0.05, DARK, sin(i * 0.785) * 0.92, 0.72, cos(i * 0.785) * 0.92, { ry: i * 0.785, c: 0 });
    k.lathe([[1.36, 0.78], [1.38, 0.82], [1.2, 0.93], [0.75, 1.03], [0.2, 1.08], [0.001, 1.09]], 0xb4b8bd, 0, 0, 0, { m: 0.6 });
    k.lathe([[0.001, 0.8], [1.34, 0.78]], DARK, 0, 0, 0);
    P.vent = k.done();
  }
  // 실외기: 겉판·앞 그릴 살·팬 구멍과 날개·받침 다리·배관. 1×1×1
  for (let q = 0; q < 2; q++) {
    const k = new Kit(),
      body = q ? 0xcfcabd : 0xdedbd2;
    for (const x of [-0.36, 0.36]) k.box(0.1, 0.09, 0.94, 0x55524c, x, 0.045, 0);
    k.box(0.98, 0.86, 0.94, body, 0, 0.53, 0, { c: 0.035 });
    k.box(1.0, 0.03, 0.96, 0xb7b2a5, 0, 0.93, 0);
    for (const sg of [-1, 1]) {
      // 앞뒤 면: 둥근 팬 창 + 가로 살
      k.box(0.6, 0.66, 0.02, 0x3a3c40, -0.13, 0.54, sg * 0.475, { c: 0.004 });
      k.add(new THREE.TorusGeometry(0.27, 0.018, 6, 26), 0x8d9096, 0.4, -0.13, 0.54, sg * 0.49);
      k.add(new THREE.TorusGeometry(0.14, 0.01, 5, 20), 0x8d9096, 0.4, -0.13, 0.54, sg * 0.492);
      for (let i = 0; i < 9; i++) k.box(0.6, 0.012, 0.012, 0x9a9da2, -0.13, 0.25 + i * 0.0725, sg * 0.489, { c: 0 });
      for (let i = 0; i < 5; i++) k.box(0.2, 0.09, 0.012, 0x5e6066, -0.13 + cos(i * 1.2566) * 0.11, 0.54 + sin(i * 1.2566) * 0.11, sg * 0.483, { rz: i * 1.2566, c: 0 });
      k.box(0.2, 0.2, 0.014, 0xeceae3, 0.32, 0.76, sg * 0.474, { c: 0.004 }); // 명판
      k.box(0.14, 0.05, 0.016, 0x9c3a2c, 0.32, 0.8, sg * 0.476, { c: 0 });
      for (let i = 0; i < 6; i++) k.box(0.02, 0.6, 0.24, 0x74777c, sg * 0.492, 0.5, -0.32 + i * 0.128, { c: 0, ry: 0.5 });
    }
    k.tube(0.025, 0.025, 0.36, 0x2f3035, 0.42, 0.2, 0.5, { m: 0.3 }).tube(0.018, 0.018, 0.3, RUST, 0.36, 0.17, 0.5, { m: 0.3 });
    P["unit" + q] = k.done();
  }
  // 벽돌 굴뚝 한 개: 0.42 각, 높이 1.7. 벽돌을 한 켜씩 쌓았다(켜마다 엇갈림, 모르타르 틈)
  {
    const k = new Kit();
    k.box(0.38, 1.6, 0.38, 0x8f8576, 0, 0.8, 0, { c: 0 });
    for (let y = 0; y < 20; y++) {
      const o = y % 2,
        yy = 0.045 + y * 0.08,
        w = y > 17 ? 0.475 : 0.42;
      for (const sg of [-1, 1])
        for (let i = 0; i < 2; i++) {
          const t = [0x8f4b38, 0x9c5a44, 0x7e4232, 0xa4654c][floor(rnd() * 4)],
            t2 = [0x8f4b38, 0x9c5a44, 0x7e4232, 0xa4654c][floor(rnd() * 4)],
            j = (rnd() - 0.5) * 0.008;
          k.box(w / 2 - 0.012, 0.068, 0.1, t, (i - 0.5) * (w / 2) * (o ? 1 : 0.98), yy, sg * (w / 2 - 0.05) + j, { c: 0 });
          k.box(0.1, 0.068, w / 2 - 0.012, t2, sg * (w / 2 - 0.049) + j, yy, (i - 0.5) * (w / 2) * (o ? 0.96 : 1), { c: 0 });
        }
    }
    k.box(0.56, 0.07, 0.56, 0x8a867d, 0, 1.655, 0);
    k.lathe([[0.13, 1.68], [0.12, 1.86], [0.15, 1.87], [0.15, 1.91], [0.1, 1.91], [0.09, 1.7]], 0xa55d3c, 0, 0, 0, { n: 14 });
    P.chimney = k.done();
  }
  // 나무 궤짝: 틀·널·대각 버팀. 1×1×1
  for (let q = 0; q < 2; q++) {
    const k = new Kit(),
      wood = [0x8f6b3f, 0x7f5d36, 0x9b774a, 0x876540];
    k.box(0.9, 0.9, 0.9, 0x3d2c1a, 0, 0.5, 0, { c: 0 });
    for (let i = 0; i < 5; i++) {
      const y = 0.1 + i * 0.2;
      for (const sg of [-1, 1]) {
        k.box(0.94, 0.17, 0.03, wood[floor(rnd() * 4)], 0, y, sg * 0.462, { c: 0.008 });
        k.box(0.03, 0.17, 0.94, wood[floor(rnd() * 4)], sg * 0.462, y, 0, { c: 0.008 });
      }
      k.box(0.17, 0.03, 0.94, wood[floor(rnd() * 4)], -0.4 + i * 0.2, 0.962, 0, { c: 0.008 });
    }
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        k.box(0.12, 1, 0.035, 0xa07c4c, x * 0.44, 0.5, z * 0.483, { c: 0.008 });
        k.box(0.035, 1, 0.12, 0xa07c4c, x * 0.483, 0.5, z * 0.44, { c: 0.008 });
      }
    for (const z of [-1, 1]) {
      k.box(0.1, 1.06, 0.03, 0x96723f, 0, 0.5, z * 0.482, { rz: (q ? 1 : -1) * 0.78, c: 0.008 });
      k.box(0.03, 1.06, 0.1, 0x96723f, z * 0.482, 0.5, 0, { rx: (q ? 1 : -1) * 0.78, c: 0.008 });
    }
    P["crate" + q] = k.done();
  }
  // 계단실: 가로 2.6 × 높이 2.7 × 길이 3.2. 문은 -x 쪽 옆면, 달려오는 쪽(+z)에 환기창·물받이·계량기·사다리
  for (let q = 0; q < 2; q++) {
    const k = new Kit(),
      wall = q ? 0xa9a294 : 0xb3a892,
      wall2 = q ? 0x8f897d : 0x988d79;
    k.box(2.56, 2.56, 3.16, wall, 0, 1.28, 0, { c: 0.03 });
    k.box(2.64, 0.34, 3.24, wall2, 0, 0.17, 0, { c: 0.03 }); // 밑단
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.2, 2.5, 0.2, wall2, x * 1.22, 1.3, z * 1.52, { c: 0.025 }); // 모서리 기둥
    for (const y of [1.0, 1.75]) k.box(2.59, 0.035, 3.19, wall2, 0, y, 0, { c: 0.008 }); // 줄눈
    // 지붕: 물매 진 덮개 + 처마 + 물받이
    k.box(3.0, 0.1, 3.6, 0x6b665d, 0, 2.6, 0, { c: 0.03 }).box(2.86, 0.08, 3.46, 0x837d70, 0, 2.69, 0, { c: 0.03 });
    for (let i = 0; i < 7; i++) k.box(0.03, 0.03, 3.4, 0x6b665d, -1.2 + i * 0.4, 2.74, 0, { c: 0 });
    // 문
    k.box(0.06, 2.12, 1.1, 0x5a5650, -1.3, 1.06, 0.35).box(0.05, 1.98, 0.92, q ? 0x5d3a30 : 0x3d5560, -1.325, 1.02, 0.35, { c: 0.012, m: 0.2 });
    k.box(0.03, 0.7, 0.66, q ? 0x6b463a : 0x4a6571, -1.35, 0.6, 0.35, { c: 0.01 }).box(0.03, 0.5, 0.5, 0x232a33, -1.35, 1.5, 0.35, { c: 0.01, m: 0.3 });
    for (let i = 0; i < 3; i++) k.box(0.02, 0.5, 0.02, 0x8b8f94, -1.37, 1.5, 0.2 + i * 0.15, { c: 0, m: 0.5 });
    k.box(0.07, 0.03, 0.12, 0xc0a25a, -1.385, 1.02, -0.02, { c: 0.008, m: 0.7 });
    k.box(0.5, 0.05, 1.3, 0x6b665d, -1.5, 2.24, 0.35, { rz: 0.16 }).box(0.5, 0.1, 1.2, 0x8f897d, -1.48, 0.05, 0.35);
    k.add(new THREE.SphereGeometry(0.08, 12, 8), 0xffd9a0, 0, -1.38, 2.02, -0.42).box(0.08, 0.04, 0.18, DARK, -1.34, 2.12, -0.42);
    // 달려오는 쪽 벽: 비늘 환기창, 배관, 계량기, 사다리
    for (const z of [1, -1]) {
      k.box(0.86, 0.66, 0.05, 0x5b5e62, -0.45, 1.85, z * 1.59, { m: 0.3 });
      for (let i = 0; i < 7; i++) k.box(0.76, 0.055, 0.05, 0x8a8e93, -0.45, 1.6 + i * 0.083, z * 1.625, { rx: z * 0.6, c: 0, m: 0.3 });
      k.tube(0.05, 0.05, 2.4, 0x6f6a62, 1.02, 1.3, z * 1.64, { m: 0.3 });
      for (const y of [0.5, 1.4, 2.2]) k.box(0.16, 0.04, 0.05, 0x4d4a45, 1.02, y, z * 1.61, { c: 0 });
      k.tube(0.05, 0.05, 0.22, 0x6f6a62, 1.02, 0.12, z * 1.72, { rx: 1.2 * z, m: 0.3 });
      k.box(0.34, 0.44, 0.14, 0x8f9498, 0.42, 1.25, z * 1.65, { m: 0.3 }).box(0.2, 0.12, 0.02, 0x2c3440, 0.42, 1.34, z * 1.725, { c: 0 });
      k.tube(0.018, 0.018, 1.1, DARK, 0.42, 0.5, z * 1.62, { n: 6 });
    }
    for (const z of [-1.15, -0.75]) k.tube(0.022, 0.022, 2.9, 0x767a80, 1.4, 1.45, z, { n: 7, m: 0.5 });
    for (let i = 0; i < 9; i++) k.tube(0.015, 0.015, 0.4, 0x767a80, 1.4, 0.3 + i * 0.3, -0.95, { rx: PI / 2, n: 6, m: 0.5 });
    P["hut" + q] = k.done();
  }
  // 물탱크: 지름 1.5, 다리 0.8, 꼭대기 2.35. 나무 살을 쇠테로 묶고 고깔 뚜껑을 씌운 것 / 쇠 물통
  for (let q = 0; q < 2; q++) {
    const k = new Kit(),
      n = 22;
    if (q === 0) {
      k.lathe([[0.001, 0.8], [0.7, 0.8], [0.7, 1.92]], 0x3a2a1c, 0, 0, 0, { n: 16 });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2;
        k.box(0.196, 1.14, 0.05, [0x8a6a48, 0x7a5c3d, 0x957453, 0x6f5338][floor(rnd() * 4)], sin(a) * 0.715, 1.37, cos(a) * 0.715, { ry: a, c: 0.01 });
      }
      for (const y of [0.92, 1.2, 1.5, 1.82]) k.add(new THREE.TorusGeometry(0.748, 0.012, 5, 28).rotateX(PI / 2), 0x4c4a4a, 0.6, 0, y, 0);
      k.lathe([[0.84, 1.92], [0.85, 1.95], [0.5, 2.18], [0.08, 2.36], [0.001, 2.37]], 0x5b5148, 0, 0, 0, { n: 12 });
    } else {
      const pr = [[0.001, 0.8], [0.68, 0.8], [0.74, 0.86]];
      for (let i = 0; i < 9; i++) pr.push([i % 2 ? 0.71 : 0.75, 0.95 + i * 0.12]);
      pr.push([0.74, 2.02], [0.6, 2.16], [0.24, 2.25], [0.22, 2.32], [0.001, 2.33]);
      k.lathe(pr, 0x93a3a8, 0, 0, 0, { n: 24, m: 0.45 });
      k.box(0.12, 0.05, 0.12, 0xb23a2a, 0.3, 2.24, 0);
    }
    for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) k.box(0.09, 0.8, 0.09, 0x55504a, x, 0.4, z, { m: 0.3 }).box(0.2, 0.03, 0.2, 0x55504a, x, 0.015, z);
    for (const s of [-1, 1]) {
      k.box(1.1, 0.08, 0.07, 0x4d4944, 0, 0.76, s * 0.5, { m: 0.3 }).box(0.07, 0.08, 1.1, 0x4d4944, s * 0.5, 0.76, 0, { m: 0.3 });
      k.box(1.18, 0.03, 0.03, 0x5e5953, 0, 0.4, s * 0.5, { rz: 0.55, c: 0, m: 0.3 }).box(1.18, 0.03, 0.03, 0x5e5953, 0, 0.4, s * 0.5, { rz: -0.55, c: 0, m: 0.3 });
    }
    k.tube(0.04, 0.04, 0.8, 0x6f6a62, 0.1, 0.4, 0.1, { m: 0.4 });
    for (const x of [-0.13, 0.13]) k.tube(0.014, 0.014, 1.95, 0x5d6066, x, 1.0, 0.84, { n: 6, m: 0.5 });
    for (let i = 0; i < 8; i++) k.tube(0.011, 0.011, 0.26, 0x5d6066, 0, 0.18 + i * 0.24, 0.84, { rz: PI / 2, n: 5, m: 0.5 });
    P["tank" + q] = k.done();
  }
  // 덕트 한 마디(길이 1.2 를 가로로 이어 붙인다): 폭 1 × 높이 0.45 × 깊이 0.7
  {
    const k = new Kit();
    k.box(1.0, 0.36, 0.66, 0xa7abb0, 0, 0.23, 0, { c: 0.02, m: 0.6 });
    k.box(0.05, 0.41, 0.72, 0x8d9197, -0.475, 0.23, 0, { m: 0.6 }).box(0.05, 0.41, 0.72, 0x8d9197, 0.475, 0.23, 0, { m: 0.6 });
    for (const s of [-1, 1]) {
      k.box(1.0, 0.014, 0.014, 0xc3c7cb, 0, 0.23, s * 0.334, { rz: 0.33, c: 0, m: 0.6 }).box(1.0, 0.014, 0.014, 0xc3c7cb, 0, 0.23, s * 0.334, { rz: -0.33, c: 0, m: 0.6 });
      k.box(0.08, 0.07, 0.66, 0x4d4a45, s * 0.3, 0.035, 0);
    }
    P.duct = k.done();
  }
  // 벽돌 한 장, 양동이, 화분, 접이 의자, 위성 접시, 태양판, 방수포
  P.brick = new Kit().box(0.22, 0.09, 0.11, 0x95503c, 0, 0, 0, { c: 0.008 }).done();
  {
    const k = new Kit();
    k.lathe([[0.001, 0.01], [0.105, 0.01], [0.112, 0.03], [0.142, 0.28], [0.155, 0.285], [0.155, 0.31], [0.142, 0.31], [0.11, 0.06], [0.001, 0.05]], 0x3b74a6, 0, 0, 0, { n: 18 });
    k.add(new THREE.TorusGeometry(0.145, 0.006, 5, 18, PI), 0xb9bcc0, 0.6, 0, 0.28, 0, -1.1, 0.4, 0);
    P.bucket = k.done();
  }
  for (let q = 0; q < 2; q++) {
    const k = new Kit();
    k.lathe([[0.001, 0], [0.14, 0], [0.19, 0.26], [0.215, 0.265], [0.215, 0.33], [0.185, 0.33], [0.18, 0.29], [0.001, 0.29]], q ? 0x9b5a3a : 0x8a8176, 0, 0, 0, { n: 16 });
    for (let i = 0; i < 34; i++) {
      // 잎: 밑동에서 휘어 나간다
      const a = i * 2.4,
        t = 0.25 + rnd() * 0.75,
        L = 0.2 + rnd() * 0.22,
        g = new THREE.PlaneGeometry(0.075, L, 2, 3),
        p = g.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const y = (p.getY(j) + L / 2) / L,
          w = sin(min(1, y * 1.02 + 0.03) * PI) ** 0.7;
        p.setXYZ(j, p.getX(j) * w, y * L, abs(p.getX(j)) * 0.5 + y * y * L * 0.35);
      }
      g.computeVertexNormals();
      k.add(g, [0x3c6b2a, 0x4f8034, 0x2f5a26, 0x6b8f3a][i % 4], 0, sin(a) * 0.09 * t, 0.29 + rnd() * 0.22, cos(a) * 0.09 * t, t * 0.95, a, 0);
    }
    P["pot" + q] = k.done();
  }
  {
    const k = new Kit(),
      f = 0xc9ccd0;
    for (const x of [-0.21, 0.21]) k.tube(0.012, 0.012, 0.92, f, x, 0.44, 0.02, { rx: 0.36, n: 6, m: 0.6 }).tube(0.012, 0.012, 0.6, f, x * 0.92, 0.24, 0, { rx: -0.62, n: 6, m: 0.6 });
    for (let i = 0; i < 5; i++) k.box(0.4, 0.014, 0.07, i % 2 ? 0xe6e0d0 : 0x3d7f8c, 0, 0.45, -0.17 + i * 0.082);
    for (let i = 0; i < 3; i++) k.box(0.4, 0.07, 0.014, i % 2 ? 0xe6e0d0 : 0x3d7f8c, 0, 0.62 + i * 0.082, 0.1 + i * 0.03, { rx: 0.36 });
    P.chair = k.done();
  }
  {
    const k = new Kit(),
      pr = [];
    for (let i = 0; i <= 9; i++) pr.push([max(0.001, (i / 9) * 0.42), (i / 9) ** 2 * 0.13]);
    pr.push([0.43, 0.13], [0.42, 0.115]);
    for (let i = 8; i >= 0; i--) pr.push([max(0.001, (i / 9) * 0.42), (i / 9) ** 2 * 0.13 - 0.018]);
    k.tube(0.025, 0.025, 0.8, 0x6f7378, 0, 0.4, 0, { m: 0.5 }).box(0.3, 0.03, 0.3, 0x55524c, 0, 0.015, 0);
    k.lathe(pr, 0xd9d6ce, 0, 0.88, 0, { n: 24, rx: 0.95, m: 0.1 });
    k.tube(0.01, 0.01, 0.42, 0x6f7378, 0, 0.92, 0.2, { rx: 1.25, n: 6, m: 0.5 }).box(0.06, 0.06, 0.1, 0xdedbd2, 0, 1.02, 0.4, { rx: -0.5 });
    P.dish = k.done();
  }
  {
    const k = new Kit(); // 태양판: 가로 1 × 길이 1.6, 앞이 들린 받침대
    k.box(1.0, 0.035, 1.6, 0xb7bbc0, 0, 0, 0, { m: 0.6 }).box(0.95, 0.012, 1.55, 0x0f1a33, 0, 0.018, 0, { c: 0, m: 0.5 });
    for (let i = 1; i < 6; i++) k.box(0.008, 0.004, 1.55, 0x8e99ad, -0.475 + i * 0.158, 0.026, 0, { c: 0, m: 0.6 });
    for (let i = 1; i < 10; i++) k.box(0.95, 0.004, 0.006, 0x8e99ad, 0, 0.026, -0.775 + i * 0.155, { c: 0, m: 0.6 });
    P.solar = k.done();
    const f = new Kit();
    for (const z of [-0.6, 0.6]) f.box(0.035, 0.6, 0.035, 0x8d9197, 0.4, 0.3, z, { c: 0, m: 0.6 }).box(0.035, 0.12, 0.035, 0x8d9197, -0.4, 0.06, z, { c: 0, m: 0.6 }).box(0.9, 0.035, 0.035, 0x8d9197, 0, 0.02, z, { c: 0, m: 0.6 });
    P.solarF = f.done();
  }
  for (let q = 0; q < 2; q++) {
    // 방수포: 쌓아 둔 짐 위에 덮여 늘어지고 가장자리가 바닥에 주름져 퍼진다. 벽돌로 눌러 뒀다
    const g = new THREE.PlaneGeometry(1.5, 1.15, 30, 24).rotateX(-PI / 2),
      p = g.attributes.position,
      s = q * 3.1;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        q1 = max(0, 1 - max(abs(x + 0.12) / 0.42, abs(z) / 0.34) ** 3) * 0.36,
        q2 = max(0, 1 - max(abs(x - 0.36) / 0.24, abs(z + 0.05) / 0.3) ** 3) * 0.22,
        e = max(abs(x) / 0.75, abs(z) / 0.575),
        a = Math.atan2(z, x),
        fold = (0.5 + 0.5 * sin(a * 13 + s + 2 * sin(a * 3))) * 0.05 * min(1, max(0, e - 0.35) * 3);
      p.setXYZ(i, x * (1 + 0.05 * sin(z * 9 + s)), 0.012 + max(q1, q2) + fold + 0.012 * sin(x * 17 + z * 7) * (1 - e * 0.6), z * (1 + 0.05 * sin(x * 8 + s)));
    }
    g.computeVertexNormals();
    const k = new Kit().add(g, q ? 0x7a7a52 : 0x3f6f96, 0);
    for (const [x, z] of [[-0.62, 0.45], [0.6, 0.42], [0.62, -0.44], [-0.6, -0.46]]) k.box(0.2, 0.09, 0.1, 0x95503c, x, 0.07, z, { ry: x + z });
    P["tarp" + q] = k.done();
  }
  // 안테나: 3.2m
  {
    const k = new Kit();
    k.tube(0.035, 0.022, 3.2, 0x74787e, 0, 1.6, 0, { n: 8, m: 0.6 }).box(0.26, 0.04, 0.26, 0x55524c, 0, 0.02, 0);
    k.tube(0.014, 0.014, 1.5, 0x8d9197, 0, 2.75, 0, { rx: PI / 2, n: 6, m: 0.6 });
    for (let i = 0; i < 8; i++) k.tube(0.008, 0.008, 0.9 - i * 0.07, 0xa7abb0, 0, 2.75, -0.7 + i * 0.2, { rz: PI / 2, n: 5, m: 0.6 });
    k.tube(0.008, 0.008, 0.6, 0xa7abb0, 0, 2.3, 0, { rz: PI / 2, n: 5, m: 0.6 }).tube(0.008, 0.008, 0.6, 0xa7abb0, 0, 2.2, 0, { rz: PI / 2, n: 5, m: 0.6 });
    for (let i = 0; i < 3; i++) k.tube(0.005, 0.005, 1.75, 0x4d4f54, sin(i * 2.09) * 0.32, 0.8, cos(i * 2.09) * 0.32, { rx: -0.4 * cos(i * 2.09), rz: 0.4 * sin(i * 2.09), n: 4 });
    P.mast = k.done();
  }
  // 난간 밑 배관 한 마디(길이 2): 이음테와 받침
  P.pipe = new Kit().tube(0.062, 0.062, 2, 0x77716a, 0, 0.12, 0, { rx: PI / 2, m: 0.35 }).tube(0.082, 0.082, 0.09, 0x5d5852, 0, 0.12, 0.9, { rx: PI / 2, m: 0.35 }).box(0.17, 0.07, 0.06, 0x55524c, 0, 0.035, 0).done();
  // 멀리 보이는 이웃 건물 옥상의 기계들(단순하게)
  {
    const k = new Kit();
    k.box(3, 2.8, 4, 0x9a9488, 0, 1.4, 0, { c: 0.08 }).box(3.3, 0.2, 4.3, 0x6b665d, 0, 2.85, 0).box(1.0, 2.0, 0.1, 0x4a5058, 0.4, 1.0, 2.02);
    k.box(2.2, 1.3, 1.6, 0xb9b5aa, 3.4, 0.65, 0.6, { c: 0.08 }).tube(0.6, 0.6, 0.2, 0x3a3d42, 3.4, 1.4, 0.6, { n: 12 }).box(2.2, 1.3, 1.6, 0xb0aca1, 3.4, 0.65, -1.6, { c: 0.08 }).tube(0.6, 0.6, 0.2, 0x3a3d42, 3.4, 1.4, -1.6, { n: 12 });
    k.tube(0.06, 0.03, 6, 0x5d6066, -1, 5.6, -1, { n: 6 }).box(1.4, 0.06, 0.06, 0x5d6066, -1, 7.4, -1, { c: 0 }).box(1.0, 0.06, 0.06, 0x5d6066, -1, 6.8, -1, { c: 0 });
    P.farHut = k.done();
  }
  return P;
}
