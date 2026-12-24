// 나무와 바위의 형체. 가문비나무: 줄기 + 층층이 돌려난 처진 가지(가지마다 능선과 양 날개). 바위: 구를 평면으로 여러 번 깎고 잡음으로 거칠게.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
const C = (hex) => new THREE.Color(hex);

// level 0: 먼 나무(6층), 1: 보통(11층), 2: 정밀(1과 같은 가지 배치 + 가지 마디 추가 + 가지 밑에 처진 잔가지 커튼 + 죽은 가지 그루터기)
export function spruce(level) {
  const hi = level > 0,
    ultra = level > 1;
  const P = [],
    N = [],
    Cl = [],
    B = [],
    r = rng(hi ? 5 : 9),
    r2 = rng(31),
    H = 12,
    y0 = 1.9;
  const cIn = C('#122a17'),
    cMid = C('#2a5527'),
    cTip = C('#5f8f3d'),
    cNew = C('#7ea648'),
    tmp = new THREE.Color();
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    fn = new THREE.Vector3(),
    sf = new THREE.Vector3();
  const vtx = (p, col, u, v) => {
    B.push(u, v);
    sf.set(p.x, 0, p.z);
    const l = sf.length() || 1;
    sf.multiplyScalar(0.6 / l);
    sf.y = 0.8;
    sf.addScaledVector(fn, 0.75).normalize();
    P.push(p.x, p.y, p.z);
    N.push(sf.x, sf.y, sf.z);
    Cl.push(col.r, col.g, col.b);
  };
  const tri = (p0, c0, u0, v0, p1, c1, u1, v1, p2, c2, u2, v2) => {
    a.subVectors(p1, p0);
    b.subVectors(p2, p0);
    fn.crossVectors(a, b);
    if (fn.lengthSq() < 1e-10) return;
    fn.normalize();
    if (fn.y < 0) fn.negate();
    vtx(p0, c0, u0, v0);
    vtx(p1, c1, u1, v1);
    vtx(p2, c2, u2, v2);
  };
  const tiers = hi ? 11 : 6,
    st = ultra ? [0.08, 0.34, 0.68, 1] : hi ? [0.1, 0.55, 1] : [0.1, 1];
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1),
      y = y0 + (H - 1.0 - y0) * Math.pow(t, 0.92),
      Lb = (3.2 * Math.pow(1 - t, 0.8) + 0.32) * (0.9 + r() * 0.2);
    const nb = hi ? Math.round(8 - 3.5 * t) : 5,
      a0 = r() * 6.283;
    for (let j = 0; j < nb; j++) {
      const ang = a0 + (j / nb) * 6.283 + (r() - 0.5) * 0.5,
        L = Lb * (0.78 + r() * 0.44),
        ox = Math.cos(ang),
        oz = Math.sin(ang),
        yy = y + (r() - 0.5) * 0.5;
      const lift = 0.08 + t * 0.6,
        droop = 0.52 - t * 0.28,
        wMax = L * (hi ? 0.27 : 0.42);
      const ridge = (u, out) => out.set(ox * L * u, yy + L * (lift * u - droop * u * u), oz * L * u);
      const colAt = (u) =>
        tmp
          .copy(cIn)
          .lerp(cMid, Math.min(1, u * 1.8))
          .lerp(cTip, Math.max(0, u - 0.45) * 1.5)
          .lerp(cNew, t * t * 0.35)
          .clone();
      const pts = st.map((u) => {
        const w = wMax * (u < 0.55 ? 0.22 + (0.78 * u) / 0.55 : (1 - u) / 0.45),
          rp = ridge(u, new THREE.Vector3()),
          col = colAt(u);
        return {
          m: u * L,
          r: rp,
          l: new THREE.Vector3(rp.x - oz * w, rp.y - w * 0.6, rp.z + ox * w),
          g: new THREE.Vector3(rp.x + oz * w, rp.y - w * 0.6, rp.z - ox * w),
          col,
          lo: col.clone().multiplyScalar(0.62),
        };
      });
      for (let k = 0; k < pts.length - 1; k++) {
        const p = pts[k],
          q = pts[k + 1];
        tri(p.r, p.col, p.m, 0, p.l, p.lo, p.m, 1, q.l, q.lo, q.m, 1);
        tri(p.r, p.col, p.m, 0, q.l, q.lo, q.m, 1, q.r, q.col, q.m, 0);
        tri(p.r, p.col, p.m, 0, q.r, q.col, q.m, 0, q.g, q.lo, q.m, 1);
        tri(p.r, p.col, p.m, 0, q.g, q.lo, q.m, 1, p.g, p.lo, p.m, 1);
      }
      if (ultra) {
        // 커튼: 능선 아래로 늘어진 잔가지 판(조각 셰이더가 가닥으로 잘라낸다). v<0 이 커튼 표시
        const cu = [0.16, 0.5, 0.9],
          hang = L * (0.2 + 0.1 * (1 - t));
        const cs = cu.map((u) => {
          const top = ridge(u, new THREE.Vector3());
          top.y -= 0.02;
          const h = hang * (0.55 + 0.45 * Math.sin(Math.PI * u));
          const col = colAt(u * 0.8).multiplyScalar(0.8);
          return {
            m: u * L,
            top,
            bot: new THREE.Vector3(top.x + ox * h * 0.12, top.y - h, top.z + oz * h * 0.12),
            col,
            lo: col.clone().multiplyScalar(0.55),
          };
        });
        for (let k = 0; k < 2; k++) {
          const p = cs[k],
            q = cs[k + 1];
          tri(p.top, p.col, p.m, -0.001, p.bot, p.lo, p.m, -1, q.bot, q.lo, q.m, -1);
          tri(p.top, p.col, p.m, -0.001, q.bot, q.lo, q.m, -1, q.top, q.col, q.m, -0.001);
        }
      }
    }
    // 속 채움: 층마다 줄기에서 아래로 퍼지는 어두운 치마. 아랫단은 조각 셰이더가 잔가지로 갈라 놓는다(큰 삼각형이 보이지 않게)
    const sides = ultra ? 10 : hi ? 7 : 5,
      rt = 0.1,
      rb = Lb * 0.56,
      yt = y + Lb * 0.16 + 0.3,
      yb = y - Lb * 0.26,
      cT = tmp.copy(cIn).multiplyScalar(0.75).clone(),
      cB = tmp.copy(cIn).lerp(cMid, 0.55).clone();
    const sk = (k) => {
      const an = a0 + (k / sides) * 6.283,
        wob = 0.82 + 0.36 * Math.abs(Math.sin(an * 2.7 + i));
      return {
        t: new THREE.Vector3(Math.cos(an) * rt, yt, Math.sin(an) * rt),
        b: new THREE.Vector3(Math.cos(an) * rb * wob, yb - (wob - 1) * 0.5, Math.sin(an) * rb * wob),
        m: (k / sides) * 6.283 * rb,
      };
    };
    for (let k = 0; k < sides; k++) {
      const p = sk(k),
        q = sk(k + 1);
      tri(p.t, cT, p.m, 0.04, p.b, cB, p.m, 1, q.b, cB, q.m, 1);
      tri(p.t, cT, p.m, 0.04, q.b, cB, q.m, 1, q.t, cT, q.m, 0.04);
    }
  }
  // bark: 줄기·그루터기는 u = -1 로 표시(나무껍질 결을 입힌다)
  const add = (g, c0, c1, yA, yB, soft, flag) => {
    const n = g.toNonIndexed(),
      p = n.attributes.position,
      nn = n.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) - yA) / (yB - yA);
      tmp.copy(c0).lerp(c1, t);
      B.push(flag, 0);
      P.push(p.getX(i), p.getY(i), p.getZ(i));
      if (soft) {
        sf.set(nn.getX(i) * 0.6, 0.8, nn.getZ(i) * 0.6).normalize();
        N.push(sf.x, sf.y, sf.z);
      } else N.push(nn.getX(i), nn.getY(i), nn.getZ(i));
      Cl.push(tmp.r, tmp.g, tmp.b);
    }
  };
  const bk0 = C('#3a2a1f'),
    bk1 = C('#5c4634');
  add(
    new THREE.CylinderGeometry(0.06, 0.27, H * 0.86, ultra ? 10 : hi ? 7 : 5, ultra ? 4 : 1, true).translate(0, H * 0.43 - 0.3 + 0.4, 0),
    bk0,
    bk1,
    0,
    H,
    false,
    -1,
  );
  if (hi) add(new THREE.CylinderGeometry(0.27, 0.46, 0.75, ultra ? 10 : 7, 1, true).translate(0, 0.12, 0), bk0, bk0, 0, 1, false, -1); // 뿌리목
  if (ultra)
    for (let i = 0; i < 7; i++) {
      const an = r2() * 6.283,
        yy = 0.7 + r2() * 1.4,
        len = 0.35 + r2() * 0.6; // 죽은 아랫가지
      const g = new THREE.ConeGeometry(0.035, len, 4, 1, true);
      g.rotateZ(-Math.PI / 2 + 0.25)
        .translate(len / 2 + 0.2, yy, 0)
        .rotateY(an);
      add(g, bk0, bk1, 0, 3, false, -1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(Cl, 3));
  g.setAttribute('aBr', new THREE.Float32BufferAttribute(B, 2));
  return g;
}

