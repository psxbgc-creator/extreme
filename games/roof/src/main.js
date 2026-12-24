// 구름 위 질주 — 노을 진 구름 바다 위, 고층 건물 옥상을 자전거로 내달리며 건물에서 건물로 뛰어 건넌다.
// 옥상 끝에는 난간이 있다: 그 앞에서 점프해 다음 옥상에 내려앉는다. 길게 누르면 더 멀리 난다.
import "../../../engine/i18n.js"; // 화면 글자를 고른 언어로(맨 먼저)
import * as THREE from "three";
import { Scenery, U } from "../../../engine/scenery.js";
import { makeFinish } from "../../../engine/finish.js";
import {
  GOAL,
  BUILDINGS,
  SECTIONS,
  FLOOR,
  PAR_H,
  PAR_T,
  centerX,
  dcx,
  ground,
  roofAt,
  roofHeight,
  inParapet,
  local,
  buildingAt,
  sectionAt,
  buildCourse,
  makeClouds,
  collideRoof,
  CLOUD_DEEP,
} from "./course.js";
import { Bike } from "../../bike/src/bike.js";
import { FLAP } from "../../../engine/body.js";

const $ = (id) => document.getElementById(id);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const Q = new URLSearchParams(location.search);
const GR = 9.8,
  VTOP = 27, // 페달을 밟아 내는 빠르기(시속 97km)
  JUMP_V = 4.3, // 점프 순간 위로 튀는 빠르기
  START = 40;

// ───────── 화면
const renderer = new THREE.WebGLRenderer({ canvas: $("c"), antialias: false, powerPreference: "high-performance" });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, 1, 0.3, 6000);
let pixelRatio = Math.min(devicePixelRatio || 1, 2);
const kit = new Scenery(renderer, scene, camera, {
  range: 46,
  mountains: false,
  trip: [
    [0, "skyfire"],
    [1, "skyfire"],
  ],
});
kit.set("skyfire", 0);
U.uSnowK.value = 0;
// 영상 같은 색: 짙은 채도, 강한 대비, 그늘은 파랗게. 하늘 전체가 밝아 빛줄기는 약하게
const LOOK = { deep: localStorage.getItem("cloud-ride-look") === "deep", k: 0 };
function setLook(deep, now) {
  LOOK.deep = deep;
  kit.set(deep ? "skyfireDeep" : "skyfire", now ? 0 : 1.2);
  $("look").textContent = deep ? "배경: 강조" : "배경: 일반";
  try {
    localStorage.setItem("cloud-ride-look", deep ? "deep" : "base");
  } catch (e) {}
}
kit.finish.uniforms.uRays.value = 0;
// 색감 단추: 기본(밝은 노을) ↔ 영상(더 어둡고, 파랑과 검정이 섞인 짙은 노을)
function lookStep(dt) {
  LOOK.k += ((LOOK.deep ? 1 : 0) - LOOK.k) * Math.min(1, dt * 2.5);
  const f = kit.finish.uniforms,
    k = LOOK.k;
  f.uSat.value = 1.42 + 0.1 * k;
  f.uCon.value = 1.22 + 0.2 * k;
  CLOUD_DEEP.value = k;
}
const mobile = matchMedia("(pointer:coarse)").matches;

const course = buildCourse(scene);
const clouds = makeClouds(scene, mobile ? 1300 : 2100);
const finish = makeFinish({ width: 11, height: 5, flags: 8 });
{
  const B = BUILDINGS[BUILDINGS.length - 1],
    x = centerX(GOAL),
    z = -GOAL;
  finish.arch.position.set(x, B.h, z);
  finish.arch.rotation.y = -B.th;
  finish.line.position.set(x, B.h + 0.02, z);
  finish.line.rotation.y = -B.th;
  finish.flags.forEach((f, i) => {
    const s = GOAL - 70 + (i >> 1) * 20,
      fx = centerX(s) + (i % 2 ? 1 : -1) * (B.w - 0.7);
    f.position.set(fx, B.h, -s);
    f.scale.setScalar(0.6);
  });
  scene.add(finish.group);
}
// 날렵한 도로 자전거 차림: 자주색 저지에 등번호, 검은 반바지, 흰 헬멧
const bike = new Bike({
  home: scene,
  frame: 0x20232a,
  slick: true,
  road: true,
  outfit: {
    key: "road",
    head: "road",
    slim: 0.92,
    stripe: true,
    flap: true,
    aero: true,
    shorts: true,
    bib: true,
    pack: false,
    hood: false,
    colors: {
      jacket: 0x8e1f33,
      jacket2: 0x1b1c22,
      stripe2: 0x8e1f33,
      trim: 0xf3efe6,
      pants: 0x17181d,
      pants2: 0x8e1f33,
      helmet: 0xf4f1ea,
            lens: 0x1a1d26,
      lens2: 0xd8643a,
      glove: 0x1b1d22,
      cuff: 0x1b1d22,
      leather: 0x2a2c31,
      band: 0x8e1f33,
    },
  },
});
scene.add(bike.root);

