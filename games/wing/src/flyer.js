// 윙슈트를 입은 사람: 엎드려 팔다리를 벌린 한 자세를 거리 함수로 빚는다(머리가 -z, 등이 +y). 팔과 몸통 사이, 다리 사이에 날개 천.
import * as THREE from "three";
import { makeHead, orient } from "../../../engine/body.js";
import { makeTumble } from "../../../engine/ragdoll.js";
import { lit, rim } from "../../../engine/scenery.js";
import { sd, meshSDF } from "../../../engine/sdf.js";

// 평면 위 삼각형까지의 거리(안쪽이 음수)
function tri2(px, pz, ax, az, bx, bz, cx, cz) {
  const e = (qx, qz, x0, z0, x1, z1) => {
    const ex = x1 - x0,
      ez = z1 - z0,
      wx = qx - x0,
      wz = qz - z0,
      t = Math.min(1, Math.max(0, (wx * ex + wz * ez) / (ex * ex + ez * ez))),
      dx = wx - ex * t,
      dz = wz - ez * t;
    return [dx * dx + dz * dz, ex * wz - ez * wx];
  };
  const a = e(px, pz, ax, az, bx, bz),
    b = e(px, pz, bx, bz, cx, cz),
    c = e(px, pz, cx, cz, ax, az),
    s = Math.sign((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
  const d = Math.sqrt(Math.min(a[0], b[0], c[0])),
    inside = Math.min(s * a[1], s * b[1], s * c[1]) > 0;
  return inside ? -d : d;
}
const K = {
  suit: 0xe8442a,
  wing: 0xf3b532,
  edge: 0x1d1e22,
  helmet: 0xf2eee6,
  visor: 0x20262e,
  pack: 0x23262c,
  glove: 0x1d1e22,
  stripe: 0xf2eee6,
  boot: 0x2b2e34,
  sole: 0x121316,
  lens: 0xf08a2c,
  mask: 0x24272d,
  strap: 0x15161a,
};
export function makeFlyer() {
  const abs = Math.abs,
    min = Math.min,
    max = Math.max;
  // 자세: 머리를 들고 허리를 젖혀 다리가 살짝 올라가고, 날개 끝은 조금 처진다(뒤에서 봐도 선이 아니라 입체로 보이게)
  const arch = (z) => {
      const t = (z - 0.05) / 0.9;
      return 0.085 * t * t;
    },
    anh = (x) => -0.11 * x * x;
  const sst = (a, b, v) => {
    const t = min(1, max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const TA = [0.14, -0.46, 0.98, -0.02, 0.15, 0.66],
    TL = [0.0, 0.22, 0.5, 1.36, 0.0, 1.2];
  const body0 = (x, y, z) => {
    let d = sd.cap(x, y, z, 0, 0, -0.38, 0, 0, 0.36, 0.17, 0.15); // 몸통
    d = sd.smin(d, sd.ell(x, y, z, 0, 0.025, -0.24, 0.225, 0.14, 0.2), 0.07); // 어깨·가슴
    d = sd.smin(d, sd.ell(x, y, z, 0, 0.0, 0.34, 0.185, 0.13, 0.17), 0.07); // 골반
    d = sd.smin(
      d,
      sd.cap(abs(x), y, z, 0.21, 0.0, -0.37, 0.6, 0.0, -0.25, 0.088, 0.07),
      0.06,
    ); // 위팔
    d = sd.smin(
      d,
      sd.cap(abs(x), y, z, 0.6, 0.0, -0.25, 0.94, 0.0, -0.04, 0.068, 0.054),
      0.035,
    ); // 아래팔
    d = sd.smin(
      d,
      sd.cap(abs(x), y, z, 0.11, 0.0, 0.4, 0.29, 0.0, 0.86, 0.114, 0.09),
      0.07,
    ); // 허벅지
    d = sd.smin(
      d,
      sd.cap(abs(x), y, z, 0.29, 0.0, 0.86, 0.47, 0.0, 1.3, 0.086, 0.066),
      0.035,
    );
    d = sd.smin(
      d,
      sd.ell(abs(x), y, z, 0.215, 0.02, -0.36, 0.105, 0.095, 0.1),
      0.05,
    ); // 어깨
    d = sd.smin(
      d,
      sd.ell(abs(x), y, z, 0.29, -0.012, 0.86, 0.088, 0.092, 0.1),
      0.04,
    ); // 무릎
    d = sd.smin(
      d,
      sd.ell(abs(x), y, z, 0.1, 0.03, 0.4, 0.12, 0.115, 0.14),
      0.06,
    ); // 엉덩이
    return d;
  }; // 정강이
  // 날개: 바람을 먹어 부푼 칸(셀)들. 앞전(팔·다리 쪽)이 두껍고 뒷전으로 갈수록 얇다. 칸마다 볼록
  const wing = (T, ribs, thick) => (x, y, z) => {
    const e = -tri2(abs(x), z, T[0], T[1], T[2], T[3], T[4], T[5]);
    const u = abs(x) * ribs + z * 1.2;
    const puff = 0.7 + 0.3 * abs(Math.cos(u * Math.PI)),
      th = 0.012 + thick * sst(0.0, 0.2, e) * puff;
    return max(-e - 0.014, abs(y + 0.012) - th);
  };
  const wingA0 = wing(TA, 6.5, 0.05),
    wingL0 = wing(TL, 7.5, 0.045);
  const W = (f) => (x, y, z) => f(x, y - arch(z) - anh(x), z);
  const body = W(body0),
    wingA = W(wingA0),
    wingL = W(wingL0);
  const neck = W((x, y, z) => sd.cap(x, y, z, 0, 0.0, -0.4, 0, 0.05, -0.5, 0.075, 0.066));
  const pack = W((x, y, z) =>
    sd.smin(
      sd.box(x, y, z, 0, 0.165, -0.04, 0.14, 0.06, 0.26, 0.055),
      sd.ell(x, y, z, 0, 0.15, 0.24, 0.05, 0.035, 0.05),
      0.02,
    ),
  );
  // 손: 팔 방향(바깥·뒤쪽)으로 뻗어 날개 끝을 쥔다. 손가락은 한 덩어리로 살짝 말리고 엄지는 앞으로
  const hand = W((x, y, z) => {
    const ax = abs(x);
    let d = sd.ell(ax, y, z, 0.985, -0.006, -0.012, 0.05, 0.03, 0.05); // 손바닥
    d = sd.smin(
      d,
      sd.cap(ax, y, z, 1.01, -0.008, 0.005, 1.065, -0.03, 0.04, 0.03, 0.022),
      0.02,
    ); // 손가락
    d = sd.smin(
      d,
      sd.cap(
        ax,
        y,
        z,
        0.975,
        -0.008,
        -0.045,
        1.0,
        -0.022,
        -0.095,
        0.021,
        0.017,
      ),
      0.012,
    ); // 엄지
    return d;
  });
  const cuff = W((x, y, z) =>
    sd.cap(abs(x), y, z, 0.9, 0.0, -0.065, 0.945, 0.0, -0.037, 0.062, 0.06),
  );
  // 부츠: 발목을 감싸고 발끝이 뒤로 뻗는다
  const foot = W((x, y, z) => {
    const ax = abs(x);
    let d = sd.cap(ax, y, z, 0.455, 0.0, 1.26, 0.475, 0.0, 1.32, 0.076, 0.072); // 목
    d = sd.smin(
      d,
      sd.cap(ax, y, z, 0.478, -0.004, 1.33, 0.5, -0.012, 1.47, 0.066, 0.052),
      0.03,
    ); // 발등~발끝
    return d;
  });
  const parts = [
    [body, K.suit],
    [wingA, K.wing],
    [wingL, K.wing],
    [neck, K.mask],
    [pack, K.pack],
    [hand, K.glove],
    [cuff, K.strap],
    [foot, K.boot],
  ];
  const f = (x, y, z) => {
    let d = body(x, y, z);
    d = sd.smin(d, wingA(x, y, z), 0.03);
    d = sd.smin(d, wingL(x, y, z), 0.03);
    for (let i = 3; i < parts.length; i++) d = min(d, parts[i][0](x, y, z));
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
    if (c === K.wing) {
      const eA = -tri2(abs(x), z, TA[0], TA[1], TA[2], TA[3], TA[4], TA[5]),
        eL = -tri2(abs(x), z, TL[0], TL[1], TL[2], TL[3], TL[4], TL[5]),
        arm = eA > eL,
        e = max(eA, eL);
      if (e < 0.014) return 0xc23a22; // 테두리 띠
      const u = abs(x) * (arm ? 6.5 : 7.5) + z * 1.2,
        r = abs((((u % 1) + 1) % 1) - 0.5);
      if (r > 0.455) return 0xb9741c; // 칸 사이 박음질
      if (arm && e < 0.075) return K.suit;
      if (!arm && abs(x) < 0.05) return K.suit;
      return c;
    }
    if (c === K.suit) {
      const yy = y - arch(z) - anh(x);
      if (abs(x) < 0.028 && z > -0.3 && yy > 0) return K.stripe;
      if (abs(z - 0.3) < 0.018 && abs(x) < 0.2) return K.edge;
      if (abs(x) > 0.5 && abs(x) < 0.56) return K.stripe;
      const ax = abs(x);
      if (abs(ax - 0.095) < 0.016 && z > -0.42 && z < 0.3 && yy > -0.02)
        return K.strap; // 멜빵
      if (abs(z + 0.2) < 0.016 && ax < 0.2) return K.strap; // 가슴 끈
      if (
        z > 0.42 &&
        z < 0.56 &&
        ax > 0.05 &&
        ax < 0.3 &&
        abs(z - 0.49 - (ax - 0.17) * 0.4) < 0.016
      )
        return K.strap; // 다리 끈
      if (z > 0.8 && z < 0.95 && yy < -0.02) return K.edge; // 무릎 보호대(배 쪽)
      if (ax > 0.13 && z > -0.3 && z < 0.3 && yy < 0.06) return 0xc23a22; // 옆구리 덧댐
    }
    if (c === K.boot) {
      const yy = y - arch(z) - anh(x);
      if (yy < -0.034) return K.sole;
      if (z < 1.3 && abs(z - 1.275) < 0.012) return K.stripe;
    }
    return c;
  };
  const geo = meshSDF(
    f,
    [-1.12, -0.36, -0.82],
    [1.12, 0.52, 1.54],
    0.0145,
    col,
  );
  const mesh = new THREE.Mesh(
    geo,
    lit(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.7,
        metalness: 0,
      }),
      "std",
      rim,
    ),
  );
  mesh.castShadow = true;
  mesh.scale.setScalar(1.22);
  const root = new THREE.Group();
  root.rotation.order = "YXZ";
  root.add(mesh);
  // 낙하산: 칸칸이 부푼 네모 날개(램에어). 아래로 휜 날개폭, 앞이 열린 칸, 칸 사이마다 네 줄씩 내려와 어깨 위 두 가닥으로 모인다
  const chute = new THREE.Group();
  chute.visible = false;
  root.add(chute);
  const SPAN = 7.6,
    CH = 3.1,
    CELLS = 9,
    RA = 6.4,
    UP = 6.6,
    nu = CELLS * 6,
    nc = 12,
    P = [],
    C = [],
    I = [],
    cA = new THREE.Color(K.suit),
    cB = new THREE.Color(0xf4f1ea),
    cC = new THREE.Color(K.wing),
    cD = new THREE.Color(0x26282c),
    tmp = new THREE.Color();
  const foil = (c) =>
    0.36 * Math.sqrt(Math.max(c, 0)) * Math.pow(1 - c, 1.1) + 0.02 * (1 - c); // 날개 단면 두께(시위 0~1)
  const surf = (uu, c, top) => {
    const th = ((uu - 0.5) * SPAN) / RA,
      cf = (uu * CELLS) % 1,
      puff = Math.sin(Math.PI * cf),
      t = foil(c) * CH * (0.72 + 0.28 * puff),
      r =
        RA + (top ? t * 0.75 + 0.06 * puff : -t * 0.25 + 0.04 * puff * (1 - c));
    return [
      Math.sin(th) * r,
      Math.cos(th) * r - RA + UP - (c - 0.3) * 0.32,
      (c - 0.3) * CH,
    ];
  };
  for (const top of [1, 0]) {
    const o = P.length / 3;
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nc; j++) {
        const uu = i / nu,
          c = j / nc,
          p = surf(Math.min(uu, 0.99999), c, top),
          cell = Math.min(CELLS - 1, Math.floor(uu * CELLS)),
          rib = Math.abs(((uu * CELLS) % 1) - 0.5) > 0.47;
        P.push(p[0], p[1], p[2]);
        tmp.copy(top ? (cell % 3 === 0 ? cA : cell % 3 === 1 ? cB : cC) : cB);
        if (!top && (cell === 0 || cell === CELLS - 1 || cell === 4))
          tmp.copy(cA);
        if (rib) tmp.lerp(cD, 0.35);
        if (top && c > 0.86) tmp.copy(cD).lerp(cB, 0.2);
        C.push(tmp.r, tmp.g, tmp.b);
      }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nc; j++) {
        const a = o + i * (nc + 1) + j,
          b = a + 1,
          c2 = a + nc + 1,
          d = c2 + 1;
        if (top) I.push(a, c2, b, b, c2, d);
        else I.push(a, b, c2, b, d, c2);
      }
  }
  // 앞이 열린 칸 안쪽(어둡게)과 양 끝 막음
  {
    const o = P.length / 3;
    for (let i = 0; i <= nu; i++) {
      const uu = Math.min(i / nu, 0.99999),
        a = surf(uu, 0.02, 1),
        b = surf(uu, 0.02, 0);
      P.push(a[0], a[1], a[2] + 0.12, b[0], b[1], b[2] + 0.12);
      C.push(cD.r, cD.g, cD.b, cD.r, cD.g, cD.b);
    }
    for (let i = 0; i < nu; i++) {
      const a = o + i * 2;
      I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  for (const uu of [0, 0.99999]) {
    const o = P.length / 3;
    for (let j = 0; j <= nc; j++) {
      const a = surf(uu, j / nc, 1),
        b = surf(uu, j / nc, 0);
      P.push(
        a[0],
        a[1],
        a[2],
        b[0],
        b[1] - 0.5 * Math.sin((Math.PI * j) / nc),
        b[2],
      );
      C.push(cA.r, cA.g, cA.b, cA.r, cA.g, cA.b);
    }
    for (let j = 0; j < nc; j++) {
      const a = o + j * 2;
      I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const cgeo = new THREE.BufferGeometry();
  cgeo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  cgeo.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  cgeo.setIndex(I);
  cgeo.computeVertexNormals();
  const canopy = new THREE.Mesh(
    cgeo,
    lit(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
      "plain",
    ),
  );
  canopy.castShadow = true;
  canopy.frustumCulled = false;
  chute.add(canopy);
  // 줄: 칸 경계마다 A·B·C·D 네 줄 → 중간 매듭 → 어깨 위 라이저. 조종줄은 뒷전에서 손으로
  const LP = [],
    riser = (sx) => [sx * 0.26, 0.5, -0.12],
    top2 = (sx) => [sx * 0.34, 1.25, -0.05];
  for (let r = 0; r <= CELLS; r++) {
    const uu = Math.min(r / CELLS, 0.99999),
      sx = r < CELLS / 2 ? -1 : 1,
      t2 = top2(sx);
    for (const c of [0.06, 0.3, 0.56, 0.84]) {
      const a = surf(uu, c, 0),
        mid = [
          t2[0] + (a[0] - t2[0]) * 0.45,
          t2[1] + (a[1] - t2[1]) * 0.45,
          t2[2] + (a[2] - t2[2]) * 0.45 + (c - 0.4) * 0.3,
        ];
      LP.push(
        ...a,
        ...mid,
        ...mid,
        t2[0],
        t2[1],
        t2[2] + (c > 0.4 ? 0.07 : -0.07),
      );
    }
  }
  for (const sx of [-1, 1]) {
    const t2 = top2(sx),
      rz = riser(sx);
    LP.push(
      t2[0],
      t2[1],
      t2[2] - 0.07,
      ...rz,
      t2[0],
      t2[1],
      t2[2] + 0.07,
      rz[0],
      rz[1],
      rz[2] + 0.1,
    );
    for (const uu of [0.5 + sx * 0.18, 0.5 + sx * 0.34, 0.5 + sx * 0.48]) {
      const a = surf(Math.min(Math.max(uu, 0), 0.99999), 1, 0);
      LP.push(...a, sx * 0.5, 2.6, 0.5);
    }
    LP.push(sx * 0.5, 2.6, 0.5, sx * 0.62, 0.62, -0.2);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(LP, 3));
  const lines = new THREE.LineSegments(
    lg,
    new THREE.LineBasicMaterial({
      color: 0x1c1d20,
      transparent: true,
      opacity: 0.75,
      fog: true,
    }),
  );
  lines.frustumCulled = false;
  chute.add(lines);
  const slider = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.03, 0.4),
    lit(new THREE.MeshLambertMaterial({ color: K.suit }), "plain"),
  );
  slider.position.set(0, 1.25, -0.05);
  chute.add(slider);
  // 밤 비행용 위치등: 왼쪽 날개 끝 빨강, 오른쪽 초록, 헬멧 뒤 흰 깜빡이(밝기가 높아 번짐 효과로 빛난다)
  const lamps = new THREE.Group();
  lamps.visible = false;
  mesh.add(lamps);
  const lamp = (hex, k, x, y, z) => {
    const c = new THREE.Color(hex).multiplyScalar(k),
      m = new THREE.Mesh(
        new THREE.SphereGeometry(0.035, 8, 6),
        new THREE.MeshBasicMaterial({ color: c, fog: false }),
      );
    m.position.set(x, y, z);
    lamps.add(m);
    return m;
  };
  lamp(0xff2a1a, 9, -0.98, -0.08, -0.03);
  lamp(0x22ff55, 8, 0.98, -0.08, -0.03);
  const strobe = lamp(0xffffff, 10, 0, 0.16, 0.3);
  // 머리: 풀페이스 헬멧. 엎드린 채 고개를 들어 가는 쪽을 본다
  const hd = makeHead({
    head: "full",
    colors: { helmet: K.helmet, helmet2: K.suit, jacket: K.suit, lens: 0x2b6f9e, lens2: 0xff8a3c, mask: 0x1c1f24, cuff: 0x1c1f24, peak: false },
  });
  hd.scale.setScalar(0.98);
  orient(hd, new THREE.Vector3(0, 0.045, -0.5), new THREE.Vector3(0, 0.045 + 0.8, -0.5 - 0.6), new THREE.Vector3(0, 0.6, 0.8));
  mesh.add(hd);
  const T = 1.22,
    fell = makeTumble(
      root,
      [
        [0, 0.17, -0.74, 0.2],
        [0, 0, -0.42, 0.2],
        [0, 0, 0.05, 0.19],
        [0, 0.02, 0.45, 0.17],
        [0.62, -0.06, -0.26, 0.09],
        [-0.62, -0.06, -0.26, 0.09],
        [1.02, -0.12, 0, 0.06],
        [-1.02, -0.12, 0, 0.06],
        [0.28, 0.08, 0.86, 0.11],
        [-0.28, 0.08, 0.86, 0.11],
        [0.48, 0.2, 1.42, 0.08],
        [-0.48, 0.2, 1.42, 0.08],
        [0, 0.2, 0.0, 0.1],
      ].map(([x, y, z, r]) => [x * T, y * T, z * T, r * T]),
      [0, 0, 0.1],
      0.75,
      0.25,
      0.5,
    );
  return { root, mesh, fell, chute, canopy, lines, slider, lamps, strobe };
}
