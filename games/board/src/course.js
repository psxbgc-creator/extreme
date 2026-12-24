// 코스: 높이 함수 하나(ground)를 물리와 화면이 같이 쓴다. 구간은 내려온 거리 s(m)로 나눈다. 세계 좌표로는 z = -s.
import * as THREE from "three";
import { lit, U } from "../../../engine/scenery.js";
import { spruce, boulder } from "../../../engine/props.js";
import { poleGeo, clothGeo, clothMat } from "../../../engine/gear.js";
import { makeMaterials } from "../../../engine/materials.js";

export const START = 30;
export const GOAL = 4260;
// 구간 순서는 고정: 활강 → 나무 숲 → 큰 점프 → 산사태(왼쪽) → 급경사 활강 → 빽빽한 숲 → 더 큰 점프 → 산사태(오른쪽)
export const SECTIONS = [
  { type: "run", a: 130, b: 620, steep: 0.1, gate: 78, gw: 9, name: "활강" },
  { type: "trees", a: 620, b: 1190, gap: 3.6, name: "나무 숲" },
  {
    type: "jump",
    a: 1190,
    b: 1530,
    lip: 1290,
    H: 3.2,
    L: 28,
    D: 20,
    name: "큰 점프",
  },
  { type: "slide", a: 1530, b: 2130, side: -1, name: "산사태" },
  {
    type: "run",
    a: 2130,
    b: 2560,
    steep: 0.16,
    gate: 62,
    gw: 7.5,
    name: "급경사 활강",
  },
  { type: "trees", a: 2560, b: 3140, gap: 2.5, name: "빽빽한 숲" },
  {
    type: "jump",
    a: 3140,
    b: 3520,
    lip: 3250,
    H: 4.2,
    L: 32,
    D: 27,
    name: "더 큰 점프",
  },
  { type: "slide", a: 3520, b: 4120, side: 1, name: "산사태" },
];
export const RUNS = SECTIONS.filter((k) => k.type === "run");
export const JUMPS = SECTIONS.filter((k) => k.type === "jump");
export const SLIDES = SECTIONS.filter((k) => k.type === "slide");
export const HALF = 70; // 마음대로 다닐 수 있는 반폭. 이보다 바깥은 숲과 비탈
// 산사태: 옆 비탈에서 쏟아진 눈이 코스를 가로질러 밀려온다. 눈의 앞머리(가로 위치)는 시간이 갈수록 반대쪽으로 다가오고,
// 아래쪽일수록 늦게 시작한다(VW). 그래서 빨리 내려갈수록 내 옆의 눈은 아직 멀리 있다.
export const SLIDE = { VW: 34, RATE: 12, E0: 64, EMIN: -82, LEAD: 30 };

const sst = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const centerX = (s) =>
  22 * Math.sin(s * 0.0035) + 8 * Math.sin(s * 0.009 + 1);

function base(s) {
  let y = -0.3 * s + 3 * Math.sin(s * 0.013);
  for (const J of JUMPS) y -= J.D * sst(J.lip, J.lip + 125, s); // 도약대 뒤는 더 가파르게 떨어져 오래 난다
  for (const R of RUNS) y -= R.steep * (R.b - R.a) * sst(R.a, R.b, s); // 활강 구간은 더 가팔라 속도가 붙는다
  return y;
}
function ramp(s) {
  for (const J of JUMPS) {
    if (s > J.lip - J.L && s <= J.lip) {
      const t = (s - (J.lip - J.L)) / J.L;
      return J.H * t * t;
    }
    if (s > J.lip && s < J.lip + 5) return J.H * (1 - (s - J.lip) / 5);
  }
  return 0;
}
// 도약대 둘레에서는 땅을 고르게(굴곡을 뺀다)
function calm(s) {
  let k = 1;
  for (const J of JUMPS)
    k = Math.min(
      k,
      1 -
        sst(J.lip - 150, J.lip - 70, s) *
          (1 - sst(J.lip + 140, J.lip + 200, s)),
    );
  return k;
}
// 산사태 구간에서는 눈이 쏟아지는 쪽 비탈이 훨씬 높고 가파르다
function wallAmp(s, sign) {
  let h = 30;
  for (const k of SLIDES)
    if (k.side === sign)
      h += 46 * sst(k.a - 120, k.a + 20, s) * (1 - sst(k.b - 40, k.b + 120, s));
  return h;
}
export function ground(x, z) {
  const s = -z,
    d = x - centerX(s),
    ad = Math.max(Math.abs(d) - 58, 0),
    c = calm(s),
    roll = Math.max(0, Math.sin(s * 0.066 + 0.6 * Math.sin(x * 0.03))); // 가로로 누운 눈 둔덕
  return (
    base(s) +
    wallAmp(s, d < 0 ? -1 : 1) * (1 - Math.exp(-(ad * ad) / 2200)) +
    ramp(s) * (1 - sst(60, 74, Math.abs(d))) +
    c *
      (1.0 * roll * roll * roll * roll +
        1.7 * Math.sin(x * 0.047 + 1) * Math.cos(z * 0.019)) +
    0.3 * Math.sin(x * 0.19) * Math.sin(z * 0.15) +
    0.14 * Math.sin(x * 0.47 + z * 0.37)
  );
}
export const sectionAt = (s) =>
  SECTIONS.find((k) => s >= k.a && s < k.b) || null;
