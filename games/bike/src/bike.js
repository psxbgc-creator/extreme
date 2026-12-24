// 자전거와 라이더. 프레임·몸통·팔다리·헬멧은 거리 함수로 빚어 매끈하게 이어진 형체로 만든다(sdf.js).
// 다리는 페달을, 팔은 핸들을 따라가도록 관절 위치를 계산한다(2마디 IK).
import * as THREE from "three";
import { lit, rim } from "../../../engine/scenery.js";
import { sd, blend, meshSDF } from "../../../engine/sdf.js";
import {
  makeBody,
  makeHead,
  J as BJ,
  PR,
  THIGH as BT,
  SHIN as BS,
  UPPER as BU,
  FORE as BF,
} from "../../../engine/body.js";
import { makeRagdoll, makeTumble } from "../../../engine/ragdoll.js";

// 라이더 옷차림(다운힐): 긴소매 저지·긴 바지·장갑·풀페이스 헬멧과 고글. 몸은 공용 몸을 그대로 쓴다(팔다리 길이가 자전거 치수와 같다)
const OUTFIT = {
  key: "dh",
  head: "full",
  hood: false,
  colors: {
    jacket: 0x1b97ab,
    jacket2: 0x137686,
    trim: 0xf1ece2,
    pants: 0x2a2f3a,
    pants2: 0x22262e,
    helmet: 0xf2eee6,
    lens: 0xe07a2a,
    lens2: 0xf2b34a,
    mask: 0x2a2d33,
    pack: 0xe8b23a,
    cuff: 0x1d1e22,
  },
};
const RS = 1,
  ZAX = new THREE.Vector3(0, 0, 1),
  _q = new THREE.Quaternion();

const std = (o = {}) =>
  lit(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0,
      ...o,
    }),
    "std",
    rim,
  );
const flat = (hex, o = {}) =>
  lit(
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.6,
      metalness: 0,
      ...o,
    }),
    "std",
    rim,
  );
const UP = new THREE.Vector3(0, 1, 0),
  BACK = new THREE.Vector3(0, 0, 1),
  _d = new THREE.Vector3(),
  _p = new THREE.Vector3(),
  _j = new THREE.Vector3();
const _x = new THREE.Vector3(),
  _y = new THREE.Vector3(),
  _z = new THREE.Vector3(),
  _m = new THREE.Matrix4();