// ───────── 먼지(착지 충격) — 노을빛을 받아 금빛으로
const PL = mobile ? 260 : 420,
  pP = new Float32Array(PL * 3),
  pV = new Float32Array(PL * 3),
  pA = new Float32Array(PL * 2),
  pG = new THREE.BufferGeometry();
for (let i = 0; i < PL; i++) pP[i * 3 + 1] = -1e5;
pG.setAttribute("position", new THREE.BufferAttribute(pP, 3).setUsage(THREE.DynamicDrawUsage));
pG.setAttribute("aA", new THREE.BufferAttribute(pA, 2).setUsage(THREE.DynamicDrawUsage));
const pM = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { ...U, uPx: { value: 600 } },
  vertexShader: `attribute vec2 aA; uniform float uPx; varying float vA; void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
    gl_PointSize = min(aA.y * (1.6 - aA.x) * uPx / max(-mv.z, 0.5), uPx * 0.4); vA = aA.x > 0.0 ? aA.x * 0.45 : 0.0; }`,
  fragmentShader: `precision highp float; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = exp(-dot(q, q) * 12.0) * vA; if (a < 0.01) discard;
    gl_FragColor = vec4(1.0, 0.78, 0.5, a); }`,
});
{
  const pts = new THREE.Points(pG, pM);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  scene.add(pts);
}
let pHead = 0;
function puff(n, x, y, z, vx, vy, vz, spread, size) {
  for (let i = 0; i < n; i++) {
    const k = pHead++ % PL;
    pP.set([x + (Math.random() - 0.5) * 0.3, y + 0.05, z + (Math.random() - 0.5) * 0.3], k * 3);
    pV.set([vx + (Math.random() - 0.5) * spread, vy * (0.4 + Math.random()), vz + (Math.random() - 0.5) * spread], k * 3);
    pA[k * 2] = 1;
    pA[k * 2 + 1] = size * (0.6 + Math.random() * 0.8);
  }
}
function puffStep(dt) {
  const dr = Math.exp(-2.5 * dt);
  for (let k = 0; k < PL; k++) {
    if (pA[k * 2] <= 0) continue;
    pA[k * 2] -= dt * 1.1;
    pV[k * 3] *= dr;
    pV[k * 3 + 1] = pV[k * 3 + 1] * dr - 0.6 * dt;
    pV[k * 3 + 2] *= dr;
    for (let j = 0; j < 3; j++) pP[k * 3 + j] += pV[k * 3 + j] * dt;
    if (pA[k * 2] <= 0) pP[k * 3 + 1] = -1e5;
  }
  pG.attributes.position.needsUpdate = true;
  pG.attributes.aA.needsUpdate = true;
}

// ───────── 바람 줄기: 빠를수록 길게 스쳐 지나간다
const SL = mobile ? 50 : 80,
  slPos = new Float32Array(SL * 6),
  slSeed = [],
  slG = new THREE.BufferGeometry();
