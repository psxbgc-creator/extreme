// 진흙 질주의 코스: 높이 함수 하나를 물리와 화면이 같이 쓴다. 타 넘는 바위도 높이 함수에 들어 있다.
import * as THREE from "three";
import { lit, rockHook, GROUND_DETAIL } from "../../../engine/scenery.js";
import { spruce, boulder } from "../../../engine/props.js";
import { mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { stakeGeo, stakeMat } from "../../../engine/gear.js";
import { makeMaterials } from "../../../engine/materials.js";

export const START = 40;
export const GOAL = 3700;
export const HALF = 24; // 달릴 수 있는 반폭

// 구간. a~b 는 달린 거리(m)
export const SECTIONS = [
  { type: "trail", name: "들판 길", a: 60, b: 420 },
  { type: "mud", name: "진흙 늪", a: 420, b: 900, th: 0.33 },
  { type: "rocks", name: "바위 밭", a: 900, b: 1400 },
  { type: "ridge", name: "절벽 능선", a: 1400, b: 1880 },
  { type: "whoops", name: "둔덕 점프", a: 1880, b: 2300 },
  { type: "mud", name: "깊은 진창", a: 2300, b: 2800, th: 0.22, deep: 1 },
  { type: "shelf", name: "벼랑길", a: 2800, b: 3300, side: 1 },
  { type: "rocks", name: "자갈 내리막", a: 3300, b: 3640 },
];
const MUDS = SECTIONS.filter((k) => k.type === "mud"),
  RIDGE = SECTIONS.find((k) => k.type === "ridge"),
  SHELF = SECTIONS.find((k) => k.type === "shelf"),
  WHOOPS = SECTIONS.find((k) => k.type === "whoops");
export const sectionAt = (s) => SECTIONS.find((k) => s >= k.a && s < k.b);

const { sin, cos, abs, min, max, floor, sqrt, PI } = Math;
const sst = (a, b, v) => {
  const t = min(1, max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (i, j) => {
  const n = sin(i * 127.1 + j * 311.7) * 43758.5453;
  return n - floor(n);
};
const vnoise = (x, y) => {
  const i = floor(x),
    j = floor(y),
    fx = x - i,
    fy = y - j,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j),
    b = hash(i + 1, j),
    c = hash(i, j + 1),
    d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const inSec = (k, s, fade = 60) =>
  sst(k.a, k.a + fade, s) * (1 - sst(k.b - fade, k.b, s));

// 끊긴 길: 둔덕 구간 끝의 골짜기. 부스트로 속도를 붙여야 건넌다
export const GAP = { a: 2196, b: 2219, lift: 3.0, drop: 1.2 };
// 깊은 진창(0~1): 부스트 없이는 거의 기어간다
const DEEP = SECTIONS.find((k) => k.deep);
export const deepAt = (s) => inSec(DEEP, s, 40);
export const centerX = (s) => 38 * sin(s * 0.0052) + 16 * sin(s * 0.0131 + 1.3);

// 진흙(0~1): 진흙 구간 안에서 얼룩덜룩 고인 웅덩이
export function mudAt(x, z) {
  const s = -z;
  let m = 0;
  for (const k of MUDS) {
    if (s < k.a - 5 || s > k.b + 5) continue;
    const w = inSec(k, s, 40),
      n =
        vnoise(x * 0.045 + 3.7, z * 0.026) * 0.8 +
        vnoise(x * 0.13, z * 0.11 + 9) * 0.2;
    m = max(
      m,
      w *
        sst(k.th, k.th + 0.1, n) *
        (1 - sst(HALF - 2, HALF + 5, abs(x - centerX(s)))),
    );
  }
  return m;
}

// 비 오는 날: 젖은 정도(0~1)와 시간. 땅 그림이 읽는다
export const WET = { value: 0 },
  WETT = { value: 0 };
// 비 오는 날 길에 고이는 물웅덩이(0~1). 진흙이 아닌 낮은 자리에 얼룩덜룩
export function puddleAt(x, z) {
  const d = abs(x - centerX(-z));
  if (d > HALF + 3) return 0;
  const n =
    vnoise(x * 0.11 + 20, z * 0.085 + 7) * 0.75 +
    vnoise(x * 0.31, z * 0.27 + 3) * 0.25;
  return (
    sst(0.52, 0.64, n) * (1 - sst(HALF - 3, HALF + 3, d)) * (1 - mudAt(x, z))
  );
}

// 타 넘는 바위: 가장자리가 땅에 매끈하게 이어지는 둥근 등. { x, z, R, H, p1, p2 }
const ROCKS = [],
  bucket = new Map(),
  BK = 12;
const rockEdge = (k, ang) =>
  1 + 0.18 * sin(ang * 3 + k.p1) + 0.1 * sin(ang * 5 + k.p2);
const rockH = (k, x, z) => {
  const dx = x - k.x,
    dz = z - k.z,
    q2 = (dx * dx + dz * dz) / (k.R * k.R);
  if (q2 > 1.7) return 0;
  const e = rockEdge(k, Math.atan2(dz, dx)),
    q = q2 / (e * e);
  if (q >= 1) return 0;
  const t = 1 - q;
  // 가장자리는 가파르고 위는 울퉁불퉁한 등
  return (
    k.H *
    Math.pow(t, 1.45) *
    (0.62 +
      0.5 * vnoise(x * 1.25 + k.p1, z * 1.25 + k.p2) +
      0.26 * vnoise(x * 3.1 + k.p2, z * 3.1))
  );
};
function rocksAt(x, z) {
  const list = bucket.get(floor(z / BK));
  if (!list) return 0;
  let h = 0;
  for (const k of list) h = max(h, rockH(k, x, z));
  return h;
}

// 바위를 뺀 땅
export function ground0(x, z) {
  const s = -z,
    d = x - centerX(s),
    ad = abs(d),
    sg = d >= 0 ? 1 : -1;
  let y = -0.055 * s + 3 * sin(s * 0.011) + 1.5 * sin(s * 0.027 + 2);
  const r = inSec(RIDGE, s, 80),
    shw = inSec(SHELF, s, 80),
    drop = min(1, r + (sg === SHELF.side ? shw : 0)), // 이쪽이 낭떠러지인 정도
    wallN = sg !== SHELF.side ? shw : 0; // 이쪽이 깎아지른 벽인 정도
  // 낭떠러지: 길 폭이 좁아지고 그 밖은 뚝 떨어진다
  const eD = HALF + (8.5 - HALF) * drop;
  y -= sst(eD, eD + 7, ad) * 75 * drop;
  // 골짜기 벽(보통은 완만한 비탈, 벼랑길에서는 가파른 벽)
  const eW = HALF + (10 - HALF) * wallN;
  y += sst(eW, eW + 26 - 16 * wallN, ad) * (22 + 10 * wallN) * (1 - drop);
  y += sst(HALF + 30, HALF + 140, ad) * 26 * (1 - drop);
  // 잔 굴곡(진흙에서는 평평하고 조금 꺼진다)
  const m = mudAt(x, z);
  y +=
    (0.3 * sin(x * 0.33 + 1) * sin(z * 0.27) +
      0.13 * sin(x * 0.85 + z * 0.4) * sin(z * 0.75 + 2)) *
    (1 - 0.85 * m) *
    (1 - 0.6 * drop);
  y -= 0.38 * m;
  // 둔덕: 천천히 오르다 뚝 떨어지는 턱이 이어진다
  const w = inSec(WHOOPS, s, 50) * (1 - sst(GAP.a - 150, GAP.a - 105, s));
  // 끊긴 길: 도약대 → 골짜기 → 조금 낮은 건너편
  if (s > GAP.a - 30 && s < GAP.b + 70) {
    if (s <= GAP.a) y += GAP.lift * sst(GAP.a - 28, GAP.a, s);
    else y -= GAP.drop * (1 - sst(GAP.b, GAP.b + 60, s));
    y -= 30 * sst(GAP.a, GAP.a + 1.2, s) * (1 - sst(GAP.b - 1.2, GAP.b, s));
  }
  if (w > 0) {
    const f = ((((s - WHOOPS.a) / 46) % 1) + 1) % 1;
    y += w * 2.7 * sst(0, 0.78, f) * (1 - sst(0.8, 1, f));
  }
  return y;
}
export const ground = (x, z) => ground0(x, z) + rocksAt(x, z);

export function buildCourse(scene) {
  let seed = 23;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const obstacles = []; // 넘을 수 없는 큰 바위 { x, z, r }

  // ── 바위 놓기
  const boulders = [];
  const addRock = (s, d, R, H) => {
    const k = {
      x: centerX(s) + d,
      z: -s,
      R,
      H,
      p1: rand() * 6.28,
      p2: rand() * 6.28,
    };
    ROCKS.push(k);
    for (
      let b = floor((k.z - R * 1.35) / BK);
      b <= floor((k.z + R * 1.35) / BK);
      b++
    ) {
      if (!bucket.has(b)) bucket.set(b, []);
      bucket.get(b).push(k);
    }
  };
  // 큰 바위 두 가지: 앞이 깎아지른 모난 바위(부딪히면 튕겨 넘어진다)와 둥글고 큰 바위(타 넘을 수 있지만 크게 기운다)
  const addBoulder = (s, d, sc) => {
    if (rand() < 0.45) {
      boulders.push({ s, d, sc: sc * 0.82 });
      obstacles.push({
        x: centerX(s) + d,
        z: -s,
        r: 0.9 * sc * 0.82,
        block: true,
      });
    } else {
      const R = 2.3 + rand() * 1.0;
      addRock(s, d, R, 0.85 + rand() * 0.3);
    }
  };
  for (const k of SECTIONS) {
    const dense = k.type === "rocks",
      w = k.type === "ridge" ? 6 : k.type === "shelf" ? 5.5 : HALF - 3,
      off = k.type === "shelf" ? -k.side * 1.5 : 0;
    // 타 넘는 바위
    const gap = dense
      ? 5.5
      : k.type === "whoops"
        ? 1e9
        : k.type === "mud"
          ? 26
          : 17;
    for (let s = k.a + 30; s < k.b - 20; s += gap * (0.5 + rand())) {
      const R = 1.2 + rand() * 1.6,
        H = Math.min(
          0.8,
          R * (dense ? 0.22 + rand() * 0.22 : 0.15 + rand() * 0.13),
        );
      addRock(s, off + (rand() * 2 - 1) * w, R, H);
    }
    // 넘을 수 없는 큰 바위
    const bg = dense
      ? 30
      : k.type === "trail"
        ? 70
        : k.type === "mud"
          ? 55
          : k.type === "whoops"
            ? 1e9
            : 85;
    let last = 0;
    for (let s = k.a + 50; s < k.b - 30; s += bg * (0.6 + rand() * 0.8)) {
      let d = off + (rand() * 2 - 1) * (w - 1);
      if (abs(d - last) < 5) d = -d;
      last = d;
      addBoulder(s, d, 1.5 + rand() * 1.1);
    }
  }

  // ── 땅: 가운데가 촘촘한 격자. 색은 흙·풀·진흙·바위
  {
    const DS = 2,
      NX = 76,
      ROWS = 110,
      S0 = -90,
      S1 = GOAL + 260;
    const mat = lit(
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      "std_offroad",
      (sh) => {
        sh.uniforms.uWet = WET;
        sh.uniforms.uWetT = WETT;
        sh.vertexShader =
          "attribute float aPud; varying float vPud;\n" +
          sh.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n vPud = aPud;",
          );
        sh.fragmentShader =
          "uniform float uWet; uniform float uWetT; varying float vPud;\n" +
          sh.fragmentShader;
        sh.fragmentShader = sh.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
        { vec3 gWp = vFogV + cameraPosition; float gD = length(vFogV), gNear = 1.0 - smoothstep(40.0, 140.0, gD);
          float mud = smoothstep(0.15, 0.07, diffuseColor.r) * step(diffuseColor.g, diffuseColor.r);
          float n1 = vnoise(gWp.xz * 1.9), n2 = vnoise(gWp.xz * 0.37 + 5.0), n3 = vnoise(gWp.xz * 7.0);
          float n4 = vnoise(gWp.xz * 19.0), peb = smoothstep(0.74, 0.8, vnoise(gWp.xz * 9.5 + 11.0)) * gNear * smoothstep(0.35, 0.6, n2);
          diffuseColor.rgb *= mix(1.0, 0.6 + 0.5 * n1 + 0.3 * n2 + 0.34 * (n3 - 0.5) * gNear + 0.22 * (n4 - 0.5) * gNear, 1.0 - 0.6 * mud);
          // 자갈 박힌 자리와 마른 흙의 갈라진 결
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.19, 0.175) * (0.6 + 0.8 * n4), peb * (1.0 - mud) * 0.75);
          diffuseColor.rgb *= 1.0 - 0.14 * gNear * (1.0 - mud) * smoothstep(0.3, 0.7, vnoise(gWp.xz * vec2(3.2, 0.5) + 3.0) + 0.3 * n3 - 0.15); // 달려온 방향으로 쓸린 결
          // 젖은 진흙: 하늘빛이 비치고 해 쪽에서 번들거린다
          // 비: 흙이 젖어 어두워지고, 웅덩이에는 하늘이 비치며 빗방울 동심원이 번진다
          float pud = smoothstep(0.4, 0.6, vPud + (n2 - 0.5) * 0.3) * uWet * (1.0 - mud);
          diffuseColor.rgb *= 1.0 - 0.34 * uWet * (1.0 - mud);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.088, 0.07), pud * 0.88);
          vec2 rp = gWp.xz * 4.2 + vec2(n1, n3) * 0.8, rc = floor(rp), rf = fract(rp) - 0.5;
          float rph = fract(sin(dot(rc, vec2(12.9898, 78.233))) * 43758.5453 + uWetT * 1.25);
          float ring = smoothstep(0.035, 0.0, abs(length(rf) - rph * 0.48)) * (1.0 - rph) * gNear * uWet * (pud + 0.6 * mud);
          float shine = max(mud, pud);
          vec3 gV = normalize(-vFogV), gN = inverseTransformDirection(normal, viewMatrix);
          gN = normalize(gN + vec3(n1 - 0.5, 0.0, n3 - 0.5) * 0.25 * shine);
          float fres = pow(1.0 - max(dot(gV, (viewMatrix * vec4(gN, 0.0)).xyz), 0.0), 3.0);
          vec3 gVw = inverseTransformDirection(gV, viewMatrix);
          float glint = pow(max(dot(normalize(gVw + uSunDir), gN), 0.0), 70.0);
          totalEmissiveRadiance += mud * (uHor * 0.07 * fres + vec3(1.0, 0.92, 0.78) * glint * 0.9) + pud * (uHor * (0.04 + 0.34 * fres) + vec3(1.0, 0.95, 0.85) * glint * 0.6) + ring * uHor * 0.2; }
          ${GROUND_DETAIL({ scale: 0.55, s0: 0.8, s1: 0.6, rock: [0.2, 0.18, 0.155], rock2: [0.27, 0.235, 0.195], far: 240, tuft: 0.55 })}`,
        );
      },
    );
    const dAt = (i) => {
      const u = (i / NX) * 2 - 1;
      return Math.sign(u) * Math.pow(abs(u), 1.6) * 230;
    };
    const c = [0, 0, 0];
    const paint = (x, z, d) => {
      const m = mudAt(x, z),
        ad = abs(d),
        e = 1.2,
        sl =
          max(
            abs(ground0(x + e, z) - ground0(x - e, z)),
            abs(ground0(x, z + e) - ground0(x, z - e)),
          ) /
          (2 * e),
        rock = sst(0.75, 1.3, sl),
        grass =
          sst(HALF - 7, HALF + 6, ad + 9 * (vnoise(x * 0.07, z * 0.07) - 0.5)) *
          (1 - rock),
        rut = 1 - 0.1 * max(0, cos(d * 1.9)) * (1 - sst(4, 9, ad)), // 가운데 바큇자국
        g = 0.9 + 0.2 * vnoise(x * 0.21, z * 0.19);
      c[0] = 0.3 * g * rut;
      c[1] = 0.205 * g * rut;
      c[2] = 0.12 * g * rut;
      const mix = (r, gg, b, t) => {
        c[0] += (r - c[0]) * t;
        c[1] += (gg - c[1]) * t;
        c[2] += (b - c[2]) * t;
      };
      mix(0.15 * g, 0.235 * g, 0.075 * g, grass);
      mix(0.25, 0.23, 0.205, rock);
      mix(
        0.17,
        0.155,
        0.14,
        sst(-12, -40, ground0(x, z) - ground0(centerX(-z), z)),
      );
      mix(0.05, 0.031, 0.017, m);
    };
    for (let r0 = 0; S0 + r0 * DS < S1; r0 += ROWS) {
      const pos = [],
        pud = [],
        col = [],
        idx = [];
      for (let j = 0; j <= ROWS; j++)
        for (let i = 0; i <= NX; i++) {
          const s = S0 + (r0 + j) * DS,
            d = dAt(i),
            x = centerX(s) + d,
            z = -s;
          pos.push(x, ground0(x, z), z);
          paint(x, z, d);
          col.push(c[0], c[1], c[2]);
          pud.push(puddleAt(x, z));
        }
      for (let j = 0; j < ROWS; j++)
        for (let i = 0; i < NX; i++) {
          const a = j * (NX + 1) + i,
            b = a + 1,
            cc = a + NX + 1,
            d = cc + 1;
          idx.push(a, b, cc, b, d, cc);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("aPud", new THREE.Float32BufferAttribute(pud, 1));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }

  // ── 타 넘는 바위의 모양: 높이 함수 그대로(보이는 것과 밟는 것이 같다)
  {
    const RING = 10,
      SEG = 30,
      pos = [],
      col = [],
      idx = [];
    for (const k of ROCKS) {
      const o = pos.length / 3,
        tone = 0.8 + rand() * 0.35;
      pos.push(k.x, ground0(k.x, k.z) + rockH(k, k.x, k.z), k.z);
      col.push(0.2 * tone, 0.182 * tone, 0.16 * tone);
      for (let r = 1; r <= RING + 1; r++)
        for (let a = 0; a < SEG; a++) {
          const ang = (a / SEG) * 6.2832,
            skirt = r > RING,
            q = skirt ? 1.06 : sqrt(r / RING),
            rr = k.R * rockEdge(k, ang) * q,
            x = k.x + cos(ang) * rr,
            z = k.z + sin(ang) * rr,
            t = 1 - min(1, q * q);
          pos.push(x, ground0(x, z) + (skirt ? -0.3 : rockH(k, x, z)), z);
          const sh =
            tone *
            (0.72 + 0.28 * t + 0.14 * (hash(a + r * 7, k.p1 * 10) - 0.5));
          col.push(0.2 * sh, 0.182 * sh, 0.16 * sh);
        }
      for (let a = 0; a < SEG; a++)
        idx.push(o, o + 1 + ((a + 1) % SEG), o + 1 + a);
      for (let r = 0; r < RING; r++)
        for (let a = 0; a < SEG; a++) {
          const p = o + 1 + r * SEG + a,
            p2 = o + 1 + r * SEG + ((a + 1) % SEG);
          idx.push(p, p2, p + SEG, p2, p2 + SEG, p + SEG);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geo,
      lit(
        new THREE.MeshLambertMaterial({ vertexColors: true }),
        "std_rockbig",
        rockHook({ scale: 1.3, moss: 0.25, far: 130, bump: 0.6 }),
      ),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // ── 큰 바위, 길 밖의 나무와 바위, 길가 말뚝
  const mats = makeMaterials();
  const m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    sc = new THREE.Vector3(),
    e = new THREE.Euler();
  const place = (geo, mat, list, sink, tilt) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => {
      const x = centerX(o.s) + o.d,
        z = -o.s;
      p.set(x, ground0(x, z) - sink * o.sc, z);
      e.set(tilt * (rand() - 0.5), rand() * 6.28, tilt * (rand() - 0.5));
      q.setFromEuler(e);
      sc.set(o.sc, o.sc * (o.sy || 1), o.sc);
      im.setMatrixAt(i, m.compose(p, q, sc));
    });
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    scene.add(im);
    return im;
  };
  // 모난 바위: 상자를 찌그러뜨린 덩어리(면이 서 있다)
  {
    // 상자를 잘게 나눠 모서리를 둥글리고, 비스듬한 평면으로 여러 번 떼어 낸 자국과 지층 턱을 준다(부딪히는 크기는 그대로)
    const g0 = mergeVertices(new THREE.BoxGeometry(2, 2, 2, 14, 14, 14).deleteAttribute("uv").deleteAttribute("normal")),
      pa = g0.attributes.position,
      v = new THREE.Vector3(),
      cuts = [
        [0.8, 0.55, 0.2, 0.98],
        [-0.7, 0.6, 0.4, 1.0],
        [0.2, 0.7, -0.7, 1.02],
        [-0.3, 0.9, -0.2, 0.93],
        [0.9, 0.1, -0.5, 1.08],
        [-0.85, -0.1, -0.55, 1.1],
        [0.35, 0.3, 0.9, 1.04],
      ].map(([a, b, c, d]) => [new THREE.Vector3(a, b, c).normalize(), d]);
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i);
      const l = Math.pow(Math.pow(abs(v.x), 6) + Math.pow(abs(v.y), 6) + Math.pow(abs(v.z), 6), 1 / 6);
      v.divideScalar(l); // 모서리가 닳은 상자
      for (const [n, d] of cuts) {
        const t = v.dot(n) - d;
        if (t > 0) v.addScaledVector(n, -t);
      }
      const n1 = vnoise(v.x * 1.7 + v.y * 0.9 + 3, v.z * 1.7 - v.y * 1.1) - 0.5,
        n2 = vnoise(v.x * 4.3 + v.y * 3.1, v.z * 4.3 + v.y * 2.3 + 9) - 0.5,
        lay = abs((((v.y * 1.9 + v.x * 0.35 + n1 * 0.8 + 9) % 1) + 1) % 1 - 0.5) * 2;
      const k = 1 + n1 * 0.16 + n2 * 0.07 - max(0, 0.34 - lay) * 0.14;
      const ft = 1 + 0.16 * sst(-0.2, -1, v.y); // 밑동은 넓어지며 땅속까지 박힌다(비탈에서도 뜨지 않게)
      pa.setXYZ(i, v.x * 0.86 * k * ft * (1 - 0.07 * v.y), v.y < 0 ? v.y * 1.75 * k + 0.75 : v.y * 0.95 * k + 0.75, v.z * 0.78 * k * ft * (1 - 0.07 * v.y));
    }
    g0.computeVertexNormals();
    const g = toCreasedNormals(g0, 0.7),
      n = g.attributes.position.count,
      col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = g.attributes.position.getY(i),
        t = 0.21 * (0.62 + 0.38 * sst(-0.2, 0.6, y)); // 밑동은 흙이 튀어 어둡다
      col.set([t * 1.06, t * 0.98, t * 0.88], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    place(
      g,
      lit(
        new THREE.MeshLambertMaterial({ vertexColors: true }),
        "std_rockbig",
        rockHook({ scale: 1.3, moss: 0.25, far: 130, bump: 0.6 }),
      ),
      boulders,
      0.12,
      0.16,
    );
  }
  const trees = [],
    farRocks = [];
  const open = (s, sg) => {
    const r = inSec(RIDGE, s, 80),
      sh = inSec(SHELF, s, 80);
    return r < 0.05 && sh < 0.05; // 낭떠러지·벼랑 구간 옆은 비워 둔다
  };
  for (let i = 0; i < 900; i++) {
    const s = -70 + rand() * (GOAL + 300),
      sg = rand() < 0.5 ? -1 : 1,
      d = sg * (HALF + 7 + Math.pow(rand(), 1.6) * 150);
    if (!open(s, sg)) continue;
    trees.push({ s, d, sc: 0.7 + rand() * 0.9 });
  }
  for (let i = 0; i < 130; i++) {
    const s = rand() * GOAL,
      sg = rand() < 0.5 ? -1 : 1;
    if (!open(s, sg)) continue;
    farRocks.push({
      s,
      d: sg * (HALF + 5 + rand() * 90),
      sc: 1 + rand() * 3.2,
    });
  }
  place(spruce(1), mats.tree, trees, 0.03, 0.06);
  place(boulder(5, 2), mats.rock, farRocks, 0.3, 0.6);
  // 길에 흩어진 잔돌(밟아도 아무 일 없다)
  {
    const list = [];
    for (let i = 0; i < 1700; i++) {
      const s = rand() * (GOAL + 60),
        d = (rand() * 2 - 1) * (HALF + 6);
      if (mudAt(centerX(s) + d, -s) > 0.3) continue;
      list.push({
        s,
        d,
        sc: 0.07 + Math.pow(rand(), 2.2) * 0.24,
        sy: 0.6 + rand() * 0.5,
      });
    }
    place(boulder(7, 1), mats.rock, list, 0.35, 1.2).castShadow = false;
  }
  // 길가 말뚝: 길의 가장자리를 알려 준다
  {
    const list = [];
    for (let s = 20; s < GOAL + 40; s += 24)
      for (const sg of [-1, 1]) {
        const r = inSec(RIDGE, s, 80),
          sh = inSec(SHELF, s, 80),
          dr = min(1, r + (sg === SHELF.side ? sh : 0)),
          wl = sg !== SHELF.side ? sh : 0,
          edge = HALF + (8.5 - HALF) * dr + (10 - HALF) * wl - 0.8;
        list.push({
          s,
          d: sg * edge,
          sc: 1,
          hot: dr > 0.5 || (s > GAP.a - 110 && s < GAP.b + 10),
        });
      }
    for (const ds of [100, 70, 40, 14])
      for (const sg of [-1, 1])
        for (const dd of [7, 9])
          list.push({ s: GAP.a - ds, d: sg * dd, sc: 1.6, hot: true });
    const im = place(
      stakeGeo(1.5, 0.085),
      stakeMat(),
      list,
      0,
      0.12,
    );
    const cA = new THREE.Color(0xf2c230),
      cB = new THREE.Color(0xe8432a);
    list.forEach((o, i) => im.setColorAt(i, o.hot ? cB : cA));
    im.castShadow = false;
  }
  return { obstacles, rocks: ROCKS };
}