const h3 = (x, y, z) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
function n3(x, y, z) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    iz = Math.floor(z);
  let fx = x - ix,
    fy = y - iy,
    fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(
    L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy),
    L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy),
    fz,
  );
}

export function boulder(seed = 3, detail = 3) {
  const r = rng(seed),
    planes = [];
  for (let i = 0; i < 9; i++) {
    const v = new THREE.Vector3(r() * 2 - 1, (r() * 2 - 1) * 0.8 + 0.25, r() * 2 - 1).normalize();
    planes.push([v, 0.55 + r() * 0.3]);
  }
  let g = new THREE.IcosahedronGeometry(1, detail > 2 ? 4 : detail > 1 ? 3 : 1);
  const p = g.attributes.position,
    v = new THREE.Vector3(),
    col = [],
    c0 = C('#5d5a57'),
    c1 = C('#a39d94'),
    c2 = C('#8a7f70'),
    tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    for (const [n, d] of planes) {
      const t = v.dot(n) - d;
      if (t > 0) v.addScaledVector(n, -t);
    } // 평면으로 깎아 각진 면을 만든다
    const nz = n3(v.x * 2.3 + 7, v.y * 2.3, v.z * 2.3) - 0.5,
      fine = n3(v.x * 6, v.y * 6 + 3, v.z * 6) - 0.5,
      ledge = Math.abs(((v.y * 3.1 + v.x * 0.6 + nz * 1.4 + 9) % 1) - 0.5) * 2; // 지층 턱
    v.multiplyScalar(1 + nz * 0.24 + fine * 0.08 - Math.max(0, 0.3 - ledge) * 0.12);
    v.y *= 0.78;
    p.setXYZ(i, v.x, v.y, v.z);
    const strata = 0.5 + 0.5 * Math.sin(v.y * 13 + nz * 5); // 가로 결
    tmp
      .copy(c0)
      .lerp(c1, 0.35 + (0.5 * (v.y + 0.6)) / 1.3 + fine * 0.5)
      .lerp(c2, strata * 0.28)
      .multiplyScalar(0.72 + 0.28 * Math.min(1, Math.max(0, (v.y + 0.75) / 0.6)));
    col.push(tmp.r, tmp.g, tmp.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g = toCreasedNormals(g, detail > 1 ? 0.95 : 0.6);
  return g;
}

// ---- 땅을 덮는 것들: 풀 포기(휘어진 잎 여럿), 이삭 달린 키 큰 풀, 꽃, 낮은 덤불. aK = 1 인 꼭짓점만 인스턴스 색을 받는다(꽃잎·덤불).
export function cover() {
  const mk = () => ({ P: [], N: [], Cl: [], K: [] });
  const fin = (o) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(o.Cl, 3));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(o.K, 1));
    return g;
  };
  const v = (o, x, y, z, c, k, nx = 0, ny = 1, nz = 0) => {
    o.P.push(x, y, z);
    o.N.push(nx, ny, nz);
    o.Cl.push(c.r, c.g, c.b);
    o.K.push(k);
  };
  const tmp = new THREE.Color();
  // 잎 하나: 밑동에서 휘어 올라가며 가늘어지는 띠
  const blade = (o, bx, bz, ang, h, lean, w, c0, c1, segs = 2) => {
    const dx = Math.cos(ang),
      dz = Math.sin(ang),
      sx = -dz,
      sz = dx,
      nl = 1 / Math.hypot(0.35, 0.9),
      nx = dx * 0.35 * nl,
      ny = 0.9 * nl,
      nz = dz * 0.35 * nl;
    let prev = null;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs,
        off = lean * h * t * t,
        y = h * (t - 0.18 * t * t),
        ww = w * (1 - Math.pow(t, 1.4)),
        c = tmp.copy(c0).lerp(c1, t).clone();
      const cur = { lx: bx + dx * off - sx * ww, lz: bz + dz * off - sz * ww, rx: bx + dx * off + sx * ww, rz: bz + dz * off + sz * ww, y, c };
      if (prev) {
        v(o, prev.lx, prev.y, prev.lz, prev.c, 0, nx, ny, nz);
        v(o, prev.rx, prev.y, prev.rz, prev.c, 0, nx, ny, nz);
        v(o, cur.lx, cur.y, cur.lz, cur.c, 0, nx, ny, nz);
        if (i < segs) {
          v(o, prev.rx, prev.y, prev.rz, prev.c, 0, nx, ny, nz);
          v(o, cur.rx, cur.y, cur.rz, cur.c, 0, nx, ny, nz);
          v(o, cur.lx, cur.y, cur.lz, cur.c, 0, nx, ny, nz);
        }
      }
      prev = cur;
    }
    return { x: bx + dx * lean * h, y: h * 0.82, z: bz + dz * lean * h };
  };
  const g0 = C('#3f5a22'),
    g1 = C('#a9bd58'),
    g2 = C('#6f8a34'),
    straw = C('#cdb872'),
    straw2 = C('#e6d79a');
  const r = rng(101);
  const clump = mk();
  for (let i = 0; i < 6; i++) {
    const a = r() * 6.283,
      rad = r() * 0.1;
    blade(
      clump,
      Math.cos(a) * rad,
      Math.sin(a) * rad,
      a + (r() - 0.5) * 1.5,
      0.45 + r() * 0.55,
      0.25 + r() * 0.55,
      0.026 + r() * 0.014,
      g0,
      r() < 0.3 ? straw : g1,
      2,
    );
  }
  const tall = mk();
  for (let i = 0; i < 4; i++) {
    const a = r() * 6.283;
    blade(tall, Math.cos(a) * 0.05, Math.sin(a) * 0.05, a, 0.5 + r() * 0.3, 0.5 + r() * 0.4, 0.022, g0, g2, 2);
  }
  for (let i = 0; i < 3; i++) {
    const a = r() * 6.283,
      h = 0.95 + r() * 0.3,
      tip = blade(tall, Math.cos(a) * 0.03, Math.sin(a) * 0.03, a, h, 0.12 + r() * 0.14, 0.008, g2, straw, 2);
    for (let k = 0; k < 2; k++) {
      const ca = a + k * 1.57,
        ex = Math.cos(ca) * 0.022,
        ez = Math.sin(ca) * 0.022; // 이삭: 십자로 겹친 마름모
      v(tall, tip.x - ex, tip.y + 0.07, tip.z - ez, straw, 0);
      v(tall, tip.x + ex, tip.y + 0.07, tip.z + ez, straw, 0);
      v(tall, tip.x, tip.y + 0.2, tip.z, straw2, 0);
      v(tall, tip.x - ex, tip.y + 0.07, tip.z - ez, straw, 0);
      v(tall, tip.x + ex, tip.y + 0.07, tip.z + ez, straw, 0);
      v(tall, tip.x, tip.y - 0.02, tip.z, straw, 0);
    }
  }
  const flower = mk(),
    white = C('#ffffff'),
    petalIn = C('#d8d8d8'),
    yel = C('#f2c23a');
  for (let i = 0; i < 3; i++) {
    const a = r() * 6.283,
      rad = 0.03 + r() * 0.08,
      h = 0.4 + r() * 0.35,
      tip = blade(flower, Math.cos(a) * rad, Math.sin(a) * rad, a, h, 0.15 + r() * 0.2, 0.007, g0, g2, 2);
    blade(flower, Math.cos(a) * rad, Math.sin(a) * rad, a + 2 + r(), 0.22 + r() * 0.12, 0.7, 0.03, g0, g2, 2);
    const cy = tip.y + 0.14 * h,
      R = 0.055 + r() * 0.025,
      tx = Math.cos(a) * 0.4,
      tz = Math.sin(a) * 0.4; // 꽃잎 여섯 장 + 노란 가운데
    for (let k = 0; k < 6; k++) {
      const a1 = (k / 6) * 6.283,
        a2 = a1 + 0.62,
        am = a1 + 0.31;
      const py = (ang) => cy + (Math.cos(ang) * tx + Math.sin(ang) * tz) * R * 0.8;
      v(flower, tip.x, cy, tip.z, petalIn, 1);
      v(flower, tip.x + Math.cos(a1) * R * 0.7, py(a1), tip.z + Math.sin(a1) * R * 0.7, white, 1);
      v(flower, tip.x + Math.cos(am) * R, py(am) + 0.01, tip.z + Math.sin(am) * R, white, 1);
      v(flower, tip.x, cy, tip.z, petalIn, 1);
      v(flower, tip.x + Math.cos(am) * R, py(am) + 0.01, tip.z + Math.sin(am) * R, white, 1);
      v(flower, tip.x + Math.cos(a2) * R * 0.7, py(a2), tip.z + Math.sin(a2) * R * 0.7, white, 1);
    }
    for (let k = 0; k < 3; k++) {
      const a1 = (k / 3) * 6.283,
        a2 = a1 + 2.094;
      v(flower, tip.x, cy + 0.018, tip.z, yel, 0);
      v(flower, tip.x + Math.cos(a1) * R * 0.3, cy + 0.006, tip.z + Math.sin(a1) * R * 0.3, yel, 0);
      v(flower, tip.x + Math.cos(a2) * R * 0.3, cy + 0.006, tip.z + Math.sin(a2) * R * 0.3, yel, 0);
    }
  }
  const bush = mk(),
    b0 = C('#3a4a22'),
    b1 = C('#b9c878'),
    p = new THREE.Vector3();
  // 덤불: 잎 백여 장이 가지 끝마다 뭉쳐 난다. 안쪽·아래쪽 잎은 그늘져 어둡다
  const rb = rng(77),
    ax = new THREE.Vector3(),
    sd = new THREE.Vector3(),
    up = new THREE.Vector3();
  for (const [bx, by, bz, br, n] of [
    [0, 0.34, 0, 0.42, 54],
    [0.33, 0.24, 0.12, 0.3, 34],
    [-0.28, 0.22, -0.16, 0.32, 36],
    [0.05, 0.22, 0.34, 0.27, 30],
  ])
    for (let i = 0; i < n; i++) {
      const y = 1 - 1.55 * ((i + 0.5) / n),
        a = i * 2.39996,
        q = Math.sqrt(Math.max(0, 1 - y * y)),
        dep = 0.72 + 0.36 * rb();
      p.set(Math.cos(a) * q, y, Math.sin(a) * q);
      const x0 = bx + p.x * br * dep,
        y0 = Math.max(0.02, by + p.y * br * dep * 0.9),
        z0 = bz + p.z * br * dep;
      ax.set(p.x + (rb() - 0.5) * 1.2, p.y * 0.6 + 0.35 + (rb() - 0.5) * 0.8, p.z + (rb() - 0.5) * 1.2).normalize(); // 잎이 뻗는 쪽
      sd.set(rb() - 0.5, rb() - 0.5, rb() - 0.5).cross(ax).normalize();
      up.crossVectors(ax, sd);
      const L = 0.13 + rb() * 0.1,
        W = L * 0.3,
        lt = (0.35 + 0.65 * (p.y * 0.5 + 0.5)) * ((dep - 0.6) / 0.48) * (0.8 + 0.4 * rb());
      const at = (u, w, dn, c) => v(bush, x0 + ax.x * L * u + sd.x * W * w - up.x * dn, Math.max(0, y0 + ax.y * L * u + sd.y * W * w - up.y * dn), z0 + ax.z * L * u + sd.z * W * w - up.z * dn, c, 1, p.x * 0.7 + up.x * 0.25, 0.75, p.z * 0.7 + up.z * 0.25);
      const cb = tmp.copy(b0).lerp(b1, lt * 0.6).clone(),
        ct = tmp.copy(b0).lerp(b1, Math.min(1, lt * 1.1)).clone();
      for (const g of [1, -1]) {
        at(0, 0, 0, cb);
        at(0.45, g, 0.012, g > 0 ? ct : cb);
        at(1, 0, 0.02, ct);
      }
    }
  return { clump: fin(clump), tall: fin(tall), flower: fin(flower), bush: fin(bush) };
}
