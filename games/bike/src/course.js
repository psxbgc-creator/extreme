// 끝없는 내리막 산길: 높이 함수 하나(h)를 물리와 화면이 같이 쓴다. 지형·나무·풀·바위를 구간(chunk) 단위로 만들고 재활용한다.
import * as THREE from "three";
import { pushGround, pushPost } from "../../../engine/ragdoll.js";
import { lit, U, rockHook, groundDetail } from "../../../engine/scenery.js";
import { spruce, boulder, cover } from "../../../engine/props.js";
import {
  waterMaterial,
  logGeometry,
  logMaterial,
  signTexture,
  makeSign,
  makeVillage,
} from "../../../engine/extras.js";
import { makeFinish } from "../../../engine/finish.js";

import { hash, vnoise, fbm, sstep, rng, cx, dcx, ddcx } from "./path.js";
import {
  FIRST,
  BANK,
  DEPTH,
  secAt,
  centerY,
  platTop,
  around,
  ensureSections,
  resetSections,
  village,
} from "./sections.js";
export { cx, dcx };

const CELL = 150;
// 점프대 위치(구간마다 하나), 물결 둔덕 구간
export const jumpAt = (k) => (k < 1 ? -1e9 : k * CELL + 50 + hash(k, 7) * 50);
const rollAt = (k) => (k >= 1 && hash(k, 23) > 0.45 ? k * CELL + 108 : -1e9);
function features(s) {
  const k = Math.floor(s / CELL);
  let y = 0;
  const ds = s - jumpAt(k);
  if (ds > -10 && ds <= 0) {
    const t = (ds + 10) / 10;
    y += 1.35 * t * t * (3 - 2 * t);
  } else if (ds > 0 && ds < 2.2) y += 1.35 * (1 - ds / 2.2);
  const dr = s - rollAt(k);
  if (dr > 0 && dr < 36)
    y +=
      0.42 *
      (1 - Math.cos((dr / 9) * Math.PI * 2)) *
      0.5 *
      sstep(0, 4, dr) *
      sstep(36, 32, dr);
  return y;
}

// 땅 높이(발판 제외). 구간 안에서는: 물가를 평평하게 하고(옆 기울기·굴곡을 지움), 물길을 파고, 양 끝에 둑을 세운다
export function ground(x, z) {
  const s = -z,
    c = cx(s),
    d = x - c,
    a = Math.abs(d),
    S = secAt(s);
  let y = centerY(s),
    fm = 0,
    wide = 0;
  if (S) {
    if (S.flat) {
      // 마을: 넓게 평평한 풀밭, 오른쪽에 호수를 2m 판다
      const sb = sstep(S.fa - 14, S.fa, s) * (1 - sstep(S.fb, S.fb + 14, s));
      fm = sb * (1 - sstep(70, 110, a));
      const L = S.lake,
        inS = sstep(L.s0, L.s0 + 16, s) * (1 - sstep(L.s1 - 16, L.s1, s)),
        inD = sstep(L.d0, L.d0 + 9, d) * (1 - sstep(L.d1 - 9, L.d1, d));
      y -= 2.1 * inS * inD * (0.85 + 0.15 * Math.sin(s * 0.05 + d * 0.08));
    } else if (S.wa !== null) {
      const sb = sstep(S.fa - 10, S.fa, s) * (1 - sstep(S.fb, S.fb + 10, s));
      fm = sb * (1 - sstep(40, 62, a));
      y -=
        DEPTH *
        sstep(S.wa, S.wa + 1.3, s) *
        (1 - sstep(S.wb - 1.3, S.wb, s)) *
        (1 - sstep(46, 54, a)); // 물가 턱은 물 안쪽으로 깎는다(둑 위는 끝까지 평평)
      y += 2.6 * sb * sstep(40, 47, a) * (1 - sstep(62, 80, a));
      if (S.type === 1) {
        const ds = s - S.lip;
        if (ds > -8 && ds <= 0.4) {
          const t = Math.min(1, (ds + 8) / 8);
          y += 1.2 * t * t * (1 - sstep(2.6, 5.5, a));
        }
      }
    } else if (S.type === 2)
      wide =
        sstep(S.ra - 14, S.ra - 4, s) * (1 - sstep(S.rb + 2, S.rb + 12, s));
  }
  let lat = -ddcx(s) * 20 * d * (1 - sstep(3, 8, a)); // 굽은 길 바깥쪽이 올라간 둑
  if (s < FIRST - 40) lat += features(s) * (1 - sstep(2.4, 5.5, a)); // 처음 구간의 점프대·둔덕
  lat -= 0.14 * (1 - sstep(1.1 + wide * 4, 2.4 + wide * 5, a)); // 길은 살짝 패여 있음(돌밭에서는 넓게)
  lat += 16 * Math.tanh(d / 80) * Math.sin(s * 0.0037 + 1.3); // 산비탈 기울기
  lat += 150 * (1 - Math.exp((-d * d) / (2 * 260 * 260))); // 멀어질수록 솟는 양쪽 산
  if (a > 1.4)
    lat +=
      (fbm(x * 0.11, z * 0.11, 3) - 0.5) *
      1.3 *
      sstep(1.6 + wide * 5, 7 + wide * 5, a);
  if (a > 4)
    lat +=
      (fbm(x * 0.022 + 40, z * 0.022, 3) - 0.5) *
      15 *
      sstep(4 + wide * 5, 45, a);
  if (a > 60) {
    const r = fbm(x * 0.0042 + 9, z * 0.0042, 4);
    lat += (1 - Math.abs(2 * r - 1)) * 120 * sstep(60, 420, a);
  }
  return y + lat * (1 - fm);
}
// 바퀴가 닿는 높이: 통나무·징검돌 위면 그 윗면
export function height(x, z) {
  const g = ground(x, z),
    S = secAt(-z);
  if (!S || !(S.logs.length || S.stones.length)) return g;
  const p = platTop(S, x, z);
  return p > g ? p : g;
}
// 그 자리에 심으면 안 되는가(물, 돌밭 길)
const blocked = (s, a, pad) => {
  const S = secAt(s);
  if (!S) return false;
  if (S.flat)
    return (
      pad >= 0 &&
      ((s > S.a + 20 && a < 15 + pad) ||
        (s > S.lake.s0 - 30 && s < S.lake.s1 + 25 && a < 88))
    );
  if (S.wa !== null)
    return (
      (s > S.wa - 3 - pad && s < S.wb + 3 + pad && a < 58) ||
      (pad >= 0 && S.type === 1 && s > S.wa && s < S.wb + 75 && a < 17) ||
      (pad >= 0 && S.type === 3 && s > S.wa - 30 && s < S.wb + 42 && a < 15)
    );
  return S.type === 2 && s > S.ra - 8 && s < S.rb + 8 && a < 8.5 + pad;
};