slG.setAttribute("position", new THREE.BufferAttribute(slPos, 3).setUsage(THREE.DynamicDrawUsage));
const slM = new THREE.LineBasicMaterial({ color: 0xfff1dc, transparent: true, opacity: 0, depthWrite: false });
{
  const l = new THREE.LineSegments(slG, slM);
  l.frustumCulled = false;
  l.renderOrder = 6;
  scene.add(l);
}
for (let i = 0; i < SL; i++) slSeed.push({ a: Math.random() * 6.28, r: 1.6 + Math.random() * 5, d: Math.random() * 40 });
function streaks(dt) {
  const k = clamp((G.v - 11) / 10, 0, 1) * (G.mode === "run" ? 1 : 0.3);
  slM.opacity = k * 0.34 * (1 - cam.cine); // 장면이 바뀌는 동안은 숨긴다
  if (k <= 0) return;
  const fx = Math.sin(G.yaw),
    fz = -Math.cos(G.yaw),
    rx = Math.cos(G.yaw),
    rz = Math.sin(G.yaw),
    len = 1.0 + G.v * 0.11;
  for (let i = 0; i < SL; i++) {
    const s = slSeed[i];
    s.d -= G.v * dt * 1.15;
    if (s.d < -6) {
      s.d = 30 + Math.random() * 20;
      s.a = Math.random() * 6.28;
      s.r = 1.6 + Math.random() * 5;
    }
    const ox = (Math.cos(s.a) < 0 ? -1 : 1) * (0.9 + Math.abs(Math.cos(s.a)) * s.r * 0.6),
      oy = 0.12 + Math.abs(Math.sin(s.a)) * 1.7,
      bx = G.x + fx * s.d + rx * ox,
      bz = G.z + fz * s.d + rz * ox,
      by = G.y + oy;
    slPos.set([bx, by, bz, bx - fx * len, by, bz - fz * len], i * 6);
  }
  slG.attributes.position.needsUpdate = true;
}

// ───────── 소리: 바람(빠르기), 바퀴, 착지
const snd = { on: localStorage.getItem("cloud-ride-snd") !== "0", ctx: null };
function sndInit() {
  if (snd.ctx || !snd.on) return;
  try {
    const c = (snd.ctx = new (window.AudioContext || window.webkitAudioContext)());
    snd.master = c.createGain();
    snd.master.gain.value = 0.7;
    snd.master.connect(c.destination);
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
      return { g, fl };
    };
    snd.wind = mk("lowpass", 420, 0.3);
    snd.roll = mk("lowpass", 110, 0.5);
  } catch (e) {
    snd.ctx = null;
  }
}
function sndSet(n, v) {
  if (snd.ctx && n) n.g.gain.setTargetAtTime(snd.on ? v : 0, snd.ctx.currentTime, 0.08);
}
function thump(f = 80, g = 0.5) {
  if (!snd.ctx || !snd.on) return;
  const c = snd.ctx,
    o = c.createOscillator(),
    a = c.createGain();
  o.frequency.setValueAtTime(f, c.currentTime);
  o.frequency.exponentialRampToValueAtTime(f * 0.45, c.currentTime + 0.22);
  a.gain.setValueAtTime(g, c.currentTime);
  a.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.28);
  o.connect(a);
  a.connect(snd.master);
  o.start();
  o.stop(c.currentTime + 0.3);
}

