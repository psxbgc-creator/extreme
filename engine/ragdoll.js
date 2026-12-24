// 넘어질 때의 몸과 탈것. 정해 둔 자세로 눕히지 않고, 관절 점들을 물리로 굴려 벽·땅·장애물에 실제로 부딪히게 한다(머리가 벽 속으로 들어가지 않는다).
//   makeRagdoll(...)  사람: 점 16개 + 길이 제약 + 관절이 꺾이는 한계
//   makeTumble(...)   자전거·차·날개옷처럼 모양이 굳은 것: 접촉점이 달린 강체
// 두 가지 모두 게임이 주는 collide(p, r, n) 하나로 세상과 부딪힌다: 반지름 r 인 공 p 가 무엇에 박혔으면 p 를 밖으로 밀어내고 n 에 면의 방향을 적고 true.
import * as THREE from "three";
import { J, orient } from "./body.js";
const V = () => new THREE.Vector3(),
  { min, max, abs } = Math;
const H = 1 / 240,
  G0 = 15; // 게임의 중력에 맞춘 조금 센 중력
// 점 번호: 0 골반 1 가슴 2 목 3 머리 4·5 엉덩이 6·7 어깨 8·9 무릎 10·11 발목 12·13 팔꿈치 14·15 손목
const RAD = [0.13, 0.145, 0.07, 0.15, 0.1, 0.085, 0.085, 0.085, 0.07, 0.07, 0.075, 0.075, 0.055, 0.055, 0.05, 0.05];
RAD[5] = 0.1;
const MIDS = [
  [4, 8, 0.085],
  [5, 9, 0.085],
  [8, 10, 0.065],
  [9, 11, 0.065],
  [6, 12, 0.06],
  [7, 13, 0.06],
  [12, 14, 0.05],
  [13, 15, 0.05],
  [0, 1, 0.14],
];
export function makeRagdoll({ body, head, group, shoes, base, skis, poles, home }) {
  const P = Array.from({ length: base ? 18 : 16 }, V),
    Q = P.map(V),
    W = P.map(V), // 빠르기
    links = [],
    mins = [];
  const n = V(),
    d = V(),
    t = V(),
    X = V(),
    Up = V(),
    Bk = V(),
    a = V(),
    b = V(),
    q = new THREE.Quaternion(),
    m = new THREE.Matrix4(),
    ax = new THREE.Vector3(0, 0, 1),
    bm = V();
  let on = false,
    time = 0,
    acc = 0,
    parent = null;
  const link = (i, j, k = 1) => links.push([i, j, P[i].distanceTo(P[j]), k]),
    apart = (i, j, l) => mins.push([i, j, l]);
  const rest = (p, s = 1) => new THREE.Vector3(p[0] * s, p[1], p[2]);
  return {
    P,
    get on() {
      return on;
    },
    get time() {
      return time;
    },
    // vel: 부딪히기 직전 빠르기, spin: 앞으로 구르는 힘(라디안/초)
    start(vel, spin = 2.5) {
      if (on) return;
      on = true;
      time = acc = 0;
      group.updateWorldMatrix(true, true);
      const mw = body.mesh.parent.matrixWorld,
        B = body.bones;
      const at = (o, i, from, to, s = 1) => {
        d.subVectors(rest(to, s), rest(from, s)).applyQuaternion(B[i].quaternion);
        o.copy(B[i].position).add(d).applyMatrix4(mw);
      };
      P[0].copy(B[0].position).applyMatrix4(mw);
      P[1].copy(B[1].position).applyMatrix4(mw);
      P[2].copy(head.position).applyMatrix4(mw);
      P[3].set(0, 0.15, 0).applyQuaternion(head.quaternion).add(head.position).applyMatrix4(mw);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        P[4 + i].copy(B[2 + i].position).applyMatrix4(mw);
        P[6 + i].copy(B[6 + i].position).applyMatrix4(mw);
        P[8 + i].copy(B[4 + i].position).applyMatrix4(mw);
        P[12 + i].copy(B[8 + i].position).applyMatrix4(mw);
        P[14 + i].copy(B[10 + i].position).applyMatrix4(mw);
        at(P[10 + i], 4 + i, J.knee, J.ank, s);
      }
      if (base) {
        base.updateWorldMatrix(true, false);
        P[16].set(0, 0.03, -0.72).applyMatrix4(base.matrixWorld);
        P[17].set(0, 0.03, 0.72).applyMatrix4(base.matrixWorld);
      }
      links.length = mins.length = 0;
      for (const [i, j] of [[0, 1], [1, 2], [0, 4], [0, 5], [4, 5], [1, 6], [1, 7], [6, 7], [2, 6], [2, 7], [4, 6], [5, 7], [4, 7], [5, 6], [1, 4], [1, 5], [0, 6], [0, 7], [2, 3], [4, 8], [5, 9], [8, 10], [9, 11], [6, 12], [7, 13], [12, 14], [13, 15]]) link(i, j);
      link(1, 3, 0.12); // 목은 어느 만큼 꺾인다
      // 겹치지 않게·꺾이는 한계
      for (const [i, j, l] of [[3, 6, 0.21], [3, 7, 0.21], [3, 1, 0.34], [8, 9, 0.15], [10, 11, 0.16], [4, 10, 0.36], [5, 11, 0.36], [8, 1, 0.33], [9, 1, 0.33], [14, 1, 0.2], [15, 1, 0.2], [14, 0, 0.2], [15, 0, 0.2], [12, 1, 0.2], [13, 1, 0.2], [6, 14, 0.2], [7, 15, 0.2], [3, 14, 0.2], [3, 15, 0.2], [3, 8, 0.24], [3, 9, 0.24], [14, 15, 0.12]]) apart(i, j, l);
      if (base) {
        link(10, 11);
        for (const i of [16, 17]) for (const j of [10, 11]) link(i, j);
        link(16, 17);
        apart(16, 0, 0.45);
        apart(17, 0, 0.45);
      }
      // 몸을 세상 좌표로 옮긴다(탈것을 따라가지 않게)
      parent = group.parent;
      home.add(group);
      group.position.set(0, 0, 0);
      group.quaternion.identity();
      group.updateMatrixWorld(true);
      // 처음 빠르기: 앞으로 던져지며 상체가 먼저 넘어간다
      Up.set(0, 1, 0);
      X.crossVectors(vel, Up);
      X.y = 0;
      if (X.lengthSq() < 0.01) X.set(1, 0, 0);
      X.normalize();
      for (let i = 0; i < P.length; i++) {
        W[i].copy(vel).add(t.crossVectors(X, d.subVectors(P[i], P[0])).multiplyScalar(-spin));
        W[i].x += (Math.random() - 0.5) * 0.9;
        W[i].y += (Math.random() - 0.5) * 0.5;
        W[i].z += (Math.random() - 0.5) * 0.9;
      }
      pose();
    },
    reset() {
      if (!on) return;
      on = false;
      parent.add(group);
      group.position.set(0, 0, 0);
      group.quaternion.identity();
    },
    step(dt, collide) {
      if (!on) return;
      time += dt;
      acc = min(acc + dt, 0.06);
      const N = P.length;
      while (acc >= H) {
        acc -= H;
        const drag = 1 - 0.35 * H,
          calm = 1 - (time > 1.4 ? 3.2 : 0.5) * H;
        for (let i = 0; i < N; i++) {
          W[i].y -= G0 * H;
          W[i].multiplyScalar(drag);
          Q[i].copy(P[i]);
          P[i].addScaledVector(W[i], H);
        }
        // 앞이 어느 쪽인가(무릎·팔꿈치가 거꾸로 꺾이지 않게)
        X.subVectors(P[5], P[4]);
        Up.subVectors(P[1], P[0]);
        Bk.crossVectors(X, Up).normalize();
        for (let it = 0; it < 5; it++) {
          for (const [i, j, l, k] of links) {
            d.subVectors(P[j], P[i]);
            const L = d.length() || 1e-6,
              c = (0.5 * k * (L - l)) / L;
            P[i].addScaledVector(d, c);
            P[j].addScaledVector(d, -c);
          }
          for (const [i, j, l] of mins) {
            d.subVectors(P[j], P[i]);
            const L = d.length() || 1e-6;
            if (L < l) {
              const c = (0.5 * (L - l)) / L;
              P[i].addScaledVector(d, c);
              P[j].addScaledVector(d, -c);
            }
          }
          for (let s = 0; s < 2; s++) {
            const bend = (h, k, e, dir) => {
              t.addVectors(P[h], P[e]).multiplyScalar(0.5);
              const o = d.subVectors(P[k], t).dot(Bk) * dir;
              if (o < 0.01) {
                P[k].addScaledVector(Bk, dir * (0.01 - o) * 0.4);
                P[h].addScaledVector(Bk, -dir * (0.01 - o) * 0.2);
                P[e].addScaledVector(Bk, -dir * (0.01 - o) * 0.2);
              }
            };
            bend(4 + s, 8 + s, 10 + s, -1); // 무릎은 앞으로
            bend(6 + s, 12 + s, 14 + s, 1); // 팔꿈치는 뒤로
          }
          if (it === 1 || it === 4) {
            for (let i = 0; i < N; i++) {
              const r = i > 15 ? 0.04 : base && (i === 10 || i === 11) ? 0.14 : RAD[i];
              if (collide(P[i], r, n)) rub(i, 1);
            }
            for (const [i, j, r] of MIDS) {
              bm.addVectors(P[i], P[j]).multiplyScalar(0.5);
              t.copy(bm);
              if (collide(bm, r, n)) {
                t.subVectors(bm, t);
                P[i].add(t);
                P[j].add(t);
                rub(i, 0.5);
                rub(j, 0.5);
              }
            }
          }
        }
        for (let i = 0; i < N; i++) {
          W[i].subVectors(P[i], Q[i]).multiplyScalar(1 / H);
          const v = W[i].length();
          if (v > 32) W[i].multiplyScalar(32 / v);
        }
        // 관절이 흐느적대지 않게 이웃끼리 빠르기를 나눈다
        for (const [i, j] of links) {
          d.subVectors(W[j], W[i]).multiplyScalar(0.012);
          W[i].add(d);
          W[j].sub(d);
        }
        if (calm < 1) for (let i = 0; i < N; i++) if (W[i].lengthSq() < 9) W[i].multiplyScalar(calm);
      }
      pose();
    },
  };
  // 닿은 자리의 마찰: 면을 따라 미끄러진 만큼 되돌린다
  function rub(i, k) {
    d.subVectors(P[i], Q[i]);
    d.addScaledVector(n, -d.dot(n));
    P[i].addScaledVector(d, -0.16 * k);
  }
  function safe(dir, bk) {
    // 뼈 방향과 등 방향이 나란하면 다른 쪽을 쓴다
    return abs(dir.dot(bk)) > 0.93 ? Up : bk;
  }
  function pose() {
    X.subVectors(P[5], P[4]).normalize();
    Up.subVectors(P[1], P[0]).normalize();
    Bk.crossVectors(X, Up).normalize();
    body.set(0, P[0], a.copy(P[0]).add(Up), Bk);
    const hb = Bk.clone();
    X.subVectors(P[7], P[6]).normalize();
    Up.subVectors(P[2], P[1]).normalize();
    Bk.crossVectors(X, Up).normalize();
    body.set(1, P[1], a.copy(P[1]).add(Up), Bk);
    const sc = body.mesh.parent.scale.x || 1;
    void sc;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      d.subVectors(P[8 + i], P[4 + i]).normalize();
      body.set(2 + i, P[4 + i], P[8 + i], safe(d, hb));
      d.subVectors(P[10 + i], P[8 + i]).normalize();
      const sh = body.set(4 + i, P[8 + i], P[10 + i], safe(d, hb));
      if (shoes) {
        shoes[i].quaternion.copy(sh.quaternion);
        shoes[i].position.set(0, -0.085, -0.035).applyQuaternion(sh.quaternion).add(P[10 + i]);
      }
      d.subVectors(P[12 + i], P[6 + i]).normalize();
      body.set(6 + i, P[6 + i], P[12 + i], safe(d, Bk));
      d.subVectors(P[14 + i], P[12 + i]).normalize();
      const back = safe(d, Bk);
      body.set(8 + i, P[12 + i], P[14 + i], back);
      const h = body.set(10 + i, P[14 + i], b.copy(P[14 + i]).add(d), back),
        f = body.bones[12 + i];
      f.quaternion.copy(h.quaternion).multiply(q.setFromAxisAngle(ax, s * -0.55));
      f.position
        .set((J.knu[0] - J.wri[0]) * s, J.knu[1] - J.wri[1], 0)
        .applyQuaternion(h.quaternion)
        .add(P[14 + i]);
    }
    body.mids();
    d.subVectors(P[3], P[2]).normalize();
    orient(head, P[2], a.copy(P[2]).add(d), safe(d, Bk));
    if (base) {
      if (poles)
        for (let i = 0; i < 2; i++) {
          // 폴은 손에 매달려 몸 뒤로 끌린다
          d.subVectors(P[14 + i], P[12 + i]).normalize().multiplyScalar(0.35).add(Bk);
          orient(poles[i], P[14 + i], t.copy(P[14 + i]).add(d), Up);
        }
      // 판: 두 발목이 판의 앞뒤(스키는 좌우)를, 무릎이 위를 정한다
      const z = a.subVectors(P[17], P[16]).normalize(),
        up = b.addVectors(P[10], P[11]).multiplyScalar(0.5).sub(t.addVectors(P[16], P[17]).multiplyScalar(0.5));
      up.addScaledVector(z, -up.dot(z)).normalize();
      X.crossVectors(up, z);
      m.makeBasis(X, up, z);
      base.quaternion.setFromRotationMatrix(m);
      base.position.addVectors(P[16], P[17]).multiplyScalar(0.5).addScaledVector(up, -0.03);
    }
  }
}