// ---- 구간
export const L = 64,
  NS = 64,
  NU = 72,
  NCH = 15;
const dOf = (u) => Math.sign(u) * (Math.abs(u) * 7 + Math.abs(u) ** 3 * 650);
const C = (hex) => new THREE.Color(hex);
const PAL = {
  grass: C("#6c8a36"),
  grass2: C("#93a046"),
  dry: C("#b29b52"),
  dirt: C("#7b5937"),
  dirt2: C("#553b26"),
  rock: C("#7b7773"),
  snow: C("#eef1f6"),
  floor: C("#465428"),
  bed: C("#474b45"),
  sand: C("#b8a47c"),
  gravel: C("#8e897f"),
};

const abs2 = (x, z) => x * x + z * z;
export class Course {
  constructor(scene, opt = {}) {
    this.scene = scene;
    this.chunks = new Map();
    this.pool = [];
    this.low = !!opt.low;
    this.nTree = opt.low ? 190 : 270;
    this.nRock = 64;
    this.nCov = opt.low
      ? { clump: 1300, tall: 260, flower: 220, bush: 34 }
      : { clump: 2300, tall: 480, flower: 400, bush: 56 };
    // 땅: 꼭짓점 색 + 조각 셰이더에서 잔무늬
    this.terrMat = lit(
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      "terrain",
      (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec3 wp = vFogV + cameraPosition;
        float dn = vnoise(wp.xz * 2.7) * 0.55 + vnoise(wp.xz * 11.0) * 0.45;
        float far = smoothstep(90.0, 20.0, length(vFogV));
        diffuseColor.rgb *= mix(1.0, 0.66 + 0.68 * dn, far);
        diffuseColor.rgb *= 0.90 + 0.2 * vnoise(wp.xz * 0.09);
        diffuseColor.rgb *= mix(vec3(0.78, 0.92, 0.66), vec3(1.20, 1.08, 0.74), smoothstep(0.25, 0.75, vnoise(wp.xz * 0.055 + 3.0)));`,
        );
        groundDetail({ scale: 0.6, s0: 0.72, s1: 0.5, rock: [0.18, 0.165, 0.15], rock2: [0.36, 0.33, 0.29], far: 160, tuft: 0.9 })(sh);
      },
    );
    const sway = (amp, pw) => (sh) => {
      sh.vertexShader =
        "uniform float uTime;\n" +
        sh.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29;
        float bend = pow(max(position.y, 0.0) * ${pw}, 2.0) * ${amp};
        transformed.x += (sin(uTime * 1.7 + ph) + 0.5 * sin(uTime * 3.1 + ph * 1.7)) * bend;
        transformed.z += cos(uTime * 1.3 + ph) * bend * 0.6;
        #endif`,
        );
    };
    const ts = sway("0.10", "0.1");
    // 나무: 뒷면도 같은 법선으로 밝히고, 가지 판에서 잔가지·바늘잎을 잘라내며(가장자리는 MSAA로 부드럽게), 나무껍질 결과 역광 비침을 더한다.
    // 라이더를 가리는 나무는 점점이 비쳐 사라진다. near=false 재질은 주인공 가까이(uNear)의 나무를 접어 숨기고, 그 자리는 정밀판(this.near)이 그린다.
    const treeHook = (collapse) => (sh) => {
      ts(sh);
      sh.vertexShader =
        "attribute vec2 aBr; varying vec2 vBr; uniform vec4 uNear;\n" +
        sh.vertexShader
          .replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n vBr = aBr;",
          )
          .replace(
            "#include <project_vertex>",
            "#include <project_vertex>\n" +
              (collapse
                ? "#ifdef USE_INSTANCING\n if (distance(instanceMatrix[3].xz, uNear.xy) < uNear.z) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);\n#endif"
                : ""),
          );
      sh.fragmentShader = "varying vec2 vBr;\n" + sh.fragmentShader;
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <normal_fragment_begin>",
          "#include <normal_fragment_begin>\n normal = normalize(vNormal);",
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        float nearD = length(vFogV);
        float cut = (1.0 - smoothstep(0.55, 1.0, length((gl_FragCoord.xy - uFocus.xy) / uFocus.w))) * step(nearD, uFocus.z - 0.8);
        cut = max(cut * 0.94, 1.0 - smoothstep(1.2, 3.2, nearD));
        vec3 twp = vFogV + cameraPosition;
        float fade = smoothstep(75.0, 30.0, nearD), cov = 1.0;
        if (vBr.y > 0.001) {            // 가지 판 → 앞으로 비스듬히 뻗은 잔가지 띠들. 띠마다 길이가 다르고 가장자리는 바늘잎으로 잘게 갈라진다
          float m = vBr.x * 5.6 - vBr.y * 1.7, id = floor(m), dt = abs(fract(m) - 0.5);
          float vend = 0.72 + 0.28 * hash21(vec2(id, 3.0));
          float ndl = abs(fract(vBr.y * 15.0 + id * 0.41 + dt * 1.5) - 0.5) * 2.0;                      // 바늘잎 톱니
          float hw = (0.25 + 0.16 * ndl * smoothstep(40.0, 12.0, nearD) + 0.05) * (1.0 - smoothstep(vend - 0.3, vend, vBr.y));
          hw = max(hw, 0.5 * (1.0 - smoothstep(0.06, 0.2, vBr.y)));                                     // 능선 쪽은 이어져 있다
          float aa = fwidth(m) * 0.9 + 1e-4;
          cov = mix(1.0, 1.0 - smoothstep(hw - aa, hw + aa, dt), fade);
          float edge = clamp(dt / max(hw, 0.05), 0.0, 1.0);
          diffuseColor.rgb *= mix(1.0, (0.62 + 0.62 * edge) * (0.80 + 0.40 * hash21(vec2(id, 7.0))), fade);     // 띠 가운데(잔가지)는 어둡고 바늘 끝은 밝다
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.28, 1.3, 0.85), fade * smoothstep(0.55, 1.0, vBr.y / vend) * 0.5);
        } else if (vBr.y < -0.0005) {   // 커튼: 길이가 제각각인 처진 가닥
          float vd = -vBr.y, m = vBr.x * 10.0, id = floor(m), s = abs(fract(m) - 0.5) * 2.0;
          float len = 0.30 + 0.70 * hash21(vec2(id, 11.0));
          float wd = (1.0 - vd / len) * 0.80 + (abs(fract(vd * 9.0 + id * 0.37) - 0.5) - 0.25) * 0.5;
          float aa = fwidth(s) + 1e-4;
          cov = (1.0 - smoothstep(wd - aa, wd + aa, s)) * step(vd, len);
          diffuseColor.rgb *= (0.70 + 0.5 * hash21(vec2(id, 5.0))) * (1.0 - 0.35 * vd);
        }
        cov *= clamp(1.0 - cut + (hash21(floor(gl_FragCoord.xy)) - 0.5) * 0.24 * step(0.001, cut), 0.0, 1.0);   // 라이더를 가리면 옅어진다
        if (cov < 0.06) discard;
        diffuseColor.a = cov;
        if (vBr.x < -0.5) {             // 나무껍질: 세로로 갈라진 결
          float bk = vnoise(vec2((twp.x + twp.z) * 15.0, twp.y * 2.0)) * 0.65 + vnoise(vec2((twp.x - twp.z) * 37.0, twp.y * 6.0)) * 0.35;
          diffuseColor.rgb *= 0.45 + 1.0 * bk; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.24, 0.12), smoothstep(0.62, 0.8, vnoise(twp.xy * 3.0 + twp.z)) * 0.4);
        } else {
          float needle = vnoise(twp.xz * 7.0 + twp.y * 5.0) * 0.6 + vnoise(twp.xy * 19.0 + twp.z * 13.0) * 0.4;
          diffuseColor.rgb *= mix(1.0, 0.62 + 0.76 * needle, smoothstep(70.0, 12.0, nearD));
        }`,
        )
        .replace(
          "#include <opaque_fragment>",
          `float thru = pow(max(dot(normalize(vFogV), uSunDir), 0.0), 3.0);
        outgoingLight += diffuseColor.rgb * (uGlow * thru * 0.9 + uHor * 0.10);
        #include <opaque_fragment>`,
        );
    };
    const mkTree = (key, collapse) =>
      lit(
        new THREE.MeshLambertMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          alphaToCoverage: true,
        }),
        key,
        treeHook(collapse),
      );
    this.treeMat = mkTree("tree", true);
    this.treeNearMat = mkTree("treeNear", false);
    const gs = sway("0.16", "1.0");
    // 풀·꽃·덤불: 뒷면도 같은 법선, 꽃잎·덤불만 인스턴스 색, 풀빛은 자리마다 얼룩지게(무성한 곳 / 마른 곳)
    this.coverMat = lit(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
      "cover",
      (sh) => {
        gs(sh);
        sh.vertexShader =
          "attribute float aK; varying float vK;\n" +
          sh.vertexShader.replace(
            "#include <color_vertex>",
            "vK = aK; vColor = color;\n#ifdef USE_INSTANCING_COLOR\n vColor *= mix(vec3(1.0), instanceColor.rgb, aK);\n#endif",
          );
        sh.fragmentShader =
          "varying float vK;\n" +
          sh.fragmentShader
            .replace(
              "#include <normal_fragment_begin>",
              "#include <normal_fragment_begin>\n normal = normalize(vNormal);",
            )
            .replace(
              "#include <color_fragment>",
              `#include <color_fragment>
        vec3 gwp = vFogV + cameraPosition; float pn = vnoise(gwp.xz * 0.055 + 3.0), pn2 = vnoise(gwp.xz * 0.37 + 7.0);
        diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.62, 0.86, 0.50), vec3(1.30, 1.12, 0.66), smoothstep(0.25, 0.75, pn)) * (0.78 + 0.44 * pn2), 1.0 - vK * 0.8);`,
            );
      },
    );
    // 바위: 얼룩, 윗면의 이끼, 바닥 쪽 그늘
    this.rockMat = lit(
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      "rock",
      rockHook({ scale: 2.2, moss: 0.85, far: 70, bump: 0.5 }),
    );
    this.gTreeHi = spruce(1);
    this.gTreeLo = spruce(0);
    // 정밀판 나무: 주인공 둘레 NEAR_R 안의 나무만 매 프레임 골라 그린다
    this.nearR = opt.low ? 34 : 44;
    this.near = new THREE.InstancedMesh(spruce(2), this.treeNearMat, 200);
    this.near.frustumCulled = false;
    this.near.receiveShadow = true;
    this.near.count = 0;
    scene.add(this.near);
    this.gCov = cover();
    this.gRock = boulder(3, opt.low ? 2 : 3);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._e = new THREE.Euler();
    this._c = new THREE.Color();
    this.cur = -1;
    // 구간 소품: 물, 돌밭 바위·징검돌, 통나무, 표지판. 보이는 구간이 바뀔 때만 다시 놓는다
    this.gRock.computeBoundingBox();
    this.secKey = "";
    this.waterMat = waterMaterial();
    this.waters = [];
    this.sRocks = new THREE.InstancedMesh(this.gRock, this.rockMat, 220);
    this.sLogs = new THREE.InstancedMesh(logGeometry(), logMaterial(), 40);
    for (const m of [this.sRocks, this.sLogs]) {
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.count = 0;
      scene.add(m);
    }
    this.signs = [];
    this.vil = makeVillage();
    this.vil.group.visible = false;
    scene.add(this.vil.group);
    this.lake = null;
    this.fin = makeFinish({ width: 9, height: 5.2, flags: 18, flagScale: 0.9 });
    this.fin.group.visible = false;
    scene.add(this.fin.group);
  }
  _new() {
    const g = new THREE.BufferGeometry(),
      n = (NS + 1) * (NU + 1);
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(n * 3), 3),
    );
    g.setAttribute(
      "normal",
      new THREE.BufferAttribute(new Float32Array(n * 3), 3),
    );
    g.setAttribute(
      "color",
      new THREE.BufferAttribute(new Float32Array(n * 3), 3),
    );
    const idx = new Uint16Array(NS * NU * 6);
    let k = 0;
    for (let i = 0; i < NS; i++)
      for (let j = 0; j < NU; j++) {
        const a = i * (NU + 1) + j,
          b = a + 1,
          c = a + NU + 1,
          d = c + 1;
        idx[k++] = a;
        idx[k++] = b;
        idx[k++] = c;
        idx[k++] = b;
        idx[k++] = d;
        idx[k++] = c;
      }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const terr = new THREE.Mesh(g, this.terrMat);
    terr.receiveShadow = true;
    terr.frustumCulled = false;
    const mk = (geo, mat, cnt, cast, recv) => {
      const m = new THREE.InstancedMesh(geo, mat, cnt);
      m.frustumCulled = false;
      m.castShadow = cast;
      m.receiveShadow = recv;
      return m;
    };
    const ch = {
      terr,
      hi: mk(this.gTreeHi, this.treeMat, this.nTree, true, true),
      lo: mk(this.gTreeLo, this.treeMat, this.nTree, false, false),
      cov: {
        clump: mk(this.gCov.clump, this.coverMat, this.nCov.clump, false, true),
        tall: mk(this.gCov.tall, this.coverMat, this.nCov.tall, false, true),
        flower: mk(
          this.gCov.flower,
          this.coverMat,
          this.nCov.flower,
          false,
          true,
        ),
        bush: mk(this.gCov.bush, this.coverMat, this.nCov.bush, true, true),
      },
      rock: mk(this.gRock, this.rockMat, this.nRock, true, true),
      col: [],
      tm: [],
      i: -1,
    };
    this.scene.add(
      ch.terr,
      ch.hi,
      ch.lo,
      ch.rock,
      ch.cov.clump,
      ch.cov.tall,
      ch.cov.flower,
      ch.cov.bush,
    );
    return ch;
  }
  _build(ch, ci) {
    ch.i = ci;
    const s0 = ci * L,
      g = ch.terr.geometry,
      P = g.attributes.position.array,
      N = g.attributes.normal.array,
      Cc = g.attributes.color.array;
    const W = NU + 1,
      hs = this._hs || (this._hs = new Float32Array((NS + 3) * W)),
      xs = this._xs || (this._xs = new Float32Array((NS + 3) * W));
    for (let i = -1; i <= NS + 1; i++) {
      const s = s0 + i * (L / NS),
        c = cx(s);
      for (let j = 0; j < W; j++) {
        const x = c + dOf((j / NU) * 2 - 1),
          o = (i + 1) * W + j;
        xs[o] = x;
        hs[o] = ground(x, -s);
      }
    }
    const col = this._c;
    let v = 0;
    for (let i = 0; i <= NS; i++) {
      const s = s0 + i * (L / NS);
      for (let j = 0; j < W; j++, v += 3) {
        const o = (i + 1) * W + j,
          x = xs[o],
          y = hs[o],
          z = -s,
          d = dOf((j / NU) * 2 - 1),
          a = Math.abs(d);
        P[v] = x;
        P[v + 1] = y;
        P[v + 2] = z;
        const jl = Math.max(0, j - 1),
          jr = Math.min(NU, j + 1);
        const dydx =
          (hs[(i + 1) * W + jr] - hs[(i + 1) * W + jl]) /
          (xs[(i + 1) * W + jr] - xs[(i + 1) * W + jl]);
        const dyds =
          (hs[(i + 2) * W + j] - hs[i * W + j]) / ((2 * L) / NS) -
          dydx * dcx(s);
        let nx = -dydx,
          ny = 1,
          nz = dyds;
        const nl = 1 / Math.hypot(nx, ny, nz);
        nx *= nl;
        ny *= nl;
        nz *= nl;
        N[v] = nx;
        N[v + 1] = ny;
        N[v + 2] = nz;
        // 색: 풀 → 마른 풀 → 숲 바닥, 길은 흙, 가파르면 바위, 멀고 높으면 눈
        const n1 = fbm(x * 0.05, z * 0.05, 3),
          n2 = vnoise(x * 0.6, z * 0.6);
        col
          .copy(PAL.grass)
          .lerp(PAL.grass2, sstep(0.35, 0.65, n1))
          .lerp(
            PAL.dry,
            sstep(0.55, 0.8, fbm(x * 0.017 + 5, z * 0.017, 2)) * 0.8,
          );
        col.lerp(
          PAL.floor,
          sstep(0.5, 0.38, fbm(x * 0.01, z * 0.01, 3)) * sstep(6, 20, a) * 0.6,
        );
        col.lerp(PAL.rock, sstep(0.8, 0.62, ny));
        const rel = y - centerY(s);
        col.lerp(
          PAL.snow,
          sstep(105, 150, rel + n1 * 40) * sstep(0.5, 0.75, ny + 0.2),
        );
        const tw = 1.25 + 0.8 * n2 + 0.5 * vnoise(x * 0.13, z * 0.13);
        const dirt = 1 - sstep(tw * 0.75, tw * 1.25, a);
        if (dirt > 0)
          col
            .lerp(n2 > 0.5 ? PAL.dirt : PAL.dirt2, dirt * 0.95)
            .lerp(PAL.dirt, dirt * 0.5 * n1);
        const S = secAt(s);
        if (S && S.flat) {
          const L = S.lake,
            ld = x - cx(s),
            inS =
              sstep(L.s0 - 4, L.s0 + 10, s) *
              (1 - sstep(L.s1 - 10, L.s1 + 4, s)),
            sh =
              sstep(L.d0 - 5, L.d0 + 4, ld) *
              (1 - sstep(L.d1 - 4, L.d1 + 5, ld)) *
              inS;
          col.lerp(PAL.sand, sh * 0.8);
          col.lerp(
            PAL.bed,
            sstep(L.d0 + 3, L.d0 + 9, ld) *
              (1 - sstep(L.d1 - 9, L.d1 - 3, ld)) *
              inS,
          );
        }
        if (S && S.wa !== null) {
          const la = 1 - sstep(47, 57, a);
          col.lerp(
            PAL.sand,
            sstep(S.wa - 6, S.wa - 2, s) *
              (1 - sstep(S.wb + 2, S.wb + 6, s)) *
              la *
              0.8,
          );
          col.lerp(
            PAL.bed,
            sstep(S.wa - 0.6, S.wa + 0.8, s) *
              (1 - sstep(S.wb - 0.8, S.wb + 0.6, s)) *
              la *
              0.95,
          );
        } else if (S && S.type === 2)
          col.lerp(
            PAL.gravel,
            sstep(S.ra - 14, S.ra - 4, s) *
              (1 - sstep(S.rb + 2, S.rb + 12, s)) *
              (1 - sstep(6.5, 10, a)) *
              (0.6 + 0.3 * n2),
          );
        Cc[v] = col.r;
        Cc[v + 1] = col.g;
        Cc[v + 2] = col.b;
      }
    }
    g.attributes.position.needsUpdate =
      g.attributes.normal.needsUpdate =
      g.attributes.color.needsUpdate =
        true;

    // 나무: 숲 덩어리와 빈터가 생기게 잡음으로 거른다. 길에서 4.5m 안에는 심지 않음
    const r = rng(ci * 7919 + 13),
      m = this._m,
      q = this._q,
      p = this._p,
      sc = this._s,
      e = this._e;
    ch.col.length = 0;
    ch.tm.length = 0;
    let nt = 0;
    for (let t = 0; t < this.nTree * 2.2 && nt < this.nTree; t++) {
      const s = s0 + r() * L,
        u = r(),
        side = r() < 0.5 ? -1 : 1,
        d = side * (4.6 + u * u * 330),
        x = cx(s) + d,
        z = -s;
      const dens = fbm(x * 0.012 + 3, z * 0.012, 3);
      const SG = secAt(s + 14); // 표지판 앞(달려오는 쪽)과 둘레는 비워, 가지가 판을 뚫거나 가리지 않게
      if (SG && d > 0 && d < 9.5 && s > SG.a - 13 && s < SG.a + 9) continue;
      if (dens < 0.4 + (Math.abs(d) < 12 ? 0.06 : 0)) continue;
      const k = s - jumpAt(Math.floor(s / CELL));
      if ((k > -12 && k < 30 && Math.abs(d) < 8) || blocked(s, Math.abs(d), 1))
        continue;
      const y = ground(x, z),
        scl = 0.75 + r() * 0.95;
      p.set(x, y - 0.3, z);
      e.set((r() - 0.5) * 0.08, r() * 6.28, (r() - 0.5) * 0.08);
      q.setFromEuler(e);
      sc.set(scl * (0.85 + r() * 0.3), scl, scl * (0.85 + r() * 0.3));
      m.compose(p, q, sc);
      ch.hi.setMatrixAt(nt, m);
      ch.lo.setMatrixAt(nt, m);
      const near = Math.abs(d) < 75;
      const tint = 0.72 + r() * 0.5;
      col.setRGB(tint * (0.9 + r() * 0.25), tint, tint * (0.8 + r() * 0.2));
      ch.hi.setColorAt(nt, col);
      ch.lo.setColorAt(nt, col);
      if (near) {
        for (let k = 0; k < 16; k++) ch.tm.push(m.elements[k]);
        ch.tm.push(col.r, col.g, col.b);
      }
      if (Math.abs(d) < 16) ch.col.push(x, z, 0.3 * scl);
      nt++;
    }
    ch.hi.count = ch.lo.count = nt;
    ch.hi.instanceMatrix.needsUpdate = ch.lo.instanceMatrix.needsUpdate = true;
    if (ch.hi.instanceColor) ch.hi.instanceColor.needsUpdate = true;
    if (ch.lo.instanceColor) ch.lo.instanceColor.needsUpdate = true;
    // 바위
    let nr = 0;
    for (let t = 0; t < this.nRock; t++) {
      const s = s0 + r() * L,
        u = r(),
        d = (r() < 0.5 ? -1 : 1) * (1.5 + u * u * 90),
        x = cx(s) + d,
        z = -s,
        pt = r(),
        big =
          pt < 0.1
            ? 1.5 + r() * 2.2
            : pt < 0.4
              ? 0.35 + r() * 0.7
              : 0.07 + r() * 0.16;
      const k = s - jumpAt(Math.floor(s / CELL));
      if (
        (k > -12 && k < 30 && Math.abs(d) < 7) ||
        (big > 0.3 && Math.abs(d) < 3.4 + big * 0.9) ||
        blocked(s, Math.abs(d), 0)
      )
        continue;
      p.set(x, ground(x, z) - big * 0.22, z);
      e.set((r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 0.7);
      q.setFromEuler(e);
      sc.set(big, big * (0.7 + r() * 0.5), big * (0.8 + r() * 0.4));
      m.compose(p, q, sc);
      ch.rock.setMatrixAt(nr++, m);
      if (Math.abs(d) < 14 && big > 0.6) ch.col.push(x, z, big * 0.75);
    }
    ch.rock.count = nr;
    ch.rock.instanceMatrix.needsUpdate = true;
    // 땅 덮개: 고르게 뿌리지 않고 잡음으로 무리를 짓게 한다(무성한 풀밭, 이삭 풀 군락, 색이 같은 꽃 무리, 덤불 띠)
    const put = (mesh, cap, tries, fn) => {
      let n = 0;
      for (let t = 0; t < tries && n < cap; t++) {
        const s = s0 + r() * L,
          u = r(),
          sd = r() < 0.5 ? -1 : 1;
        if (fn(s, u, sd)) {
          m.compose(p, q, sc);
          mesh.setMatrixAt(n, m);
          mesh.setColorAt(n, col);
          n++;
        }
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    const CV = ch.cov,
      K = this.nCov;
    col.setRGB(1, 1, 1);
    put(CV.clump, K.clump, K.clump * 1.9, (s, u, sd) => {
      const x = cx(s) + sd * (1.35 + u * u * 46),
        z = -s;
      if (
        blocked(s, 1.35 + u * u * 46, -2.5) ||
        r() > fbm(x * 0.075 + 11, z * 0.075, 2) * 2.3 - 0.5
      )
        return false;
      const big = vnoise(x * 0.16, z * 0.16),
        hg = (0.16 + r() * 0.34) * (0.5 + 1.1 * big),
        w = 0.7 + r() * 1.1;
      p.set(x, ground(x, z) - 0.03, z);
      e.set((r() - 0.5) * 0.3, r() * 6.28, (r() - 0.5) * 0.3);
      q.setFromEuler(e);
      sc.set(w, hg, w);
      return true;
    });
    put(CV.tall, K.tall, K.tall * 3.2, (s, u, sd) => {
      const x = cx(s) + sd * (2.3 + u * 58),
        z = -s;
      if (
        blocked(s, 2.3 + u * 58, -2.5) ||
        fbm(x * 0.05 + 31, z * 0.05, 2) < 0.5 + r() * 0.06
      )
        return false;
      const hg = 0.6 + r() * 0.65,
        w = 0.8 + r() * 0.6;
      p.set(x, ground(x, z) - 0.03, z);
      e.set(0, r() * 6.28, 0);
      q.setFromEuler(e);
      sc.set(w, hg, w);
      return true;
    });
    put(CV.flower, K.flower, K.flower * 3.4, (s, u, sd) => {
      const x = cx(s) + sd * (1.9 + u * 48),
        z = -s;
      if (
        blocked(s, 1.9 + u * 48, -2.5) ||
        fbm(x * 0.085 + 57, z * 0.085, 2) < 0.52 + r() * 0.05
      )
        return false;
      const k = vnoise(x * 0.028 + 9, z * 0.028) + (r() - 0.5) * 0.12,
        hg = 0.6 + r() * 0.6; // 꽃 색은 자리마다 무리 지어
      if (k < 0.36) col.setRGB(1.9, 1.9, 1.8);
      else if (k < 0.5) col.setRGB(2.0, 1.45, 0.25);
      else if (k < 0.66) col.setRGB(1.25, 0.65, 2.0);
      else col.setRGB(2.0, 0.75, 1.1);
      p.set(x, ground(x, z) - 0.02, z);
      e.set(0, r() * 6.28, 0);
      q.setFromEuler(e);
      sc.set(hg * 1.1, hg, hg * 1.1);
      return true;
    });
    put(CV.bush, K.bush, K.bush * 3, (s, u, sd) => {
      const x = cx(s) + sd * (4.2 + u * u * 150),
        z = -s;
      if (
        blocked(s, 4.2 + u * u * 150, 0) ||
        fbm(x * 0.03 + 77, z * 0.03, 2) < 0.47
      )
        return false;
      const w = 0.6 + r() * 1.1,
        t = r();
      if (t < 0.12) col.setRGB(1.15, 0.62, 0.36);
      else if (t < 0.26) col.setRGB(1.1, 0.98, 0.45);
      else col.setRGB(0.6 + r() * 0.35, 0.8 + r() * 0.3, 0.5 + r() * 0.2);
      p.set(x, ground(x, z) - 0.06, z);
      e.set(0, r() * 6.28, 0);
      q.setFromEuler(e);
      sc.set(
        w * (0.8 + r() * 0.5),
        w * (0.7 + r() * 0.5),
        w * (0.8 + r() * 0.5),
      );
      return true;
    });
  }
  // s: 주인공이 내려온 거리. budget: 이번 프레임에 새로 만들 구간 수
  // 새 판: 구간 배치를 새 씨앗으로 다시 짜고, 구간이 걸친 땅만 다시 만든다(처음 600m는 그대로)
  reset(seed) {
    resetSections(seed);
    const first = Math.floor((FIRST - 60) / L);
    for (const [i, ch] of this.chunks)
      if (i >= first) {
        this.chunks.delete(i);
        this.pool.push(ch);
        ch.terr.visible =
          ch.hi.visible =
          ch.lo.visible =
          ch.rock.visible =
            false;
        for (const k in ch.cov) ch.cov[k].visible = false;
      }
    this.secKey = "x";
  }
  _syncSections(s) {
    ensureSections(s + 2400);
    const list = around(s - 90, s + 990),
      key = list.map((S) => S.n).join(",");
    if (key === this.secKey) return;
    this.secKey = key;
    const m = this._m,
      q = this._q,
      p = this._p,
      sc = this._s,
      e = this._e,
      bb = this.gRock.boundingBox;
    let nr = 0,
      nl = 0,
      nw = 0,
      ns = 0;
    for (const S of list) {
      for (const k of S.rocks) {
        p.set(k.x, ground(k.x, k.z) - k.r * 0.2, k.z);
        e.set(0, k.s * 1.7, 0);
        q.setFromEuler(e);
        sc.set(k.r * 1.15, k.r * 1.05, k.r * 1.15);
        m.compose(p, q, sc);
        this.sRocks.setMatrixAt(nr++, m);
      }
      for (const k of S.stones) {
        e.set(0, Math.atan2(k.ux, k.uz), 0);
        q.setFromEuler(e);
        const sy = 1.25;
        sc.set((k.hw * 1.12) / bb.max.x, sy, (k.hl * 1.12) / bb.max.z);
        p.set(k.x, S.top + 0.08 - bb.max.y * sy, k.z);
        m.compose(p, q, sc);
        this.sRocks.setMatrixAt(nr++, m);
      }
      for (const k of S.logs) {
        const dx = k.x2 - k.x1,
          dz = k.z2 - k.z1,
          len = Math.hypot(dx, dz);
        e.set(0, Math.atan2(dx, dz), 0);
        q.setFromEuler(e);
        sc.set(k.hw1, k.rad * 0.9, len);
        p.set((k.x1 + k.x2) / 2, S.top - k.rad * 0.9, (k.z1 + k.z2) / 2);
        m.compose(p, q, sc);
        this.sLogs.setMatrixAt(nl++, m);
      }
      if (S.flat) this._placeVillage(S);
      if (S.wa !== null) {
        // 물: 길을 따라 휘는 띠
        let w = this.waters[nw];
        if (!w) {
          w = this.waters[nw] = new THREE.Mesh(
            new THREE.BufferGeometry(),
            this.waterMat,
          );
          w.frustumCulled = false;
          this.scene.add(w);
        }
        nw++;
        const P = [],
          E = [],
          I = [],
          rows = [];
        for (let u = S.wa - 0.25; u < S.wb + 0.25; u += 1.5) rows.push(u);
        rows.push(S.wb + 0.25);
        rows.forEach((u, i) => {
          const c = cx(u),
            ed = Math.max(
              0,
              1 - Math.min(u - S.wa + 0.25, S.wb + 0.25 - u) / 1.3,
            );
          P.push(c - 51, S.waterY, -u, c + 51, S.waterY, -u);
          E.push(ed, ed);
          if (i) {
            const k = i * 2;
            I.push(k - 2, k - 1, k, k - 1, k + 1, k);
          }
        });
        w.geometry.dispose();
        w.geometry = new THREE.BufferGeometry();
        w.geometry.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(P, 3),
        );
        w.geometry.setAttribute(
          "aEdge",
          new THREE.Float32BufferAttribute(E, 1),
        );
        w.geometry.setIndex(I);
        w.visible = true;
      }
      // 표지판: 구간 들머리 오른쪽에, 달려오는 쪽을 보게
      let g = this.signs[ns];
      if (!g) {
        g = this.signs[ns] = makeSign();
        this.scene.add(g);
      }
      ns++;
      const ss = S.a + 3,
        sx = cx(ss) + 3.5;
      g.position.set(sx, ground(sx, -ss) - 0.15, -ss);
      g.rotation.y = -Math.atan(dcx(ss)) + 0.22;
      g.userData.board.material.map = signTexture(S.type, S.tier);
      g.userData.board.material.needsUpdate = true;
      g.visible = true;
    }
    this.sRocks.count = nr;
    this.sRocks.instanceMatrix.needsUpdate = true;
    this.sLogs.count = nl;
    this.sLogs.instanceMatrix.needsUpdate = true;
    if (!list.some((S) => S.flat)) {
      this.vil.group.visible = false;
      this.fin.group.visible = false;
      if (this.lake) this.lake.visible = false;
    }
    for (let i = nw; i < this.waters.length; i++)
      this.waters[i].visible = false;
    for (let i = ns; i < this.signs.length; i++) this.signs[i].visible = false;
  }
  // 마을 놓기: 결승 문, 길가 등불, 왼쪽 오두막, 오른쪽 호수
  _placeVillage(S) {
    const V = this.vil,
      at = (o, s, d, face = 0) => {
        const x = cx(s) + d;
        o.position.set(x, ground(x, -s), -s);
        o.rotation.y = -Math.atan(dcx(s)) + face;
        o.visible = true;
      };
    V.gate.visible = false;
    const F = this.fin;
    F.group.visible = true;
    // 도착: 길 위의 결승 문과 바닥 체크 줄, 길 양쪽에 늘어선 깃발, 문 뒤에는 반원으로 둘러선 깃발
    at(F.arch, S.gate, 0);
    at(F.line, S.gate, 0);
    F.line.position.y += 0.06;
    F.line.rotation.set(-Math.PI / 2, 0, Math.atan(dcx(S.gate)));
    F.flags.forEach((f, i) => {
      if (i < 12) {
        const sg = i % 2 ? 1 : -1,
          s = S.gate - 142 + (i >> 1) * 26 + (sg > 0 ? 13 : 0);
        at(f, s, sg * 6.4, 0.35 * sg);
      } else {
        const an = ((i - 12) / 5) * Math.PI - Math.PI / 2;
        at(f, S.gate + 16 + Math.cos(an) * 9, Math.sin(an) * 12, 0.3);
      }
    });
    V.lamps.forEach((l, i) => at(l, S.gate - 150 + i * 15, i % 2 ? 3.7 : -3.7));
    V.cabins.forEach((c) => {
      c.visible = false;
    });
    V.chim = [];
    if (!this.lake) {
      this.lake = new THREE.Mesh(new THREE.BufferGeometry(), this.waterMat);
      this.lake.frustumCulled = false;
      this.scene.add(this.lake);
    }
    const L = S.lake,
      P = [],
      E = [],
      I = [],
      cols = 9;
    let r = 0;
    for (let u = L.s0 + 2; u <= L.s1 - 2; u += 3, r++)
      for (let j = 0; j < cols; j++) {
        const d = L.d0 + 3 + ((L.d1 - L.d0 - 6) * j) / (cols - 1);
        P.push(cx(u) + d, S.waterY, -u);
        E.push(j === 0 ? 0.55 : 0);
        if (r && j) {
          const k = r * cols + j;
          I.push(k - cols - 1, k - cols, k - 1, k - cols, k, k - 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("aEdge", new THREE.Float32BufferAttribute(E, 1));
    g.setIndex(I);
    this.lake.geometry.dispose();
    this.lake.geometry = g;
    this.lake.visible = true;
    V.group.visible = true;
  }
  // 밤이 될수록 등불·창문이 밝아진다(0~1)
  setNight(n) {
    const k = 0.25 + 3.4 * n;
    this.vil.glow.color.setRGB(1.0 * k, 0.62 * k, 0.28 * k);
    this.vil.haloM.uniforms.uK.value = n;
  }
  update(s, budget = 1, px = 0, pz = 0) {
    this._syncSections(s);
    const i0 = Math.floor((s - 48) / L),
      i1 = i0 + NCH - 1;
    for (const [i, ch] of this.chunks)
      if (i < i0 || i > i1) {
        this.chunks.delete(i);
        this.pool.push(ch);
        ch.terr.visible =
          ch.hi.visible =
          ch.lo.visible =
          ch.rock.visible =
            false;
        for (const k in ch.cov) ch.cov[k].visible = false;
      }
    for (let i = i0; i <= i1 && budget > 0; i++)
      if (!this.chunks.has(i)) {
        const ch = this.pool.pop() || this._new();
        this._build(ch, i);
        this.chunks.set(i, ch);
        ch.terr.visible = ch.rock.visible = true;
        budget--;
      }
    const here = Math.floor(s / L);
    for (const [i, ch] of this.chunks) {
      const near = i - here;
      ch.hi.visible = near <= 1;
      ch.lo.visible = near > 1;
      const g = near <= (this.low ? 2 : 4);
      ch.cov.clump.visible = ch.cov.tall.visible = ch.cov.flower.visible = g;
      ch.cov.bush.visible = near <= 8;
    }
    this.cur = here;
    // 가까운 나무를 정밀판으로
    const R = this.nearR,
      R2 = R * R,
      nm = this.near,
      m = this._m,
      c = this._c;
    let n = 0;
    for (let i = here - 1; i <= here + 1; i++) {
      const ch = this.chunks.get(i);
      if (!ch) continue;
      const t = ch.tm;
      for (let k = 0; k < t.length && n < 200; k += 19) {
        const dx = t[k + 12] - px,
          dz = t[k + 14] - pz;
        if (dx * dx + dz * dz >= R2) continue;
        m.fromArray(t, k);
        nm.setMatrixAt(n, m);
        c.setRGB(t[k + 16], t[k + 17], t[k + 18]);
        nm.setColorAt(n, c);
        n++;
      }
    }
    nm.count = n;
    nm.instanceMatrix.needsUpdate = true;
    if (nm.instanceColor) nm.instanceColor.needsUpdate = true;
    U.uNear.value.set(px, pz, R, 0);
  }
  // 부딪힌 장애물이 있으면 true
  // 넘어진 몸이 부딪힐 나무·바위들(줄기·돌은 선 원기둥으로 본다)
  collide(p, r, n) {
    let hit = pushGround(p, r, height, n);
    for (let i = this.cur - 1; i <= this.cur + 1; i++) {
      const ch = this.chunks.get(i);
      if (!ch) continue;
      const c = ch.col;
      for (let k = 0; k < c.length; k += 3) {
        const dx = c[k] - p.x,
          dz = c[k + 1] - p.z,
          R = c[k + 2],
          rr = R + r;
        if (dx * dx + dz * dz > rr * rr) continue;
        if (pushPost(p, r, c[k], c[k + 1], R, ground(c[k], c[k + 1]) + (R > 0.55 ? R * 1.1 : 9), n)) hit = true;
      }
    }
    const S = secAt(-p.z);
    if (S) for (const k of S.rocks) if (abs2(k.x - p.x, k.z - p.z) < (k.r + r) ** 2 && pushPost(p, r, k.x, k.z, k.r * 0.86, ground(k.x, k.z) + k.r * 0.75, n)) hit = true;
    return hit;
  }
  hit(x, z, rad) {
    for (let i = this.cur - 1; i <= this.cur + 1; i++) {
      const ch = this.chunks.get(i);
      if (!ch) continue;
      const c = ch.col;
      for (let k = 0; k < c.length; k += 3) {
        const dx = c[k] - x,
          dz = c[k + 1] - z,
          rr = c[k + 2] + rad;
        if (dx * dx + dz * dz < rr * rr) return true;
      }
    }
    const S = secAt(-z);
    if (S)
      for (const k of S.rocks) {
        const dx = k.x - x,
          dz = k.z - z,
          rr = k.r * 0.86 + rad;
        if (dx * dx + dz * dz < rr * rr) return true;
      }
    return false;
  }
}
