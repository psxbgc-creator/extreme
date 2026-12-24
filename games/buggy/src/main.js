// 진흙 질주 — 오프로드 버기로 진흙 늪, 바위 밭, 절벽 능선, 둔덕을 지나 결승 문까지.
// 네 바퀴가 저마다 땅을 밟는다: 바위는 타 넘고, 한쪽이 너무 들리면 뒤집힌다.
import "../../../engine/i18n.js"; // 화면 글자를 고른 언어로(맨 먼저)
import * as THREE from "three";
import { Scenery, U } from "../../../engine/scenery.js";
import { makeFinish } from "../../../engine/finish.js";
import { makeRain } from "../../../engine/weather.js";
import {
  START,
  GOAL,
  HALF,
  SECTIONS,
  centerX,
  ground,
  ground0,
  mudAt,
  puddleAt,
  deepAt,
  GAP,
  WET,
  WETT,
  sectionAt,
  buildCourse,
} from "./course.js";
import { pushGround, pushPost } from "../../../engine/ragdoll.js";
import { makeBuggy, WHEELS, WR, MOUNT_Y, REST } from "./buggy.js";

const $ = (id) => document.getElementById(id);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const Q = new URLSearchParams(location.search);
const GR = 13, // 중력
  KS = 25, // 스프링(바퀴 하나, 차 무게 1 기준)
  KD = 3.4, // 완충
  BUMP = 0.34, // 이보다 더 눌리면 차체에 닿는다
  IP = 1.3, // 앞뒤로 도는 관성
  IR = 0.62, // 좌우로 도는 관성
  HCG = 0.52, // 무게중심 높이(옆으로 쏠리는 힘이 차를 넘기는 팔 길이)
  WB = 2.24, // 축 사이 거리
  REST_Y = WR + REST - MOUNT_Y - GR / (4 * KS); // 가만히 서 있을 때 땅에서 무게중심까지

// ───────── 화면
const renderer = new THREE.WebGLRenderer({
  canvas: $("c"),
  antialias: false,
  powerPreference: "high-performance",
});
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 4000);
let pixelRatio = Math.min(devicePixelRatio || 1, 2);
const kit = new Scenery(renderer, scene, camera, {
  range: 60,
  trip: [
    [0, "day"],
    [0.5, "day"],
    [0.85, "golden"],
    [1, "golden"],
  ],
});
kit.set("day", 0);
U.uSnowK.value = 0;
const mobile = matchMedia("(pointer:coarse)").matches;

const course = buildCourse(scene);
const finish = makeFinish({ width: 26, height: 8, flags: 12 });
{
  const x = centerX(GOAL),
    z = -GOAL;
  finish.arch.position.set(x, ground0(x, z), z);
  finish.line.position.set(x, ground0(x, z) + 0.1, z);
  finish.flags.forEach((f, i) => {
    const s = GOAL - 120 + (i >> 1) * 28,
      fx = centerX(s) + (i % 2 ? 15 : -15);
    f.position.set(fx, ground0(fx, -s), -s);
  });
  scene.add(finish.group);
}
const buggy = makeBuggy();
scene.add(buggy.root);
buggy.root.rotation.order = "YXZ";

// ───────── 튀는 것들: 부드러운 뭉치(흙먼지·진흙 물보라)와 덩어리(흙·진흙 알갱이)
const PL = mobile ? 520 : 900,
  plP = new Float32Array(PL * 3),
  plV = new Float32Array(PL * 3),
  plA = new Float32Array(PL * 3), // 남은 수명, 처음 크기, 끝 크기
  plC = new Float32Array(PL * 4), // 색, 짙기
  plR = new Float32Array(PL),
  plW = new Float32Array(PL), // 무게(떨어지는 빠르기)
  plG = new THREE.BufferGeometry();
for (let i = 0; i < PL; i++) plP[i * 3 + 1] = -1e5;
plG.setAttribute(
  "position",
  new THREE.BufferAttribute(plP, 3).setUsage(THREE.DynamicDrawUsage),
);
plG.setAttribute(
  "aA",
  new THREE.BufferAttribute(plA, 3).setUsage(THREE.DynamicDrawUsage),
);
plG.setAttribute(
  "aC",
  new THREE.BufferAttribute(plC, 4).setUsage(THREE.DynamicDrawUsage),
);
const plM = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { ...U, uPx: { value: 600 } },
  vertexShader: `attribute vec3 aA; attribute vec4 aC; uniform float uPx; varying float vA; varying float vS; varying vec3 vC;
    void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = max(-mv.z, 0.5), t = 1.0 - aA.x;
      gl_PointSize = min(mix(aA.y, aA.z, 1.0 - (1.0 - t) * (1.0 - t)) * uPx / d, uPx * 0.7);
      vA = aA.x > 0.0 ? smoothstep(0.0, 0.06, t) * aA.x * aC.a * smoothstep(0.5, 1.8, d) : 0.0; vS = fract(aA.y * 37.0 + aA.z * 11.0); vC = aC.rgb; }`,
  fragmentShader: `precision highp float; uniform vec3 uHor; uniform vec3 uSunDir; varying float vA; varying float vS; varying vec3 vC;
    void main(){ vec2 q = gl_PointCoord - 0.5; float w = sin(q.x * 13.0 + vS * 40.0) * sin(q.y * 11.0 + vS * 23.0);
      float r = dot(q, q) * 4.0 * (1.0 + 0.35 * w); float a = exp(-r * 3.2) * (1.0 - smoothstep(0.7, 1.0, r)) * vA; if (a < 0.004) discard;
      float top = clamp(0.6 - q.y * 1.3 + 0.2 * w, 0.0, 1.0), lum = 0.45 + 0.75 * dot(uHor, vec3(0.33)) * (0.55 + 0.6 * clamp(uSunDir.y, 0.0, 1.0));
      gl_FragColor = vec4(vC * mix(0.62, 1.25, top) * lum * 1.5, a); }`,
});
{
  const pts = new THREE.Points(plG, plM);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  scene.add(pts);
}
let plHead = 0;
const DUST = [0.76, 0.63, 0.47, 0.32],
  MUD = [0.07, 0.045, 0.025, 0.85],
  WATER = [0.5, 0.49, 0.46, 0.2], // 빗물 물보라
  WDROP = [0.4, 0.36, 0.3], // 흙탕물 방울
  MUDW = [0.21, 0.148, 0.085, 0.9]; // 흙탕물
function plume(n, col, x, y, z, vx, vy, vz, spread, s0, s1, life = 1, wgt = 1) {
  for (let i = 0; i < n; i++) {
    const k = plHead++ % PL;
    plP[k * 3] = x + (Math.random() - 0.5) * 0.4;
    plP[k * 3 + 1] = y + 0.05 + Math.random() * 0.2;
    plP[k * 3 + 2] = z + (Math.random() - 0.5) * 0.4;
    plV[k * 3] = vx + (Math.random() - 0.5) * spread;
    plV[k * 3 + 1] = vy * (0.5 + Math.random() * 0.9);
    plV[k * 3 + 2] = vz + (Math.random() - 0.5) * spread;
    plA[k * 3] = 1;
    plA[k * 3 + 1] = s0 * (0.7 + Math.random() * 0.6);
    plA[k * 3 + 2] = s1 * (0.7 + Math.random() * 0.6);
    const sh = (0.85 + Math.random() * 0.3) * (WX.on ? 0.62 : 1); // 비 오는 날은 빛이 어둡다
    plC[k * 4] = col[0] * sh;
    plC[k * 4 + 1] = col[1] * sh;
    plC[k * 4 + 2] = col[2] * sh;
    plC[k * 4 + 3] = col[3];
    plR[k] = (0.75 + Math.random() * 0.5) / life;
    plW[k] = wgt;
  }
}
// 덩어리: 포물선으로 날아가 떨어진다. 날아가는 방향으로 길게 늘어진 방울(끝이 가늘고 꼬리가 끊긴다)로 그린다
const CL = mobile ? 300 : 520,
  clP = new Float32Array(CL * 3),
  clV = new Float32Array(CL * 3),
  clL = new Float32Array(CL * 2), // 남은 수명, 크기
  clC = new Float32Array(CL * 3),
  clG = new THREE.InstancedBufferGeometry();