// 산사태 눈의 앞머리 위치(코스 가운데에서 눈이 오는 쪽으로 잰 거리). t: 시작한 뒤 흐른 시간
export function slideEdge(k, s, t) {
  const tau = t - (s - k.a - SLIDE.LEAD) / SLIDE.VW;
  if (tau <= 0 || t < 0) return 1e9;
  const tail = 1 - sst(k.b - 90, k.b - 10, s); // 구간 끝에서는 눈이 잦아든다
  return Math.max(SLIDE.EMIN, SLIDE.E0 - SLIDE.RATE * tau) + (1 - tail) * 90;
}

// 눈밭: 바람이 빚은 잔물결(법선을 흔든다), 해 쪽에서 반짝이는 알갱이, 가파른 곳에 드러나는 바위
const snowfield = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(
    "#include <normal_fragment_maps>",
    `#include <normal_fragment_maps>
    { vec3 sWp = vFogV + cameraPosition; vec3 sWn = inverseTransformDirection(normal, viewMatrix);
      float sD = length(vFogV), sNear = 1.0 - smoothstep(60.0, 180.0, sD);
      vec2 q = vec2(sWp.x * 0.5 + sWp.z * 0.16, sWp.z * 0.11), e = vec2(0.35, 0.0);
      #define SH(p) (vnoise(p) + 0.45 * vnoise((p) * 2.7 + 3.1))
      float h0 = SH(q), hx = SH(q + e.xy) - h0, hz = SH(q + e.yx * 0.3) - h0;
      float big = vnoise(sWp.xz * 0.045 + 7.0);
      vec3 rN = normalize(sWn + vec3(-hx, 0.0, -hz * 0.5) * 0.85 * sNear);
      float cov = smoothstep(0.52, 0.78, sWn.y + (vnoise(sWp.xz * 0.6) - 0.5) * 0.3);
      vec3 snowC = mix(vec3(0.46, 0.56, 0.84), vec3(0.70, 0.76, 0.93), 0.35 + 0.65 * h0 * sNear + 0.25 * big);
      diffuseColor.rgb = mix(diffuseColor.rgb, snowC, cov);
      normal = normalize(mix(normal, (viewMatrix * vec4(rN, 0.0)).xyz, cov));
      // 반짝임: 해를 마주 보는 쪽에서, 보는 각도에 따라 켜졌다 꺼진다
      vec3 sV = normalize(-vFogV); float sFace = pow(max(dot(normalize(sV + uSunDir), rN), 0.0), 24.0);
      vec2 sc0 = sWp.xz * 26.0, sci = floor(sc0); float sr = length(fract(sc0) - 0.5 - (vec2(hash21(sci + 3.7), hash21(sci + 9.1)) - 0.5) * 0.6);
      float sg = step(0.982, hash21(sci + floor(sV.xz * 9.0 + sV.y * 5.0))) * smoothstep(0.2 + fwidth(sc0.x), 0.05, sr); // 네모 칸이 아니라 작은 알갱이
      totalEmissiveRadiance += vec3(1.0, 0.97, 0.9) * sg * (0.12 + 3.0 * sFace) * cov * (1.0 - smoothstep(30.0, 90.0, sD)); }`,
  );
};