// 굳은 물체: pts [x,y,z,r] 는 물체 좌표의 접촉점, com 무게중심, k 회전 반지름
export function makeTumble(obj, pts, com, k = 0.45, bounce = 0.25, fric = 0.55) {
  const pos = V(),
    vel = V(),
    om = V(),
    qt = new THREE.Quaternion(),
    C = new THREE.Vector3(...com),
    L = pts.map(([x, y, z]) => new THREE.Vector3(x, y, z).sub(C)),
    n = V(),
    r = V(),
    p = V(),
    p0 = V(),
    vv = V(),
    j = V(),
    dq = new THREE.Quaternion(),
    I = 1 / (k * k);
  let on = false,
    acc = 0,
    time = 0;
  return {
    pos,
    vel,
    om,
    get on() {
      return on;
    },
    start(v, w) {
      if (on) return;
      on = true;
      acc = time = 0;
      obj.updateWorldMatrix(true, false);
      qt.setFromRotationMatrix(obj.matrixWorld);
      pos.copy(C).applyMatrix4(obj.matrixWorld);
      vel.copy(v);
      om.copy(w);
    },
    reset() {
      on = false;
    },
    step(dt, collide, g = G0) {
      if (!on) return;
      acc = min(acc + dt, 0.06);
      time += dt;
      while (acc >= H) {
        acc -= H;
        vel.y -= g * H;
        vel.multiplyScalar(1 - 0.15 * H);
        om.multiplyScalar(1 - (time > 1.6 ? 3 : 0.5) * H);
        const w0 = om.length();
        if (w0 > 14) om.multiplyScalar(14 / w0);
        pos.addScaledVector(vel, H);
        dq.set(om.x * H * 0.5, om.y * H * 0.5, om.z * H * 0.5, 0).multiply(qt);
        qt.set(qt.x + dq.x, qt.y + dq.y, qt.z + dq.z, qt.w + dq.w).normalize();
        for (let i = 0; i < L.length; i++) {
          r.copy(L[i]).applyQuaternion(qt);
          p.addVectors(pos, r);
          p0.copy(p);
          if (!collide(p, pts[i][3], n)) continue;
          pos.add(p0.subVectors(p, p0).multiplyScalar(0.55));
          vv.crossVectors(om, r).add(vel);
          const vn = vv.dot(n);
          if (vn >= 0) continue;
          p0.crossVectors(r, n);
          const jn = (-(1 + (vn < -1.5 ? bounce : 0)) * vn) / (1 + p0.lengthSq() * I);
          vv.addScaledVector(n, -vn);
          const vt = vv.length();
          j.copy(n).multiplyScalar(jn);
          if (vt > 1e-4) j.addScaledVector(vv, -min(fric * jn, vt * 0.5) / vt);
          vel.add(j);
          om.add(p0.crossVectors(r, j).multiplyScalar(I));
        }
        if (time > 2 && vel.lengthSq() < 0.05) vel.multiplyScalar(0.96);
      }
      obj.quaternion.copy(qt);
      obj.position.copy(p.copy(C).applyQuaternion(qt)).negate().add(pos);
    },
  };
}
// 공과 곧은 상자(상자 좌표): 겹치면 가장 얕은 쪽으로 밀어낸다
export function pushBox(p, r, c, h, n) {
  const x = p.x - c.x,
    y = p.y - c.y,
    z = p.z - c.z,
    cx = max(-h.x, min(h.x, x)),
    cy = max(-h.y, min(h.y, y)),
    cz = max(-h.z, min(h.z, z)),
    dx = x - cx,
    dy = y - cy,
    dz = z - cz,
    l2 = dx * dx + dy * dy + dz * dz;
  if (l2 > r * r) return false;
  if (l2 > 1e-10) {
    const l = Math.sqrt(l2);
    n.set(dx / l, dy / l, dz / l);
    p.addScaledVector(n, r - l);
    return true;
  }
  const ex = h.x - abs(x),
    ey = h.y - abs(y),
    ez = h.z - abs(z);
  if (ex < ey && ex < ez) (n.set(x < 0 ? -1 : 1, 0, 0), (p.x += n.x * (ex + r)));
  else if (ey < ez) (n.set(0, y < 0 ? -1 : 1, 0), (p.y += n.y * (ey + r)));
  else (n.set(0, 0, z < 0 ? -1 : 1), (p.z += n.z * (ez + r)));
  return true;
}
// 공과 선 원기둥(윗면 top, 아래는 끝없이)
export function pushPost(p, r, x, z, R, top, n) {
  if (p.y - r > top) return false;
  const dx = p.x - x,
    dz = p.z - z,
    d = Math.hypot(dx, dz) || 1e-5;
  if (d > R + r) return false;
  const side = R + r - d,
    up = top + r - p.y;
  if (up < side && up < 0.35) (n.set(0, 1, 0), (p.y += up));
  else (n.set(dx / d, 0, dz / d), (p.x += n.x * side), (p.z += n.z * side));
  return true;
}
// 공과 땅(높이 함수)
export function pushGround(p, r, h, n) {
  const g = h(p.x, p.z);
  if (p.y - r > g + 0.6) return false;
  n.set(h(p.x - 0.12, p.z) - h(p.x + 0.12, p.z), 0.24, h(p.x, p.z - 0.12) - h(p.x, p.z + 0.12)).normalize();
  const pen = (g - p.y) * n.y + r;
  if (pen <= 0) return false;
  p.addScaledVector(n, pen);
  return true;
}