for (let i = 0; i < CL; i++) clP[i * 3 + 1] = -1e5;
clG.setAttribute(
  "position",
  new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
);
clG.setIndex([0, 1, 2, 0, 2, 3]);
clG.setAttribute(
  "iP",
  new THREE.InstancedBufferAttribute(clP, 3).setUsage(THREE.DynamicDrawUsage),
);
clG.setAttribute(
  "iV",
  new THREE.InstancedBufferAttribute(clV, 3).setUsage(THREE.DynamicDrawUsage),
);
clG.setAttribute(
  "aL",
  new THREE.InstancedBufferAttribute(clL, 2).setUsage(THREE.DynamicDrawUsage),
);
clG.setAttribute(
  "aC",
  new THREE.InstancedBufferAttribute(clC, 3).setUsage(THREE.DynamicDrawUsage),
);
clG.instanceCount = CL;
const clM = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { ...U, uPx: { value: 600 } },
  vertexShader: `attribute vec3 iP; attribute vec3 iV; attribute vec2 aL; attribute vec3 aC; varying float vA; varying vec3 vC; varying vec2 vUv; varying float vSeed;
    void main(){ vec4 mv = viewMatrix * vec4(iP, 1.0); vec3 vv = (viewMatrix * vec4(iV, 0.0)).xyz; float sp = length(vv.xy);
      vec2 dir = sp > 0.01 ? vv.xy / sp : vec2(0.0, -1.0); float w = aL.y * 0.42, len = w * (1.3 + min(sp * 0.22, 6.0));
      mv.xy += dir * position.x * len + vec2(-dir.y, dir.x) * position.y * w; gl_Position = projectionMatrix * mv;
      vUv = position.xy; vSeed = fract(aL.y * 913.7); vA = aL.x > 0.0 ? smoothstep(0.0, 0.15, aL.x) : 0.0; vC = aC; if (aL.x <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
  fragmentShader: `precision highp float; uniform vec3 uHor; varying float vA; varying vec3 vC; varying vec2 vUv; varying float vSeed;
    void main(){ float x = vUv.x, y = vUv.y;
      float w = mix(0.16, 1.0, smoothstep(-1.0, 0.4, x)), hx = max(x - 0.4, 0.0) / 0.6; w *= sqrt(max(1.0 - hx * hx, 0.0));
      w *= 0.78 + 0.26 * sin(x * 8.0 + vSeed * 40.0) + 0.1 * sin(x * 23.0 + vSeed * 90.0);
      float a = (1.0 - smoothstep(w * 0.6, w, abs(y + 0.12 * sin(x * 5.0 + vSeed * 20.0)))) * smoothstep(-1.0, -0.85, x);
      // 꼬리는 군데군데 끊겨 작은 방울이 된다
      a *= mix(1.0, smoothstep(0.25, 0.4, fract(x * (1.6 + vSeed * 2.0) + vSeed * 7.0)), smoothstep(0.15, -0.5, x) * step(0.35, vSeed));
      a *= vA; if (a < 0.02) discard;
      float lum = 0.5 + 0.8 * dot(uHor, vec3(0.33)), wet = smoothstep(0.35, 0.75, y / max(w, 0.05)) * 0.35;
      gl_FragColor = vec4(vC * lum * (0.85 + 0.3 * y) + vec3(wet * 0.5), a); }`,
});
{
  const pts = new THREE.Mesh(clG, clM);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  scene.add(pts);
}
let clHead = 0;
function clods(n, col, x, y, z, vx, vy, vz, spread, size = 0.08) {
  for (let i = 0; i < n; i++) {
    const k = clHead++ % CL;
    clP[k * 3] = x + (Math.random() - 0.5) * 0.3;
    clP[k * 3 + 1] = y + Math.random() * 0.15;
    clP[k * 3 + 2] = z + (Math.random() - 0.5) * 0.3;
    clV[k * 3] = vx + (Math.random() - 0.5) * spread;
    clV[k * 3 + 1] = vy * (0.4 + Math.random() * 0.9);
    clV[k * 3 + 2] = vz + (Math.random() - 0.5) * spread;
    clL[k * 2] = 1;
    clL[k * 2 + 1] = size * (0.3 + Math.pow(Math.random(), 3) * 1.6);
    const sh = 0.8 + Math.random() * 0.4;
    clC[k * 3] = col[0] * sh;
    clC[k * 3 + 1] = col[1] * sh;
    clC[k * 3 + 2] = col[2] * sh;
  }
}
function fxStep(dt) {
  const dr = Math.exp(-2.2 * dt);
  for (let k = 0; k < PL; k++) {
    if (plA[k * 3] <= 0) continue;
    plA[k * 3] -= dt * plR[k];
    plV[k * 3] *= dr;
    plV[k * 3 + 1] = plV[k * 3 + 1] * dr - 2.2 * plW[k] * dt;
    plV[k * 3 + 2] *= dr;
    plP[k * 3] += (plV[k * 3] + 0.8) * dt;
    plP[k * 3 + 1] += plV[k * 3 + 1] * dt;
    plP[k * 3 + 2] += plV[k * 3 + 2] * dt;
    if (plA[k * 3] <= 0) plP[k * 3 + 1] = -1e5;
  }
  plG.attributes.position.needsUpdate = true;
  plG.attributes.aA.needsUpdate = true;
  plG.attributes.aC.needsUpdate = true;
  for (let k = 0; k < CL; k++) {
    if (clL[k * 2] <= 0) continue;
    clL[k * 2] -= dt * 0.9;
    clV[k * 3 + 1] -= 16 * dt;
    clP[k * 3] += clV[k * 3] * dt;
    clP[k * 3 + 1] += clV[k * 3 + 1] * dt;
    clP[k * 3 + 2] += clV[k * 3 + 2] * dt;
    if (
      clL[k * 2] <= 0 ||
      clP[k * 3 + 1] < ground0(clP[k * 3], clP[k * 3 + 2]) - 0.05
    ) {
      clL[k * 2] = 0;
      clP[k * 3 + 1] = -1e5;
    }
  }
  clG.attributes.iP.needsUpdate = true;
  clG.attributes.iV.needsUpdate = true;
  clG.attributes.aL.needsUpdate = true;
  clG.attributes.aC.needsUpdate = true;
}

// ───────── 바큇자국: 뒷바퀴 둘이 남기는 띠
const TR = 150;
const tracks = [0, 1].map(() => {
  const pos = new Float32Array(TR * 2 * 3),
    al = new Float32Array(TR * 2),
    idx = [];
  for (let i = 0; i < TR - 1; i++)
    idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage),
  );
  g.setAttribute(
    "aAl",
    new THREE.BufferAttribute(al, 1).setUsage(THREE.DynamicDrawUsage),
  );
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
    side: THREE.DoubleSide,
    vertexShader: `attribute float aAl; varying float vA; void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vA = aAl * (1.0 - smoothstep(50.0, 110.0, -mv.z)); }`,
    fragmentShader: `precision highp float; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(0.1, 0.07, 0.045, vA); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  return { pos, al, g, last: new THREE.Vector3(1e9, 0, 0) };
});
function trackPush(t, x, y, z, rx, rz, a) {
  if (Math.hypot(x - t.last.x, z - t.last.z) < 0.55) return;
  t.last.set(x, y, z);
  t.pos.copyWithin(6, 0, (TR - 1) * 6);
  t.al.copyWithin(2, 0, (TR - 1) * 2);
  t.pos.set(
    [
      x - rx * 0.15,
      y + 0.05,
      z - rz * 0.15,
      x + rx * 0.15,
      y + 0.05,
      z + rz * 0.15,
    ],
    0,
  );
  t.al[0] = t.al[1] = a;
  t.g.attributes.position.needsUpdate = true;
  t.g.attributes.aAl.needsUpdate = true;
}

