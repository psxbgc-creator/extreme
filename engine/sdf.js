// 이 파일은 Cold Smoke (MIT, Copyright (c) 2026 Huisky) 의 src/06_sdfmesh.js 를 바탕으로 한다. THIRD_PARTY_NOTICES.md 참고.
// 거리 함수(SDF)로 형체를 빚고, 한 번만 삼각형으로 바꾼다(surface nets). 매끈하게 이어지는 몸통·프레임·헬멧을 수식으로 만든다.
import * as THREE from 'three';

export const sd = {
  smin(a, b, k) {
    const h = k - Math.abs(a - b);
    if (h <= 0) return a < b ? a : b;
    const q = h / k;
    return (a < b ? a : b) - q * q * k * 0.25;
  },
  sphere(x, y, z, cx, cy, cz, r) {
    const dx = x - cx,
      dy = y - cy,
      dz = z - cz;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
  },
  ell(x, y, z, cx, cy, cz, rx, ry, rz) {
    const px = (x - cx) / rx,
      py = (y - cy) / ry,
      pz = (z - cz) / rz,
      k0 = Math.sqrt(px * px + py * py + pz * pz),
      ax = px / rx,
      ay = py / ry,
      az = pz / rz,
      k1 = Math.sqrt(ax * ax + ay * ay + az * az);
    return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
  },
  cap(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
    const pax = x - ax,
      pay = y - ay,
      paz = z - az,
      bax = bx - ax,
      bay = by - ay,
      baz = bz - az;
    let h = (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz);
    h = h < 0 ? 0 : h > 1 ? 1 : h;
    const ex = pax - bax * h,
      ey = pay - bay * h,
      ez = paz - baz * h;
    return Math.sqrt(ex * ex + ey * ey + ez * ez) - (ra + (rb - ra) * h);
  },
  box(x, y, z, cx, cy, cz, hx, hy, hz, r) {
    const qx = Math.abs(x - cx) - hx + r,
      qy = Math.abs(y - cy) - hy + r,
      qz = Math.abs(z - cz) - hz + r;
    const ax = qx > 0 ? qx : 0,
      ay = qy > 0 ? qy : 0,
      az = qz > 0 ? qz : 0;
    return Math.sqrt(ax * ax + ay * ay + az * az) + Math.min(Math.max(qx, qy, qz), 0) - r;
  },
};

// 여러 덩어리를 부드럽게 잇고, 점마다 가장 가까운 덩어리의 색을 고른다. parts: [[거리함수, 색], ...]
export function blend(parts, k) {
  const f = (x, y, z) => {
    let d = parts[0][0](x, y, z);
    for (let i = 1; i < parts.length; i++) d = sd.smin(d, parts[i][0](x, y, z), k);
    return d;
  };
  const col = (x, y, z) => {
    let b = 1e9,
      c = parts[0][1];
    for (let i = 0; i < parts.length; i++) {
      const d = parts[i][0](x, y, z);
      if (d < b) {
        b = d;
        c = parts[i][1];
      }
    }
    return c;
  };
  return { f, col };
}