export function buildCourse(scene) {
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const obstacles = [], // { x, z, r, kind, h }
    gates = []; // { s, d, w, hit }

  // ── 땅: 가운데가 촘촘한 격자를 250m 조각으로 나눠 만든다
  {
    const DS = 2.5,
      NX = 68,
      ROWS = 100,
      S0 = -80,
      S1 = GOAL + 240;
    const mat = lit(
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      "std_snowfield",
      snowfield,
    );
    const dAt = (i) => {
      const u = (i / NX) * 2 - 1;
      return Math.sign(u) * Math.pow(Math.abs(u), 1.35) * 210;
    };
    for (let r0 = 0; S0 + r0 * DS < S1; r0 += ROWS) {
      const pos = [],
        col = [],
        idx = [];
      for (let j = 0; j <= ROWS; j++)
        for (let i = 0; i <= NX; i++) {
          const s = S0 + (r0 + j) * DS,
            x = centerX(s) + dAt(i),
            z = -s;
          pos.push(x, ground(x, z), z);
          const g =
            0.75 +
            0.35 * Math.sin(x * 0.31) * Math.sin(z * 0.23) +
            0.2 * Math.sin(x * 1.3 + z * 0.9); // 눈 밑의 바위빛
          col.push(0.27 * g, 0.28 * g, 0.34 * g);
        }
      for (let j = 0; j < ROWS; j++)
        for (let i = 0; i < NX; i++) {
          const a = j * (NX + 1) + i,
            b = a + 1,
            c = a + NX + 1,
            d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }

  // ── 나무·바위 배치
  const mats = makeMaterials();
  const near = [], // 코스 안(부딪힌다)
    far = [], // 코스 밖 숲
    rocks = [];
  for (const k of SECTIONS) {
    if (k.type === "trees") {
      let last = 0;
      for (let s = k.a + 30; s < k.b - 25; s += k.gap * (0.6 + rand() * 0.8)) {
        let d = (rand() * 2 - 1) * (HALF - 4);
        if (Math.abs(d - last) < 6) d = -d; // 바로 앞 나무와 같은 줄에 서지 않게
        last = d;
        const sc = 0.55 + rand() * 0.6;
        near.push({ s, d, sc });
        obstacles.push({
          x: centerX(s) + d,
          z: -s,
          r: 0.5 * sc + 0.1,
          kind: "tree",
          h: 12 * sc,
        });
        if (rand() < 0.22) {
          // 어린 나무가 곁에 붙어 선다
          const s2 = s + 1.5 + rand() * 2,
            d2 = d + (rand() < 0.5 ? -1 : 1) * (2.2 + rand() * 1.5),
            sc2 = 0.28 + rand() * 0.16;
          near.push({ s: s2, d: d2, sc: sc2 });
          obstacles.push({
            x: centerX(s2) + d2,
            z: -s2,
            r: 0.5 * sc2 + 0.1,
            kind: "tree",
            h: 12 * sc2,
          });
        }
      }
    } else if (k.type === "slide") {
      for (let s = k.a + 70; s < k.b - 60; s += 20 + rand() * 16) {
        const d = (rand() * 2 - 1) * (HALF - 10),
          sc = 2.0 + rand() * 1.4;
        rocks.push({ s, d, sc });
        obstacles.push({
          x: centerX(s) + d,
          z: -s,
          r: 0.7 * sc,
          kind: "rock",
          h: 1.1 * sc,
        });
      }
    }
  }
  // 코스 밖 숲(부딪히지 않는다). 눈이 쏟아지는 비탈은 비워 둔다
  for (let i = 0; i < 1300; i++) {
    const s = -60 + rand() * (GOAL + 260),
      sign = rand() < 0.5 ? -1 : 1,
      d = sign * (HALF + 8 + Math.pow(rand(), 1.5) * 120);
    if (SLIDES.some((k) => k.side === sign && s > k.a - 90 && s < k.b + 40))
      continue;
    far.push({ s, d, sc: 0.7 + rand() * 0.9 });
  }
  // 드문드문 선 나무와 바위(도약대·산사태 구간 밖). 어디서나 눈밭이 텅 비지 않게
  for (let i = 0; i < 46; i++) {
    const s = 60 + rand() * (GOAL - 200),
      sec = sectionAt(s);
    if (sec || s < 110) continue;
    const d = (rand() * 2 - 1) * (HALF - 6),
      sc = 0.5 + rand() * 0.5;
    near.push({ s, d, sc });
    obstacles.push({
      x: centerX(s) + d,
      z: -s,
      r: 0.5 * sc + 0.1,
      kind: "tree",
      h: 12 * sc,
    });
  }
  for (let i = 0; i < 110; i++) {
    const s = rand() * GOAL,
      sign = rand() < 0.5 ? -1 : 1;
    rocks.push({ s, d: sign * (HALF + 10 + rand() * 80), sc: 1 + rand() * 3 });
  }

  // 250m 조각으로 묶어, 가까운 조각만 정밀한 나무로 그린다
  const m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    sc = new THREE.Vector3(),
    e = new THREE.Euler();
  const CH = 250,
    chunks = [];
  const place = (geo, mat, list, sink, tilt, shadow) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => {
      const x = centerX(o.s) + o.d,
        z = -o.s;
      p.set(x, ground(x, z) - sink * o.sc, z);
      e.set(tilt ? o.rx : 0, o.ry, tilt ? o.rz : 0);
      q.setFromEuler(e);
      sc.set(o.sc, o.sc * (tilt ? 0.8 : 1), o.sc);
      im.setMatrixAt(i, m.compose(p, q, sc));
    });
    im.castShadow = shadow;
    im.frustumCulled = false;
    scene.add(im);
    return im;
  };
  for (const o of [...near, ...far, ...rocks]) {
    o.rx = rand() * 0.6;
    o.ry = rand() * 6.28;
    o.rz = rand() * 0.6;
  }
  const gHi = spruce(1),
    gLo = spruce(0),
    gRock = boulder(3, 2);
  for (let s0 = -100; s0 < GOAL + 300; s0 += CH) {
    const inC = (o) => o.s >= s0 && o.s < s0 + CH;
    const n = near.filter(inC),
      f = far.filter(inC);
    chunks.push({
      s0,
      hi: place(gHi, mats.tree, n, 0.4, false, true),
      lo: place(gLo, mats.tree, n, 0.4, false, false),
      far: place(gLo, mats.tree, f, 0.4, false, true),
      rock: place(gRock, mats.rock, rocks.filter(inC), 0.22, true, true),
    });
  }

  // ── 도약대 표시: 양옆의 주황 기둥과, 달려 들어가는 길의 파란 줄
  {
    const orange = lit(
        new THREE.MeshStandardMaterial({ color: 0xff6a1f, roughness: 0.6 }),
        "std",
      ),
      blue = lit(
        new THREE.MeshStandardMaterial({ color: 0x2a6fe0, roughness: 0.7 }),
        "std",
      );
    const pole = poleGeo(2.6, 0.075),
      dash = new THREE.BoxGeometry(0.3, 0.06, 3.2);
    const poles = [],
      dashes = [];
    for (const J of JUMPS)
      for (const sgn of [-1, 1]) {
        for (const ds of [0, -14, -28])
          for (const dd of [22, 44]) poles.push([J.lip + ds, sgn * dd]);
        for (let ds = -J.L - 60; ds < -1; ds += 8)
          dashes.push([J.lip + ds, sgn * 20]);
      }
    const put = (geo, mat, list, lift, shadow) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([s, d], i) => {
        const x = centerX(s) + d,
          y0 = ground(x, -s);
        p.set(x, y0 + lift, -s);
        e.set(shadow ? 0 : Math.atan(ground(x, -s - 1) - y0), 0, 0);
        q.setFromEuler(e);
        sc.set(1, 1, 1);
        im.setMatrixAt(i, m.compose(p, q, sc));
      });
      im.castShadow = shadow;
      im.frustumCulled = false;
      scene.add(im);
    };
    put(pole, orange, poles, 1.2, true);
    put(dash, blue, dashes, 0.05, false);
    // 활강 구간의 기문: 빨강·파랑이 좌우로 번갈아 서고, 두 깃대 사이를 지나가면 점수를 얻는다
    const red = lit(
        new THREE.MeshStandardMaterial({ color: 0xe5352b, roughness: 0.6 }),
        "std",
      ),
      gpole = poleGeo(3.4, 0.05),
      panel = clothGeo(1.5, 1.0),
      gp = [[], []],
      gf = [[], []];
    for (const R of RUNS) {
      let n = 0;
      for (let s = R.a + 70; s < R.b - 40; s += R.gate, n++) {
        const d =
            (n % 2 ? 1 : -1) * (16 + 14 * Math.abs(Math.sin(n * 1.7 + R.a))),
          c = n % 2;
        gates.push({ s, d, w: R.gw, hit: false });
        for (const sg of [-1, 1]) {
          gp[c].push([s, d + sg * R.gw]);
          gp[c].push([s, d + sg * (R.gw - 1.5)]); // 천은 두 깃대 사이에 매인다
          gf[c].push([s, d + sg * (R.gw - 0.75)]);
        }
      }
    }
    for (const c of [0, 1]) {
      put(gpole, c ? blue : red, gp[c], 1.7, true);
      put(panel, clothMat(c ? 0x2a6fe0 : 0xe5352b), gf[c], 2.75, true);
    }
  }

  const slides = SLIDES.map((k) => makeSlide(scene, k));
  return {
    obstacles,
    gates,
    slides,
    // 보이는 조각만 켠다
    update(s) {
      for (const c of chunks) {
        const d0 = c.s0 - s,
          on = d0 > -CH - 40 && d0 < 1500,
          hi = on && d0 < 240;
        if (c.hi) c.hi.visible = hi;
        if (c.lo) c.lo.visible = on && !hi;
        if (c.far) c.far.visible = on;
        if (c.rock) c.rock.visible = on;
      }
    },
  };
}

