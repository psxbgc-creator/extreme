// 설산 질주 — 스노보드(또는 스키)로 나무 숲, 큰 도약대, 산사태를 지나 결승 문까지.
import "../../../engine/i18n.js"; // 화면 글자를 고른 언어로(맨 먼저)
import * as THREE from "three";
import { Scenery, U, lit } from "../../../engine/scenery.js";
import { makeFinish } from "../../../engine/finish.js";
import { makeSnowfall } from "../../../engine/weather.js";
import {
  START,
  GOAL,
  SECTIONS,
  JUMPS,
  HALF,
  centerX,
  ground,
  sectionAt,
  slideEdge,
  buildCourse,
} from "./course.js";
import { makeRider } from "./rider.js";
import { pushGround, pushPost } from "../../../engine/ragdoll.js";

const $ = (id) => document.getElementById(id);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sst = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const Q = new URLSearchParams(location.search);
const GR = 10.5; // 중력(조금 가볍게 — 오래 떠 있도록)

// ───────── 화면
const renderer = new THREE.WebGLRenderer({
  canvas: $("c"),
  antialias: false,
  powerPreference: "high-performance",
});
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 4000);
let pixelRatio = Math.min(devicePixelRatio || 1, 2);
const kit = new Scenery(renderer, scene, camera, {
  range: 70,
  trip: [
    [0, "powder"],
    [0.62, "powder"],
    [1, "alpenglow"],
  ],
});
kit.set("powder", 0);
U.uSnowK.value = 1;

const course = buildCourse(scene);
const finish = makeFinish({ width: 30, height: 8, flags: 12 });
{
  const x = centerX(GOAL),
    z = -GOAL;
  finish.arch.position.set(x, ground(x, z), z);
  finish.line.position.set(x, ground(x, z) + 0.1, z);
  finish.flags.forEach((f, i) => {
    const s = GOAL - 120 + (i >> 1) * 28,
      fx = centerX(s) + (i % 2 ? 19 : -19);
    f.position.set(fx, ground(fx, -s), -s);
  });
  scene.add(finish.group);
}
const snowfall = makeSnowfall(scene, 1500);
snowfall.set(0.2);
const mobile = matchMedia("(pointer:coarse)").matches;
// 햇빛에 반짝이는 얼음 가루(공중)
const motes = (() => {
  const n = mobile ? 200 : 360,
    g = new THREE.BufferGeometry(),
    p = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) p[i] = Math.random() * 40;
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...U, uPx: { value: 600 } },
    vertexShader: `uniform float uPx; uniform float uTime; uniform vec3 uSunDir; varying float vA;
      void main(){ vec3 b = position + vec3(uTime * 0.9 + sin(uTime * 0.3 + position.z) * 0.6, -uTime * 0.25 + sin(uTime * 0.5 + position.x) * 0.3, cos(uTime * 0.27 + position.y) * 0.6);
        vec3 w = mod(b - cameraPosition + 20.0, 40.0) - 20.0; vec4 mv = viewMatrix * vec4(cameraPosition + w, 1.0); gl_Position = projectionMatrix * mv;
        float d = length(w); gl_PointSize = (0.025 + 0.035 * fract(position.x * 7.3)) * uPx / max(-mv.z, 0.5);
        float tw = 0.5 + 0.5 * sin(uTime * (3.0 + fract(position.y * 3.1) * 5.0) + position.x * 9.0);
        vA = smoothstep(20.0, 12.0, d) * smoothstep(1.0, 4.0, d) * tw * (0.12 + 0.88 * pow(max(dot(normalize(w), uSunDir), 0.0), 2.0)); }`,
    fragmentShader: `precision highp float; uniform vec3 uGlow; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.25, 0.0, dot(q, q)); gl_FragColor = vec4((uGlow * 0.6 + 0.6) * a * vA, 1.0); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  return { m };
})();
// 눈밭 위로 낮게 쓸려 가는 눈보라(바람)
const drift = (() => {
  const n = mobile ? 180 : 320,
    g = new THREE.BufferGeometry(),
    p = new Float32Array(n * 3),
    r = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) r[i] = Math.random();
  g.setAttribute(
    "position",
    new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage),
  );
  g.setAttribute("aR", new THREE.BufferAttribute(r, 4));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...U, uPx: { value: 600 } },
    vertexShader: `attribute vec4 aR; uniform float uPx; varying float vA; void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = max(-mv.z, 0.5);
      gl_PointSize = min((0.5 + 1.3 * aR.w) * uPx / d, uPx * 0.3); vA = smoothstep(2.0, 8.0, d) * (1.0 - smoothstep(60.0, 110.0, d)) * (0.1 + 0.16 * aR.z); }`,
    fragmentShader: `precision highp float; uniform vec3 uHor; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; q.y *= 2.6; float a = (1.0 - smoothstep(0.0, 0.25, dot(q, q))) * vA; if (a < 0.005) discard;
      gl_FragColor = vec4(vec3(1.0) * (0.75 + 0.5 * dot(uHor, vec3(0.33))), a); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  scene.add(pts);
  const wrap = (v, w) => ((v % w) + w) % w;
  return {
    m,
    update(t, cx, cz) {
      for (let i = 0; i < n; i++) {
        const x =
            cx +
            wrap(r[i * 4] * 110 + t * (3.5 + 3 * r[i * 4 + 3]) - cx, 110) -
            55,
          z = cz + wrap(r[i * 4 + 1] * 150 - t * 1.2 - cz, 150) - 125;
        p[i * 3] = x;
        p[i * 3 + 1] = ground(x, z) + 0.12 + r[i * 4 + 2] * 0.5;
        p[i * 3 + 2] = z;
      }
      g.attributes.position.needsUpdate = true;
    },
  };
})();