// ───────── 화면에 튀는 진흙
const splatBox = $("splat");
// 유리에 맺혔다 흘러내리는 빗방울
function rainDrop() {
  const e = document.createElement("i"),
    sz = 5 + Math.random() * Math.random() * 16;
  e.style.cssText = `width:${sz}px;height:${sz * (1.1 + Math.random() * 0.5)}px;left:${Math.random() * 100}%;top:${Math.random() * 92}%;animation-duration:${1.2 + Math.random() * 1.8}s;--dy:${10 + Math.random() * 70}px`;
  e.addEventListener("animationend", () => e.remove());
  splatBox.appendChild(e);
}
// 한 번 튄 자국: 가운데 덩어리 + 사방으로 뻗친 길쭉한 방울 + 멀리 튄 잔 점 + 아래로 흘러내리는 줄기.
// 덩어리들은 흐림·문턱 필터(#goo)로 한 몸처럼 엉기고, 가장자리는 울퉁불퉁해진다.
const SVGNS = "http://www.w3.org/2000/svg";
let splatN = 0;
function splat(big, kind) {
  // 한 화면에 동시에 뜨는 수를 묶어 둔다(자국은 무겁다)
  if (
    kind === "drop"
      ? splatBox.querySelectorAll("i").length >= 8
      : splatBox.querySelectorAll("svg").length >= 4
  )
    return;
  if (kind === "drop") return rainDrop();
  const R = Math.random,
    sz = (big ? 150 : 70) + R() * (big ? 150 : 90),
    side = R() < 0.5,
    id = "sg" + (splatN++ % 40),
    svg = document.createElementNS(SVGNS, "svg");
  svg.setAttribute("viewBox", "-60 -60 120 150");
  svg.style.cssText = `width:${sz}px;height:${sz * 1.25}px;left:${side ? -4 + R() * 30 : 66 + R() * 30}%;top:${6 + R() * 62}%;animation-duration:${2.6 + R() * 1.6}s`;
  const stops =
    kind === "water"
      ? `<stop offset="0" stop-color="#8b7a5e" stop-opacity=".5"/><stop offset=".6" stop-color="#7a6a50" stop-opacity=".42"/><stop offset="1" stop-color="#e9eef0" stop-opacity=".5"/>`
      : `<stop offset="0" stop-color="#4a3118" stop-opacity=".9"/><stop offset=".55" stop-color="#40290f" stop-opacity=".84"/><stop offset="1" stop-color="#7a5a34" stop-opacity=".6"/>`;
  let h = `<defs><radialGradient id="${id}" cx="42%" cy="38%" r="75%">${stops}</radialGradient></defs><g filter="url(#goo)" fill="url(#${id})">`;
  const r0 = 6 + R() * 7,
    dir = R() * 6.28; // 튀어 온 방향(그쪽 반대로 더 길게 뻗친다)
  h += `<ellipse rx="${r0 * (1 + R() * 0.5)}" ry="${r0}" transform="rotate(${R() * 180})"/>`;
  const n = 11 + Math.floor(R() * 9);
  for (let i = 0; i < n; i++) {
    const a = dir + (R() - 0.5) * (i < n * 0.6 ? 2.4 : 6.28),
      d = r0 * 0.7 + R() * R() * 34,
      len = 2.5 + R() * 9,
      w = 1.8 + R() * 3;
    h += `<ellipse cx="${Math.cos(a) * d}" cy="${Math.sin(a) * d}" rx="${len}" ry="${w}" transform="rotate(${(a * 180) / Math.PI} ${Math.cos(a) * d} ${Math.sin(a) * d})"/>`;
    if (R() < 0.6) {
      const d2 = d + len + 2 + R() * 14;
      h += `<circle cx="${Math.cos(a) * d2}" cy="${Math.sin(a) * d2}" r="${0.8 + R() * 1.8}"/>`;
    }
  }
  // 흘러내리는 줄기
  const drips = 1 + (R() < 0.5 ? 1 : 0) + (big ? 1 : 0);
  for (let i = 0; i < drips; i++) {
    const x = (R() - 0.5) * r0 * 1.4,
      w = 3.2 + R() * 2.2,
      len = 22 + R() * 55;
    h += `<g class="dr" style="animation-delay:${R() * 0.5}s;animation-duration:${1.6 + R() * 1.6}s"><rect x="${x - w / 2}" y="0" width="${w}" height="${len}" rx="${w / 2}"/><circle cx="${x}" cy="${len}" r="${w * 0.85}"/></g>`;
  }
  svg.innerHTML = h + "</g>";
  svg.addEventListener("animationend", (e) => {
    if (e.target === svg) svg.remove();
  });
  splatBox.appendChild(svg);
}

// ───────── 소리: 엔진(톱니파 둘) + 잡음(자갈·진흙)
const snd = { on: localStorage.getItem("mud-rush-snd") !== "0", ctx: null };
function sndInit() {
  if (snd.ctx || !snd.on) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext,
      c = (snd.ctx = new AC());
    snd.master = c.createGain();
    snd.master.gain.value = 0.7;
    snd.master.connect(c.destination);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 700;
    snd.eg = c.createGain();
    snd.eg.gain.value = 0;
    lp.connect(snd.eg);
    snd.eg.connect(snd.master);
    snd.lp = lp;
    snd.osc = [1, 1.51].map((m) => {
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = 50 * m;
      o.connect(lp);
      o.start();
      return { o, m };
    });
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const mk = (type, f, q) => {
      const s = c.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      const fl = c.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const g = c.createGain();
      g.gain.value = 0;
      s.connect(fl);
      fl.connect(g);
      g.connect(snd.master);
      s.start();
      return { g };
    };
    snd.gravel = mk("bandpass", 1100, 0.7);
    snd.mud = mk("lowpass", 420, 1.2);
    snd.rain = mk("highpass", 2600, 0.3);
  } catch (e) {
    snd.ctx = null;
  }
}
function sndSet(node, v) {
  if (snd.ctx && node)
    node.g.gain.setTargetAtTime(snd.on ? v : 0, snd.ctx.currentTime, 0.08);
}
function thump(f = 70, g = 0.5) {
  if (!snd.ctx || !snd.on) return;
  const c = snd.ctx,
    o = c.createOscillator(),
    a = c.createGain();
  o.frequency.setValueAtTime(f, c.currentTime);
  o.frequency.exponentialRampToValueAtTime(f * 0.4, c.currentTime + 0.25);
  a.gain.setValueAtTime(g, c.currentTime);
  a.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.3);
  o.connect(a);
  a.connect(snd.master);
  o.start();
  o.stop(c.currentTime + 0.32);
}

