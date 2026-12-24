// 타는 사람(보드/스키): 몸과 머리는 엔진의 공용 몸(engine/body.js)을 쓰고, 여기서는 판·부츠·폴과 자세만 만든다.
// 앞이 -z, 위가 +y. 보드는 몸이 +x(발끝 쪽)를 보고, 스키는 정면(-z)을 본다.
import * as THREE from "three";
import { makeRagdoll } from "../../../engine/ragdoll.js";
import { sd } from "../../../engine/sdf.js";
import {
  orient,
  joint,
  build,
  makeBody,
  makeHead,
  THIGH,
  SHIN,
  UPPER,
  FORE,
  J,
  PR,
  BODY_COLORS,
  BACK,
  UP,
} from "../../../engine/body.js";

const K = {
  ...BODY_COLORS,
  boot: 0x2b2e35,
  sole: 0x101114,
  bind: 0x3a3e47,
  board: 0x10a5a0,
  board2: 0xf4f0e6,
  base: 0xf2a52a,
  ski: 0x1e63c9,
  metal: 0xc9ced6,
};
const { abs, min, max, sin, cos, hypot } = Math;
const _d = new THREE.Vector3(),
  _p = new THREE.Vector3();

// ── 스노보드 한 장 + 바인딩 + 부츠(발끝 +x). 앞발 z=-0.27
const BZ = 0.27,
  DUCK_F = 0.26,
  DUCK_B = 0.15;