const _c = new THREE.Color();
// 색이 바뀌는 자리의 삼각형만 잘게 나눈다. 띠와 이음선이 톱니가 아니라 또렷한 선으로 보인다(이웃 삼각형도 맞춰 나눠 틈이 없다)
function refine(pos, nor, hex, shade, idx, col) {
  const mid = new Map(),
    key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t],
      b = idx[t + 1],
      c = idx[t + 2];
    if (hex[a] === hex[b] && hex[b] === hex[c]) continue;
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const k = key(p, q);
      if (mid.has(k)) continue;
      const m = (P, o) => (P[p * 3 + o] + P[q * 3 + o]) / 2,
        x = m(pos, 0),
        y = m(pos, 1),
        z = m(pos, 2),
        nx = m(nor, 0),
        ny = m(nor, 1),
        nz = m(nor, 2),
        l = 1 / (Math.hypot(nx, ny, nz) || 1);
      mid.set(k, hex.length);
      pos.push(x, y, z);
      nor.push(nx * l, ny * l, nz * l);
      hex.push(col(x, y, z));
      shade.push((shade[p] + shade[q]) / 2);
    }
  }
  const out = [];
  for (let t = 0; t < idx.length; t += 3) {
    let a = idx[t],
      b = idx[t + 1],
      c = idx[t + 2],
      ab = mid.get(key(a, b)),
      bc = mid.get(key(b, c)),
      ca = mid.get(key(c, a));
    const n = (ab !== undefined) + (bc !== undefined) + (ca !== undefined);
    if (!n) out.push(a, b, c);
    else if (n === 3) out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    else {
      // 나뉜 변이 ab 부터 오도록 돌린다
      while (ab === undefined || (n === 2 && bc === undefined)) [a, b, c, ab, bc, ca] = [b, c, a, bc, ca, ab];
      if (n === 1) out.push(a, ab, c, ab, b, c);
      else out.push(ab, b, bc, a, ab, bc, a, bc, c);
    }
  }
  return out;
}
// f(x,y,z) < 0 이 안쪽. lo/hi: 범위, cell: 칸 크기, col(x,y,z): 색(hex) — 없으면 흰색. 오목한 곳은 조금 어둡게 굽는다.
export function meshSDF(f, lo, hi, cell, col, fine = 2) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1,
    ny = Math.ceil((hi[1] - lo[1]) / cell) + 1,
    nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  const V = new Float32Array(nx * ny * nz),
    at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const id = new Int32Array(nx * ny * nz).fill(-1),
    pos = [];
  const E = [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [0, 2],
      [1, 3],
      [4, 6],
      [5, 7],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ],
    cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let m = 0;
        for (let c = 0; c < 8; c++) {
          cv[c] = V[at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))];
          if (cv[c] < 0) m |= 1 << c;
        }
        if (m === 0 || m === 255) continue;
        let sx = 0,
          sy = 0,
          sz = 0,
          n = 0;
        for (const [a, b] of E) {
          const va = cv[a],
            vb = cv[b];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          sx += (a & 1) + ((b & 1) - (a & 1)) * t;
          sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
          n++;
        }
        id[at(i, j, k)] = pos.length / 3;
        pos.push(lo[0] + (i + sx / n) * cell, lo[1] + (j + sy / n) * cell, lo[2] + (k + sz / n) * cell);
      }
  const nv = pos.length / 3,
    nor = new Float32Array(nv * 3),
    hex = new Array(nv),
    shade = new Float32Array(nv),
    e = cell * 0.5;
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3],
      y = pos[v * 3 + 1],
      z = pos[v * 3 + 2];
    let gx = f(x + e, y, z) - f(x - e, y, z),
      gy = f(x, y + e, z) - f(x, y - e, z),
      gz = f(x, y, z + e) - f(x, y, z - e);
    const l = 1 / (Math.hypot(gx, gy, gz) || 1);
    gx *= l;
    gy *= l;
    gz *= l;
    nor[v * 3] = gx;
    nor[v * 3 + 1] = gy;
    nor[v * 3 + 2] = gz;
    const a = 0.05,
      ao = Math.min(1, Math.max(0, f(x + gx * a, y + gy * a, z + gz * a) / a)),
      sh = 0.45 + 0.55 * ao;
    hex[v] = col ? col(x, y, z) : 0xffffff;
    shade[v] = sh;
  }
  const idx = [],
    d = [1, nx, nx * ny],
    dim = [nx, ny, nz];
  const quad = (a, b, c, e2, flip) => {
    if (a < 0 || b < 0 || c < 0 || e2 < 0) return;
    if (flip) idx.push(a, c, b, a, e2, c);
    else idx.push(a, b, c, a, c, e2);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = at(i, j, k),
          v0 = V[o];
        for (let ax = 0; ax < 3; ax++) {
          const v1 = V[o + d[ax]];
          if (v0 < 0 === v1 < 0) continue;
          const u = d[(ax + 1) % 3],
            w = d[(ax + 2) % 3];
          quad(id[o - u - w], id[o - w], id[o], id[o - u], v0 >= 0);
        }
      }
  // 면 방향이 기울기(바깥)와 어긋나면 뒤집는다
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3,
      b = idx[t + 1] * 3,
      c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a],
      uy = pos[b + 1] - pos[a + 1],
      uz = pos[b + 2] - pos[a + 2],
      vx = pos[c] - pos[a],
      vy = pos[c + 1] - pos[a + 1],
      vz = pos[c + 2] - pos[a + 2];
    const fx = uy * vz - uz * vy,
      fy = uz * vx - ux * vz,
      fz = ux * vy - uy * vx;
    if (fx * (nor[a] + nor[b] + nor[c]) + fy * (nor[a + 1] + nor[b + 1] + nor[c + 1]) + fz * (nor[a + 2] + nor[b + 2] + nor[c + 2]) < 0) {
      const s = idx[t + 1];
      idx[t + 1] = idx[t + 2];
      idx[t + 2] = s;
    }
  }
  let N2 = Array.from(nor),
    S2 = Array.from(shade),
    I2 = idx;
  // 색 경계만 잘게 나눈다. 무늬가 온몸에 퍼진 물체(깍두기 바퀴 등)는 면이 몇 배로 불어나므로 한도에서 멈춘다
  if (col)
    for (let k = 0, base = I2.length; k < fine; k++) {
      const keep = [pos.length, N2.length, hex.length, S2.length],
        r = refine(pos, N2, hex, S2, I2, col);
      if (r.length > base * 1.8) {
        [pos, N2, hex, S2].forEach((l, i) => (l.length = keep[i]));
        break;
      }
      I2 = r;
    }
  const n2 = pos.length / 3,
    colr = new Float32Array(n2 * 3);
  for (let v = 0; v < n2; v++) {
    _c.set(hex[v]);
    colr[v * 3] = _c.r * S2[v];
    colr[v * 3 + 1] = _c.g * S2[v];
    colr[v * 3 + 2] = _c.b * S2[v];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N2, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  g.setIndex(I2);
  return g;
}