// ───────── 상태
const WX = { on: false }; // 비 오는 날
const G = {
  mode: "title",
  t: 0,
  comp: [0.13, 0.13, 0.13, 0.13],
  cprev: [0.13, 0.13, 0.13, 0.13],
  hit: [1, 1, 1, 1],
};
const input = { steer: 0, keys: {}, brake: false, boost: false };
const cam = { yaw: 0, init: false, shake: 0, floor: -1e9 };
function reset(s0) {
  const s = s0 || +Q.get("s") || START,
    x = centerX(s),
    yaw = Math.atan2(centerX(s + 6) - x, 6);
  Object.assign(G, {
    x,
    z: -s,
    y: ground(x, -s) + REST_Y,
    yaw,
    pitch: 0,
    roll: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    wp: 0,
    wr: 0,
    wy: 0,
    steer: 0,
    air: false,
    airT: 0,
    n: 4,
    load: 1,
    mud: 0,
    lat: 0,
    bob: 0,
    nitro: 1,
    boosting: false,
    time: 0,
    score: 0,
    jumps: 0,
    bestAir: 0,
    maxV: 0,
    endT: 0,
    cause: "",
    flip: 0,
    sec: null,
    flipT: 0,
    boostPts: 0,
    boostT: -9,
    airBoost: false,
    gapWarn: false,
    pud: 0,
    flickT: 0,
    flickDir: 0,
    steerDir: 0,
    saving: false,
    saved: false,
    tipMax: 0,
    muddy: 0,
  });
  buggy.fell.reset();
  G.comp.fill(0.13);
  G.cprev.fill(0.13);
  for (const t of tracks) {
    t.al.fill(0);
    t.last.set(1e9, 0, 0);
    t.g.attributes.aAl.needsUpdate = true;
  }
  cam.init = false;
  cam.floor = -1e9;
  splatBox.textContent = "";
  document.body.classList.remove("over", "fin");
}
function toast(text, cls = "") {
  const e = $("toast");
  e.textContent = text;
  e.className = "hud " + cls;
  void e.offsetWidth;
  e.className = "hud show " + cls;
}
const _cv = new THREE.Vector3(),
  _cw = new THREE.Vector3();
const crashHit = (p, r, n) => {
  let hit = pushGround(p, r, ground, n);
  for (const o of course.obstacles) if (Math.abs(o.z - p.z) < 4 && pushPost(p, r, o.x, o.z, o.r, ground(o.x, o.z) + o.r * 1.75, n)) hit = true;
  return hit;
};
function over(cause, fin) {
  if (G.mode !== "run") return;
  G.mode = fin ? "finish" : "over";
  G.cause = cause;
  G.endT = 0;
  if (!fin) {
    // 이제부터 차는 굳은 물체로 구른다: 돌던 힘과 달리던 힘을 그대로 이어받는다
    _cv.set(1, 0, 0).applyQuaternion(buggy.root.quaternion).multiplyScalar(G.wp || 0);
    _cw.set(0, 0, 1).applyQuaternion(buggy.root.quaternion).multiplyScalar(G.wr || 0);
    buggy.fell.start(new THREE.Vector3(G.vx, G.vy, G.vz), _cw.add(_cv));
    G.lastBump = -1;
    thump(55, 0.8);
    cam.shake = 0.7;
    const m = G.mud > 0.4;
    plume(
      40,
      m ? MUDW : WX.on ? WATER : DUST,
      G.x,
      G.y,
      G.z,
      G.vx * 0.3,
      3.5,
      G.vz * 0.3,
      9,
      0.8,
      3.6,
      1.4,
    );
    clods(
      60,
      m ? MUD : [0.4, 0.31, 0.2],
      G.x,
      G.y,
      G.z,
      G.vx * 0.4,
      7,
      G.vz * 0.4,
      9,
      0.1,
    );
  }
}
function showPanel() {
  const fin = G.mode === "finish",
    dist = Math.max(0, -G.z - START);
  const total = Math.round(
    G.score + dist + (fin ? Math.max(0, 260 - G.time) * 30 : 0),
  );
  let best =
    +localStorage.getItem("mud-rush-best" + (WX.on ? "-rain" : "")) || 0;
  const isNew = total > best;
  if (isNew) {
    best = total;
    try {
      localStorage.setItem("mud-rush-best" + (WX.on ? "-rain" : ""), best);
    } catch (e) {}
  }
  $("oT").textContent = (fin ? "완주!" : G.cause) + (WX.on ? " · 비" : "");
  $("oSc").textContent = total.toLocaleString();
  $("oD").textContent = (dist / 1000).toFixed(2) + " km";
  $("oTm").textContent =
    Math.floor(G.time / 60) +
    ":" +
    String(Math.floor(G.time % 60)).padStart(2, "0");
  $("oV").textContent = Math.round(G.maxV * 3.6) + " km/h";
  $("oBs").textContent = Math.round(G.boostPts).toLocaleString() + "점";
  $("oTr").textContent = G.jumps + "번 · 최장 " + G.bestAir.toFixed(1) + "초";
  $("oN").style.display = isNew ? "" : "none";
  $("oB").textContent = "최고 기록 " + best.toLocaleString();
  document.body.classList.add("over");
  document.body.classList.toggle("fin", fin);
}
function start() {
  sndInit();
  if (snd.ctx && snd.ctx.state === "suspended") snd.ctx.resume();
  reset();
  G.mode = "run";
  document.body.classList.add("run");
}

// ───────── 차의 움직임
const eu = new THREE.Euler(0, 0, 0, "YXZ"),
  qc = new THREE.Quaternion(),
  rv = new THREE.Vector3(),
  wpos = WHEELS.map(() => new THREE.Vector3());