function setTube(m, a, b) {
  _d.subVectors(b, a);
  const len = _d.length() || 1e-4;
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / len));
}
// a에서 b를 향해 세우고(y축), 등 쪽(z축)은 자전거 뒤를 향하게
function orient(m, a, b, back = BACK) {
  _y.subVectors(b, a).normalize();
  _z.copy(back).addScaledVector(_y, -back.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  _m.makeBasis(_x, _y, _z);
  m.quaternion.setFromRotationMatrix(_m);
  m.position.copy(a);
}
function joint(out, a, b, l1, l2, pole) {
  _d.subVectors(b, a);
  const Lr = _d.length(),
    Lc = Math.min(Math.max(Lr, 0.05), l1 + l2 - 0.005);
  _d.multiplyScalar(1 / (Lr || 1));
  const x = (l1 * l1 - l2 * l2 + Lc * Lc) / (2 * Lc),
    h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  return out.copy(a).addScaledVector(_d, x).addScaledVector(_p, h);
}

const K = {
  frame: 0xe9562b,
  dark: 0x1d1e22,
  jersey: 0x1b97ab,
  side: 0x116372,
  stripe: 0xf1ece2,
  shorts: 0x2a2f3a,
  skin: 0xd9a07c,
  helmet: 0xf2eee6,
  lens: 0xe07a2a,
  pack: 0xe8b23a,
  pad: 0x444a57,
  sole: 0x8d8f94,
  metal: 0xb9bcc2,
  hair: 0x3a2618,
};
const THIGH = 0.47,
  SHIN = 0.47,
  UPPER = 0.31,
  FORE = 0.3,
  TORSO = 0.52;

function build() {
  const G = {},
    min = Math.min,
    max = Math.max,
    abs = Math.abs;
  // 여러 덩어리 중 가장 가까운 것(부드럽게 잇지 않음)과 그 색
  const pick = (parts) => ({
    f: (x, y, z) => {
      let d = 1e9;
      for (const p of parts) {
        const v = p[0](x, y, z);
        if (v < d) d = v;
      }
      return d;
    },
    col: (x, y, z) => {
      let b = 1e9,
        c = 0;
      for (const p of parts) {
        const v = p[0](x, y, z);
        if (v < b) {
          b = v;
          c = typeof p[1] === "function" ? p[1](x, y, z) : p[1];
        }
      }
      return c;
    },
  });
  // 프레임: 관들이 용접부에서 부드럽게 이어진다
  const fr = blend(
    [
      [
        (x, y, z) => sd.cap(x, y, z, 0, 0.34, 0.1, 0, 0.9, -0.42, 0.036, 0.031),
        K.frame,
      ], // 다운튜브
      [
        (x, y, z) =>
          sd.cap(x, y, z, 0, 0.87, 0.27, 0, 0.975, -0.4, 0.022, 0.026),
        K.frame,
      ], // 탑튜브
      [
        (x, y, z) => sd.cap(x, y, z, 0, 0.34, 0.1, 0, 0.9, 0.3, 0.026, 0.022),
        K.frame,
      ], // 시트튜브
      [
        (x, y, z) =>
          sd.cap(x, y, z, 0, 0.815, -0.447, 0, 1.0, -0.395, 0.036, 0.036),
        K.frame,
      ], // 헤드튜브
      [
        (x, y, z) =>
          sd.cap(
            abs(x),
            y,
            z,
            0.072,
            0.36,
            0.58,
            0.035,
            0.34,
            0.12,
            0.013,
            0.017,
          ),
        K.dark,
      ], // 체인스테이
      [
        (x, y, z) =>
          sd.cap(
            abs(x),
            y,
            z,
            0.072,
            0.36,
            0.58,
            0.03,
            0.74,
            0.265,
            0.011,
            0.014,
          ),
        K.dark,
      ], // 시트스테이
      [
        (x, y, z) =>
          sd.cap(x, y, z, -0.045, 0.34, 0.1, 0.045, 0.34, 0.1, 0.04, 0.04),
        K.dark,
      ], // 비비 쉘
      [
        (x, y, z) => sd.cap(x, y, z, 0, 0.62, 0.2, 0, 0.74, 0.02, 0.02, 0.016),
        K.metal,
      ], // 뒤 쇼크
      [
        (x, y, z) =>
          sd.box(x, y, z, 0.062, 0.275, 0.575, 0.012, 0.045, 0.022, 0.01),
        K.dark,
      ], // 뒤 변속기
    ],
    0.035,
  );
  G.frame = meshSDF(
    fr.f,
    [-0.13, 0.21, -0.52],
    [0.13, 1.06, 0.64],
    0.011,
    (x, y, z) => {
      const c = fr.col(x, y, z);
      return c === K.frame &&
        z > -0.2 &&
        z < -0.02 &&
        abs(y - (0.34 + (0.1 - z) * 1.077)) < 0.05 &&
        x * (z + 0.11) > 0 &&
        abs(z + 0.11) < 0.07
        ? K.stripe
        : c;
    },
  );
  const sp = blend(
    [
      [
        (x, y, z) =>
          sd.cap(x, y, z, 0, 0.88, 0.295, 0, 0.955, 0.32, 0.014, 0.014),
        K.dark,
      ],
      [
        (x, y, z) => sd.ell(x, y, z, 0, 0.975, 0.335, 0.062, 0.022, 0.135),
        K.dark,
      ],
      [(x, y, z) => sd.ell(x, y, z, 0, 0.972, 0.24, 0.03, 0.018, 0.06), K.dark],
    ],
    0.02,
  );
  G.saddle = meshSDF(
    sp.f,
    [-0.09, 0.86, 0.15],
    [0.09, 1.02, 0.5],
    0.009,
    sp.col,
  );
  // 포크·스템·핸들·브레이크 레버 (조향부 기준 좌표)
  const fk = blend(
    [
      [
        (x, y, z) =>
          sd.cap(
            abs(x),
            y,
            z,
            0.066,
            0.86,
            0.0,
            0.066,
            0.62,
            -0.067,
            0.016,
            0.016,
          ),
        K.metal,
      ],
      [
        (x, y, z) =>
          sd.cap(
            abs(x),
            y,
            z,
            0.066,
            0.64,
            -0.062,
            0.066,
            0.36,
            -0.14,
            0.026,
            0.022,
          ),
        K.dark,
      ],
      [
        (x, y, z) =>
          sd.box(x, y, z, 0, 0.865, 0.002, 0.085, 0.018, 0.03, 0.014),
        K.dark,
      ],
      [
        (x, y, z) =>
          sd.cap(
            x,
            y,
            z,
            -0.066,
            0.635,
            -0.088,
            0.066,
            0.635,
            -0.088,
            0.013,
            0.013,
          ),
        K.dark,
      ],
      [
        (x, y, z) => sd.cap(x, y, z, 0, 0.86, 0.0, 0, 1.045, 0.048, 0.02, 0.02),
        K.dark,
      ],
      [
        (x, y, z) =>
          sd.cap(x, y, z, 0, 1.045, 0.048, 0, 1.07, 0.0, 0.022, 0.02),
        K.dark,
      ],
      [
        (x, y, z) =>
          sd.cap(abs(x), y, z, 0, 1.07, 0.0, 0.12, 1.085, 0.012, 0.016, 0.013),
        K.dark,
      ],
      [
        (x, y, z) =>
          sd.cap(
            abs(x),
            y,
            z,
            0.12,
            1.085,
            0.012,
            0.37,
            1.09,
            0.035,
            0.013,
            0.013,
          ),
        K.dark,
      ],
      [
        (x, y, z) =>
          sd.cap(
            abs(x),
            y,
            z,
            0.27,
            1.09,
            0.026,
            0.375,
            1.09,
            0.035,
            0.019,
            0.019,
          ),
        K.pad,
      ],
      [
        (x, y, z) =>
          sd.cap(
            abs(x),
            y,
            z,
            0.245,
            1.085,
            0.02,
            0.15,
            1.068,
            -0.05,
            0.007,
            0.006,
          ),
        K.metal,
      ], // 브레이크 레버
    ],
    0.012,
  );
  G.fork = meshSDF(
    fk.f,
    [-0.41, 0.32, -0.19],
    [0.41, 1.13, 0.09],
    0.0095,
    fk.col,
  );

  // (라이더의 몸·머리·팔다리는 엔진의 공용 몸을 쓴다 — engine/body.js. 여기서는 신발만 빚는다)
  const shoeF = blend(
    [
      [
        (x, y, z) =>
          sd.box(x, y, z, 0, 0.01, -0.04, 0.046, 0.036, 0.115, 0.034),
        K.dark,
      ],
      [
        (x, y, z) => sd.ell(x, y, z, 0, 0.002, -0.15, 0.047, 0.034, 0.052),
        K.dark,
      ], // 앞코
      [
        (x, y, z) => sd.ell(x, y, z, 0, 0.014, 0.062, 0.045, 0.046, 0.04),
        K.dark,
      ], // 뒤꿈치
      [
        (x, y, z) =>
          sd.cap(x, y, z, 0, 0.035, 0.04, 0, 0.088, 0.048, 0.045, 0.042),
        K.dark,
      ], // 발목
      [
        (x, y, z) =>
          sd.box(x, y, z, 0, -0.034, -0.045, 0.051, 0.014, 0.14, 0.011),
        K.sole,
      ],
    ],
    0.016,
  );
  G.shoe = meshSDF(
    (x, y, z) =>
      max(
        shoeF.f(x, y, z),
        y < -0.03 ? -(abs((z * 26) % 1) - 0.35) * 0.012 : -1,
      ),
    [-0.08, -0.07, -0.22],
    [0.08, 0.15, 0.13],
    0.008,
    (x, y, z) => {
      const c = shoeF.col(x, y, z);
      if (c === K.dark && y > 0.024 && z > -0.1 && z < -0.065) return K.frame;
      if (c === K.dark && y > 0.03 && z > -0.045 && z < -0.02) return 0x535a69;
      if (c === K.dark && z > 0.085) return K.frame;
      return c;
    },
  );
  return G;
}

function tire(slick) {
  // slick: 가늘고 매끈한 타이어(도로·옥상용)
  if (slick) return new THREE.TorusGeometry(0.325, 0.03, 10, 48);
  const g = new THREE.TorusGeometry(0.31, 0.056, 12, 44),
    p = g.attributes.position,
    v = new THREE.Vector3(),
    c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const ang = Math.atan2(v.y, v.x);
    c.set(Math.cos(ang) * 0.31, Math.sin(ang) * 0.31, 0);
    const out = v.clone().sub(c),
      rad = Math.hypot(v.x, v.y) - 0.31;
    const seg = Math.round((ang / (Math.PI * 2)) * 44),
      knob = rad > 0.02 && (seg + (Math.abs(v.z) > 0.022 ? 1 : 0)) % 2 === 0; // 엇갈린 돌기
    if (knob) v.copy(c).addScaledVector(out, 1.2);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export class Bike {
  // opt: { outfit: 몸 옷차림, frame: 차체 색, slick: 가는 타이어 }
  constructor(opt = {}) {
    if (opt.frame) K.frame = opt.frame;
    this.road = !!opt.road; // 도로 자세: 손을 핸들 안쪽에 모으고 팔꿈치를 붙인다
    const OF = opt.outfit || OUTFIT;
    const root = (this.root = new THREE.Group());
    root.rotation.order = "YXZ";
    const G = build(),
      body = std(),
      paint = std({ roughness: 0.32 }),
      rubber = flat(0x17181a, { roughness: 0.95, flatShading: true }),
      metal = flat(0xb9bcc2, { roughness: 0.35, metalness: 0.4 }),
      dark = flat(0x1d1e22, { roughness: 0.5 });
    const add = (parent, geo, m) => {
      const x = new THREE.Mesh(geo, m);
      x.castShadow = true;
      parent.add(x);
      return x;
    };
    const gTire = tire(opt.slick),
      gRim = new THREE.TorusGeometry(0.262, 0.017, 6, 32),
      gSpoke = new THREE.CylinderGeometry(0.0035, 0.0035, 0.52, 4),
      gHub = new THREE.CylinderGeometry(0.022, 0.022, 0.11, 8),
      gRotor = new THREE.CylinderGeometry(0.085, 0.085, 0.004, 20);
    const wheel = (parent, z) => {
      const g = new THREE.Group();
      g.position.set(0, 0.36, z);
      parent.add(g);
      add(g, gTire, rubber).rotation.y = Math.PI / 2;
      add(g, gRim, dark).rotation.y = Math.PI / 2;
      for (let i = 0; i < 10; i++) {
        const s = add(g, gSpoke, metal);
        s.rotation.x = (i * Math.PI) / 10;
        s.position.x = i % 2 ? 0.012 : -0.012;
      }
      add(g, gHub, dark).rotation.z = Math.PI / 2;
      const ro = add(g, gRotor, metal);
      ro.rotation.z = Math.PI / 2;
      ro.position.x = -0.05;
      return g;
    };
    add(root, G.frame, paint);
    add(root, G.saddle, dark);
    this.rear = wheel(root, 0.58);
    const st = (this.steer = new THREE.Group());
    st.position.set(0, 0, -0.44);
    root.add(st);
    add(st, G.fork, body);
    this.front = wheel(st, -0.14);
    // 크랭크·체인링·페달
    const cr = (this.crank = new THREE.Group());
    cr.position.set(0, 0.34, 0.1);
    root.add(cr);
    const arm = (sx, sy) => {
      const a = add(cr, new THREE.BoxGeometry(0.014, 0.19, 0.03), dark);
      a.position.set(sx * 0.075, sy * 0.085, 0);
      const p = add(cr, new THREE.BoxGeometry(0.095, 0.018, 0.085), dark);
      p.position.set(sx * 0.13, sy * 0.17, 0);
      return p;
    };
    this.pedals = [arm(-1, 1), arm(1, -1)];
    const ring = add(
      cr,
      new THREE.CylinderGeometry(0.085, 0.085, 0.006, 22),
      metal,
    );
    ring.rotation.z = Math.PI / 2;
    ring.position.x = 0.055;
    // 체인·스프라켓
    const chain = (a, b) => {
      const c = add(root, new THREE.BoxGeometry(0.007, 1, 0.012), dark);
      setTube(c, new THREE.Vector3(...a), new THREE.Vector3(...b));
    };
    chain([0.055, 0.424, 0.1], [0.055, 0.405, 0.58]);
    chain([0.055, 0.256, 0.1], [0.058, 0.25, 0.57]);
    const cas = add(
      this.rear,
      new THREE.CylinderGeometry(0.05, 0.028, 0.03, 16),
      metal,
    );
    cas.rotation.z = -Math.PI / 2;
    cas.position.x = 0.045;
    // 라이더
    const R = (this.R = new THREE.Group());
    root.add(R);
    const rg = (this.rg = new THREE.Group());
    rg.scale.setScalar(RS);
    R.add(rg);
    this.body = makeBody(rg, OF);
    this.hd = makeHead(OF);
    this.hd.castShadow = true;
    rg.add(this.hd);
    this.shoe = [add(R, G.shoe, body), add(R, G.shoe, body)];
    const V = () => new THREE.Vector3();
    this.v = {
      H: V(),
      C: V(),
      N: V(),
      T: V(),
      Tp: V(),
      X: V(),
      Xp: V(),
      a: V(),
      b: V(),
      k: V(),
      w: V(),
      d: V(),
      t: V(),
      bk: V(),
    };
    this.BB = new THREE.Vector3(0, 0.34, 0.1);
    this.spin = 0;
    this.phi = 0.9;
    this.crouch = 0;
    this._a = new THREE.Vector3();
    this._b = new THREE.Vector3();
    this._k = new THREE.Vector3();
    this._hip = new THREE.Vector3();
    this._sh = new THREE.Vector3();
    this._bk = new THREE.Vector3();
    // 넘어짐: 사람은 관절 점, 자전거는 바퀴 테·손잡이·안장·페달 끝이 닿는 굳은 물체
    const hw = this.road ? 0.23 : 0.36,
      pts = [
        [-hw, 1.08, -0.4, 0.035],
        [hw, 1.08, -0.4, 0.035],
        [0, 0.96, 0.27, 0.05],
        [-0.17, 0.34, 0.1, 0.03],
        [0.17, 0.34, 0.1, 0.03],
      ];
    for (const z of [0.58, -0.58]) for (let i = 0; i < 10; i++) pts.push([0, 0.36 + Math.sin((i / 10) * 6.2832) * 0.335, z + Math.cos((i / 10) * 6.2832) * 0.335, 0.03]);
    this.fell = makeTumble(root, pts, [0, 0.52, 0.02], 0.46, 0.2, 0.5);
    this.rag = makeRagdoll({ body: this.body, head: this.hd, group: R, shoes: this.shoe, home: opt.home });
    this.update(0, { speed: 0, steer: 0, crouch: 0, pedal: false, air: false });
  }
  // 넘어진다: 사람은 튕겨 나가 구르고 자전거는 따로 쓰러진다. v: 부딪히기 직전 빠르기(사람), vb: 자전거의 빠르기
  crash(v, vb, side) {
    const w = this._w || (this._w = new THREE.Vector3());
    w.set(-vb.z, 0, vb.x).normalize().multiplyScalar(-0.9); // 앞으로 고꾸라지는 힘
    this.fell.start(vb, w.add(this._a.copy(vb).setY(0).normalize().multiplyScalar(side * 2.4)));
    this.side = side;
    this.rag.start(v, 0.8);
  }
  crashStep(dt, collide) {
    // 두 바퀴로 곧게 선 채 멈추지 않는다: 서 있는 동안은 옆으로 기우는 힘을 준다
    const q = this.root.quaternion,
      upY = 1 - 2 * (q.x * q.x + q.z * q.z);
    if (upY > 0.45) this.fell.om.addScaledVector(this._a.set(0, 0, -1).applyQuaternion(q), this.side * 9 * dt);
    this.fell.step(dt, collide);
    this.rag.step(dt, collide);
  }
  standUp() {
    this.rag.reset();
    this.fell.reset();
    this.root.quaternion.identity();
  }
  update(dt, s) {
    this.spin += (s.speed * dt) / 0.37;
    this.rear.rotation.x = -this.spin;
    this.front.rotation.x = -this.spin;
    this.steer.rotation.y = -s.steer * 0.42;
    if (s.pedal) this.phi += dt * (4 + s.speed * 0.45);
    else {
      const tgt = Math.PI / 2,
        d =
          ((((tgt - this.phi) % Math.PI) + Math.PI * 1.5) % Math.PI) -
          Math.PI / 2;
      this.phi += d * Math.min(1, dt * 8);
    }
    this.crank.rotation.x = -this.phi;
    this.pedals[0].rotation.x = this.pedals[1].rotation.x = this.phi;
    this.crouch += (s.crouch - this.crouch) * Math.min(1, dt * 14);
    if (this.rag.on) return; // 넘어지면 몸은 물리(ragdoll)가 움직인다
    // 자세: 내리막일수록 엉덩이를 뒤로 빼고 몸을 낮춘다. 페달을 밟으면 골반이 좌우로 흔들리고 어깨는 반대로. 거친 땅에서는 팔다리로 받아 낸다.
    this.t = (this.t || 0) + dt;
    this.dh =
      (this.dh || 0) +
      (Math.max(0, Math.min(1, (-(s.pitch || 0) - 0.12) / 0.35)) -
        (this.dh || 0)) *
        Math.min(1, dt * 4);
    this.lean =
      (this.lean || 0) + (s.steer - (this.lean || 0)) * Math.min(1, dt * 5);
    const c = Math.max(this.crouch, s.air ? 0.38 : 0),
      dh = this.dh,
      lean = this.lean * 0.22,
      air = s.air ? 1 : 0,
      sw = s.pedal ? Math.sin(this.phi) : 0;
    const jit =
      (s.rough || 0) *
      Math.min(1, s.speed / 8) *
      (Math.sin(this.t * 29) + 0.6 * Math.sin(this.t * 47 + 1)) *
      0.011;
    const breath = Math.sin(this.t * 2.1) * 0.004;
    const hip = this._hip.set(
      -lean * 0.4 + sw * 0.007,
      1.04 - 0.17 * c + air * 0.05 - dh * 0.05 + jit,
      0.28 + 0.07 * c + dh * 0.15,
    );
    const sh = this._sh.set(
      -lean * 1.5 - sw * 0.004,
      1.405 - 0.24 * c + air * 0.03 - dh * 0.08 + jit * 0.4 + breath,
      -0.085 - 0.05 * c + dh * 0.05,
    );
    // 공용 몸의 뼈를 세운다. 자전거 좌표를 몸 크기(1/RS)로 줄여서 계산한다
    const B = this.body,
      v = this.v,
      K = 1 / RS;
    v.H.copy(hip).multiplyScalar(K);
    v.T.subVectors(sh, hip).normalize();
    v.bk.set(lean * 1.2 + sw * 0.015, 0, 1);
    v.Tp.copy(UP).lerp(v.T, 0.5).normalize(); // 골반은 몸통보다 덜 숙인다
    v.Xp.set(1, 0, 0).applyQuaternion(
      B.set(0, v.H, v.t.copy(v.H).add(v.Tp), v.bk).quaternion,
    );
    v.C.copy(v.H).addScaledVector(v.Tp, PR.cOff);
    v.N.copy(v.C).addScaledVector(v.T, PR.neck + (this.road ? 0.018 : 0)); // 도로 자세: 목을 빼서 머리가 어깨 위로 올라온다
    v.X.set(1, 0, 0).applyQuaternion(B.set(1, v.C, v.N, v.bk).quaternion);
    // 머리: 몸이 숙여져도 앞을 보고, 돌 때는 돌 방향을 본다. 기울어도 수평을 지킨다
    v.t.copy(v.T).lerp(UP, 0.8).normalize();
    v.t.x += lean * 0.3 + (s.roll || 0) * 0.5;
    orient(
      this.hd,
      v.N,
      v.a.copy(v.N).add(v.t),
      v.b.set(this.lean * 0.36, 0.28 + c * 0.2 - dh * 0.1, 1),
    );
    const sg = Math.sin(this.steer.rotation.y),
      cg = Math.cos(this.steer.rotation.y);
    for (let i = 0; i < 2; i++) {
      const sx = i ? 1 : -1,
        ph = this.phi + (i ? Math.PI : 0);
      // 다리: 엉덩이 → 무릎 → 발목(페달 위)
      const pb = this._b.set(
        sx * 0.135,
        this.BB.y + 0.17 * Math.cos(ph) + 0.115,
        this.BB.z - 0.17 * Math.sin(ph) + 0.035,
      );
      this.shoe[i].position.set(pb.x, pb.y - 0.065, pb.z - 0.035);
      this.shoe[i].rotation.x = 0.12 * Math.sin(ph);
      v.a.copy(v.H).addScaledVector(v.Xp, sx * 0.1);
      v.b.copy(pb).multiplyScalar(K);
      v.b.y += 0.02;
      joint(
        v.k,
        v.a,
        v.b,
        BT,
        BS,
        v.t.set(sx * ((this.road ? 0.05 : 0.17) + (this.road ? 0.35 : 0.6) * Math.max(0, sx * this.lean)), 0.2, -1),
      ); // 도는 쪽 무릎이 밖으로 벌어진다
      // 다리의 등 쪽은 골반의 옆 방향을 기준으로 잡는다(허벅지가 앞으로 누우면 고정된 방향으로는 비틀린다)
      B.set(2 + i, v.a, v.k, v.bk.crossVectors(v.d.subVectors(v.k, v.a), v.Xp));
      B.set(4 + i, v.k, v.b, v.bk.crossVectors(v.d.subVectors(v.b, v.k), v.Xp));
      // 팔: 어깨 → 팔꿈치 → 손목 → 손잡이를 감아 쥔 손
      const hx = sx * (this.road ? 0.2 : 0.325);
      v.d
        .set(hx * cg + 0.03 * sg, 1.115, -0.44 - hx * sg + 0.03 * cg)
        .multiplyScalar(K); // 손잡이
      v.w.copy(v.d);
      v.w.y += 0.035;
      v.w.z += 0.085; // 손목은 손잡이 뒤·위
      v.a
        .copy(v.C)
        .addScaledVector(v.T, PR.shUp - (this.road ? 0.045 : 0)) // 도로 자세: 어깨를 내려 으쓱하지 않게
        .addScaledVector(v.X, sx * PR.shW);
      joint(v.k, v.a, v.w, BU, BF, this.road ? v.t.set(sx * 0.45, -0.5, 0.7) : v.t.set(sx * (1.0 + c * 0.6), -0.15, 0.55)); // 몸을 낮추면 팔꿈치가 밖으로 벌어진다
      B.set(6 + i, v.a, v.k, v.bk.set(sx * 0.6, 0, 1));
      v.t.subVectors(v.w, v.k).normalize();
      v.w.copy(v.k).addScaledVector(v.t, BF);
      B.set(8 + i, v.k, v.w, v.bk.set(sx * 0.8, 0.3, 0.6));
      v.t.subVectors(v.d, v.w).normalize(); // 손은 손잡이 쪽으로, 손바닥이 아래를 본다
      v.t.y += 0.25;
      const hb = B.set(
        10 + i,
        v.w,
        v.b.copy(v.w).add(v.t),
        v.bk.set(sx, 0.05, 0.15),
      );
      const fb = B.bones[12 + i];
      fb.quaternion
        .copy(hb.quaternion)
        .multiply(_q.setFromAxisAngle(ZAX, sx * -1.5));
      fb.position
        .set((BJ.knu[0] - BJ.wri[0]) * sx, BJ.knu[1] - BJ.wri[1], 0)
        .applyQuaternion(hb.quaternion)
        .add(v.w);
    }
    B.mids();
  }
}