// ───────── 타는 사람(보드/스키). 고르면 그때 빚는다
const KINDS = {
  board: {
    name: "보드",
    turn: 3.3,
    maxYaw: 0.88,
    drag: 0.0037,
    tuckDrag: 0.0022,
    spin: 6.4,
  },
  ski: {
    name: "스키",
    turn: 4.8,
    maxYaw: 0.74,
    drag: 0.0036,
    tuckDrag: 0.002,
    spin: 5.6,
  },
};
const riders = {};
let rider = null,
  kind = Q.get("kind") || localStorage.getItem("snow-rush-kind") || "board";
if (!KINDS[kind]) kind = "board";
function setKind(k) {
  kind = k;
  if (!riders[k]) {
    riders[k] = makeRider(k, scene);
    riders[k].root.scale.setScalar(1.0);
    scene.add(riders[k].root);
  }
  for (const n in riders) riders[n].root.visible = n === k;
  rider = riders[k];
  $("kind").textContent =
    KINDS[k].name === "보드" ? "보드 ⇄ 스키" : "스키 ⇄ 보드";
  $("kindNow").textContent = KINDS[k].name;
  try {
    localStorage.setItem("snow-rush-kind", k);
  } catch (e) {}
}

// ───────── 눈 위에 남는 자국(띠)과 튀는 눈가루
const TRAIL = 150,
  trailP = new Float32Array(TRAIL * 6),
  trailG = new THREE.BufferGeometry();
{
  const idx = [];
  for (let i = 0; i < TRAIL - 1; i++)
    idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  trailG.setAttribute(
    "position",
    new THREE.BufferAttribute(trailP, 3).setUsage(THREE.DynamicDrawUsage),
  );
  trailG.setIndex(idx);
  const nrm = new Float32Array(TRAIL * 6);
  for (let i = 0; i < TRAIL * 2; i++) nrm[i * 3 + 1] = 1;
  trailG.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  const m = new THREE.Mesh(
    trailG,
    lit(
      new THREE.MeshLambertMaterial({
        color: 0x8f9cc0,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      }),
      "std_trail",
    ),
  );
  m.frustumCulled = false;
  scene.add(m);
}
let trailLast = new THREE.Vector3(1e9, 0, 0);
function trailPush(x, z, w, nx, nz) {
  trailP.copyWithin(0, 6);
  const o = (TRAIL - 1) * 6,
    y1 = ground(x - nx * w, z - nz * w) + 0.1,
    y2 = ground(x + nx * w, z + nz * w) + 0.1;
  trailP[o] = x - nx * w;
  trailP[o + 1] = y1;
  trailP[o + 2] = z - nz * w;
  trailP[o + 3] = x + nx * w;
  trailP[o + 4] = y2;
  trailP[o + 5] = z + nz * w;
  trailG.attributes.position.needsUpdate = true;
}
const SPRAY = 220,
  sprP = new Float32Array(SPRAY * 3),
  sprV = new Float32Array(SPRAY * 3),
  sprL = new Float32Array(SPRAY),
  sprG = new THREE.BufferGeometry();
sprG.setAttribute(
  "position",
  new THREE.BufferAttribute(sprP, 3).setUsage(THREE.DynamicDrawUsage),
);
sprG.setAttribute(
  "aL",
  new THREE.BufferAttribute(sprL, 1).setUsage(THREE.DynamicDrawUsage),
);
const sprM = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { ...U, uPx: { value: 600 } },
  vertexShader: `attribute float aL; uniform float uPx; varying float vA; void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
    gl_PointSize = min((0.1 + 0.42 * (1.0 - aL)) * uPx / max(-mv.z, 0.5), uPx * 0.25); vA = aL > 0.0 ? smoothstep(0.0, 0.25, aL) * 0.7 : 0.0; }`,
  fragmentShader: `precision highp float; uniform vec3 uHor; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = (1.0 - smoothstep(0.02, 0.25, dot(q, q))) * vA; if (a < 0.01) discard;
    gl_FragColor = vec4(vec3(1.0, 1.0, 1.02) * (0.8 + 0.6 * dot(uHor, vec3(0.33))), a); }`,
});
{
  const pts = new THREE.Points(sprG, sprM);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  scene.add(pts);
}
// 눈보라 꼬리: 판이 눈을 가를 때 뒤·바깥으로 솟는 크고 부드러운 뭉치. 떠서 퍼지며 사라진다
const PL = mobile ? 420 : 700,
  plP = new Float32Array(PL * 3),
  plV = new Float32Array(PL * 3),
  plA = new Float32Array(PL * 3), // 남은 수명(1→0), 처음 크기, 끝 크기
  plR = new Float32Array(PL),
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
const plM = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { ...U, uPx: { value: 600 } },
  vertexShader: `attribute vec3 aA; uniform float uPx; varying float vA; varying float vS;
    void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = max(-mv.z, 0.5), t = 1.0 - aA.x;
      gl_PointSize = min(mix(aA.y, aA.z, 1.0 - (1.0 - t) * (1.0 - t)) * uPx / d, uPx * 0.75);
      vA = aA.x > 0.0 ? smoothstep(0.0, 0.08, t) * aA.x * aA.x * smoothstep(0.6, 2.2, d) : 0.0; vS = fract(aA.y * 37.0 + aA.z * 11.0); }`,
  fragmentShader: `precision highp float; uniform vec3 uHor; varying float vA; varying float vS;
    float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
    void main(){ vec2 q = gl_PointCoord - 0.5; float w = sin(q.x * 13.0 + vS * 40.0) * sin(q.y * 11.0 + vS * 23.0);
      vec2 nq = q * 7.0 + vS * 61.0; float cl = nz(nq) * 0.6 + nz(nq * 2.3) * 0.4; // 고르게 뿌연 덩어리가 아니라 가닥진 눈가루
      float r = dot(q, q) * 4.0 * (1.0 + 0.3 * w); float a = exp(-r * 3.2) * (1.0 - smoothstep(0.6, 1.0, r)) * smoothstep(0.34, 0.8, cl + vA * 0.12) * vA * 0.2; if (a < 0.004) discard;
      float top = clamp(0.55 - q.y * 1.3 + 0.7 * (cl - 0.5), 0.0, 1.0), lum = 0.62 + 0.6 * dot(uHor, vec3(0.33));
      gl_FragColor = vec4(mix(vec3(0.62, 0.74, 1.12), vec3(1.42, 1.44, 1.52), top) * lum, a); }`,
});
{
  const pts = new THREE.Points(plG, plM);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  scene.add(pts);
}
let plHead = 0,
  plAcc = 0;