function drive(h, steerIn, brake, boost, engine) {
  const fx = Math.sin(G.yaw),
    fz = -Math.cos(G.yaw),
    rx = Math.cos(G.yaw),
    rz = Math.sin(G.yaw);
  eu.set(G.pitch, -G.yaw, G.roll);
  qc.setFromEuler(eu);
  let F = 0,
    tp = 0,
    tr = 0,
    n = 0,
    nf = 0,
    mud = 0,
    pudS = 0,
    jam = 0;
  for (let i = 0; i < 4; i++) {
    rv.set(WHEELS[i][0], MOUNT_Y, WHEELS[i][1]).applyQuaternion(qc);
    const wx = G.x + rv.x,
      wz = G.z + rv.z,
      hg = ground(wx, wz),
      c = hg + WR + REST - (G.y + rv.y);
    wpos[i].set(wx, hg, wz);
    let f = 0;
    if (c > 0) {
      const cd = clamp((c - G.cprev[i]) / h, -12, 12);
      f = KS * c + KD * cd;
      if (c > BUMP) f += 150 * (c - BUMP) + 5 * Math.max(0, cd);
      f = clamp(f, 0, 70);
      n++;
      if (i < 2) {
        nf++;
        jam = Math.max(jam, c);
      }
      mud += mudAt(wx, wz);
      if (WX.on) pudS += puddleAt(wx, wz);
    }
    G.hit[i] = c > 0 ? 1 : 0;
    G.cprev[i] = c;
    G.comp[i] = c;
    F += f;
    tp += f * (rv.x * fx + rv.z * fz);
    tr += f * (rv.x * rx + rv.z * rz);
  }
  // 차 바닥이 땅에 닿으면 받친다
  const belly = ground(G.x, G.z) - (G.y - 0.34);
  if (belly > 0) {
    F += clamp(180 * belly - 8 * G.vy, 0, 80);
    n = Math.max(n, 1);
  }
  mud = n ? mud / Math.max(1, n) : 0;
  G.n = n;
  G.load = F / GR;
  G.mud += (mud - G.mud) * Math.min(1, h * 10);
  G.pud += ((n ? pudS / Math.max(1, n) : 0) - G.pud) * Math.min(1, h * 10);

  // 수평 움직임: 앞으로(엔진·제동·비탈)와 옆으로(타이어가 붙드는 힘)
  let vf = G.vx * fx + G.vz * fz,
    vr = G.vx * rx + G.vz * rz,
    aLat = 0,
    aFwd = 0;
  if (n > 0) {
    // 비 오는 날: 젖은 흙은 덜 붙고, 웅덩이에서는 더 미끄럽고, 진흙은 더 질다
    const wet = WX.on ? 1 : 0,
      grip =
        1 -
        0.55 * G.mud -
        wet * ((0.2 + 0.24 * G.pud) * (1 - G.mud) + 0.1 * G.mud),
      aMax = grip * GR * clamp(G.load, 0.25, 1.5) * (n / 4 + 0.25);
    const deep = deepAt(-G.z) * G.mud, // 깊은 진창: 부스트가 아니면 푹푹 빠진다
      top =
        (boost ? 32 : 25) *
        (1 - (boost ? 0.24 : 0.3 + 0.36 * deep) * G.mud) *
        (1 - wet * (0.04 + 0.1 * G.pud));
    if (!engine) aFwd = -clamp(vf * 3, -9, 9);
    else if (brake)
      aFwd = -Math.sign(vf) * Math.min(15 * grip, Math.abs(vf) / h);
    else
      aFwd =
        clamp((top - vf) * 1.1, -5, boost ? 13 : 8.5) *
        Math.sqrt(grip) *
        Math.min(1, n / 2);
    aFwd -= GR * Math.sin(G.pitch) * 0.85;
    const side = -GR * Math.sin(G.roll) * 0.85; // 옆 비탈이 끄는 힘
    vr += side * h;
    const want = -vr / h;
    aLat = clamp(want, -aMax, aMax);
    vr += aLat * h;
    vf += aFwd * h;
    // 방향: 빠를수록 덜 꺾인다(옆으로 쏠리는 힘이 한도를 넘지 않게)
    const dMax = Math.min(0.52, Math.atan((11.5 * WB) / (vf * vf + 4)));
    const yawRate =
      (vf / WB) * Math.tan(steerIn * dMax) * (nf ? 1 - 0.4 * G.mud : 0.15);
    G.wy += (yawRate - G.wy) * Math.min(1, h * (wet ? 6.5 : 12));
  } else {
    G.wy *= 1 - h * 0.6;
    vf *= 1 - h * 0.03;
  }
  G.yaw += G.wy * h;
  const f2x = Math.sin(G.yaw),
    f2z = -Math.cos(G.yaw);
  G.vx = f2x * vf + Math.cos(G.yaw) * vr;
  G.vz = f2z * vf + Math.sin(G.yaw) * vr;
  G.lat += (clamp(aLat / 12, -1.5, 1.5) - G.lat) * Math.min(1, h * 8);

  // 위아래와 기울기
  tr += aLat * HCG;
  tp += aFwd * HCG * 0.45;
  // 차가 스스로 바로 서려는 힘(무게가 아래에 있다). 떠 있을 때는 조금 더 세게 잡아 준다
  const up0 = Math.cos(G.roll) * Math.cos(G.pitch);
  if (up0 > 0.3) {
    // 넘어가려는 순간 반대쪽으로 급히 꺾으면 버틴다
    if (G.flickT > 0 && G.flickDir * G.roll > 0 && Math.abs(G.roll) > 0.3) {
      tr -= 15 * Math.sin(G.roll) + 2.2 * G.wr;
      G.saving = true;
    }
    tr -= (n ? 3.2 : 4.5) * Math.sin(G.roll);
    tp -= (n ? 1.5 : 5) * Math.sin(G.pitch);
  }
  G.vy += (F - GR) * h;
  if (n && G.vy > 8.5) G.vy = 8.5; // 턱에 걸려도 터무니없이 튀어 오르지 않게
  G.wp = clamp(G.wp + (tp / IP) * h, -4.5, 4.5);
  G.wr = clamp(G.wr + (tr / IR) * h, -5, 5);
  const damp = n ? 1.2 : 0.25;
  G.wp *= 1 - h * damp;
  G.wr *= 1 - h * damp;
  G.x += G.vx * h;
  G.z += G.vz * h;
  G.y += G.vy * h;
  G.pitch += G.wp * h;
  G.roll += G.wr * h;
  return { vf, vr, jam, aLat };
}

const focus = new THREE.Vector3(),
  camPos = new THREE.Vector3(),
  look = new THREE.Vector3();
let dropT = 0,
  fxAcc = 0,
  splatT = 0;