// ───────── 상태
const G = { mode: "title", t: 0 };
const input = { steer: 0, keys: {}, brake: false, jump: false };
const cam = { yaw: 0, init: false, shake: 0, cine: 0, shot: 0, hold: null, nShot: 0 };
function reset() {
  // ?s= 로 중간부터 시험할 때는 그 자리(또는 다음) 건물의 앞쪽에 세운다
  let s = +Q.get("s") || START,
    B = buildingAt(s) || BUILDINGS.find((b) => b.a > s) || BUILDINGS[0];
  if (Q.has("s")) s = Math.max(B.a + 4, Math.min(s, B.b - 45));
  const x = B.cx + (s - B.mid) * Math.tan(B.th);
  Object.assign(G, {
    x,
    z: -s,
    y: B.h,
    yaw: B.th,
    v: Q.has("s") ? VTOP : 0,
    vy: 0,
    vyG: 0,
    big: false,
    on: true,
    B,
    steer: 0,
    hold: false,
    pitch: 0,
    roll: 0,
    airT: 0,
    land: 0,
    time: 0,
    score: 0,
    jumps: 0,
    bestAir: 0,
    maxV: 0,
    endT: 0,
    cause: "",
    sec: null,
    crossed: 0,
    fallen: false,
    jumpWas: false,
    lastH: B.h,
    hinted: false,
  });
  bike.standUp();
  cam.init = false;
  cam.hold = null;
  cam.cine = 0;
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
  _cb = new THREE.Vector3(),
  crashHit = (p, r, n) => collideRoof(p, r, n, course.obstacles);
function over(cause, fin) {
  if (G.mode !== "run") return;
  G.mode = fin ? "finish" : "over";
  G.cause = cause;
  G.endT = 0;
  G.lastFloor = G.on || !G.B ? G.y : (roofAt(G.x, G.z) || G.B).h;
  if (!fin) {
    // 사람은 달리던 힘으로 던져져 구르고, 자전거는 부딪힌 자리에서 쓰러진다
    const v = Math.min(G.v0 || 0, G.on ? 13 : 26),
      f = G.on ? 0.62 : 0.8;
    bike.crash(
      _cv.set(Math.sin(G.yaw) * v * f, (G.on ? 1.6 : 0) + (G.vy0 || 0) * 0.8, -Math.cos(G.yaw) * v * f),
      _cb.set(Math.sin(G.yaw) * v * 0.34, (G.on ? 1.2 : 0) + (G.vy0 || 0) * 0.7, -Math.cos(G.yaw) * v * 0.34),
      G.steer > 0 ? -1 : 1,
    );
    thump(60, 0.7);
    cam.shake = 0.5;
    puff(14, G.x, G.y, G.z, 0, 1.5, 0, 3, 0.5);
  }
}
function showPanel() {
  const fin = G.mode === "finish",
    dist = Math.max(0, -G.z - START),
    total = Math.round(G.score + dist + (fin ? Math.max(0, 240 - G.time) * 20 : 0));
  let best = +localStorage.getItem("cloud-ride-best") || 0;
  const isNew = total > best;
  if (isNew) {
    best = total;
    try {
      localStorage.setItem("cloud-ride-best", best);
    } catch (e) {}
  }
  $("oT").textContent = fin ? "완주!" : G.cause;
  $("oSc").textContent = total.toLocaleString();
  $("oD").textContent = (dist / 1000).toFixed(2) + " km";
  $("oTm").textContent = Math.floor(G.time / 60) + ":" + String(Math.floor(G.time % 60)).padStart(2, "0");
  $("oV").textContent = Math.round(G.maxV * 3.6) + " km/h";
  $("oTr").textContent = G.jumps + "번 · 최장 " + G.bestAir.toFixed(1) + "초";
  $("oBs").textContent = G.crossed + "채";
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

// ───────── 한 걸음
function hitObstacles() {
  for (const o of course.obstacles) {
    if (Math.abs(o.z - G.z) > 3.5 || G.y > o.top - 0.05) continue;
    const dd = Math.hypot(G.x - o.x, G.z - o.z);
    if (dd < o.r + 0.28) {
      const nx = (G.x - o.x) / (dd || 1),
        nz = (G.z - o.z) / (dd || 1);
      G.x = o.x + nx * (o.r + 0.4);
      G.z = o.z + nz * (o.r + 0.4);
      G.v *= 0.15;
      over("부딪혔다");
      return true;
    }
  }
  return false;
}
function physics(dt, brake, jump) {
  G.v0 = G.v; // 부딪히기 직전 빠르기(넘어질 때 쓴다)
  G.vy0 = G.on ? 0 : G.vy;
  const fx = Math.sin(G.yaw),
    fz = -Math.cos(G.yaw);
  const run = G.mode === "run";
  if (G.on) {
    const B = G.B;
    G.yaw += G.steer * (1.6 - Math.min(G.v, 28) * 0.03) * dt;
    G.yaw = clamp(G.yaw, B.th - 0.75, B.th + 0.75);
    let acc = -0.1 - 0.004 * G.v * G.v;
    if (G.mode === "finish") acc -= 6;
    else if (brake) acc -= 9;
    else if (G.v < VTOP) acc += 5.8 + 2.5 * (1 - G.v / VTOP);
    G.v = Math.max(0, G.v + acc * dt);
    G.x += fx * G.v * dt;
    G.z += fz * G.v * dt;
    const L = local(B, G.x, G.z);
    // 점프: 누르는 순간 뛴다(도약대 위라면 오르던 힘이 더해져 멀리 난다). 길게 누르면 오르는 동안 덜 무겁다
    if (run && jump && !G.jumpWas) {
      G.on = false;
      G.big = G.vyG > 1;
      G.vy = JUMP_V + Math.max(G.vyG, 0);
      G.hold = true;
      G.airT = 0;
      G.lastH = B.h;
      thump(140, 0.15);
      return;
    }
    if (L.along > B.len / 2 || L.along < -B.len / 2) {
      // 도약대 끝(또는 옥상 끝)을 그대로 달려 나갔다
      G.on = false;
      G.big = G.vyG > 1;
      G.vy = Math.max(G.vyG, 0);
      G.airT = 0;
      G.lastH = B.h;
      return;
    }
    if (run) {
      // 양옆 난간: 비스듬히 스치면 밀려나고, 세게 들이받으면 넘어진다
      const lim = B.w - PAR_T - 0.28;
      if (Math.abs(L.side) > lim) {
        const sg = Math.sign(L.side),
          into = G.v * Math.sin(G.yaw - B.th) * sg;
        const push = Math.abs(L.side) - lim + 0.01;
        G.x -= sg * push * Math.cos(B.th);
        G.z -= sg * push * Math.sin(B.th);
        if (into > 5) {
          G.v *= 0.25;
          over("난간에 부딪혔다");
          return;
        }
        G.yaw += (B.th - G.yaw) * 0.35;
        G.v *= 0.985;
        cam.shake = Math.max(cam.shake, 0.12);
      }
      // 앞 난간: 점프하지 않으면 걸려 넘어진다(도약대 길은 난간이 없다)
      if (B.gap > 0 && L.along > B.len / 2 - PAR_T - 0.35 && inParapet(B, { side: L.side * 0.5, along: B.len })) {
        G.v = 0;
        G.roll = 0.3;
        over("난간에 걸렸다");
        return;
      }
      if (hitObstacles()) return;
    }
    const gh = roofHeight(B, L);
    G.vyG = (gh - G.y) / dt;
    G.y = gh;
    G.pitch += (Math.atan(clamp(G.vyG / Math.max(G.v, 1), -0.5, 0.5)) - G.pitch) * Math.min(1, dt * 14);
    G.roll += (-G.steer * Math.min(G.v, 18) * 0.03 - G.roll) * Math.min(1, dt * 8);
  } else {
    const prevY = G.y;
    const light = G.hold && jump && G.vy > 0 && G.airT < 0.3;
    if (!jump) G.hold = false;
    G.yaw += G.steer * 0.8 * dt;
    G.vy -= GR * (light ? 0.6 : 1) * dt;
    G.x += fx * G.v * dt;
    G.z += fz * G.v * dt;
    G.y += G.vy * dt;
    G.airT += dt;
    G.pitch += (clamp(Math.atan2(G.vy, Math.max(G.v, 1)) * 0.45, -0.4, 0.35) - G.pitch) * Math.min(1, dt * 5);
    G.roll *= 1 - dt * 3;
    if (run && hitObstacles()) return;
    const B = roofAt(G.x, G.z);
    if (B && run) {
      const L = local(B, G.x, G.z),
        inPar = inParapet(B, L, 0.1);
      if (G.y < B.h + PAR_H && inPar && G.y > B.h - 0.3) {
        G.v *= 0.2;
        over("난간에 걸렸다");
        return;
      }
      if (G.y < B.h - 0.05 && prevY < B.h - 0.05) {
        // 옥상보다 낮게 날아와 건물 옆면에 부딪혔다
        G.x -= fx * 0.6;
        G.z -= fz * 0.6;
        G.v = 0;
        G.fallen = true;
        over("벽에 부딪혔다");
        return;
      }
    }
    const gl = B ? roofHeight(B, local(B, G.x, G.z)) : 0;
    if (B && G.y <= gl && G.vy <= 0) {
      // 내려앉음
      const imp = -G.vy;
      G.y = gl;
      G.vyG = 0;
      G.big = false;
      G.on = true;
      G.vy = 0;
      if (B !== G.B && run) G.crossed++;
      G.B = B;
      G.land = Math.min(1, imp / 9);
      thump(90, Math.min(0.6, imp * 0.05));
      cam.shake = Math.min(0.45, imp * 0.035);
      puff(Math.min(16, 4 + imp), G.x, G.y, G.z, fx * G.v * 0.15, 1.2, fz * G.v * 0.15, 3, 0.55);
      if (run) {
        if (G.airT > 0.5) {
          const pts = Math.round(G.airT * 100);
          G.score += pts;
          G.jumps++;
          G.bestAir = Math.max(G.bestAir, G.airT);
          toast("점프 " + G.airT.toFixed(1) + "초 +" + pts, "hot");
        }
        if (imp > 15) over("세게 떨어져 넘어졌다");
      }
      return;
    }
    if (run && G.y < G.lastH - 9) {
      G.fallen = true;
      over("떨어졌다");
    }
  }
}

const focus = new THREE.Vector3(),
  look = new THREE.Vector3(),
  want = new THREE.Vector3();
function step(dtReal) {
  const dtR = Math.min(0.05, dtReal);
  const run = G.mode === "run";
  // 건물 사이를 날 때는 잠깐 시간이 느려진다
  const slow = run && !G.on && G.big && cam.cine > 0.3 ? 0.7 : 1;
  const dt = dtR * slow;
  G.t += dtR;
  const key = input.keys,
    steerIn = clamp(input.steer + (key.ArrowRight || key.KeyD ? 1 : 0) - (key.ArrowLeft || key.KeyA ? 1 : 0), -1, 1),
    brake = input.brake || key.ArrowDown || key.KeyS,
    jump = input.jump || key.Space || key.ArrowUp || key.KeyW;
  if (G.mode === "title") {
    // 제목 화면: 첫 옥상을 천천히 달린다
    G.v = 9;
    const B = BUILDINGS[0];
    G.yaw = B.th;
    G.z -= G.v * dtR;
    if (-G.z > 230) G.z = -START;
    G.x = B.cx + (-G.z - B.mid) * Math.tan(B.th);
    G.y = B.h;
  } else if (run || G.mode === "finish") {
    G.steer += ((run ? steerIn : 0) - G.steer) * Math.min(1, dtR * 9);
    const N = 3;
    for (let i = 0; i < N; i++) physics(dt / N, run ? brake : true, run && jump);
    G.jumpWas = run && jump;
    if (run) {
      G.time += dtR;
      G.maxV = Math.max(G.maxV, G.v);
      const s = -G.z;
      const sec = sectionAt(s);
      if (sec && sec !== G.sec) {
        toast(sec.name, "cool");
        G.sec = sec;
      }
      // 첫 난간 앞에서 한 번 알려 준다
      if (!G.hinted && G.on && G.B.i === 0 && G.B.b - s < 70) {
        G.hinted = true;
        toast("난간 앞에서 점프!", "hot");
      }
      if (s >= GOAL && G.on) {
        over("", true);
        finish.celebrate(G.x, G.y + 2, G.z - 6);
        thump(200, 0.3);
      }
      if (G.on && G.v > 6 && Math.random() < dtR * G.v * 0.25)
        puff(1, G.x - Math.sin(G.yaw) * 0.6, G.y, G.z + Math.cos(G.yaw) * 0.6, 0, 0.3, 0, 0.6, 0.22);
    } else G.endT += dtR;
  } else if (G.mode === "over") {
    G.endT += dtR;
    bike.crashStep(dtR, crashHit);
    const P = bike.rag.P[0];
    if (P.y < G.lastFloor - 2) G.fallen = true; // 옥상 밖으로 떨어졌다
    G.x += (P.x - G.x) * Math.min(1, dtR * 6);
    G.y = G.fallen ? P.y : G.lastFloor;
    G.z += (P.z - G.z) * Math.min(1, dtR * 6);
    G.v *= 1 - Math.min(1, dtR * 3);
    G.steer *= 1 - Math.min(1, dtR * 4);
    if (G.endT > (G.fallen ? 2.4 : 1.7) && !document.body.classList.contains("over")) showPanel();
  }
  if (G.mode === "finish" && G.endT > 1.6 && !document.body.classList.contains("over")) showPanel();
  G.land *= 1 - Math.min(1, dtR * 5);

  // ── 자전거: 빠를 때는 몸을 낮게 숙인다
  const r = bike.root;
  if (!bike.rag.on) r.position.set(G.x, G.y, G.z);
  // 힘껏 밟을 때 자전거가 좌우로 살짝 흔들린다(페달에 맞춰)
  const rock = G.on && G.mode === "run" && !brake ? Math.sin(bike.phi || 0) * 0.055 * clamp(G.v / 18, 0, 1) : 0;
  if (!bike.rag.on) r.rotation.set(G.pitch, -G.yaw, G.roll + rock);
  bike.update(dt, {
    speed: G.v,
    steer: G.steer,
    crouch: Math.max(G.on ? clamp((G.v - 6) / 12, 0, 0.62) : 0.55, G.land * 0.9, G.mode === "over" ? 1 : 0),
    pedal: G.on && G.v > 1 && !brake && G.mode === "run",
    air: !G.on,
    pitch: G.pitch,
    roll: G.roll,
    rough: 0.015,
  });
  puffStep(dtR);
  streaks(dt);
  FLAP.value = clamp(G.v / 20, 0, 1.35) * (G.on ? 1 : 1.25); // 빠를수록 저지가 펄럭인다

  // ── 카메라
  if (G.mode === "title") {
    // 드론이 주인공 둘레를 천천히 돈다
    const a = G.t * 0.14 + 2.6;
    camera.position.set(G.x + Math.sin(a) * 4.6, G.y + 2.2 + Math.sin(G.t * 0.3) * 0.5, G.z + Math.cos(a) * 4.6);
    camera.lookAt(G.x, G.y + 1.1, G.z);
    if (camera.fov !== 62) {
      camera.fov = 62;
      camera.updateProjectionMatrix();
    }
    cam.init = false;
  } else {
    const heading = G.yaw;
    if (!cam.init) cam.yaw = heading;
    let dy = heading - cam.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    cam.yaw += dy * Math.min(1, dtR * 4);
    const port = innerHeight > innerWidth,
      sp = clamp((G.v - 12) / 15, 0, 1),
      back = (port ? 5.2 : 4.3) + sp * 0.9,
      up = (port ? 2.9 : 2.4) - sp * 0.45;
    // 건물 사이를 날 때는 드론처럼 장면이 바뀐다: 위에서 뒤로 / 옆에서 / 바로 위에서
    const flying = run && !G.on && G.big && G.airT > 0.12;
    if (flying && cam.cine < 0.02) cam.shot = [1, 2, 3, 0][cam.nShot++ % 4];
    const cineT = flying || (G.mode === "over" && G.fallen) ? 1 : 0;
    cam.cine += (cineT - cam.cine) * Math.min(1, dtR * (cineT ? 3 : 2.4));
    const cx = Math.sin(cam.yaw),
      cz = -Math.cos(cam.yaw),
      rx = Math.cos(cam.yaw),
      rz = Math.sin(cam.yaw),
      c = cam.cine;
    const chase = [G.x - cx * back, G.y + up, G.z - cz * back];
    const shot = [
      [G.x - cx * 7 + rx * 0.6, G.y + 5.5, G.z - cz * 7 + rz * 0.6], // 뒤 위
      [G.x + rx * 7 + cx * 1.5, G.y + 3.2, G.z + rz * 7 + cz * 1.5], // 옆
      [G.x - cx * 2.2 + rx * 0.8, G.y + 15, G.z - cz * 2.2 + rz * 0.8], // 바로 위: 까마득한 아래가 보인다
      [G.x + cx * 9 + rx * 4, G.y - 7, G.z + cz * 9 + rz * 4], // 틈 아래에서 올려다본다(하늘을 배경으로)
    ][cam.shot];
    want.set(chase[0] + (shot[0] - chase[0]) * c, chase[1] + (shot[1] - chase[1]) * c, chase[2] + (shot[2] - chase[2]) * c);
    // 시점이 건물 속으로 들어가려 하면(밑에서 올려다보다 다음 건물에 가까워질 때) 뒤 위 시점으로 넘긴다
    if (cam.shot !== 0 && c > 0.05) {
      const inside = (x, y, z) => {
        const R = roofAt(x, z, 2.5);
        return R && y < R.h + 2.5;
      };
      if (inside(want.x, want.y, want.z) || inside(camera.position.x, camera.position.y, camera.position.z) || (cam.shot === 3 && G.vy < -1.5)) cam.shot = 0;
    }
    if (G.mode === "over" && G.fallen) {
      // 난간 너머로 떨어지는 몸을 옥상 끝 위에서 내려다본다
      const P = bike.rag.P[0];
      want.set(P.x - cx * 2.6, Math.max(P.y + 7, G.lastFloor + 4.6), P.z - cz * 2.6);
    }
    if (!cam.init) {
      camera.position.copy(want);
      cam.init = true;
    } else camera.position.lerp(want, 1 - Math.exp(-dtR * (c > 0.05 ? 4 : 12)));
    cam.shake *= Math.exp(-dtR * 5);
    const sh = cam.shake * 0.4;
    if (sh > 0.002) {
      camera.position.x += (Math.random() - 0.5) * sh;
      camera.position.y += (Math.random() - 0.5) * sh;
    }
    const la = 8 + ([12, 7, 4, 0.5][cam.shot] - 8) * c;
    look.set(G.x + cx * la, G.y + 0.4 - [0.9, 0.9, 2.2, -0.6][cam.shot] * c, G.z + cz * la);
    if (G.mode === "over") {
      // 넘어진 뒤에는 몸을 본다
      const P = bike.rag.P[0],
        k = Math.min(1, G.endT * 2.5);
      look.lerp(want.set(P.x, P.y, P.z), k * 0.85);
    }
    camera.lookAt(look);
    camera.rotation.z += -G.steer * 0.04 * (1 - c) + Math.sin(G.t * 1.3) * 0.006 * (1 - c);
    const fov = 66 + clamp((G.v - 10) * 1.0, 0, 13) + c * 4;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * Math.min(1, dtR * 4);
      camera.updateProjectionMatrix();
    }
  }
  lookStep(dtR);
  clouds.update(camera);
  course.lod(-camera.position.z);
  kit.update(dtR, G.t, focus.set(G.x, G.y, G.z), clamp((G.v - 10) / 14, 0, 0.8) * (G.mode === "title" ? 0 : 1));

  // ── 화면 글자와 소리
  const s = -G.z;
  if (G.mode !== "title") {
    $("spd").textContent = Math.round(G.v * 3.6);
    $("sc").textContent = Math.round(G.score + Math.max(0, s - START)).toLocaleString();
    $("bar").style.width = clamp((s - START) / (GOAL - START), 0, 1) * 100 + "%";
    $("sec").textContent = s >= GOAL ? "도착" : G.sec ? G.sec.name : "출발";
  }
  if (snd.ctx) {
    const on = G.mode !== "title" && snd.on;
    sndSet(snd.wind, on ? Math.min(0.26, 0.03 + G.v * 0.008 + (G.on ? 0 : 0.06)) : 0);
    if (snd.wind) snd.wind.fl.frequency.setTargetAtTime(260 + G.v * 22, snd.ctx.currentTime, 0.3); // 부드러운 바람 소리(높은 쉭쉭 소리는 덜어 낸다)
    sndSet(snd.roll, on && G.on ? Math.min(0.07, G.v * 0.003) : 0); // 바퀴는 낮게 웅웅
  }
}

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  kit.resize(innerWidth, innerHeight, pixelRatio);
  const px = innerHeight * pixelRatio * 0.9;
  finish.setPx(px);
  pM.uniforms.uPx.value = px;
}
addEventListener("resize", resize);