// ── 산사태: 속이 찬 눈구름. ① 뭉게뭉게 굴러오는 덩어리(진짜 공 — 겹쳐서 벽을 이룬다) ② 그 뒤를 덮는 눈 더미 ③ 위로 피어오르는 눈안개
function makeSlide(scene, k) {
  // ② 눈 더미: 구간 바닥 격자를 미리 구워 두고, 덮인 곳만 들어 올린다. 앞머리는 덩어리들이 가린다
  const DS = 3,
    ND = 50,
    s0 = k.a - 30,
    s1 = k.b + 40,
    NS = Math.ceil((s1 - s0) / DS),
    pos = [],
    sd = [],
    idx = [];
  for (let j = 0; j <= NS; j++)
    for (let i = 0; i <= ND; i++) {
      const s = s0 + j * DS,
        dd = 125 - (i / ND) * 210, // 눈이 오는 쪽으로 잰 거리: 125(비탈 위) → -85(반대쪽 끝)
        x = centerX(s) + k.side * dd,
        z = -s;
      pos.push(x, ground(x, z), z);
      sd.push(s - k.a, dd);
    }
  for (let j = 0; j < NS; j++)
    for (let i = 0; i < ND; i++) {
      const a = j * (ND + 1) + i,
        b = a + 1,
        c = a + ND + 1,
        d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aSD", new THREE.Float32BufferAttribute(sd, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const uT = { value: -1 };
  const fogU = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
  const mat = new THREE.ShaderMaterial({
    fog: true,
    side: THREE.DoubleSide,
    uniforms: {
      ...fogU(),
      ...U,
      uT,
      uP: {
        value: new THREE.Vector4(SLIDE.VW, SLIDE.RATE, SLIDE.E0, SLIDE.EMIN),
      },
      uLen: { value: new THREE.Vector2(k.b - k.a, SLIDE.LEAD) },
      uSide: { value: k.side },
    },
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      attribute vec2 aSD; uniform float uT; uniform vec4 uP; uniform vec2 uLen; varying float vCover; varying vec3 vW; varying float vBase; varying vec3 vNs; uniform float uSide;
      // 눈더미의 두께(구간 거리, 옆 거리)
      float pile(vec2 q, out float cov){ float tau = uT - (q.x - uLen.y) / uP.x, tail = 1.0 - smoothstep(uLen.x - 90.0, uLen.x - 10.0, q.x), inn = q.y - (max(uP.w, uP.z - uP.y * max(tau, 0.0)) + (1.0 - tail) * 90.0);
        cov = smoothstep(1.0, 9.0, inn) * smoothstep(0.0, 0.7, tau); float ch = sin(q.x * 0.33 - uT * 3.0) * sin(q.y * 0.37 + uT * 2.2) * 0.5 + 0.5, lu = sin(q.x * 0.9 + q.y * 0.6 - uT * 4.0) * sin(q.y * 1.1 - q.x * 0.4 + uT * 3.0) * 0.5 + 0.5;
        return cov * (1.6 + 2.4 * ch + 1.6 * lu * ch) + cov * 3.0 * exp(-inn * inn / 300.0); }
      void main(){
        float tau = uT - (aSD.x - uLen.y) / uP.x;
        float tail = 1.0 - smoothstep(uLen.x - 90.0, uLen.x - 10.0, aSD.x);
        float edge = max(uP.w, uP.z - uP.y * max(tau, 0.0)) + (1.0 - tail) * 90.0;
        float inn = aSD.y - edge;
        float cover = smoothstep(1.0, 9.0, inn) * smoothstep(0.0, 0.7, tau);
        float churn = sin(aSD.x * 0.33 - uT * 3.0) * sin(aSD.y * 0.37 + uT * 2.2) * 0.5 + 0.5;
        float lump = sin(aSD.x * 0.9 + aSD.y * 0.6 - uT * 4.0) * sin(aSD.y * 1.1 - aSD.x * 0.4 + uT * 3.0) * 0.5 + 0.5;
        vec3 p = position; p.y += cover * (1.6 + 2.4 * churn + 1.6 * lump * churn) + cover * 3.0 * exp(-inn * inn / 300.0);
        { float c0, h0 = pile(aSD, c0); vec3 bn = normalize(normal); float hs = pile(aSD + vec2(0.8, 0.0), c0) - h0, hd = pile(aSD + vec2(0.0, 0.8), c0) - h0; vNs = normalize(bn / max(bn.y, 0.2) + vec3(-hd * uSide, 0.0, hs) / 0.8); }
        vCover = cover; vW = p; vBase = position.y;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform float uT; uniform float uSide; varying float vCover; varying vec3 vW; varying float vBase; varying vec3 vNs;
      void main(){
        if (vCover < 0.03) discard;
        vec2 fl = vec2(uT * 2.2 * uSide, uT * 0.9);
        float n2 = fbm(vW.xz * 0.5 + fl * 1.6), n3 = vnoise(vW.xz * 2.2 + fl * 4.0);
        vec3 N = normalize(vNs); // 면마다 끊기지 않게 매끈한 법선을 쓴다
        N = normalize(N * 0.7 + vec3(0.0, 0.5, 0.0) + vec3(n2 - 0.5, 0.0, n3 - 0.5) * 0.6); // 조각난 면이 드러나지 않게 위쪽으로 고른다
        float dif = max(dot(N, uSunDir), 0.0), amb = 0.4 + 0.5 * dot(uHor, vec3(0.33));
        float blocks = smoothstep(0.38, 0.62, n2) * 0.65 + smoothstep(0.5, 0.8, n3) * 0.35;
        vec3 c = mix(vec3(0.62, 0.72, 0.98), vec3(0.95, 0.98, 1.04), 0.25 + 0.75 * blocks) * (amb * 0.85 + dif * 0.6);
        gl_FragColor = vec4(c, 1.0);
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  // ① 눈구름 덩어리: 구간을 따라 세 줄(앞줄은 작고 낮게, 뒷줄은 크고 높게). 자리는 s에 고정이라 타는 사람을 따라다니지 않는다
  const PUFF = [];
  {
    let sd2 = 7 + k.a;
    const rnd = () => (sd2 = (sd2 * 16807) % 2147483647) / 2147483647;
    const row = (n, r0, r1, off, lift) => {
      for (let i = 0; i < n; i++) {
        const r = r0 + rnd() * (r1 - r0);
        PUFF.push({
          s: k.a - 20 + ((i + rnd() * 0.8) / n) * (k.b - k.a + 10),
          r,
          off: off(r) + (rnd() - 0.5) * r * 0.6,
          lift: lift * r * (0.8 + rnd() * 0.4),
          seed: rnd(),
        });
      }
    };
    row(150, 2.4, 4.2, (r) => r * 0.1, 0.5);
    row(120, 4.5, 7.5, (r) => r * 0.9 + 2.5, 0.75);
    row(90, 8, 13, (r) => r * 1.0 + 9, 0.8);
    row(60, 12, 18, (r) => r * 1.0 + 22, 0.85);
  }
  const NP = PUFF.length,
    sg = new THREE.SphereGeometry(1, 30, 20),
    seeds = new Float32Array(NP);
  PUFF.forEach((o, i) => (seeds[i] = o.seed));
  sg.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  const pmat = new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    uniforms: { ...fogU(), ...U, uT },
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      attribute float aSeed; uniform float uT; varying vec3 vN; varying vec3 vW; varying float vAO; varying float vSeed;
      void main(){
        vec3 n = normalize(position); float t = uT * 1.1 + aSeed * 31.0;
        float b = sin(n.x * 3.6 + t) * sin(n.y * 3.9 + aSeed * 9.0) * sin(n.z * 3.3 - t * 0.7);
        float b2 = sin(n.x * 8.0 + aSeed * 5.0 - t * 1.3) * sin(n.y * 7.0 + t) * sin(n.z * 9.0 + t * 0.6);
        vec3 p = n * (1.0 + 0.34 * b + 0.16 * b2);
        mat4 im = modelMatrix * instanceMatrix; vec4 wp = im * vec4(p, 1.0);
        vN = normalize(mat3(im) * n); vW = wp.xyz; vAO = 0.5 + 0.5 * (b * 0.7 + b2 * 0.3); vSeed = aSeed;
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform float uT; varying vec3 vN; varying vec3 vW; varying float vAO; varying float vSeed;
      void main(){
        vec3 q = vW * 0.42 + vSeed * 20.0; float t = uT * 0.6;
        float n1 = fbm(q.xy + vec2(t, -t * 0.5)), n2 = fbm(q.zy + vec2(-t * 0.7, t * 0.3)), n3 = vnoise(q.xz * 2.6 + t);
        vec3 N = normalize(vN + vec3(n1 - 0.5, (n3 - 0.5) * 0.6, n2 - 0.5) * 1.5);
        float wrap = clamp(dot(N, uSunDir) * 0.6 + 0.4, 0.0, 1.0), up = N.y * 0.5 + 0.5;
        float cre = smoothstep(0.25, 0.75, n1 * 0.55 + n2 * 0.45);
        float ao = mix(0.35, 1.0, vAO) * mix(0.55, 1.0, cre);
        float lum = 0.55 + 0.6 * dot(uHor, vec3(0.33));
        vec3 shade = mix(vec3(0.36, 0.44, 0.66), vec3(0.7, 0.77, 0.92), up) * lum;
        vec3 c = shade * ao + vec3(1.0, 0.95, 0.86) * wrap * wrap * 0.66 * ao;
        // 가장자리는 눈안개처럼 풀린다
        float fr = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))), 2.2);
        c = mix(c, vec3(0.8, 0.85, 0.95) * lum, fr * 0.75);
        // 껍데기로 보이지 않게: 윤곽은 옅어지고, 카메라 가까이에서는 눈안개로 풀린다
        float nv = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        gl_FragColor = vec4(c, smoothstep(0.08, 0.62, nv + (n1 - 0.5) * 0.5) * smoothstep(7.0, 26.0, length(cameraPosition - vW)));
        #include <fog_fragment>
      }`,
  });
  const puffs = new THREE.InstancedMesh(sg, pmat, NP);
  puffs.frustumCulled = false;
  puffs.renderOrder = 4;
  puffs.visible = false;
  scene.add(puffs);

  // ③ 눈안개: 크고 흐린 점. 덩어리 위와 앞으로 피어올라 윤곽을 풀어 준다
  const N = 260,
    pp = new Float32Array(N * 3),
    rr = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) rr[i] = Math.random();
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  pg.setAttribute("aR", new THREE.BufferAttribute(rr, 4));
  const pm = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...U, uPx: { value: 600 } },
    vertexShader: `attribute vec4 aR; uniform float uPx; uniform float uTime; varying float vA; varying float vR; varying float vH;
      void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float dist = max(-mv.z, 0.5);
        gl_PointSize = min((9.0 + 12.0 * aR.w) * (0.85 + 0.15 * sin(uTime * 2.0 + aR.x * 40.0)) * uPx / dist, uPx * 1.2);
        vA = smoothstep(3.0, 14.0, dist) * (0.2 + 0.2 * aR.z); vR = aR.x; vH = aR.z; }`,
    fragmentShader: `precision highp float; uniform vec3 uHor; uniform float uTime; varying float vA; varying float vR; varying float vH;
      void main(){ vec2 q = gl_PointCoord - 0.5; float w = sin(q.x * 11.0 + uTime * 2.4 + vR * 30.0) * sin(q.y * 9.0 - uTime * 1.7 + vR * 17.0);
        float r = dot(q, q) * 4.0 * (1.0 + 0.35 * w); float a = (1.0 - smoothstep(0.1, 1.0, r)) * vA;
        if (a < 0.008) discard; float top = clamp(0.55 - q.y * 1.4 + 0.25 * w, 0.0, 1.0);
        vec3 c = mix(vec3(0.5, 0.57, 0.74), vec3(0.98, 0.98, 1.0), top) * (0.55 + 0.55 * dot(uHor, vec3(0.33)));
        gl_FragColor = vec4(c, a); }`,
  });
  const pts = new THREE.Points(pg, pm);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  pts.visible = false;
  scene.add(pts);

  const m4 = new THREE.Matrix4(),
    v = new THREE.Vector3(),
    qq = new THREE.Quaternion(),
    sv = new THREE.Vector3(),
    eu = new THREE.Euler();
  return {
    k,
    T: -1,
    setPx(px) {
      pm.uniforms.uPx.value = px;
    },
    // rs: 타는 사람의 s. 눈안개는 그 둘레에만 세운다
    update(t, rs) {
      uT.value = t;
      const on = t >= 0;
      mesh.visible = pts.visible = puffs.visible = on;
      if (!on) return;
      for (let i = 0; i < NP; i++) {
        const o = PUFF[i],
          edge = slideEdge(k, o.s, t),
          tau = t - (o.s - k.a - SLIDE.LEAD) / SLIDE.VW;
        if (edge > 200 || o.s < rs - 140 || o.s > rs + 520) {
          sv.set(0, 0, 0);
          m4.compose(v.set(0, -1e5, 0), qq, sv);
        } else {
          const grow =
              Math.min(1, tau * 0.9) *
              (0.9 + 0.1 * Math.sin(t * 1.7 + o.seed * 40)),
            dd = edge + o.off,
            x = centerX(o.s) + k.side * dd,
            z = -o.s;
          v.set(x, ground(x, z) + o.lift * grow, z);
          eu.set(
            o.seed * 6,
            o.seed * 11,
            -k.side * (t * (2.2 / o.r) + o.seed * 6),
          ); // 굴러오는 쪽으로 돈다
          qq.setFromEuler(eu);
          sv.set(o.r * grow, o.r * grow * 0.9, o.r * grow * 1.15);
          m4.compose(v, qq, sv);
        }
        puffs.setMatrixAt(i, m4);
      }
      puffs.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < N; i++) {
        const s = rs - 60 + rr[i * 4] * 320,
          edge = slideEdge(k, s, t);
        if (edge > 200 || s < k.a - 20) {
          pp[i * 3 + 1] = -1e5;
          continue;
        }
        const u = rr[i * 4 + 1],
          dd = edge - 4 + u * u * 34,
          x = centerX(s) + k.side * dd,
          z = -s;
        pp[i * 3] = x;
        pp[i * 3 + 1] =
          ground(x, z) +
          3 +
          rr[i * 4 + 2] * (8 + u * 22) +
          Math.sin(t * 1.4 + rr[i * 4 + 3] * 20) * 0.8;
        pp[i * 3 + 2] = z;
      }
      pg.attributes.position.needsUpdate = true;
    },
  };
}