function boardBase() {
  const yc = (z) => 0.014 + 2.6 * max(abs(z) - 0.56, 0) ** 2; // 앞뒤 끝이 들린다
  const plan = (x, z) =>
    hypot(
      max(abs(x) - 0.016 + 0.012 * cos(z * 2.2), 0),
      max(abs(z) - 0.655, 0),
    ) - 0.128;
  // 바인딩은 바깥으로 틀어 단다(덕 스탠스): 앞발은 코 쪽으로 15도, 뒷발은 꼬리 쪽으로 9도
  const D = (f) => (x, y, z) => {
    const a = z < 0 ? DUCK_F : DUCK_B,
      w = abs(z) - BZ,
      ca = cos(a),
      sa = sin(a);
    return f(x * ca + w * sa, y, -x * sa + w * ca + BZ);
  };
  const parts = [
    [(x, y, z) => max(plan(x, z), abs(y - yc(z)) - 0.0095), K.board, 1],
    [
      D((x, y, z) =>
        sd.box(x, y, z, 0.0, 0.04, BZ, 0.135, 0.016, 0.085, 0.012),
      ),
      K.bind,
      1,
    ], // 바인딩 바닥
    [
      D((x, y, z) =>
        sd.box(x, y, z, -0.118, 0.19, BZ, 0.014, 0.13, 0.07, 0.012),
      ),
      K.bind,
      1,
    ], // 하이백
    [
      D((x, y, z) => sd.ell(x, y, z, 0.03, 0.125, BZ, 0.152, 0.082, 0.082)),
      K.boot,
      1,
    ], // 부츠 발
    [
      D((x, y, z) =>
        sd.cap(x, y, z, -0.045, 0.13, BZ, -0.02, 0.29, BZ, 0.08, 0.084),
      ),
      K.boot,
      1,
    ], // 부츠 목
    [
      D((x, y, z) =>
        sd.box(x, y, z, 0.085, 0.135, BZ, 0.022, 0.07, 0.092, 0.02),
      ),
      K.dark,
      1,
    ], // 발등 끈
    [
      D((x, y, z) => sd.box(x, y, z, -0.03, 0.2, BZ, 0.07, 0.022, 0.094, 0.02)),
      K.dark,
      1,
    ], // 발목 끈
  ];
  return build(
    parts,
    0.02,
    [-0.19, -0.02, -0.82],
    [0.24, 0.42, 0.82],
    0.0115,
    (c, x, y, z) => {
      if (c === K.board) {
        if (y < yc(z) - 0.002) return K.base; // 바닥
        if (plan(x, z) > -0.014) return K.dark; // 가장자리
        if (
          abs(x * 0.9 + z * 0.55 + 0.1) < 0.07 ||
          abs(x * 0.9 + z * 0.55 - 0.16) < 0.022
        )
          return K.board2; // 비스듬한 띠
        if (hypot(x, z + 0.6) < 0.05) return K.base;
      }
      if (c === K.boot && y < 0.065) return K.sole;
      if (c === K.boot && x > 0.02 && abs(abs(z) - BZ) < 0.012) return K.cuff; // 끈
      return c;
    },
  );
}
// ── 스키 두 짝 + 바인딩 + 부츠(발끝 -z). 발 x=±0.16
const SX = 0.16;
function skiBase() {
  const yc = (z) =>
    0.012 + 3.2 * max(-z - 0.74, 0) ** 2 + 1.2 * max(z - 0.72, 0) ** 2;
  const plan = (x, z) =>
    hypot(
      max(abs(abs(x) - SX) - 0.012 + 0.006 * cos((z + 0.08) * 1.8), 0),
      max(abs(z + 0.08) - 0.84, 0),
    ) - 0.037;
  const parts = [
    [(x, y, z) => max(plan(x, z), abs(y - yc(z)) - 0.008), K.ski, 1],
    [
      (x, y, z) =>
        sd.box(abs(x), y, z, SX, 0.035, -0.02, 0.04, 0.02, 0.2, 0.012),
      K.bind,
      1,
    ],
    [
      (x, y, z) =>
        sd.box(abs(x), y, z, SX, 0.06, 0.16, 0.045, 0.035, 0.035, 0.014),
      K.metal,
      1,
    ], // 뒤 바인딩
    [
      (x, y, z) => sd.ell(abs(x), y, z, SX, 0.13, -0.04, 0.074, 0.08, 0.158),
      K.boot,
      1,
    ],
    [
      (x, y, z) =>
        sd.cap(abs(x), y, z, SX, 0.14, 0.035, SX, 0.31, -0.02, 0.078, 0.082),
      K.boot,
      1,
    ],
    [
      (x, y, z) =>
        sd.box(abs(x), y, z, SX, 0.15, -0.09, 0.08, 0.014, 0.022, 0.01),
      K.metal,
      1,
    ], // 버클
    [
      (x, y, z) =>
        sd.box(abs(x), y, z, SX, 0.25, 0.02, 0.09, 0.014, 0.05, 0.01),
      K.metal,
      1,
    ],
  ];
  return build(
    parts,
    0.02,
    [-0.27, -0.02, -1.0],
    [0.27, 0.44, 0.84],
    0.0115,
    (c, x, y, z) => {
      if (c === K.ski) {
        if (y < yc(z) - 0.002) return K.dark;
        if (z < -0.62 || abs(z - 0.5) < 0.05) return K.board2;
        if (abs(z + 0.42) < 0.03) return K.base;
      }
      if (c === K.boot && y < 0.07) return K.sole;
      return c;
    },
  );
}
const POLE = 1.16;
const pole = () =>
  build(
    [
      [
        (x, y, z) => sd.cap(x, y, z, 0, 0, 0, 0, POLE, 0, 0.011, 0.008),
        K.metal,
      ],
      [
        (x, y, z) => sd.cap(x, y, z, 0, -0.03, 0, 0, 0.12, 0, 0.02, 0.018),
        K.dark,
        1,
      ],
      [
        (x, y, z) => sd.ell(x, y, z, 0, POLE - 0.07, 0, 0.05, 0.008, 0.05),
        K.dark,
        1,
      ],
    ],
    0.01,
    [-0.07, -0.06, -0.07],
    [0.07, POLE + 0.03, 0.07],
    0.0085,
  );

const V = () => new THREE.Vector3();
const ZAX = new THREE.Vector3(0, 0, 1),
  _q = new THREE.Quaternion();