// ───────── 조작
let drag = null;
$("pad").addEventListener("pointerdown", (e) => {
  drag = { id: e.pointerId, x: e.clientX };
});
addEventListener("pointermove", (e) => {
  if (drag && e.pointerId === drag.id) input.steer = clamp((e.clientX - drag.x) / Math.min(innerWidth * 0.16, 110), -1, 1);
});
const up = (e) => {
  if (drag && e.pointerId === drag.id) {
    drag = null;
    input.steer = 0;
  }
};
addEventListener("pointerup", up);
addEventListener("pointercancel", up);
const hold = (id, k) => {
  const b = $(id),
    set = (v) => (e) => {
      e.preventDefault();
      input[k] = v;
      b.classList.toggle("on", v);
    };
  b.addEventListener("pointerdown", set(true));
  b.addEventListener("pointerup", set(false));
  b.addEventListener("pointercancel", set(false));
  b.addEventListener("pointerleave", set(false));
};
hold("boost", "jump");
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
    localStorage.setItem("cloud-ride-snd", snd.on ? "1" : "0");
  } catch (e) {}
  $("snd").textContent = snd.on ? "소리 켬" : "소리 끔";
  if (snd.on) sndInit();
});
$("snd").textContent = snd.on ? "소리 켬" : "소리 끔";
$("look").addEventListener("click", (e) => {
  e.stopPropagation();
  setLook(!LOOK.deep);
});
setLook(LOOK.deep, true);
LOOK.k = LOOK.deep ? 1 : 0;
addEventListener("keydown", (e) => {
  if (e.repeat) return;
  input.keys[e.code] = true;
  if (e.code === "Enter" || (e.code === "Space" && G.mode === "title")) {
    if (G.mode === "title") start();
    else if (document.body.classList.contains("over")) start();
  }
  if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
});
addEventListener("keyup", (e) => {
  input.keys[e.code] = false;
});

// 느린 기기에서는 해상도를 단계로 낮춘다
const adapt = { t: 0, n: 0, sum: 0, lvl: 0, bad: 0, base: pixelRatio };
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

reset();
resize();
let last = performance.now();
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
window.__roof = { rag: bike.rag, crashHit, G, step, kit, start, reset, input, ground, roofAt, local, centerX, dcx, buildingAt, BUILDINGS, SECTIONS, course, camera, cam };
requestAnimationFrame(frame);
if (Q.has("start")) start();
