// 카약과 노 젓는 사람. 배·몸통은 거리 함수로 빚고, 팔은 어깨와 노 잡은 손 사이를 두 마디로 잇는다(앞이 -z).
import * as THREE from "three";
import { lit, rim } from "../../../engine/scenery.js";
import { sd, meshSDF } from "../../../engine/sdf.js";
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
  UP as BUP,
} from "../../../engine/body.js";

// 타는 사람: 공용 몸에 방수 상의·구명조끼·헬멧. 다리는 배 안에 들어가 있다. 몸은 0.82배(배 크기에 맞춘다)
const RS = 0.82,
  ZAX = new THREE.Vector3(0, 0, 1),
  _q = new THREE.Quaternion();

const K = {
  hull: 0xe9541c,
  deck: 0xf4741f,
  stripe: 0xf7f1e4,
  dark: 0x1b1d22,
  skirt: 0x23262c,
  pfd: 0x1f8f6a,
  pfd2: 0x16684e,
  helmet: 0xf5f1e8,
  skin: 0xd9a17c,
  sleeve: 0x2a61a8,
  blade: 0xf7f7f2,
  strap: 0x111316,
  yel: 0xf5c62f,
};
export function makeBoat() {
  const abs = Math.abs,
    max = Math.max,
    min = Math.min,
    LZ = 1.38;
  // 급류용 짧고 통통한 배: 뭉툭한 앞뒤, 위로 들린 뱃머리(로커), 무릎 자리가 불룩한 갑판. 물에 반쯤 잠겨 탄다
  const rock = (z) => {
    const t = z / LZ;
    return 0.15 * t * t + (t < 0 ? 0.05 * t * t * t * t : 0);
  };
  const hull0 = (x, y, z) => {
    const t = z / LZ,
      k = Math.pow(max(0.02, 1 - t * t), 0.44),
      Y = y - rock(z);
    let d =
      sd.ell(x / k, Y / (0.55 + 0.45 * k), z, 0, 0, 0, 0.335, 0.2, LZ + 0.02) *
      min(1, k + 0.3);
    d = sd.smin(
      d,
      sd.ell(abs(x), Y, z, 0.12, 0.13, -0.5, 0.13, 0.075, 0.3),
      0.07,
    ); // 무릎 불룩
    d = max(d, -(Y + 0.5 * x * x) - 0.19 + 0.0); // 바닥은 납작하게
    return d;
  };
  const hull = (x, y, z) =>
    max(
      hull0(x, y, z),
      -sd.ell(x, y - rock(z), z, 0, 0.2, 0.1, 0.2, 0.1, 0.36),
    );
  const rimF = (x, y, z) => {
    const Y = y - rock(z);
    return max(
      abs(sd.ell(x, Y, z, 0, 0.12, 0.1, 0.23, 0.5, 0.4)) - 0.022,
      abs(Y - 0.175) - 0.022,
    );
  };
  const skirt = (x, y, z) => {
    const Y = y - rock(z);
    return sd.smin(
      max(
        sd.ell(x, Y, z, 0, 0.12, 0.1, 0.225, 0.5, 0.39),
        abs(Y - 0.185) - 0.014,
      ),
      sd.cap(x, Y, z, 0, 0.18, 0.13, 0, 0.36, 0.12, 0.2, 0.165),
      0.05,
    );
  };
  const loops = (x, y, z) =>
    min(
      sd.cap(
        x,
        y,
        z,
        -0.05,
        rock(-1.2) + 0.13,
        -1.2,
        0.05,
        rock(-1.2) + 0.13,
        -1.2,
        0.018,
        0.018,
      ),
      sd.cap(
        x,
        y,
        z,
        -0.05,
        rock(1.2) + 0.12,
        1.2,
        0.05,
        rock(1.2) + 0.12,
        1.2,
        0.018,
        0.018,
      ),
      sd.cap(
        abs(x),
        y,
        z,
        0.2,
        rock(-0.75) + 0.135,
        -0.75,
        0.2,
        rock(-0.75) + 0.135,
        -0.68,
        0.014,
        0.014,
      ),
      sd.sphere(x, y, z, 0, rock(1.05) + 0.14, 1.05, 0.028),
    );
  const f = (x, y, z) =>
    min(hull(x, y, z), rimF(x, y, z), skirt(x, y, z), loops(x, y, z));
  const col = (x, y, z) => {
    const h = hull(x, y, z),
      r = rimF(x, y, z),
      k = skirt(x, y, z),
      l = loops(x, y, z),
      m = min(h, r, k, l);
    if (m === l) return K.strap;
    if (m === k) return K.skirt;
    if (m === r) return K.dark;
    const Y = y - rock(z);
    if (Y < -0.05) return K.hull;
    if (abs(Y + 0.02) < 0.012) return K.dark; // 위아래 이음매
    const ch = abs(z + 0.95 + abs(x) * 0.9);
    if (ch < 0.05 || abs(ch - 0.13) < 0.025) return K.stripe; // 뱃머리 갈매기 무늬
    if (z > 0.62 && z < 1.0 && abs(abs(x) - 0.1) < 0.03) return K.stripe;
    if (abs(x) < 0.012 && abs(z) > 0.55) return K.hull;
    return K.deck;
  };
  const hullMesh = new THREE.Mesh(
    meshSDF(f, [-0.38, -0.24, -1.46], [0.38, 0.46, 1.46], 0.0205, col),
    lit(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.3,
        metalness: 0,
      }),
      "std",
      rim,
    ),
  );
  hullMesh.castShadow = true;
  const OUTFIT = {
    key: "kayak",
    head: "water",
    legs: false, // 다리는 배 안에 있다(덮개를 뚫고 나오지 않게 빚지 않는다)
    pack: false,
    hood: false,
    vest: true,
    colors: {
      jacket: K.sleeve,
      jacket2: 0x214f8c,
      trim: K.stripe,
      pants: K.skirt,
      pants2: K.dark,
      helmet: K.helmet,
      lens: 0x2c5f8a,
      lens2: 0x5fd0c0,
      mask: 0x1d3f6e,
      vest: K.pfd,
      vest2: K.pfd2,
      cuff: K.strap,
      glove: 0x15171b,
      leather: 0x1d1f24,
    },
  };
  const sleeveM = lit(
      new THREE.MeshLambertMaterial({ color: K.sleeve }),
      "plain",
    ),
    gloveM = lit(new THREE.MeshLambertMaterial({ color: K.strap }), "plain"),
    darkM = lit(new THREE.MeshLambertMaterial({ color: K.dark }), "plain"),
    bladeM = lit(
      new THREE.MeshLambertMaterial({ color: K.blade, side: THREE.DoubleSide }),
      "plain",
    ),
    tipM = lit(
      new THREE.MeshLambertMaterial({ color: K.hull, side: THREE.DoubleSide }),
      "plain",
    ),
    ringM = lit(new THREE.MeshLambertMaterial({ color: K.stripe }), "plain");
  const limb = (mat, r0, r1) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 10), mat);
    m.castShadow = true;
    return m;
  };
  const tilt = new THREE.Group(),
    root = new THREE.Group();
  root.add(tilt);
  tilt.add(hullMesh);
  const rg = new THREE.Group();
  rg.scale.setScalar(RS);
  tilt.add(rg);
  const body = makeBody(rg, OUTFIT),
    hd = makeHead(OUTFIT);
  hd.castShadow = true;
  rg.add(hd);
  const paddle = new THREE.Group();
  paddle.rotation.order = "YZX";
  tilt.add(paddle);
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 1.72, 8),
    darkM,
  );
  shaft.rotation.z = Math.PI / 2;
  shaft.castShadow = true;
  paddle.add(shaft);
  // 노깃: 숟가락처럼 휜 비대칭 날, 끝은 주황. 손잡이 쪽에는 물막이 고리
  const bladeG = (() => {
    const g = new THREE.SphereGeometry(1, 14, 8),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        u = (x + 1) / 2;
      p.setXYZ(
        i,
        x * 0.25,
        y * 0.012 + 0.045 * (1 - x * x) * 0.6 - 0.02 * z * z,
        z * (0.065 + 0.055 * Math.sin(u * 2.4)) + u * u * 0.02,
      );
    }
    g.computeVertexNormals();
    return g;
  })();
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(bladeG, bladeM);
    b.position.x = sx * 1.02;
    b.rotation.set(sx > 0 ? 0.55 : -0.55, sx > 0 ? 0 : Math.PI, 0);
    b.castShadow = true;
    paddle.add(b);
    const t = new THREE.Mesh(bladeG, tipM);
    t.scale.set(0.42, 1.25, 0.86);
    t.position.x = sx * 1.165;
    t.rotation.copy(b.rotation);
    paddle.add(t);
    const r = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.012, 10),
      ringM,
    );
    r.rotation.z = Math.PI / 2;
    r.position.x = sx * 0.72;
    paddle.add(r);
  }
  const up = new THREE.Vector3(0, 1, 0),
    va = new THREE.Vector3(),
    vb = new THREE.Vector3(),
    vc = new THREE.Vector3(),
    ve = new THREE.Vector3(),
    pole = new THREE.Vector3(),
    H = new THREE.Vector3(),
    C = new THREE.Vector3(),
    N = new THREE.Vector3(),
    T = new THREE.Vector3(),
    Tp = new THREE.Vector3(),
    X = new THREE.Vector3(),
    Xp = new THREE.Vector3(),
    bk = new THREE.Vector3(),
    bkP = new THREE.Vector3(),
    grip = new THREE.Vector3(),
    ax = new THREE.Vector3(),
    eu = new THREE.Euler();
  const place = (m, a, b) => {
    m.position.addVectors(a, b).multiplyScalar(0.5);
    vc.subVectors(b, a);
    const l = vc.length();
    m.scale.set(1, l, 1);
    m.quaternion.setFromUnitVectors(up, vc.multiplyScalar(1 / (l || 1)));
  };
  const tip = new THREE.Vector3();
  return {
    root,
    tilt,
    paddle,
    body,
    // ph: 젓는 박자(라디안). lean: 몸 기울기(-1~1). 돌려주는 값: 물에 잠긴 쪽 노 끝(배 기준 좌표)과 잠긴 정도
    pose(ph, lean, power) {
      const sn = Math.sin(ph),
        cs = Math.cos(ph),
        amp = 0.52 + 0.22 * power;
      paddle.position.set(
        lean * 0.06,
        0.5 + 0.04 * abs(sn),
        -0.3 - 0.04 * power,
      );
      paddle.rotation.set(0, cs * (0.42 + 0.1 * power), sn * amp);
      paddle.updateMatrix();
      // 몸통: 젓는 쪽으로 어깨를 돌리고(몸통 회전), 힘을 줄수록 앞으로 숙인다. 골반은 절반만 따라간다
      const B = body,
        k = 1 / RS;
      eu.set(-0.16 - 0.12 * power, cs * (0.34 + 0.14 * power), -lean * 0.24);
      T.set(0, 1, 0).applyEuler(eu);
      bk.set(0, 0, 1).applyEuler(eu);
      H.set(0, 0.2, 0.17).multiplyScalar(k);
      Tp.copy(BUP).lerp(T, 0.5).normalize();
      bkP.set(0, 0, 1).lerp(bk, 0.4).normalize();
      Xp.set(1, 0, 0).applyQuaternion(
        B.set(0, H, vc.copy(H).add(Tp), bkP).quaternion,
      );
      C.copy(H).addScaledVector(Tp, PR.cOff);
      N.copy(C).addScaledVector(T, PR.neck);
      X.set(1, 0, 0).applyQuaternion(B.set(1, C, N, bk).quaternion);
      // 머리: 몸통이 돌아도 앞(가는 쪽)을 본다
      vc.copy(T).lerp(BUP, 0.7).normalize();
      orient(hd, N, va.copy(N).add(vc), vb.set(-lean * 0.25, 0.12, 1));
      for (let i = 0; i < 2; i++) {
        const sx = i ? 1 : -1;
        // 다리는 배 안으로 뻗어 무릎을 갑판 밑에 댄다(거의 안 보인다)
        va.copy(H).addScaledVector(Xp, sx * PR.hipW);
        vb.set(sx * 0.14, 0.14, -0.62).multiplyScalar(k);
        joint(ve, va, vb, THIGH, SHIN, pole.set(sx * 0.5, 1, -0.2));
        B.set(2 + i, va, ve, BACK);
        B.set(4 + i, ve, vb, BACK);
        // 팔: 어깨 → 팔꿈치 → 손목 → 노 자루를 쥔 손
        grip
          .set(sx * 0.33, 0, 0)
          .applyMatrix4(paddle.matrix)
          .multiplyScalar(k);
        ax.set(1, 0, 0).applyEuler(paddle.rotation); // 노 자루 방향
        vb.copy(grip);
        vb.y += 0.03;
        vb.z += 0.085; // 손목은 자루 뒤·위
        va.copy(C)
          .addScaledVector(T, PR.shUp)
          .addScaledVector(X, sx * PR.shW);
        joint(ve, va, vb, UPPER, FORE, pole.set(sx * 0.75, -0.6, 0.3));
        B.set(6 + i, va, ve, vc.set(sx * 0.5, 0, 1));
        vc.subVectors(vb, ve).normalize();
        vb.copy(ve).addScaledVector(vc, FORE);
        B.set(8 + i, ve, vb, va.set(sx * 0.7, 0.3, 0.6));
        vc.subVectors(grip, vb).normalize();
        vc.y += 0.2;
        const hb = B.set(
          10 + i,
          vb,
          va.copy(vb).add(vc),
          ve
            .copy(ax)
            .multiplyScalar(sx)
            .add(pole.set(0, 0.05, 0.12)),
        );
        const fb = B.bones[12 + i];
        fb.quaternion
          .copy(hb.quaternion)
          .multiply(_q.setFromAxisAngle(ZAX, sx * -1.5));
        fb.position
          .set((BJ.knu[0] - BJ.wri[0]) * sx, BJ.knu[1] - BJ.wri[1], 0)
          .applyQuaternion(hb.quaternion)
          .add(vb);
      }
      B.mids();
      const side = sn > 0 ? -1 : 1;
      tip.set(side * 1.05, 0, 0).applyMatrix4(paddle.matrix);
      return { tip, dip: Math.max(0, abs(sn) - 0.55) / 0.45, side };
    },
  };
}