function plume(n, x, y, z, vx, vy, vz, spread, s0, s1, life = 1) {
  for (let i = 0; i < n; i++) {
    const k = plHead++ % PL;
    plP[k * 3] = x + (Math.random() - 0.5) * 0.5;
    plP[k * 3 + 1] = y + 0.1 + Math.random() * 0.25;
    plP[k * 3 + 2] = z + (Math.random() - 0.5) * 0.7;
    plV[k * 3] = vx + (Math.random() - 0.5) * spread;
    plV[k * 3 + 1] = vy * (0.5 + Math.random() * 0.9);
    plV[k * 3 + 2] = vz + (Math.random() - 0.5) * spread;
    plA[k * 3] = 1;
    plA[k * 3 + 1] = s0 * (0.7 + Math.random() * 0.6);
    plA[k * 3 + 2] = s1 * (0.7 + Math.random() * 0.6);
    plR[k] = (0.75 + Math.random() * 0.5) / life;
  }
}
function plumeStep(dt) {
  const dr = Math.exp(-2.4 * dt);
  for (let k = 0; k < PL; k++) {
    if (plA[k * 3] <= 0) continue;
    plA[k * 3] -= dt * plR[k];
    plV[k * 3] *= dr;
    plV[k * 3 + 1] = plV[k * 3 + 1] * dr - 1.1 * dt;
    plV[k * 3 + 2] *= dr;
    plP[k * 3] += (plV[k * 3] + 1.2) * dt; // 바람에 조금 실려 간다
    plP[k * 3 + 1] += plV[k * 3 + 1] * dt;
    plP[k * 3 + 2] += plV[k * 3 + 2] * dt;
    if (plA[k * 3] <= 0) plP[k * 3 + 1] = -1e5;
  }
  plG.attributes.position.needsUpdate = true;
  plG.attributes.aA.needsUpdate = true;
}
let sprHead = 0;
function spray(n, x, y, z, vx, vy, vz, spread) {
  for (let i = 0; i < n; i++) {
    const k = sprHead++ % SPRAY;
    sprP[k * 3] = x + (Math.random() - 0.5) * 0.5;
    sprP[k * 3 + 1] = y + Math.random() * 0.2;
    sprP[k * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
    sprV[k * 3] = vx + (Math.random() - 0.5) * spread;
    sprV[k * 3 + 1] = vy * (0.4 + Math.random() * 0.8);
    sprV[k * 3 + 2] = vz + (Math.random() - 0.5) * spread;
    sprL[k] = 1;
  }
}
function sprayStep(dt) {
  for (let k = 0; k < SPRAY; k++) {
    if (sprL[k] <= 0) continue;
    sprL[k] -= dt * 1.5;
    sprV[k * 3 + 1] -= 7 * dt;
    sprP[k * 3] += sprV[k * 3] * dt;
    sprP[k * 3 + 1] += sprV[k * 3 + 1] * dt;
    sprP[k * 3 + 2] += sprV[k * 3 + 2] * dt;
    if (sprL[k] <= 0) sprP[k * 3 + 1] = -1e5;
  }
  sprG.attributes.position.needsUpdate = true;
  sprG.attributes.aL.needsUpdate = true;
  plumeStep(dt);
}

// ───────── 소리(잡음 하나를 걸러 바람·눈 긁는 소리·산사태 울림으로)
const snd = { on: localStorage.getItem("snow-rush-snd") !== "0", ctx: null };
function sndInit() {
  if (snd.ctx || !snd.on) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext,
      c = (snd.ctx = new AC());
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    snd.master = c.createGain();
    snd.master.gain.value = 0.7;
    snd.master.connect(c.destination);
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
      return { fl, g };
    };
    snd.wind = mk("bandpass", 520, 0.6);
    snd.carve = mk("highpass", 2600, 0.5);
    snd.rumble = mk("lowpass", 90, 0.9);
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
const G = { mode: "title", t: 0 };
const input = { steer: 0, keys: {}, jump: false, tuck: false, auto: null };
function reset(s0) {
  const s = s0 || +Q.get("s") || START;
  Object.assign(G, {
    s,
    x: centerX(s),
    v: 9,
    vy: 0,
    yaw: 0,
    steer: 0,
    air: false,
    airT: 0,
    spin: 0,
    sw: 0, // 반 바퀴 돌아 내려서면 거꾸로 선 채로 탄다
    tuck: 0,
    time: 0,
    score: 0,
    tricks: 0,
    near: 0,
    best: 0,
    maxV: 0,
    slow: 1,
    bullet: null,
    orbit: 0,
    danger: 0,
    bury: 0,
    stumble: 0,
    endT: 0,
    cause: "",
    crouch: 0,
    kb: null,
    gates: 0,
    land: 0,
    pop: 0,
    roll: 0,
  });
  G.y = ground(G.x, -G.s);
  G.vy = (ground(G.x, -G.s - 1) - G.y) * G.v;
  for (const sl of course.slides) {
    sl.T = -1;
    sl.warned = false;
    sl.warnT = 0;
    sl.update(-1, G.s);
  }
  for (const k in riders) riders[k].rag.reset();
  G.v0 = 0;
  for (const o of course.obstacles) o.hit = false;
  for (const g of course.gates) g.hit = g.s < G.s;
  for (let i = 0; i < TRAIL * 2; i++) trailP.set([G.x, G.y - 5, -G.s], i * 3);
  trailLast.set(1e9, 0, 0);
  cam.init = false;
  document.body.classList.remove("over", "fin");
  $("warn").className = "hud";
  $("fx").style.opacity = 0;
}
let toastT = 0;
function toast(text, cls = "") {
  const e = $("toast");
  e.textContent = text;
  e.className = "hud " + cls;
  void e.offsetWidth;
  e.className = "hud show " + cls;
}
const _cv = new THREE.Vector3();
// 넘어진 몸이 부딪히는 것: 눈밭, 나무, 바위
const crashHit = (p, r, n) => {
  let hit = pushGround(p, r, ground, n);
  for (const o of course.obstacles) {
    if (Math.abs(o.z - p.z) > 4 || Math.abs(o.x - p.x) > 4) continue;
    if (pushPost(p, r, o.x, o.z, o.r, ground(o.x, o.z) + (o.h || 3), n)) hit = true;
  }
  return hit;
};
function over(cause, fin) {
  if (G.mode !== "run") return;
  G.mode = fin ? "finish" : "over";
  G.cause = cause;
  G.endT = 0;
  G.slow = 1;
  G.bullet = null;
  if (!fin && cause !== "눈에 묻혔다") {
    const v = Math.min(Math.max(G.v, G.v0 || 0), 17),
      kb = G.kb ? 0.45 : 0.75;
    rider.rag.start(_cv.set(Math.sin(G.yaw) * v * kb, Math.max(G.vy, -8) * 0.5 + 2.2, -Math.cos(G.yaw) * v * kb), 2.6);
  }
  if (!fin) {
    thump(55, 0.7);
    plume(50, G.x, G.y + 0.5, -G.s, 0, 3.5, -G.v * 0.25, 10, 0.7, 3.8, 1.4);
    spray(60, G.x, G.y + 0.5, -G.s, 0, 5, -G.v * 0.3, 9);
  }
}
function showPanel() {
  const fin = G.mode === "finish";
  const total = Math.round(
    G.score + (G.s - START) * 0.5 + (fin ? Math.max(0, 250 - G.time) * 30 : 0),
  );
  let best = +localStorage.getItem("snow-rush-best") || 0;
  const isNew = total > best;
  if (isNew) {
    best = total;
    try {
      localStorage.setItem("snow-rush-best", best);
    } catch (e) {}
  }
  $("oT").textContent = fin ? "완주!" : G.cause;
  $("oSc").textContent = total.toLocaleString();
  $("oD").textContent = ((G.s - START) / 1000).toFixed(2) + " km";
  $("oTm").textContent =
    Math.floor(G.time / 60) +
    ":" +
    String(Math.floor(G.time % 60)).padStart(2, "0");
  $("oV").textContent = Math.round(G.maxV * 3.6) + " km/h";
  $("oTr").textContent =
    G.tricks + "번 · 기문 " + G.gates + " · 스침 " + G.near;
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

// 떠오른 순간부터 땅에 닿을 때까지 걸리는 시간(슬로모션 길이를 정하는 데 쓴다)
function airTime() {
  let x = G.x,
    s = G.s,
    y = G.y,
    vy = G.vy,
    t = 0;
  const vx = G.v * Math.sin(G.yaw),
    vs = G.v * Math.cos(G.yaw),
    h = 1 / 40;
  while (t < 6) {
    t += h;
    vy -= GR * h;
    y += vy * h;
    x += vx * h;
    s += vs * h;
    if (y <= ground(x, -s)) break;
  }
  return t;
}
function takeoff(pop) {
  G.air = true;
  G.airT = 0;
  G.spin = 0;
  trailPush(G.x, -G.s, 0, 1, 0);
  const J = JUMPS.find((j) => Math.abs(G.s - j.lip) < 16);
  if (J) {
    const T = airTime();
    if (T > 1.15) G.bullet = { T, t: 0 };
  }
  if (pop) spray(10, G.x, G.y, -G.s, 0, 3, -G.v * 0.3, 3);
}
function land(impact) {
  G.lastImpact = impact;
  G.air = false;
  G.land = 1;
  const half = Math.PI,
    turns = Math.round(G.spin / half),
    off = Math.abs(G.spin - turns * half);
  const big = G.bullet || G.airT > 1.0;
  if (Math.abs(turns) > 0 && off < 0.62) {
    const pts = Math.abs(turns) * 180 * (big ? 2 : 1);
    G.score += pts;
    G.tricks++;
    if (Math.abs(turns) % 2) G.sw ^= 1;
    toast(Math.abs(turns) * 180 + "° +" + pts, "hot");
  } else if (off >= 0.62 || impact > 19) {
    G.v *= 0.55;
    G.stumble = 0.8;
    toast("비틀!", "cool");
  } else if (big) {
    G.score += 100;
    toast("깔끔한 착지 +100", "");
  }
  G.spin = 0;
  G.bullet = null;
  spray(40, G.x, G.y, -G.s, 0, 4.5, -G.v * 0.35, 7);
  plume(
    big ? 46 : 16,
    G.x,
    G.y,
    -G.s,
    0,
    3.2,
    -G.v * 0.3,
    big ? 9 : 5,
    0.6,
    big ? 3.6 : 2.2,
    1.25,
  );
  thump(80, clamp(0.25 + impact * 0.03, 0.25, 0.7));
  trailPush(G.x, -G.s, 0, 1, 0);
}

const cam = { yaw: 0, ly: 0, init: false, title: 1, off: 0 };
const camPos = new THREE.Vector3(),
  camLook = new THREE.Vector3(),
  tmp = new THREE.Vector3(),
  focus = new THREE.Vector3(),
  lensSub = new THREE.Vector3();
let jumpEdge = false;

function step(dtReal) {
  G.t += dtReal;
  const K = KINDS[kind];
  let want = clamp(
      input.steer +
        (input.keys.ArrowRight || input.keys.KeyD ? 1 : 0) -
        (input.keys.ArrowLeft || input.keys.KeyA ? 1 : 0),
      -1,
      1,
    ),
    jump =
      input.jump || input.keys.Space || input.keys.ArrowUp || input.keys.KeyW,
    tuck =
      input.tuck ||
      input.keys.ArrowDown ||
      input.keys.ShiftLeft ||
      input.keys.ShiftRight ||
      input.keys.KeyS;
  if (input.auto) {
    const a = input.auto(G);
    want = a.steer;
    jump = a.jump;
    tuck = a.tuck;
  }
  const jumpNow = jump && !jumpEdge;
  jumpEdge = !!jump;
  const dt = dtReal * G.slow;

  if (G.mode === "run") {
    G.time += dt;
    G.steer += (want - G.steer) * Math.min(1, dt * 9);
    G.tuck += ((tuck ? 1 : 0) - G.tuck) * Math.min(1, dt * 6);
    G.stumble = Math.max(0, G.stumble - dt);
    const z0 = -G.s,
      g0 = ground(G.x, z0);
    if (!G.air) {
      // 방향: 손을 떼면 그대로 곧장 내려간다(자동 조종 없음). 웅크리면 빨라지는 대신 덜 꺾인다
      const target = G.steer * K.maxYaw * (1 - 0.42 * G.tuck);
      G.yaw +=
        (target - G.yaw) * Math.min(1, dt * K.turn * (1 - 0.25 * G.tuck));
      const sx = Math.sin(G.yaw),
        cz = Math.cos(G.yaw),
        slope = (g0 - ground(G.x + sx * 1.5, z0 - cz * 1.5)) / 1.5;
      const drag = K.drag + (K.tuckDrag - K.drag) * G.tuck;
      G.v +=
        (9.0 * slope -
          drag * G.v * G.v -
          0.6 -
          2.6 * Math.abs(G.steer) * (G.v / 25) * (1 - 0.5 * G.tuck)) *
        dt;
      G.v = Math.max(G.v, 4);
    } else {
      G.spin += G.steer * K.spin * dt;
      G.airT += dt;
    }
    const vx = G.v * Math.sin(G.yaw),
      vs = G.v * Math.cos(G.yaw);
    G.x += vx * dt;
    G.s += vs * dt;
    const gy = ground(G.x, -G.s);
    if (!G.air) {
      const vyG = (gy - G.y) / Math.max(dt, 1e-4),
        yb = G.y + G.vy * dt - 0.5 * GR * dt * dt;
      if (jumpNow) {
        const J = JUMPS.find((j) => j.lip - G.s > -1 && j.lip - G.s < 10);
        G.y = Math.max(gy, yb);
        G.vy = Math.max(G.vy, vyG) + 4.4 + (J ? 1.6 : 0);
        if (J) toast("타이밍 좋다!", "hot");
        takeoff(true);
        G.pop = 1;
        plume(10, G.x, G.y, -G.s, vx * 0.3, 2.5, -vs * 0.3, 3, 0.4, 1.8);
        thump(140, 0.2);
      } else if (yb - gy > 22 * dt * dt && G.vy > vyG) {
        G.y = yb;
        G.vy -= GR * dt;
        takeoff(false);
      } else {
        G.y = gy;
        G.vy = vyG;
      }
    } else {
      G.vy -= GR * dt;
      G.y += G.vy * dt;
      if (G.bullet) {
        G.bullet.t += dt;
        const p = G.bullet.t / G.bullet.T,
          w = sst(0.08, 0.2, p) * (1 - sst(0.62, 0.78, p));
        G.slow = 1 - 0.72 * w;
        const u = clamp((p - 0.07) / 0.75, 0, 1);
        G.orbit = u * u * u * (u * (u * 6 - 15) + 10) * Math.PI * 2;
      }
      if (G.y <= gy) {
        const vyG =
          ((ground(G.x + vx * 0.05, -G.s - vs * 0.05) - gy) / 0.05) * 1;
        const impact = vyG - G.vy;
        G.y = gy;
        G.vy = vyG;
        G.slow = 1;
        G.orbit = 0;
        land(impact);
      }
    }
    G.maxV = Math.max(G.maxV, G.v);

    // 눈가루와 자국
    if (!G.air) {
      // 눈가루와 눈보라 꼬리: 달리기만 해도 뒤로 조금, 꺾을수록·빠를수록 바깥으로 크게 솟는다
      const st = Math.abs(G.steer),
        carve = st * G.v,
        out = -Math.sign(G.steer || 1),
        rx = Math.cos(G.yaw),
        rz = Math.sin(G.yaw),
        fx = Math.sin(G.yaw),
        fz = -Math.cos(G.yaw),
        px = G.x - fx * 0.55 + rx * out * 0.2,
        pz = -G.s - fz * 0.55 + rz * out * 0.2,
        pw = clamp(G.v / 22, 0, 1.4);
      if (carve > 4 && Math.random() < dt * 60 * 0.9)
        spray(
          1 + Math.round(st * 3),
          px,
          G.y,
          pz,
          rx * out * (2 + carve * 0.2) + fx * G.v * 0.3,
          1.4 + carve * 0.12,
          rz * out * (2 + carve * 0.2) + fz * G.v * 0.3,
          2,
        );
      plAcc +=
        (0.6 + 10 * Math.pow(st, 1.3) + (G.stumble > 0 ? 4 : 0)) *
        pw *
        dt *
        60 *
        (mobile ? 0.6 : 1);
      while (plAcc >= 1) {
        plAcc -= 1;
        const kick = 1.5 + carve * 0.2;
        plume(
          1,
          px,
          G.y,
          pz,
          fx * G.v * 0.42 + rx * out * kick * st,
          0.8 + carve * 0.13,
          fz * G.v * 0.42 + rz * out * kick * st,
          1.2 + st * 2,
          0.4 + 0.8 * st,
          0.8 + 2.3 * st * pw,
          0.6 + 0.7 * st,
        );
      }
      if (trailLast.distanceToSquared(tmp.set(G.x, 0, -G.s)) > 0.5) {
        trailLast.copy(tmp);
        const w = kind === "ski" ? 0.2 : 0.1 + 0.2 * Math.abs(G.steer);
        trailPush(G.x, -G.s, w, Math.cos(G.yaw), Math.sin(G.yaw));
      }
    }

    // 나무·바위
    for (const o of course.obstacles) {
      const dz = o.z + G.s;
      if (dz > 3 || dz < -3) continue;
      const d = Math.hypot(o.x - G.x, dz);
      if (G.y - gy > o.h * 0.85) continue;
      if (d < o.r + 0.32) {
        // 겉면 밖으로 밀어내고, 부딪힌 반대쪽으로 튕겨 나오게 한다(속으로 파고들지 않게)
        const nx = (G.x - o.x) / (d || 1),
          nz = (-G.s - o.z) / (d || 1);
        G.x = o.x + nx * (o.r + 0.7);
        G.s = -(o.z + nz * (o.r + 0.7));
        G.v0 = G.v;
        G.kb = { nx, nz, v: Math.min(5, 1.5 + G.v * 0.15) };
        return over(o.kind === "tree" ? "나무에 부딪혔다" : "바위에 부딪혔다");
      }
      if (d < o.r + 1.5 && !o.hit) {
        o.hit = true;
        G.near++;
        G.score += 50;
        if (o.kind === "tree")
          for (let i = 0; i < 5; i++)
            spray(
              5,
              o.x,
              gy + o.h * (0.25 + 0.12 * i),
              o.z,
              0,
              -0.5,
              -2,
              2.2 - 0.3 * i,
            ); // 스치면 가지의 눈이 털린다
      }
    }
    if (Math.abs(G.x - centerX(G.s)) > HALF + 22)
      return over("코스를 벗어났다");

    // 산사태
    G.danger = Math.max(0, G.danger - dt * 1.5);
    let warn = "";
    for (const sl of course.slides) {
      const k = sl.k;
      if (!sl.warned && G.s > k.a - 70) {
        sl.warned = true;
        sl.warnT = 3.2;
        thump(45, 0.8);
      }
      sl.warnT = Math.max(0, (sl.warnT || 0) - dt);
      if (sl.T < 0 && G.s >= k.a) sl.T = 0;
      if (G.s > k.a - 70 && G.s < k.b - 30 && (sl.warnT > 0 || G.danger > 0.6))
        warn = k.side < 0 ? "산사태! 오른쪽으로 →" : "← 왼쪽으로! 산사태";
      if (sl.T >= 0 && G.s < k.b - 20) {
        const margin = slideEdge(k, G.s, sl.T) - k.side * (G.x - centerX(G.s));
        G.danger = Math.max(G.danger, clamp(1 - margin / 26, 0, 1));
        if (margin < 0) G.bury += dt;
        else G.bury = Math.max(0, G.bury - dt * 2);
        if (G.bury > 0.22) return over("눈에 묻혔다");
      }
    }
    // 기문: 두 깃대 사이로 지나가면 점수
    for (const g of course.gates) {
      if (g.hit || G.s < g.s) continue;
      g.hit = true;
      if (G.s - g.s < 6 && Math.abs(G.x - centerX(g.s) - g.d) < g.w) {
        G.gates++;
        G.score += 100;
        toast("기문 통과 +100", "cool");
        thump(520, 0.12);
      }
    }
    const we = $("warn");
    if (warn) {
      if (we.textContent !== warn) we.textContent = warn;
      we.className = "hud on" + (G.danger > 0.55 ? " hot" : "");
    } else if (we.className !== "hud") we.className = "hud";

    if (G.s >= GOAL) {
      over("", true);
      finish.celebrate(G.x, G.y + 2, -G.s - 6);
      toast("도착!", "hot");
    }
  } else if (G.mode === "finish" || G.mode === "over") {
    G.endT += dtReal;
    if (G.mode === "finish") {
      G.v *= 1 - Math.min(1, dtReal * 1.3);
      G.yaw += (0.9 - G.yaw) * Math.min(1, dtReal * 2);
      G.x += G.v * Math.sin(G.yaw) * dtReal * 0.4;
      G.s += G.v * dtReal;
      G.y = ground(G.x, -G.s);
    } else {
      if (rider.rag.on) {
        rider.rag.step(dtReal, crashHit);
        const P = rider.rag.P[0],
          k = Math.min(1, dtReal * 7);
        G.x += (P.x - G.x) * k;
        G.s += (-P.z - G.s) * k;
      } else if (G.kb) {
        // 튕겨 나와 미끄러지다 멈춘다
        G.x += G.kb.nx * G.kb.v * dtReal;
        G.s -= G.kb.nz * G.kb.v * dtReal;
        G.kb.v *= 1 - Math.min(1, dtReal * 3);
      }
      G.vy -= GR * dtReal;
      G.y = Math.max(ground(G.x, -G.s), G.y + G.vy * dtReal);
    }
    if (
      G.endT > (G.mode === "finish" ? 2.2 : 1.0) &&
      !document.body.classList.contains("over")
    )
      showPanel();
  }
  // 산사태는 내가 멈춰도 계속 밀려온다
  for (const sl of course.slides) {
    if (sl.T >= 0) {
      sl.T += dt;
      if (G.s > sl.k.b + 260) sl.T = -1;
    }
    sl.update(sl.T, G.s);
  }
  sprayStep(dtReal * G.slow);

  // ── 몸: 비탈에 맞추고, 도는 쪽으로 기울이고, 관절을 세운다
  const z = -G.s,
    gy = ground(G.x, z),
    sp = clamp(G.v / 30, 0, 1.2);
  if (rider && !rider.rag.on) {
    const R = rider,
      fwd = ground(G.x, z - 1) - gy,
      rgt = ground(G.x + 1, z) - gy,
      onG = G.air ? 0 : 1;
    const buried = G.mode === "over" && G.cause === "눈에 묻혔다",
      fell = G.mode === "over" && !buried;
    R.root.position.set(G.x, G.y - (buried ? Math.min(1.3, G.endT * 2) : 0), z);
    const carve = kind === "board" ? -G.steer * 0.32 - 0.08 : 0; // 보드는 곧게 달릴 때도 판을 살짝 틀어 탄다(뒤에서 두 다리가 겹쳐 보이지 않게)
    R.root.rotation.y = -G.yaw - G.spin + (G.sw ? Math.PI : 0) + carve * onG;
    const pitchT =
        Math.atan(fwd) * onG +
        (fell ? (G.kb ? 1.2 : -1.35) * Math.min(1, G.endT * 3) : 0),
      rollT =
        -Math.atan(rgt) * onG -
        G.steer *
          (kind === "board"
            ? 0.42 + 0.42 * Math.min(sp, 1)
            : 0.36 + 0.44 * Math.min(sp, 1)) *
          (G.air ? 0.25 : 1);
    // 몸을 돌려 세운 만큼 기울기도 같이 돌려 준다(판이 늘 비탈에 붙도록)
    const a = R.root.rotation.y,
      ca = Math.cos(a),
      sa = Math.sin(a);
    R.tilt.rotation.x +=
      (pitchT * ca - rollT * sa - R.tilt.rotation.x) * Math.min(1, dtReal * 12);
    R.tilt.rotation.z +=
      (rollT * ca + pitchT * sa - R.tilt.rotation.z) * Math.min(1, dtReal * 12);
    G.land = Math.max(0, G.land - dtReal * 2.6);
    G.pop = Math.max(0, G.pop - dtReal * 3.2);
    const Jn = JUMPS.find((j) => j.lip - G.s > 0 && j.lip - G.s < 26); // 도약대 앞에서는 미리 웅크린다
    R.update(dtReal, {
      steer: G.sw ? -G.steer : G.steer,
      tuck: G.tuck,
      air: G.air,
      airT: G.airT,
      land: G.land,
      speed: Math.min(sp, 1),
      t: G.t,
      stumble: G.stumble,
      pop: G.pop,
      load: Jn && !G.air && G.mode === "run" ? 1 : 0,
    });
  }

  // ── 카메라: 뒤에서 일정한 거리로 따라가며 도는 쪽을 조금 미리 본다. 큰 도약에서는 느려진 시간 속에서 한 바퀴 돈다
  let side = 0;
  for (const sl of course.slides)
    if (sl.T >= 0 && G.s < sl.k.b) side = sl.k.side;
  {
    const port = innerHeight > innerWidth,
      back = port ? 6.8 : 5.0,
      up = port ? 2.8 : 2.0,
      orb = G.bullet && G.mode === "run" ? G.orbit : 0,
      ow = Math.sin(orb * 0.5); // 0(뒤) → 1(정면) → 0
    // 시작 화면에서는 앞쪽 비스듬히에서 사람을 보여 주다가, 출발하면 뒤로 돌아간다
    cam.title +=
      ((G.mode === "title" ? 1 : 0) - cam.title) *
      Math.min(1, dtReal * (G.mode === "title" ? 9 : 1.6));
    const want = 0.5 * G.yaw + side * 0.17;
    if (!cam.init) cam.yaw = want;
    cam.yaw += (want - cam.yaw) * Math.min(1, dtReal * 2.6);
    // 보드는 옆으로 서서 타므로, 몸이 보는 쪽으로 카메라를 조금 돌려 두 다리와 자세가 보이게 한다
    cam.off +=
      ((kind === "board" ? (G.sw ? 0.12 : -0.12) : 0) - cam.off) *
      Math.min(1, dtReal * 1.5);
    const A = cam.yaw + orb + cam.title * 2.5 + cam.off * (1 - cam.title),
      dist = back - 1.1 * ow - 1.9 * cam.title,
      cx = G.x - Math.sin(A) * dist,
      cz = z + Math.cos(A) * dist,
      cy = Math.max(
        G.y + up - 1.2 * ow - 0.9 * cam.title,
        ground(cx, cz) + 1.1,
      );
    if (!cam.init) {
      camPos.set(cx, cy, cz);
      cam.ly = G.y;
      cam.init = true;
    }
    const kxz = 1 - Math.exp(-dtReal * (G.bullet ? 14 : 9));
    if (G.mode === "run" && !G.bullet) {
      // 타는 사람이 움직인 만큼 먼저 같이 움직인다(속도가 바뀌어도 거리가 출렁이지 않게)
      camPos.x += G.v * Math.sin(G.yaw) * dt * 0.85;
      camPos.z -= G.v * Math.cos(G.yaw) * dt * 0.85;
    }
    camPos.x += (cx - camPos.x) * kxz;
    camPos.z += (cz - camPos.z) * kxz;
    camPos.y += (cy - camPos.y) * (1 - Math.exp(-dtReal * (G.bullet ? 10 : 5)));
    let deep = 0.9;
    for (const sl of course.slides) {
      // 밀려온 눈더미 속으로 카메라가 들어가지 않게 그 위로 올린다
      const k = sl.k,
        cs = -camPos.z;
      if (sl.T < 0 || cs < k.a - 30 || cs > k.b + 40) continue;
      const inn = k.side * (camPos.x - centerX(cs)) - slideEdge(k, cs, sl.T);
      deep = Math.max(deep, 9.5 * sst(-6, 7, inn));
    }
    camPos.y = Math.max(camPos.y, ground(camPos.x, camPos.z) + deep);
    camera.position.copy(camPos);
    const L = 9 * (1 - ow) * (1 - cam.title),
      ax = G.x + Math.sin(cam.yaw) * L,
      az = z - Math.cos(cam.yaw) * L,
      ay = Math.max(ground(ax, az), G.y - 4) + 1.4;
    cam.ly += (ay - cam.ly) * Math.min(1, dtReal * 6);
    const lookY =
      (cam.ly * 0.6 + (G.y + 1.1) * 0.4) * (1 - ow) * (1 - cam.title) +
      (G.y + 1.0 - 0.5 * cam.title) * Math.max(ow, cam.title);
    const sh = G.mode === "run" ? G.danger * 0.16 : 0;
    camera.lookAt(
      ax + (Math.random() - 0.5) * sh,
      lookY + (Math.random() - 0.5) * sh,
      az,
    );
    const fov =
      (port ? 76 : 58) + Math.min(G.v, 32) * 0.42 * (1 - cam.title) - 6 * ow;
    G.roll +=
      (-G.steer * 0.075 * Math.min(sp, 1) * (G.air ? 0 : 1) - G.roll) *
      Math.min(1, dtReal * 3);
    camera.rotateZ(G.roll);
    camera.fov += (fov - camera.fov) * Math.min(1, dtReal * 3);
    camera.updateProjectionMatrix();
  }

  const progress = clamp((G.s - START) / (GOAL - START), 0, 1);
  kit.drive(progress, dtReal);
  // 웅크려 가속: 돌리 줌 + 어안(공중에서는 끈다)
  kit.setLens(
    G.mode === "run" && !G.air ? G.tuck * 0.6 : 0,
    lensSub.set(G.x, G.y + 0.8, z),
    dtReal,
    ground,
  );
  kit.update(
    dtReal,
    G.t,
    focus.set(G.x, G.y, z),
    clamp((G.v - 12) / 40, 0, 0.55) * G.slow,
  );
  snowfall.set(0.2 + 0.6 * (side ? 1 : 0));
  course.update(G.s);
  drift.update(G.t, camera.position.x, camera.position.z);

  // ── 화면 글자와 소리
  if (G.mode !== "title") {
    $("spd").textContent = Math.round(G.v * 3.6);
    $("sc").textContent = Math.round(
      G.score + (G.s - START) * 0.5,
    ).toLocaleString();
    $("bar").style.width = progress * 100 + "%";
    const sec = sectionAt(G.s);
    $("sec").textContent = sec ? sec.name : G.s < GOAL ? "활강" : "도착";
    document.body.classList.toggle("slow", G.slow < 0.6);
    const buried = G.mode === "over" && G.cause === "눈에 묻혔다";
    $("fx").style.opacity = buried
      ? Math.min(1, 0.6 + G.endT)
      : G.mode === "run"
        ? G.danger * G.danger * G.danger * 0.4
        : 0;
  }
  const run = G.mode === "run";
  sndSet(snd.wind, run ? 0.05 + sp * 0.3 * (0.4 + 0.6 * G.slow) : 0);
  sndSet(snd.carve, run && !G.air ? Math.abs(G.steer) * sp * 0.22 : 0);
  sndSet(snd.rumble, side && G.mode !== "title" ? 0.5 + G.danger * 0.9 : 0);
}

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  kit.resize(innerWidth, innerHeight, pixelRatio);
  const px = innerHeight * pixelRatio * 0.9;
  snowfall.setPx(px);
  finish.setPx(px);
  sprM.uniforms.uPx.value =
    motes.m.uniforms.uPx.value =
    drift.m.uniforms.uPx.value =
    plM.uniforms.uPx.value =
      px;
  for (const sl of course.slides) sl.setPx(px);
}
addEventListener("resize", resize);

// ───────── 조작: 끌기 또는 ← → 로 방향, 점프, 웅크리기(누르는 동안 가속)
let drag = null;
const pad = $("pad");
pad.addEventListener("pointerdown", (e) => {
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
hold("jump", "jump");
hold("tuck", "tuck");
$("title").addEventListener("click", (e) => {
  if (e.target.closest("#kind")) return;
  if (G.mode === "title") start();
});
$("over").addEventListener("click", () => {
  if (document.body.classList.contains("over")) start();
});
$("kind").addEventListener("click", (e) => {
  e.stopPropagation();
  setKind(kind === "board" ? "ski" : "board");
});
$("snd").addEventListener("click", () => {
  snd.on = !snd.on;
  try {
    localStorage.setItem("snow-rush-snd", snd.on ? "1" : "0");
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

setKind(kind);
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
window.__board = {
  crashHit,
  rider: () => rider,
  G,
  step,
  kit,
  start,
  reset,
  input,
  ground,
  centerX,
  SECTIONS,
  course,
  setKind,
  camera,
};
requestAnimationFrame(frame);