export function makeRider(kind = "board", home) {
  const root = new THREE.Group(), // 위치·방향
    tilt = new THREE.Group(), // 비탈 기울기·몸 기울임
    rig = new THREE.Group(); // 뼈대(발판 기준)
  root.rotation.order = "YXZ";
  tilt.rotation.order = "YXZ";
  root.add(tilt);
  tilt.add(rig);
  const ski = kind === "ski";
  const add = (m) => (rig.add(m), m);
  const base = add(ski ? skiBase() : boardBase()),
    body = makeBody(rig),
    hd = add(makeHead()),
    poles = ski ? [add(pole()), add(pole())] : null;
  const H = V(),
    C = V(),
    N = V(),
    T = V(),
    Tp = V(),
    back = V(),
    X = V(),
    hip = [V(), V()],
    ank = [V(), V()],
    knee = [V(), V()],
    shd = [V(), V()],
    hand = [V(), V()],
    elb = [V(), V()],
    grip = [0.3, 0.3],
    pl = V(),
    t1 = V(),
    t2 = V();
  const rag = makeRagdoll({ body, head: hd, group: rig, base, skis: ski, poles, home });
  const S = {
    c: 0.2,
    edge: 0,
    tuck: 0,
    air: 0,
    grab: 0,
    pe: 0,
    lift: 0,
    pop: 0,
    load: 0,
  };
  // 몸통·팔·손 뼈를 세운다(다리는 종목마다 다르게 먼저 구한다)
  function torso(legBack, backC) {
    Tp.copy(UP).lerp(T, 0.45).normalize();
    body.set(0, H, t1.copy(H).add(Tp), back);
    C.copy(H).addScaledVector(Tp, PR.cOff);
    N.copy(C).addScaledVector(T, PR.neck);
    X.set(1, 0, 0).applyQuaternion(body.set(1, C, N, backC || back).quaternion); // 가슴의 옆 방향(+x 쪽)
    for (let i = 0; i < 2; i++) {
      const lb = typeof legBack === "function" ? legBack(i) : legBack;
      body.set(
        2 + i,
        hip[i],
        knee[i],
        typeof legBack === "function" ? back : lb,
      );
      body.set(4 + i, knee[i], ank[i], lb);
    }
  }
  function arms(armBack, polePos) {
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1,
        ab = typeof armBack === "function" ? armBack(i, s) : armBack;
      body.set(6 + i, shd[i], elb[i], ab);
      // 아래팔은 팔꿈치에서 손목 쪽으로 제 길이만큼
      t1.subVectors(hand[i], elb[i]).normalize();
      t2.copy(elb[i]).addScaledVector(t1, FORE);
      body.set(8 + i, elb[i], t2, ab);
      const hb = body.set(10 + i, t2, _p2.copy(t2).add(t1), ab);
      // 손가락: 손등 뼈에 이어, 마디에서 손바닥 쪽으로 굽힌다
      const fb = body.bones[12 + i];
      fb.quaternion
        .copy(hb.quaternion)
        .multiply(_q.setFromAxisAngle(ZAX, s * -1.45 * grip[i]));
      fb.position
        .set(J.knu[0] * s - J.wri[0] * s, J.knu[1] - J.wri[1], 0)
        .applyQuaternion(hb.quaternion)
        .add(t2);
      if (polePos) polePos(i, s, t2, t1, hb.quaternion);
    }
    body.mids();
  }
  const _p2 = V();
  // st: { steer(-1..1, 판 기준), tuck, air, airT, land(0..1), speed(0..1), t, stumble }
  function update(dt, st) {
    if (rag.on) return; // 넘어지면 물리(ragdoll)가 움직인다
    const k = min(1, dt * 9);
    // 날을 바꾸는 순간(좌우가 뒤집힐 때) 몸이 잠깐 펴졌다가 다시 눌러 앉는다 — 온몸이 한 박자로 움직이게
    const de = (st.steer - S.pe) / max(dt, 1e-3);
    S.pe = st.steer;
    S.lift +=
      (min(1, abs(de) * 0.22) * (1 - abs(st.steer)) - S.lift) * min(1, dt * 7);
    S.edge += (st.steer - S.edge) * min(1, dt * 7);
    S.tuck += (st.tuck - S.tuck) * k;
    S.air += ((st.air ? 1 : 0) - S.air) * min(1, dt * 6);
    S.grab += ((st.air && st.airT > 0.3 ? 1 : 0) - S.grab) * min(1, dt * 5);
    S.pop += ((st.pop || 0) - S.pop) * min(1, dt * 16);
    S.load += ((st.load || 0) - S.load) * min(1, dt * 6);
    const lean = abs(S.edge) * (0.45 + 0.55 * st.speed) * (1 - S.air); // 얼마나 깊이 누웠나
    const bob = sin(st.t * 9.5) * 0.012 * st.speed * (1 - S.air),
      cT = min(
        1.25,
        max(
          0.02,
          (ski ? 0.24 : 0.14) +
            0.5 * S.tuck +
            0.42 * lean -
            0.22 * S.lift +
            0.7 * st.land +
            0.95 * S.grab * (1 - S.pop) +
            0.4 * st.stumble +
            0.45 * S.load -
            0.5 * S.pop,
        ),
      );
    S.c += (cT - S.c) * min(1, dt * 11);
    const c = S.c,
      e = S.edge,
      wob = sin(st.t * 23) * st.stumble * 0.25,
      sway = sin(st.t * 2.3) * 0.02 * st.speed;
    if (!ski) {
      // 스노보드(Cold Smoke의 보드 자세 원칙을 따른다): 덕 스탠스로 서고, 무릎은 제 발끝 위로, 골반·가슴은 코 쪽으로 조금만 연다.
      // 가슴이 앞으로 숙는 만큼 엉덩이는 뒤로 빠져 무게중심이 판 한가운데 위에 온다. 팔은 길게 늘어뜨린다(앞손은 앞무릎 위, 뒷손은 뒤 엉덩이 옆).
      const tsL = e > 0 ? lean : 0, // 발끝 쪽 턴에 들어간 정도
        hsL = e < 0 ? lean : 0, // 뒤꿈치 쪽
        hinge =
          0.2 +
          0.26 * c +
          0.45 * S.tuck +
          0.15 * S.grab +
          0.12 * tsL -
          0.2 * hsL,
        yP = 0.28 + 0.12 * e,
        yC = 0.42 + 0.18 * e + 0.15 * S.tuck;
      T.set(sin(hinge), cos(hinge), -0.05 - 0.06 * S.tuck).normalize();
      H.set(
        (-(0.35 * 0.2 + 0.2 * 0.5) * T.x) / 0.85 - 0.05 * hsL + 0.03 * tsL,
        1.075 - 0.33 * c - 0.04 * lean + bob,
        -0.01,
      );
      back.set(-cos(yP), 0, sin(yP));
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1,
          a = i ? DUCK_B : DUCK_F;
        ank[i].set(-0.03, 0.165, s * BZ);
        hip[i].set(H.x + s * 0.1 * sin(yP), H.y, H.z + s * 0.1 * cos(yP));
        joint(
          knee[i],
          hip[i],
          ank[i],
          THIGH,
          SHIN,
          pl.set(cos(a) * 0.75, 0.05 + 0.2 * tsL, s * (sin(a) + 0.4)),
        );
      }
      torso(
        (i) =>
          t1.set(
            -cos(i ? DUCK_B : DUCK_F),
            0,
            (i ? -1 : 1) * sin(i ? DUCK_B : DUCK_F),
          ),
        t2.set(-cos(yC), 0, sin(yC)),
      );
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        shd[i]
          .copy(C)
          .addScaledVector(T, PR.shUp)
          .addScaledVector(X, s * PR.shW);
        if (!i)
          hand[i].set(
            shd[i].x + 0.13 + 0.12 * tsL + 0.22 * hsL,
            shd[i].y - 0.54 - 0.06 * tsL + 0.12 * hsL + 0.1 * c,
            shd[i].z - 0.25 - 0.06 * tsL,
          );
        else
          hand[i].set(
            shd[i].x + 0.03 + 0.1 * tsL + 0.2 * hsL,
            shd[i].y - 0.6 - 0.04 * tsL + 0.12 * hsL + 0.1 * c,
            shd[i].z + 0.12 + 0.02 * tsL,
          );
        hand[i].y += 0.42 * S.pop + 0.22 * S.air + wob * s + sway * s; // 뛰는 순간 팔을 올리고, 공중에서는 벌려 균형
        hand[i].z += s * 0.22 * S.air;
        grip[i] = 0.3;
        if (S.tuck > 0.01)
          hand[i].lerp(
            t1.set(H.x + 0.32, H.y + 0.05, s * 0.14 - 0.06),
            S.tuck * 0.8,
          ); // 웅크리면 무릎 앞으로 모은다
        if (S.grab > 0.01) {
          hand[i].lerp(
            i
              ? t1.set(0.19, 0.12, 0.05)
              : t1.set(shd[i].x + 0.1, shd[i].y + 0.22, shd[i].z - 0.36),
            S.grab,
          );
          grip[i] = i ? 0.3 + 0.7 * S.grab : 0.15;
        }
        joint(
          elb[i],
          shd[i],
          hand[i],
          UPPER,
          FORE,
          pl.set(-0.7, -0.15, s * 0.6),
        );
      }
      arms(UP);
      t1.copy(N).add(t2.copy(T).lerp(UP, 0.7).normalize());
      orient(hd, N, t1, t2.set(-0.36 + 0.15 * e, 0.1 * c, 0.93)); // 고개는 앞 어깨 너머로 가는 쪽을 본다
    } else {
      // 스키: 무릎은 앞으로, 엉덩이는 뒤로, 상체는 앞으로 숙인다. 도는 쪽으로 무릎과 엉덩이가 들어가고 어깨는 계곡 쪽을 본다
      H.set(0.16 * e * lean, 1.075 - 0.39 * c + bob, 0.08 + 0.14 * c);
      T.set(-0.42 * e * lean, 1, -0.4 - 0.5 * c).normalize();
      back.set(0.16 * e, 0, 1).normalize();
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        ank[i].set(s * SX, 0.17, 0.012);
        hip[i].set(H.x + s * 0.1, H.y, H.z);
        joint(
          knee[i],
          hip[i],
          ank[i],
          THIGH,
          SHIN,
          pl.set(s * 0.12 + e * 0.55, 0, -1),
        );
      }
      torso(BACK);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        shd[i]
          .copy(C)
          .addScaledVector(T, PR.shUp)
          .addScaledVector(X, s * PR.shW);
        hand[i].set(
          shd[i].x +
            s * (0.14 + 0.12 * S.air + (s * e > 0 ? 0.2 * lean : 0.06 * lean)) +
            0.06 * e,
          shd[i].y -
            0.3 +
            0.05 * c +
            wob * s +
            sway * s +
            (s * e > 0 ? -0.34 * lean : 0.16 * lean) +
            0.35 * S.pop,
          shd[i].z - 0.3 + (s * e > 0 ? 0.12 * lean : -0.08 * lean),
        );
        grip[i] = 1;
        if (S.tuck > 0.01)
          hand[i].lerp(t1.set(s * 0.09, N.y + 0.0, N.z - 0.36), S.tuck * 0.9); // 웅크리면 손을 턱 앞에 모은다
        joint(elb[i], shd[i], hand[i], UPPER, FORE, pl.set(s * 0.8, -0.5, 0.5));
      }
      arms(BACK, (i, s, wrist, dir, hq) => {
        // 폴: 쥔 주먹을 지나 뒤·아래로. 웅크리면 겨드랑이에 끼워 눕힌다
        t1.set(
          s * (0.06 + 0.1 * S.air),
          -0.62 + 0.5 * S.tuck - 0.25 * S.air,
          0.8,
        ).normalize();
        _d.copy(wrist).addScaledVector(dir, 0.1).addScaledVector(t1, -0.07);
        orient(poles[i], _d, _p.copy(_d).add(t1), UP);
      });
      t1.copy(N).add(t2.copy(T).lerp(UP, 0.75).normalize());
      orient(hd, N, t1, t2.set(-0.25 * e, 0.25 + 0.5 * c, 1));
    }
  }
  update(1, {
    steer: 0,
    tuck: 0,
    air: false,
    airT: 0,
    land: 0,
    speed: 0,
    t: 0,
    stumble: 0,
  });
  return { root, tilt, rig, base, kind, update, rag };
}