function step(dtReal) {
  const dt = Math.min(0.05, dtReal);
  G.t += dt;
  const key = input.keys,
    steerIn = clamp(
      input.steer +
        (key.ArrowRight || key.KeyD ? 1 : 0) -
        (key.ArrowLeft || key.KeyA ? 1 : 0),
      -1,
      1,
    ),
    brake = input.brake || key.ArrowDown || key.KeyS,
    wantBoost =
      input.boost || key.Space || key.ArrowUp || key.KeyW || key.ShiftLeft;
  const run = G.mode === "run";
  let sp = Math.hypot(G.vx, G.vz);

  if (run || G.mode === "finish") {
    G.steer += ((run ? steerIn : 0) - G.steer) * Math.min(1, dt * 7);
    // 급히 꺾은 순간을 기억한다(방향과 남은 시간)
    const sd = steerIn > 0.5 ? 1 : steerIn < -0.5 ? -1 : 0;
    if (sd && sd !== G.steerDir) {
      G.flickDir = sd;
      G.flickT = 0.75;
    }
    G.steerDir = sd;
    G.flickT -= dt;
    G.saving = false;
    // 부스트: 쓰면 줄고 놓으면 찬다
    G.boosting =
      run && wantBoost && !brake && G.nitro > (G.boosting ? 0 : 0.12);
    G.nitro = clamp(G.nitro + (G.boosting ? -0.34 : 0.11) * dt, 0, 1);
    const wasAir = G.air,
      vy0 = G.vy;
    let last = null;
    const N = 3;
    for (let i = 0; i < N; i++)
      last = drive(dt / N, G.steer, run ? brake : true, G.boosting, true);
    sp = Math.hypot(G.vx, G.vz);
    G.air = G.n === 0;
    if (run) {
      G.time += dt;
      G.maxV = Math.max(G.maxV, sp);
      // 부스트로 달린 만큼 점수(1m에 2점). 뜨기 직전이나 떠 있는 동안 부스트를 썼으면 점프 점수 2배
      if (G.boosting) {
        const add = sp * dt * 2;
        G.score += add;
        G.boostPts += add;
        G.boostT = 0.4;
      }
      G.boostT -= dt;
      if (G.air && G.boostT > 0) G.airBoost = true;
      if (G.air) G.airT += dt;
      else if (wasAir) {
        // 내려앉음
        const imp = Math.max(0, -vy0);
        if (G.airT > 0.55) {
          const pts = Math.round(G.airT * 100) * (G.airBoost ? 2 : 1);
          G.score += pts;
          G.jumps++;
          G.bestAir = Math.max(G.bestAir, G.airT);
          toast(
            "점프 " +
              G.airT.toFixed(1) +
              "초 +" +
              pts +
              (G.airBoost ? " (부스트 ×2)" : ""),
            "hot",
          );
        }
        if (imp > 3) {
          cam.shake = Math.min(0.6, imp * 0.05);
          thump(80, Math.min(0.7, imp * 0.06));
          const m = G.mud > 0.4;
          plume(
            Math.min(30, 6 + imp * 2),
            m ? MUDW : WX.on ? WATER : DUST,
            G.x,
            G.y - 0.5,
            G.z,
            G.vx * 0.2,
            2 + imp * 0.2,
            G.vz * 0.2,
            6 + imp * 0.5,
            0.6,
            3.2,
            1.2,
          );
          clods(
            Math.min(40, imp * 4),
            m ? MUD : [0.42, 0.33, 0.22],
            G.x,
            G.y - 0.5,
            G.z,
            G.vx * 0.3,
            4 + imp * 0.3,
            G.vz * 0.3,
            7,
          );
          if (m) for (let i = 0; i < 3; i++) splat(true);
        }
        G.airT = 0;
        G.airBoost = false;
      }
      const s = -G.z,
        d = G.x - centerX(s);
      // 큰 바위: 세게 부딪히면 끝, 살살 닿으면 비껴 간다
      const fx = Math.sin(G.yaw),
        fz = -Math.cos(G.yaw);
      for (const o of course.obstacles) {
        if (Math.abs(o.z - G.z) > 8) continue;
        for (const ahead of [1.15, 0, -0.9]) {
          const px = G.x + fx * ahead,
            pz = G.z + fz * ahead,
            dx = px - o.x,
            dz = pz - o.z,
            dd = Math.hypot(dx, dz),
            lim = o.r + 0.7;
          if (dd >= lim) continue;
          const nx = dx / (dd || 1),
            nz = dz / (dd || 1),
            into = -(G.vx * nx + G.vz * nz);
          G.x += nx * (lim - dd);
          G.z += nz * (lim - dd);
          if (into > 0) {
            G.vx += nx * into * (into > 6.5 ? 1.35 : 1);
            G.vz += nz * into * (into > 6.5 ? 1.35 : 1);
          }
          if (into > 6.5) {
            // 깎아지른 바위: 뒤로 튕겨 나가며 옆으로 넘어진다
            G.vx += nx * 2.5;
            G.vz += nz * 2.5;
            G.vy = 4.5;
            G.flip = 1;
            G.wr =
              (G.steer > 0.05
                ? 1
                : G.steer < -0.05
                  ? -1
                  : Math.random() < 0.5
                    ? 1
                    : -1) * 4.2;
            G.wp = -1.2;
            over("바위에 부딪혀 넘어졌다");
          }
        }
      }
      // 처박힘·뒤집힘·추락
      // 벼랑(가파른 벽)에 앞바퀴가 박히면 끝. 바위는 박히지 않고 타 넘거나 튀어 오른다
      if (
        last.jam > 0.66 &&
        last.vf > 9 &&
        ground0(G.x + Math.sin(G.yaw) * 4, G.z - Math.cos(G.yaw) * 4) -
          ground0(G.x, G.z) >
          2
      ) {
        G.vx *= -0.2;
        G.vz *= -0.2;
        over(
          s > GAP.a && s < GAP.b + 6
            ? "끊긴 길을 못 넘었다"
            : "벼랑에 처박혔다",
        );
      }
      const upY = Math.cos(G.pitch) * Math.cos(G.roll);
      // 크게 기울면 어느 쪽으로 꺾어야 버티는지 알려 주고, 버텨 내면 점수
      const tipping = Math.abs(G.roll) > 0.5 && upY > 0.12;
      if (tipping) {
        G.tipMax = Math.max(G.tipMax, Math.abs(G.roll));
        if (G.saving) G.saved = true;
      } else {
        if (G.saved && G.tipMax > 0.62 && Math.abs(G.roll) < 0.3) {
          const pts = G.boostT > -1.5 ? 300 : 150;
          G.score += pts;
          toast("버텼다! +" + pts + (pts > 150 ? " (부스트 ×2)" : ""), "hot");
        }
        if (Math.abs(G.roll) < 0.3) {
          G.saved = false;
          G.tipMax = 0;
        }
      }
      G.flipT = upY < 0.42 ? G.flipT + dt : 0;
      if (upY < 0.12 || G.flipT > 0.5) {
        G.flip = Math.abs(G.roll) > Math.abs(G.pitch) ? 1 : 2;
        over("차가 뒤집혔다");
      }
      const road = ground0(centerX(s), G.z);
      if (G.y < road - 5.5 && G.mode === "run") {
        cam.floor = road + 2.5;
        over("낭떠러지로 떨어졌다");
      }
      if (Math.abs(d) > HALF + 55) over("길을 벗어났다");
      if (s >= GOAL && G.mode === "run") {
        over("", true);
        finish.celebrate(G.x, G.y + 2, G.z - 8);
        thump(200, 0.3);
      }
      const sec = sectionAt(s);
      if (sec && sec !== G.sec)
        toast(sec.name + (sec.deep ? " — 부스트로 뚫어라" : ""), "cool");
      // 끊긴 길: 미리 알리고, 못 건너면 끝
      if (!G.gapWarn && s > GAP.a - 190 && s < GAP.a) {
        G.gapWarn = true;
        G.nitro = 1; // 뛰어넘을 만큼은 채워 준다
        toast("끊긴 길 — 부스트로 뛰어넘어라!", "hot");
      }
      if (
        s > GAP.a &&
        s < GAP.b + 4 &&
        G.y < ground0(centerX(GAP.b + 3), -(GAP.b + 3)) - 3 &&
        G.mode === "run"
      ) {
        cam.floor = ground0(centerX(GAP.a - 2), -(GAP.a - 2)) + 2.5;
        over("끊긴 길에 떨어졌다");
      }
      if (sec) G.sec = sec;
    } else G.endT += dt;
  } else if (G.mode === "over") {
    // 끝난 뒤: 구르다 멈춘다
    G.endT += dt;
    const F = buggy.fell,
      vy0 = F.vel.y;
    F.step(dt, crashHit, GR);
    if (vy0 < -4 && F.vel.y > vy0 + 2.5 && G.endT - (G.lastBump || -1) > 0.25) {
      G.lastBump = G.endT;
      thump(60, 0.5);
      cam.shake = 0.4;
      plume(14, G.mud > 0.4 ? MUDW : WX.on ? WATER : DUST, G.x, G.y - 0.6, G.z, 0, 2.5, 0, 6, 0.7, 3, 1.2);
    }
    G.x = F.pos.x;
    G.y = F.pos.y;
    G.z = F.pos.z;
    G.vx = F.vel.x;
    G.vz = F.vel.z;
    G.comp.fill(0);
    G.hit.fill(0);
    sp = Math.hypot(G.vx, G.vz);
    if (G.endT > 1.5 && !document.body.classList.contains("over")) showPanel();
  }
  if (
    G.mode === "finish" &&
    G.endT > 1.6 &&
    !document.body.classList.contains("over")
  )
    showPanel();
  if (G.mode === "title") {
    G.y = ground(G.x, G.z) + REST_Y;
  }

  // ── 차 그리기
  if (!buggy.fell.on) {
    buggy.root.position.set(G.x, G.y, G.z);
    buggy.root.rotation.set(G.pitch, -G.yaw, G.roll);
  }
  const fx = Math.sin(G.yaw),
    fz = -Math.cos(G.yaw),
    rx = Math.cos(G.yaw),
    rz = Math.sin(G.yaw),
    vf = G.vx * fx + G.vz * fz,
    vr = G.vx * rx + G.vz * rz;
  G.bob += (clamp(-G.vy * 0.15, -1, 1) - G.bob) * Math.min(1, dt * 6);
  buggy.update(dt, {
    steer: G.steer,
    comp: G.comp,
    v: vf + (G.boosting && G.mud > 0.3 ? 8 : 0),
    lat: G.lat,
    bob: G.bob,
    t: G.t,
  });

  // ── 바퀴가 튀기는 것: 마른 땅은 흙먼지, 진흙은 물보라와 덩어리
  if (G.mode === "run" || G.mode === "finish") {
    fxAcc += dt;
    const slide = Math.abs(vr);
    if (fxAcc > 0.016) {
      const e = fxAcc;
      fxAcc = 0;
      for (let i = 0; i < 4; i++) {
        if (!G.hit[i]) continue;
        const p = wpos[i],
          m = mudAt(p.x, p.z),
          rear = i > 1,
          sx = WHEELS[i][0] > 0 ? 1 : -1,
          power = (rear ? 1 : 0.45) * (G.boosting ? 1.6 : 1);
        if (m > 0.25) {
          const rate = (14 + sp * 4.2) * power * m * e * (WX.on ? 1.35 : 1);
          const cnt = Math.floor(rate + Math.random());
          if (cnt) {
            plume(
              cnt,
              MUDW,
              p.x,
              p.y,
              p.z,
              -fx * sp * 0.25 + rx * sx * (1.5 + slide * 0.4),
              3.6 + sp * 0.2,
              -fz * sp * 0.25 + rz * sx * (1.5 + slide * 0.4),
              3,
              0.35,
              1.7,
              0.8,
              3.2,
            );
            clods(
              Math.floor(cnt * 1.7 + Math.random()),
              MUD,
              p.x,
              p.y,
              p.z,
              -fx * sp * 0.2 + rx * sx * 2.2,
              5 + sp * 0.22,
              -fz * sp * 0.2 + rz * sx * 2.2,
              5.5,
              0.085,
            );
          }
        } else if (WX.on) {
          // 젖은 땅: 뿌연 물보라와 흙탕물 방울. 웅덩이를 밟으면 크게 튄다
          const pd = puddleAt(p.x, p.z),
            rate = (sp * 1.1 + slide * 3 + 4) * power * (1 + 3.5 * pd) * e,
            cnt = Math.floor(rate + Math.random());
          if (cnt && sp > 2) {
            plume(
              cnt,
              WATER,
              p.x,
              p.y,
              p.z,
              -fx * sp * 0.2 + rx * sx * (0.8 + 2.2 * pd),
              1.6 + sp * 0.06 + 3.2 * pd,
              -fz * sp * 0.2 + rz * sx * (0.8 + 2.2 * pd),
              2 + 2 * pd,
              0.4,
              2.2 + 1.2 * pd,
              0.9,
              1 + 1.6 * pd,
            );
            clods(
              Math.floor(cnt * (0.5 + 1.6 * pd) + Math.random()),
              WDROP,
              p.x,
              p.y,
              p.z,
              -fx * sp * 0.2 + rx * sx * (1 + 2 * pd),
              3 + sp * 0.1 + 3.5 * pd,
              -fz * sp * 0.2 + rz * sx * (1 + 2 * pd),
              3 + 2.5 * pd,
              0.07,
            );
          }
        } else {
          const rate =
            (sp * 0.9 + slide * 3 + (G.boosting ? 8 : 0)) * power * e;
          const cnt = Math.floor(rate + Math.random());
          if (cnt && sp > 2) {
            plume(
              cnt,
              DUST,
              p.x,
              p.y,
              p.z,
              -fx * sp * 0.18 - rx * vr * 0.4,
              1.1 + sp * 0.03,
              -fz * sp * 0.18 - rz * vr * 0.4,
              1.6,
              0.5,
              2.9 + sp * 0.03,
              1.25,
              0.25,
            );
            if (rear && Math.random() < rate * 0.5)
              clods(
                1,
                [0.42, 0.33, 0.22],
                p.x,
                p.y,
                p.z,
                -fx * sp * 0.25,
                2.5 + sp * 0.08,
                -fz * sp * 0.25,
                2.5,
                0.055,
              );
          }
        }
        if (rear)
          trackPush(tracks[i - 2], p.x, p.y, p.z, rx, rz, 0.22 + 0.55 * m);
      }
      if (!G.hit[2]) tracks[0].last.set(1e9, 0, 0);
      if (!G.hit[3]) tracks[1].last.set(1e9, 0, 0);
      for (let i = 2; i < 4; i++)
        if (!G.hit[i] && tracks[i - 2].al[0] > 0) {
          tracks[i - 2].al[0] = tracks[i - 2].al[1] = 0;
          tracks[i - 2].g.attributes.aAl.needsUpdate = true;
        }
    }
    // 화면에 튀는 진흙
    splatT -= dt;
    if (WX.on && G.mode === "run") {
      // 유리에 맺히는 빗방울, 웅덩이를 지나면 튀어 오르는 흙탕물
      dropT -= dt;
      if (dropT < 0) {
        splat(false, "drop");
        dropT = 0.12 + Math.random() * 0.35;
      }
      if (G.pud > 0.45 && G.mud < 0.45 && sp > 9 && splatT < 0) {
        splat(Math.random() < 0.35, "water");
        splatT = 0.3 + Math.random() * 0.8;
      }
    }
    if (G.mode === "run" && G.mud > 0.45 && sp > 9 && splatT < 0) {
      splat(Math.random() < 0.3);
      splatT = 0.25 + Math.random() * 0.9 - Math.min(0.2, sp * 0.006);
    }
    G.muddy = Math.min(1, G.muddy + G.mud * dt * 0.12);
  }
  WETT.value = G.t;
  WET.value += ((WX.on ? 1 : 0) - WET.value) * Math.min(1, dt * 1.5);
  rain.vel(G.vx, G.vy, G.vz);
  fxStep(dt);

  // ── 카메라: 달리는 방향 뒤에서 따라간다
  const title = G.mode === "title";
  if (title) {
    const a = G.t * 0.22 + 2.4;
    camPos.set(G.x + Math.sin(a) * 6.2, G.y + 1.7, G.z + Math.cos(a) * 6.2);
    camera.position.copy(camPos);
    camera.lookAt(G.x, G.y + 0.35, G.z);
    cam.init = false;
  } else {
    const heading =
      sp > 4 && G.mode !== "over" ? Math.atan2(G.vx, -G.vz) : G.yaw;
    if (!cam.init) cam.yaw = heading;
    let dy = heading - cam.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    cam.yaw += dy * Math.min(1, dt * (G.mode === "over" ? 0.6 : 3.2));
    const cx = Math.sin(cam.yaw),
      cz = -Math.cos(cam.yaw),
      back = 6.0 + sp * 0.04 + (G.boosting ? 0.6 : 0),
      up = 2.6;
    camPos.set(G.x - cx * back, G.y + up, G.z - cz * back);
    camPos.y = Math.max(camPos.y, ground(camPos.x, camPos.z) + 1.3, cam.floor);
    if (!cam.init) {
      camera.position.copy(camPos);
      cam.init = true;
    } else {
      if (G.mode !== "over") {
        camera.position.x += G.vx * dt;
        camera.position.z += G.vz * dt;
      }
      camera.position.lerp(
        camPos,
        1 - Math.exp(-dt * (G.mode === "over" ? 2 : 7)),
      );
    }
    cam.shake *= Math.exp(-dt * 5);
    if (cam.shake > 0.01) {
      camera.position.x += (Math.random() - 0.5) * cam.shake * 0.5;
      camera.position.y += (Math.random() - 0.5) * cam.shake * 0.5;
    }
    look.set(G.x + cx * 4.5, G.y + 0.9, G.z + cz * 4.5);
    if (G.mode === "over") look.set(G.x, G.y + 0.3, G.z);
    camera.lookAt(look);
    camera.rotation.z += -G.lat * 0.012;
    const fov = 62 + clamp((sp - 14) * 0.5, 0, 9) + (G.boosting ? 5 : 0);
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }
  }

  const s = -G.z,
    progress = clamp((s - START) / (GOAL - START), 0, 1);
  kit.drive(progress, dt);
  kit.update(dt, G.t, focus.set(G.x, G.y, G.z), clamp((sp - 18) / 70, 0, 0.22));

  // ── 화면 글자와 소리
  if (!title) {
    $("spd").textContent = Math.round(sp * 3.6);
    $("sc").textContent = Math.round(
      G.score + Math.max(0, s - START),
    ).toLocaleString();
    $("bar").style.width = progress * 100 + "%";
    $("sec").textContent = s >= GOAL ? "도착" : G.sec ? G.sec.name : "출발";
    $("nit").style.width = G.nitro * 100 + "%";
    $("nitro").classList.toggle("on", G.boosting);
  }
  if (snd.ctx) {
    const on = (run || G.mode === "finish") && snd.on,
      rev =
        48 +
        Math.abs(vf) * 3.6 +
        (G.boosting ? 22 : 0) +
        (G.air ? 26 : 0) +
        G.mud * 14,
      c = snd.ctx.currentTime;
    for (const o of snd.osc) o.o.frequency.setTargetAtTime(rev * o.m, c, 0.06);
    snd.lp.frequency.setTargetAtTime(
      500 + sp * 30 + (G.boosting ? 500 : 0),
      c,
      0.1,
    );
    snd.eg.gain.setTargetAtTime(
      on ? 0.075 + (G.boosting ? 0.035 : 0) : 0,
      c,
      0.1,
    );
    sndSet(
      snd.gravel,
      on && !G.air
        ? Math.min(0.3, sp * 0.007 * (1 - G.mud) + Math.abs(vr) * 0.03)
        : 0,
    );
    sndSet(snd.rain, WX.on && G.mode !== "title" ? 0.1 : WX.on ? 0.05 : 0);
    sndSet(snd.mud, on && !G.air ? G.mud * Math.min(0.6, 0.1 + sp * 0.02) : 0);
  }
}

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  kit.resize(innerWidth, innerHeight, pixelRatio);
  const px = innerHeight * pixelRatio * 0.9;
  finish.setPx(px);
  plM.uniforms.uPx.value = clM.uniforms.uPx.value = px;
}
addEventListener("resize", resize);

// ───────── 조작: 끌기 또는 ← → 로 방향, 제동, 부스트
let drag = null;
$("pad").addEventListener("pointerdown", (e) => {
  drag = { id: e.pointerId, x: e.clientX };
});
addEventListener("pointermove", (e) => {
  if (drag && e.pointerId === drag.id)
    input.steer = clamp(
      (e.clientX - drag.x) / Math.min(innerWidth * 0.16, 110),
      -1,
      1,
    );
});
const up = (e) => {
  if (drag && e.pointerId === drag.id) {
    drag = null;
    input.steer = 0;
  }
};
addEventListener("pointerup", up);
addEventListener("pointercancel", up);
const hold = (id, key) => {
  const b = $(id),
    set = (v) => (e) => {
      e.preventDefault();
      input[key] = v;
      b.classList.toggle("on", v);
    };
  b.addEventListener("pointerdown", set(true));
  b.addEventListener("pointerup", set(false));
  b.addEventListener("pointercancel", set(false));
  b.addEventListener("pointerleave", set(false));
};
hold("boost", "boost");
hold("brake", "brake");
$("title").addEventListener("click", () => {
  if (G.mode === "title") start();
});
$("over").addEventListener("click", () => {
  if (document.body.classList.contains("over")) start();
});
$("snd").addEventListener("click", () => {
  snd.on = !snd.on;
  try {
    localStorage.setItem("mud-rush-snd", snd.on ? "1" : "0");
  } catch (e) {}
  $("snd").textContent = snd.on ? "소리 켬" : "소리 끔";
  if (snd.on) sndInit();
});
$("snd").textContent = snd.on ? "소리 켬" : "소리 끔";
addEventListener("keydown", (e) => {
  if (e.repeat) return;
  input.keys[e.code] = true;
  if (e.code === "Space" || e.code === "Enter") {
    if (G.mode === "title") start();
    else if (document.body.classList.contains("over")) start();
  }
  if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
});
addEventListener("keyup", (e) => {
  input.keys[e.code] = false;
});

// ───────── 비 오는 날
const rain = makeRain(scene, mobile ? 800 : 1400),
  DAY_TRIP = kit.trip,
  RAIN_TRIP = [
    [0, "rain"],
    [0.7, "rain"],
    [1, "rainEve"],
  ];
function setWeather(on, quick) {
  WX.on = !!on;
  kit.trip = on ? RAIN_TRIP : DAY_TRIP;
  kit.set(on ? "rain" : "day", quick ? 0.01 : 1.2);
  if (quick) WET.value = on ? 1 : 0;
  rain.set(on ? 1 : 0);
  kit.finish.uniforms.uRays.value = on ? 0 : 1;
  $("wx").textContent = on ? "비 오는 날 ✓" : "비 오는 날";
  $("wx").classList.toggle("on", !!on);
  try {
    localStorage.setItem("mud-rush-wx", on ? "1" : "0");
  } catch (e) {}
}
$("wx").addEventListener("click", (e) => {
  e.stopPropagation();
  setWeather(!WX.on);
});
{
  let on = false;
  try {
    on = localStorage.getItem("mud-rush-wx") === "1";
  } catch (e) {}
  if (Q.has("wx")) on = Q.get("wx") !== "0";
  if (on) setWeather(true, true);
}

reset();
resize();
let last = performance.now();
// 느린 기기에서는 해상도를 단계로 낮춘다(한 프레임 평균이 27ms를 넘으면). 기기가 달아올라 느려질 때도 따라간다
const adapt = { t: 0, n: 0, sum: 0, lvl: 0, bad: 0, base: pixelRatio };
// 느리면 해상도를 처음 값에서 단계로 낮춘다(85% → 72% → 60%). 1.5초 평균이 27ms를 넘는 일이 두 번 잇따라야 한 단계 내린다.
// 탭 전환이나 불러오기로 멈칫한 프레임은 세지 않는다.
function govern(ms) {
  adapt.t += Math.min(ms, 250);
  if (adapt.t < 5000 || Q.has("noadapt") || ms > 400) return;
  adapt.n++;
  adapt.sum += ms;
  if (adapt.n < 90) return;
  const avg = adapt.sum / adapt.n;
  adapt.n = 0;
  adapt.sum = 0;
  adapt.bad = avg > 27 ? adapt.bad + 1 : 0;
  if (adapt.bad >= 2 && adapt.lvl < 3) {
    adapt.bad = 0;
    adapt.lvl++;
    pixelRatio = adapt.base * [1, 0.85, 0.72, 0.6][adapt.lvl];
    if (adapt.lvl === 3) kit.setBloom(false);
    resize();
  }
}
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  if (!window.__freeze) govern(now - last);
  last = now;
  if (!window.__freeze) {
    step(dt);
    kit.render();
  }
  requestAnimationFrame(frame);
}
window.__buggy = {
  setWeather,
  WX,
  splat,
  G,
  step,
  kit,
  start,
  reset,
  input,
  ground,
  centerX,
  mudAt,
  SECTIONS,
  course,
  camera,
  buggy,
  cam,
};
requestAnimationFrame(frame);
