// 능선 다운힐 — 산악 바이크 데모. 흐름: 제목(자동 주행) → 탭하면 출발 → 끝없이 내려감.
import "../../../engine/i18n.js"; // 화면 글자를 고른 언어로(맨 먼저)
import * as THREE from "three";
import { Scenery, U, PRESETS } from "../../../engine/scenery.js";
const WX = { on: false, prev: "golden", fall: null }; // 날씨(눈 오는 날)
import { Course, height, cx, dcx } from "./course.js";
import { makeSnowfall } from "../../../engine/weather.js";
import {
  START,
  FIRST,
  TOTAL,
  HOP_SPEED,
  HOP_VY,
  NAMES,
  goalS,
  secAt,
  cleared,
  hopLine,
  logGuide,
  logSlip,
  around,
  ensureSections,
} from "./sections.js";
import { Bike } from "./bike.js";

const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const mobile = matchMedia("(pointer:coarse)").matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const SPD = 1.5; // 전체 속도 배율(구간 길이·간격도 sections.js에서 같은 비율로 늘렸다)
const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const renderer = new THREE.WebGLRenderer({
  canvas: $("c"),
  antialias: false,
  powerPreference: "high-performance",
});
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1600);
const kit = new Scenery(renderer, scene, camera, {
  shadow: mobile ? 1024 : 2048,
  samples: mobile ? 2 : 4,
  range: 70,
  shadowFar: 520,
  sunDist: 260,
  parallax: 0.00012,
  fogFar: 930,
});
const course = new Course(scene, { low: mobile });
const bike = new Bike();
scene.add(bike.root);

// ---- 먼지와 공중의 빛 알갱이
const PN = mobile ? 620 : 900;
const dust = (() => {
  const g = new THREE.BufferGeometry(),
    pos = new Float32Array(PN * 3),
    dat = new Float32Array(PN * 3),
    vel = new Float32Array(PN * 3),
    life = new Float32Array(PN),
    age = new Float32Array(PN).fill(9);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aData", new THREE.BufferAttribute(dat, 3));
  const tin = new Float32Array(PN);
  g.setAttribute("aTint", new THREE.BufferAttribute(tin, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...U,
      uPx: { value: 600 },
      uCol: { value: new THREE.Vector3(0.62, 0.5, 0.38) },
    },
    vertexShader: `attribute vec3 aData; attribute float aTint; varying float vT; uniform float uPx; uniform vec3 uSunDir; varying float vA; varying float vPh; varying float vR;
      void main(){ vR = fract(aData.y * 91.7 + aData.z * 53.1); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = aData.y * (0.5 + aData.x * 2.6) * uPx / max(-mv.z, 0.5);
        vT = aTint; vA = aData.z * pow(1.0 - aData.x, 1.4) * smoothstep(0.0, 0.08, aData.x);
        vPh = pow(max(dot(normalize(position - cameraPosition), uSunDir), 0.0), 3.0); }`,
    fragmentShader: `precision highp float; uniform vec3 uCol; uniform vec3 uGlow; uniform vec3 uHor; varying float vA; varying float vPh; varying float vT; varying float vR;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0; float a = smoothstep(1.0, 0.0, r); a *= a; float cl = nz(q * 6.0 + vR * 50.0) * 0.6 + nz(q * 14.0 + vR * 90.0) * 0.4; a *= mix(smoothstep(0.25, 0.75, cl) * 0.62, 1.0, step(0.8, vA)); // 먼지는 가닥지게, 흙덩이는 또렷하게
        vec3 c = uCol * (uHor * 0.55 + 0.10) + uGlow * vPh * 0.35; c = mix(c, vec3(0.82, 0.90, 0.94) * (uHor * 0.5 + 0.45), vT); gl_FragColor = vec4(c, a * vA); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  let head = 0;
  return {
    m,
    emit(x, y, z, vx, vy, vz, size, a, lf, tint = 0) {
      const i = head;
      tin[i] = Math.max(tint, WX.on ? 0.92 : 0);
      g.attributes.aTint.needsUpdate = true;
      head = (head + 1) % PN;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      vel[i * 3] = vx;
      vel[i * 3 + 1] = vy;
      vel[i * 3 + 2] = vz;
      dat[i * 3 + 1] = size;
      dat[i * 3 + 2] = a;
      life[i] = lf;
      age[i] = 0;
    },
    update(dt) {
      for (let i = 0; i < PN; i++) {
        if (age[i] >= life[i]) {
          dat[i * 3] = 1;
          continue;
        }
        age[i] += dt;
        const k = i * 3;
        vel[k] *= 1 - dt * 1.6;
        vel[k + 1] = vel[k + 1] * (1 - dt * 1.6) + dt * 0.25;
        vel[k + 2] *= 1 - dt * 1.6;
        pos[k] += vel[k] * dt;
        pos[k + 1] += vel[k + 1] * dt;
        pos[k + 2] += vel[k + 2] * dt;
        dat[k] = Math.min(1, age[i] / life[i]);
      }
      g.attributes.position.needsUpdate = g.attributes.aData.needsUpdate = true;
    },
  };
})();
const motes = (() => {
  const n = mobile ? 160 : 300,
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
      void main(){ vec3 b = position + vec3(sin(uTime*0.3 + position.z)*0.6, uTime*0.12 + sin(uTime*0.5 + position.x)*0.3, cos(uTime*0.27 + position.y)*0.6);
        vec3 w = mod(b - cameraPosition + 20.0, 40.0) - 20.0; vec4 mv = viewMatrix * vec4(cameraPosition + w, 1.0); gl_Position = projectionMatrix * mv;
        float d = length(w); gl_PointSize = (0.02 + 0.03 * fract(position.x * 7.3)) * uPx / max(-mv.z, 0.5);
        vA = smoothstep(20.0, 12.0, d) * smoothstep(1.0, 4.0, d) * (0.15 + 0.85 * pow(max(dot(normalize(w), uSunDir), 0.0), 2.0)); }`,
    fragmentShader: `precision highp float; uniform vec3 uGlow; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.25, 0.0, dot(q, q)); gl_FragColor = vec4((uGlow + 0.25) * a * vA * 0.9, 1.0); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  return { m };
})();

// ---- 소리(전부 합성): 바람, 바퀴 구르는 소리, 착지
const snd = { on: true, ctx: null };
function audioInit() {
  if (snd.ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext,
      c = (snd.ctx = new AC());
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
      return { fl, g };
    };
    snd.master = c.createGain();
    snd.master.gain.value = 0.7;
    snd.master.connect(c.destination);
    snd.wind = mk("bandpass", 500, 0.6);
    snd.tire = mk("lowpass", 240, 0.8);
    snd.buf = buf;
  } catch (e) {
    snd.ctx = null;
  }
}
function chime() {
  const c = snd.ctx;
  if (!c || !snd.on) return;
  [660, 990].forEach((f, i) => {
    const o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime + i * 0.09;
    o.type = "triangle";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g);
    g.connect(snd.master);
    o.start(t);
    o.stop(t + 0.32);
  });
}
function thump(k) {
  const c = snd.ctx;
  if (!c || !snd.on) return;
  const o = c.createOscillator(),
    g = c.createGain(),
    t = c.currentTime;
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.16);
  g.gain.setValueAtTime(Math.min(0.6, 0.15 + k * 0.05), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
  o.connect(g);
  g.connect(snd.master);
  o.start(t);
  o.stop(t + 0.26);
}

let pr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
// ---- 상태
const cam = { yaw: 0, shake: 0, ly: 0, init: false };
const G = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  v: 0,
  vy: 0,
  vyG: 0,
  ground: true,
  steer: 0,
  charge: 0,
  crash: 0,
  airT: 0,
  best: 0,
  top: 0,
  s0: 0,
  mode: "title",
  pitch: 0,
  roll: 0,
  land: 0,
  rough: 0,
  t: 0,
  sec: 0,
  drown: 0,
  wy: 0,
  deadT: 0,
  fall: 1,
  seed: 1,
};
const I = { steer: 0, brake: false, jump: false, jumpWas: false, keys: {} };
function place(s) {
  G.z = -s;
  G.x = cx(s);
  G.y = height(G.x, G.z);
  G.yaw = G.dir = Math.atan(dcx(s));
  G.v = 7 * SPD;
  G.vy = G.vyG = 0;
  G.ground = true;
  G.crash = 0;
  G.charge = 0;
  G.drown = 0;
  G.roll = G.pitch = 0;
  G.steer = 0;
  cam.init = false;
}
// 기록(이 기기에만 저장)
const rec = { dist: 0, air: 0, time: 0 };
try {
  Object.assign(rec, JSON.parse(localStorage.getItem("ridge-dh") || "{}"));
} catch (e) {}
// 새 판: 배치를 새로 짜고 출발점으로
function newRun() {
  G.seed = (Math.random() * 1e9) | 0 || 1;
  course.reset(G.seed);
  place(START);
  G.s0 = START;
  G.best = 0;
  G.top = 0;
  G.sec = 0;
  G.airT = 0;
  G.time = 0;
  G.endT = 0;
  course.update(-G.z, 99, G.x, G.z);
}
course.reset(Q.has("seed") ? +Q.get("seed") : 12345);
place(START);
G.s0 = START;

function toast(txt) {
  const e = $("toast");
  e.textContent = txt;
  e.classList.remove("show");
  void e.offsetWidth;
  e.classList.add("show");
}

// 넘어지거나 물에 빠지면 그 판은 끝
function die(cause, S) {
  if (G.mode === "title") {
    place(START);
    return;
  }
  if (G.mode !== "run") return;
  G.mode = "dead";
  G.deadT = 0;
  G.cause = cause;
  cam.shake = 0.6;
  thump(8);
  G.fall =
    G.steer > 0.05 ? -1 : G.steer < -0.05 ? 1 : Math.random() < 0.5 ? -1 : 1;
  if (cause === "crash" && course.hit(G.x, G.z, 0.3)) {
    // 나무·바위에 부딪힌 경우: 겹치지 않는 자리까지 물러난 뒤, 뒤로 조금 튕겨 나온다
    const bx = Math.sin(G.yaw),
      bz = -Math.cos(G.yaw);
    for (let n = 0; n < 14 && course.hit(G.x, G.z, 0.75); n++) {
      G.x -= bx * 0.15;
      G.z -= bz * 0.15;
    }
    G.v = -Math.min(3.2, G.v * 0.3);
  }
  if (cause === "water") {
    G.drown = 1;
    G.wy = S.waterY;
    G.v = Math.min(G.v, 5);
    for (let n = 0; n < 70; n++) {
      const an = Math.random() * 6.28,
        sp = 0.6 + Math.random() * 3.2;
      dust.emit(
        G.x + Math.cos(an) * 0.3,
        S.waterY + 0.1,
        G.z + Math.sin(an) * 0.3,
        Math.cos(an) * sp,
        2 + Math.random() * 5,
        Math.sin(an) * sp,
        0.5 + Math.random() * 0.8,
        0.5,
        0.7 + Math.random() * 0.7,
        1,
      );
    }
  } else {
    G.crash = 1.3;
    G.vy = G.ground ? 0 : Math.min(G.vy, 0);
    G.v = Math.min(G.v, 6);
    for (let n = 0; n < 36; n++) {
      const an = Math.random() * 6.28,
        sp = 1 + Math.random() * 4;
      dust.emit(
        G.x,
        G.y + 0.4,
        G.z,
        Math.cos(an) * sp,
        1 + Math.random() * 2.5,
        Math.sin(an) * sp,
        0.8 + Math.random(),
        0.3,
        1.2,
      );
    }
  }
  toast(cause === "water" ? "풍덩!" : "쿵!");
}
// 결승 문을 지나면: 천천히 멈춰 서고, 카메라가 돌며 마을과 밤하늘을 보여 준 뒤 결과
function finishRun() {
  G.mode = "finish";
  G.endT = 0;
  toast("완주!");
  chime();
  setTimeout(chime, 260);
  course.fin.celebrate(
    G.x + Math.sin(G.yaw) * 15,
    G.y + 2.5,
    G.z - Math.cos(G.yaw) * 15,
    1.25,
  );
}
const mmss = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
function showOver() {
  const fin = G.mode === "finish",
    nt = fin && G.sec >= TOTAL && (!rec.time || G.time < rec.time); // 25구간을 다 지나온 판만 기록 if (nt) rec.time = G.time;
  const dist = -G.z - G.s0,
    nd = dist > rec.dist + 0.5,
    na = G.best > rec.air + 0.01;
  if (nd) rec.dist = dist;
  if (na) rec.air = G.best;
  try {
    localStorage.setItem("ridge-dh", JSON.stringify(rec));
  } catch (e) {}
  $("oT").textContent = fin
    ? "완주!"
    : G.cause === "water"
      ? "물에 빠졌다"
      : "넘어졌다";
  $("oTm").textContent = mmss(G.time);
  document.body.classList.toggle("fin", fin);
  $("oD").textContent = (dist / 1000).toFixed(2) + " km";
  $("oS").textContent = G.sec + "개";
  $("oA").textContent = G.best ? G.best.toFixed(1) + "초" : "–";
  $("oB").textContent =
    "최고 기록  " +
    (rec.dist / 1000).toFixed(2) +
    " km · 점프 " +
    (rec.air ? rec.air.toFixed(1) + "초" : "–") +
    (rec.time ? " · 최단 완주 " + mmss(rec.time) : "");
  $("oN").style.display = nd || na || nt ? "" : "none";
  document.body.classList.add("over");
}
function restart() {
  if (!(
    (G.mode === "dead" && G.deadT >= 1.5) ||
    (G.mode === "finish" && document.body.classList.contains("over"))
  ))
    return;
  document.body.classList.remove("over");
  newRun();
  G.mode = "run";
}
const _f = new THREE.Vector3();
function step(dt) {
  G.t += dt;
  const title = G.mode === "title",
    auto = title || G.mode === "finish";
  if (G.mode === "run") G.time += dt;
  if (G.mode === "finish") {
    G.endT += dt;
    if (G.endT > 5 && !document.body.classList.contains("over")) showOver();
  }
  const inSteer = auto
    ? 0
    : clamp(
        I.steer +
          (I.keys.ArrowRight || I.keys.KeyD ? 1 : 0) -
          (I.keys.ArrowLeft || I.keys.KeyA ? 1 : 0),
        -1,
        1,
      );
  const brake = !auto && (I.brake || I.keys.ArrowDown || I.keys.KeyS),
    jump = !auto && (I.jump || I.keys.Space);
  const s = -G.z,
    th = Math.atan(dcx(s)),
    d = G.x - cx(s),
    a = Math.abs(d);
  const S = secAt(s),
    hop = !!S && S.type === 4 && s > S.ctrlA && s < S.ctrlB && G.mode === "run",
    onLog = !!S && S.type === 3 && s > S.wa - 8 && s < S.wb + 3;
  if (title && s > 540) place(START);
  // 징검돌: 속도만 맞춰 준다. 방향과 점프 타이밍은 타는 사람 몫(브레이크는 이 구간에서 잠시 듣지 않는다)
  if (G.mode === "dead") {
    G.deadT += dt;
    if (G.deadT > 1.2 && !document.body.classList.contains("over")) showOver();
  }
  if (G.drown) {
    // 물에 빠짐: 가라앉으며 멈춘다
    G.v *= 1 - dt * 4;
    const fx = Math.sin(G.yaw),
      fz = -Math.cos(G.yaw);
    G.x += fx * G.v * dt;
    G.z += fz * G.v * dt;
    G.y += (G.wy - 0.72 - G.y) * Math.min(1, dt * 3);
    G.roll += (0.8 * G.fall - G.roll) * Math.min(1, dt * 2.5);
    G.pitch += (-0.25 - G.pitch) * Math.min(1, dt * 2.5);
    G.ground = true;
    if (Math.random() < dt * 14)
      dust.emit(
        G.x + (Math.random() - 0.5),
        G.wy + 0.05,
        G.z + (Math.random() - 0.5),
        0,
        0.6,
        0,
        0.5,
        0.3,
        0.8,
        1,
      );
  } else if (G.crash > 0) {
    // 넘어짐: 옆으로 쓰러져 미끄러진다. 눕는 만큼 몸을 들어 올려 땅에 묻히지 않게 한다
    G.crash -= dt;
    G.v *= 1 - dt * 3.5;
    const fx = Math.sin(G.yaw),
      fz = -Math.cos(G.yaw);
    G.x += fx * G.v * dt;
    G.z += fz * G.v * dt;
    const hn = height(G.x, G.z),
      gr =
        (height(G.x + fx * 0.6, G.z + fz * 0.6) -
          height(G.x - fx * 0.6, G.z - fz * 0.6)) /
        1.2;
    const side =
      (height(G.x - fz * 0.4, G.z + fx * 0.4) -
        height(G.x + fz * 0.4, G.z - fx * 0.4)) /
      0.8;
    G.roll += (G.fall * 1.42 + Math.atan(side) - G.roll) * Math.min(1, dt * 9);
    G.pitch += (Math.atan(gr) - G.pitch) * Math.min(1, dt * 9);
    const floor =
      hn + 0.3 * Math.abs(Math.sin(G.roll - Math.atan(side))) + 0.03;
    G.vy -= 22 * dt;
    G.y += G.vy * dt;
    if (G.y <= floor) {
      G.y = floor;
      G.vy = 0;
    }
    G.ground = true;
    if (G.crash <= 0.3) G.crash = 0.3; // 그대로 누워 있다
  } else {
    G.steer += (inSteer - G.steer) * Math.min(1, dt * 8);
    // 눈길: 핸들을 꺾어도 가던 방향으로 한동안 미끄러진다(브레이크를 잡으면 더). 통나무·징검돌 위에서는 미끄러짐을 줄여 준다
    if (WX.on && G.dir !== undefined) {
      const rocky = !!S && S.type === 2 && s > S.ra - 25 && s < S.rb,
        grip =
          (onLog || hop ? 7 : (brake ? 2.2 : 4.0) + (rocky ? 1.4 : 0)) *
          (G.ground ? 1 : 0);
      G.dir += (G.yaw - G.dir) * Math.min(1, dt * grip);
      G.skid = G.yaw - G.dir;
    } else {
      G.dir = G.yaw;
      G.skid = 0;
    }
    const fx = Math.sin(G.dir),
      fz = -Math.cos(G.dir);
    if (G.ground) {
      // 통나무 어깨에 걸치면: 바로 빠지지 않고 바깥으로 천천히 미끄러지며 기우뚱한다(그사이 핸들을 되돌리면 산다)
      const slip = onLog ? logSlip(S, G.x, G.z) : null;
      G.slip = slip ? slip.u : 0;
      if (slip) {
        const k = (0.1 + 0.5 * slip.u) * dt;
        G.x += slip.nx * k;
        G.z += slip.nz * k;
        G.slipSide = slip.nx * -fz + slip.nz * fx;
        cam.shake = Math.max(cam.shake, 0.04 + 0.05 * slip.u);
        if (Math.random() < dt * 20)
          dust.emit(
            G.x,
            G.y + 0.05,
            G.z,
            slip.nx,
            0.6,
            slip.nz,
            0.35,
            0.2,
            0.5,
          );
      }
      G.yaw +=
        ((G.steer * (1.9 - Math.min(G.v / SPD, 20) * 0.04)) /
          (onLog ? 1 : SPD)) *
        dt; // 빨라진 만큼 꺾는 각은 줄여 옆으로 움직이는 빠르기를 그대로 둔다
      // 길을 따라가 주는 보조는 제목 화면의 자동 주행에서만. 달리는 중에는(징검돌 포함) 손을 떼면 그대로 직진한다
      if (auto)
        G.yaw +=
          (th - clamp(d * 0.1, -0.55, 0.55) - G.yaw) *
          Math.min(1, 2.2 * SPD * dt);
      G.yaw = clamp(G.yaw, th - 1.1, th + 1.1);
      const hF = height(G.x + fx * 0.6, G.z + fz * 0.6),
        hR = height(G.x - fx * 0.6, G.z - fz * 0.6),
        gr = (hF - hR) / 1.2;
      const hL = height(G.x + fz * 0.4, G.z - fx * 0.4),
        hRt = height(G.x - fz * 0.4, G.z + fx * 0.4);
      G.rough = sstep(2.3, 4.6, a);
      let acc =
        (-9.8 * gr) / Math.sqrt(1 + gr * gr) -
        (0.0062 / (SPD * SPD)) * G.v * G.v -
        0.12 -
        G.rough * (0.7 + (0.11 * G.v) / SPD);
      if (S && S.type === 2 && s > S.ra - 25 && s < S.rb)
        acc -= 0.0027 * G.v * G.v; // 돌밭 자갈: 굴러가는 저항이 커서 시속 60km쯤으로 잡힌다
      if (S && S.type === 3 && s > S.wa - 40 && s < S.wb && G.v > 13)
        acc -= (G.v - 13) * 1.5; // 통나무길: 들머리에서 시속 47km쯤으로 줄여 준다
      if (G.mode === "finish")
        acc = Math.min(acc, 0) - 4.5; // 결승 뒤에는 천천히 멈춘다
      else if (brake && !hop) acc -= (WX.on ? 6 : 9) * SPD;
      else if (G.v < 7.5 * SPD) acc += 2.6 * SPD; // 징검돌 구간에서는 브레이크가 듣지 않는다(속도가 줄면 점프가 짧아져 물에 빠진다)
      G.v = Math.max(0, G.v + acc * dt);
      if (hop) G.v += (HOP_SPEED - G.v) * Math.min(1, dt * 3.5); // 징검돌: 속도를 일정하게
      const nx = G.x + fx * G.v * dt,
        nz = G.z + fz * G.v * dt,
        hn = height(nx, nz),
        vyG = (hn - G.y) / dt;
      G.x = nx;
      G.z = nz;
      const tp = Math.atan(gr);
      G.pitch += (tp - G.pitch) * Math.min(1, dt * 14);
      const lean = G.steer * Math.min(G.v / SPD, 16) * 0.028;
      const tr =
        (onLog
          ? -(G.slip || 0) * 0.5 * Math.sign(G.slipSide || 1)
          : Math.atan((hRt - hL) / 0.8) * 0.8) - lean;
      G.roll += (tr - G.roll) * Math.min(1, dt * 10);
      if (jump && !hop) G.charge = Math.min(1, G.charge + dt * 2.4);
      const tap = hop && jump && !I.jumpWas,
        release = tap || (!hop && !jump && I.jumpWas && G.charge > 0.02); // 징검돌에서는 누르는 순간 정해진 세기로 뛴다
      if (release || (G.vyG - vyG > 9.8 * dt * 1.15 && G.v > 4)) {
        // 뛰었거나, 땅이 중력보다 빨리 꺼짐
        G.ground = false;
        if (tap) G.v = HOP_SPEED;
        G.vy = tap ? HOP_VY : G.vyG + (release ? 3.3 + 2.7 * G.charge : 0);
        G.y += G.vy * dt;
        if (G.y < hn) G.y = hn + 0.01;
        G.airT = 0;
        G.charge = release ? 0 : G.charge;
      } else {
        G.y = hn;
        G.vyG = vyG;
      }
      if (!jump && !release) G.charge = Math.max(0, G.charge - dt * 4);
      // 흙먼지: 달리기만 해도 뒷바퀴 뒤로 길게 끌리고, 꺾거나 제동하면 바깥쪽으로 크게 솟는다. 흙덩이도 같이 튄다
      const st = Math.abs(G.steer),
        out = -Math.sign(G.steer || 1),
        rx = fz * -1, // 오른쪽 방향(진행 방향을 90도 돌린 것)
        rz = fx,
        kick = st * G.v * 0.22,
        rate =
          (G.v * 2.4 + st * G.v * 5 + (brake ? G.v * 6 : 0) + G.rough * 18) *
          dt *
          (mobile ? 0.7 : 1);
      for (let n = rate + Math.random(); n >= 1; n--)
        dust.emit(
          G.x - fx * 0.58 + (Math.random() - 0.5) * 0.25,
          G.y + 0.1,
          G.z - fz * 0.58 + (Math.random() - 0.5) * 0.25,
          -fx * G.v * 0.1 + rx * out * kick + (Math.random() - 0.5) * 2.6,
          0.6 + Math.random() * 1.8 + kick * 0.5,
          -fz * G.v * 0.1 + rz * out * kick + (Math.random() - 0.5) * 2.6,
          0.55 + Math.random() * 1.4 + st * 0.8,
          0.13 + Math.random() * 0.16 + (brake ? 0.08 : 0),
          1.0 + Math.random() * 1.1,
        );
      const clods = (G.v * 0.5 + st * G.v * 2.2 + (brake ? G.v * 2 : 0)) * dt;
      for (let n = clods + Math.random(); n >= 1; n--)
        dust.emit(
          G.x - fx * 0.6,
          G.y + 0.12,
          G.z - fz * 0.6,
          -fx * (1 + Math.random() * 3) +
            rx * out * kick * 1.4 +
            (Math.random() - 0.5) * 2,
          1.6 + Math.random() * 3 + kick,
          -fz * (1 + Math.random() * 3) +
            rz * out * kick * 1.4 +
            (Math.random() - 0.5) * 2,
          0.07 + Math.random() * 0.07,
          0.85,
          0.45 + Math.random() * 0.35,
        );
    } else {
      G.yaw += ((G.steer * (hop ? 1.1 : 0.45)) / SPD) * dt;
      G.airT += dt; // 징검돌 위를 날 때는 공중에서도 방향이 좀 더 먹는다
      G.vy -= 9.8 * dt;
      G.x += fx * G.v * dt;
      G.z += fz * G.v * dt;
      G.y += G.vy * dt;
      G.v *= 1 - dt * 0.03;
      const hn = height(G.x, G.z);
      G.pitch +=
        (clamp(Math.atan2(G.vy, Math.max(G.v, 1)) * 0.55, -0.6, 0.5) -
          G.pitch) *
        Math.min(1, dt * 4);
      G.roll += (-G.steer * 0.25 - G.roll) * Math.min(1, dt * 5);
      if (G.y <= hn) {
        const hF = height(G.x + fx * 0.6, G.z + fz * 0.6),
          gr = (hF - hn) / 0.6,
          impact = Math.max(0, G.v * gr - G.vy);
        G.y = hn;
        G.ground = true;
        G.vyG = G.v * gr;
        G.land = Math.min(1, impact / 9);
        if (impact > 2.5) {
          cam.shake = Math.min(0.5, impact * 0.035);
          thump(impact);
          for (let n = 0; n < Math.min(70, impact * 7); n++) {
            const an = Math.random() * 6.28,
              sp = 1 + Math.random() * 3;
            dust.emit(
              G.x,
              G.y + 0.1,
              G.z,
              Math.cos(an) * sp,
              0.5 + Math.random() * 1.5,
              Math.sin(an) * sp,
              0.8 + Math.random() * 1.3,
              0.3 + Math.random() * 0.22,
              1.1 + Math.random(),
            );
          }
        }
        if (impact > 11) G.v *= 0.86;
        if (G.airT > 0.55 && G.mode === "run") {
          if (G.airT > G.best) G.best = G.airT;
          toast("점프 " + G.airT.toFixed(1) + "초");
        }
      }
    }
    G.land = Math.max(0, G.land - dt * 3);
    if (G.v > G.top) G.top = G.v;
    const s2 = -G.z,
      S2 = secAt(s2);
    if (
      S2 &&
      S2.wa !== null &&
      s2 > S2.wa &&
      s2 < S2.wb &&
      a < 52 &&
      G.y < S2.waterY + 0.05
    )
      die("water", S2);
    else if (
      (G.v > 2.5 &&
        G.y - height(G.x, G.z) < 1.3 &&
        course.hit(G.x, G.z, 0.3)) ||
      a > 75
    )
      die("crash");
    if (G.mode === "run") {
      const c = Math.min(cleared(s2), TOTAL);
      if (c > G.sec) {
        G.sec = c;
        toast(
          c === TOTAL
            ? "마지막 구간 통과! 마을이 보인다"
            : "구간 " + c + " 통과",
        );
        chime();
      }
      if (s2 > goalS()) finishRun();
    }
  }
  I.jumpWas = jump;
  // 자전거 자세
  const r = bike.root;
  r.position.set(G.x, G.y, G.z);
  r.rotation.set(
    G.pitch,
    -G.yaw,
    G.roll + clamp((G.skid || 0) * 0.5, -0.3, 0.3),
  );
  if (
    WX.on &&
    G.ground &&
    Math.abs(G.skid || 0) > 0.07 &&
    G.v > 5 &&
    G.crash <= 0
  ) {
    const n = Math.min(4, Math.abs(G.skid) * 22);
    for (let k = 0; k < n; k++)
      dust.emit(
        G.x + (Math.random() - 0.5) * 0.5,
        G.y + 0.1,
        G.z + (Math.random() - 0.5) * 0.5,
        Math.sin(G.dir) * G.v * 0.3 + (Math.random() - 0.5) * 3,
        0.6 + Math.random() * 1.6,
        -Math.cos(G.dir) * G.v * 0.3 + (Math.random() - 0.5) * 3,
        0.5 + Math.random() * 0.6,
        0.14,
        0.7,
        1,
      );
  }
  bike.update(dt, {
    speed: G.v,
    steer: G.steer,
    crouch: Math.max(G.charge, G.land * 0.9, G.crash > 0 || G.drown ? 1 : 0),
    pedal:
      G.ground &&
      G.v < 8.5 * SPD &&
      !brake &&
      G.crash <= 0 &&
      !G.drown &&
      G.mode !== "finish",
    air: !G.ground,
    pitch: G.crash > 0 || G.drown ? 0 : G.pitch,
    roll: G.crash > 0 || G.drown ? 0 : G.roll,
    rough: G.ground ? 0.25 + G.rough : 0,
  });
  course.update(-G.z, 1, G.x, G.z);
  dust.update(dt);
  // 카메라: 뒤에서 따라가며 길 방향을 미리 본다
  const port = innerHeight > innerWidth,
    zm = +Q.get("zoom") || 1,
    back = (port ? 6.8 : 5.0) * zm,
    up = (port ? 2.8 : 2.0) * zm;
  let want = 0.5 * G.yaw + 0.5 * Math.atan(dcx(-G.z + 12));
  if (G.mode === "finish" && G.endT > 1.2) want = G.yaw + (G.endT - 1.2) * 0.2; // 멈춘 뒤 천천히 돌아 마을을 보여 준다
  if (!cam.init) {
    cam.yaw = want;
  }
  cam.yaw += (want - cam.yaw) * Math.min(1, dt * 3.2);
  const cxp = G.x - Math.sin(cam.yaw) * back,
    czp = G.z + Math.cos(cam.yaw) * back,
    gy = height(cxp, czp);
  const cy = Math.max(G.y + up, gy + 1.3);
  if (!cam.init) {
    camera.position.set(cxp, cy, czp);
    cam.ly = G.y;
    cam.init = true;
  }
  const k = 1 - Math.exp(-dt * 9);
  camera.position.x += (cxp - camera.position.x) * k;
  camera.position.z += (czp - camera.position.z) * k;
  camera.position.y += (cy - camera.position.y) * (1 - Math.exp(-dt * 5));
  const ax = G.x + Math.sin(cam.yaw) * 9,
    az = G.z - Math.cos(cam.yaw) * 9,
    ay = Math.max(height(ax, az), G.y - 4) + 1.5;
  cam.ly += (ay - cam.ly) * Math.min(1, dt * 6);
  cam.shake = Math.max(0, cam.shake - dt * 1.6);
  const sh =
    cam.shake + (G.rough * (G.ground ? 0.03 : 0) * Math.min(G.v, 10)) / 10;
  camera.lookAt(
    ax + (Math.random() - 0.5) * sh,
    cam.ly * 0.6 + (G.y + 1.1) * 0.4 + (Math.random() - 0.5) * sh,
    az,
  );
  camera.fov +=
    ((port ? 76 : 58) + Math.min(G.v / SPD, 24) * 0.66 - camera.fov) *
    Math.min(1, dt * 3);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  _f.set(G.x, G.y + 1, G.z).project(camera);
  U.uFocus.value.set(
    (_f.x * 0.5 + 0.5) * innerWidth * pr,
    (_f.y * 0.5 + 0.5) * innerHeight * pr,
    camera.position.distanceTo(r.position),
    innerHeight * pr * 0.3,
  );
  if (!title) kit.drive(clamp((-G.z - START) / (goalS() - START), 0, 1), dt);
  U.uSnowK.value += ((WX.on ? 1 : 0) - U.uSnowK.value) * Math.min(1, dt * 2.5);
  course.setNight(kit.night());
  if (course.vil.group.visible && Math.random() < dt * 9) {
    const c = course.vil.chim[(Math.random() * course.vil.chim.length) | 0];
    if (c) dust.emit(c.x, c.y, c.z, 0.25, 0.7, 0, 0.9, 0.35, 3.5, 1);
  } // 굴뚝 연기
  kit.update(dt, G.t, r.position, clamp((G.v / SPD - 8) / 13, 0, 1));
}

// ---- 화면 글자
let hudT = 0;
function hud(dt) {
  hudT -= dt;
  if (hudT > 0) return;
  hudT = 0.1;
  $("spd").textContent = Math.round(G.v * 3.6);
  $("dist").textContent = ((-G.z - G.s0) / 1000).toFixed(2);
  $("goal").textContent = ((goalS() - START) / 1000).toFixed(1);
  $("prog").firstChild.style.width =
    (clamp((-G.z - START) / (goalS() - START), 0, 1) * 100).toFixed(1) + "%";
  $("tm").textContent = mmss(G.time);
  $("air").textContent = G.best ? G.best.toFixed(1) + "초" : "–";
  $("lv").textContent = G.sec;
  if (snd.ctx && snd.wind) {
    const t = snd.ctx.currentTime,
      on = snd.on && G.mode === "run" ? 1 : 0;
    snd.wind.g.gain.setTargetAtTime(
      on * Math.min(0.5, (G.v * G.v * 0.0011) / (SPD * SPD)),
      t,
      0.15,
    );
    snd.wind.fl.frequency.setTargetAtTime(300 + (G.v * 38) / SPD, t, 0.2);
    snd.tire.g.gain.setTargetAtTime(
      on * (G.ground ? Math.min(0.55, (G.v * 0.028) / SPD + G.rough * 0.2) : 0),
      t,
      0.06,
    );
    snd.tire.fl.frequency.setTargetAtTime(
      160 + (G.v * 22) / SPD + G.rough * 300,
      t,
      0.1,
    );
  }
}

// ---- 크기·화질
function resize() {
  const w = innerWidth,
    h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  kit.resize(w, h, pr);
  if (WX.fall) WX.fall.setPx(h * pr * 0.9);
  course.fin.setPx(h * pr * 0.9);
  dust.m.uniforms.uPx.value = motes.m.uniforms.uPx.value = h * pr * 0.9;
}
addEventListener("resize", resize);
resize();
const adapt = { t: 0, n: 0, sum: 0, lvl: 0, bad: 0, base: pr };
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
    pr = adapt.base * [1, 0.85, 0.72, 0.6][adapt.lvl];
    if (adapt.lvl === 3) kit.setBloom(false);
    resize();
  }
}

// ---- 입력
addEventListener("keydown", (e) => {
  I.keys[e.code] = true;
  if (
    (G.mode === "dead" || G.mode === "finish") &&
    (e.code === "Space" || e.code === "Enter")
  )
    restart();
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  if (G.mode === "title" && (e.code === "Space" || e.code === "Enter")) start();
  if (e.code === "KeyT" && G.mode === "title") nextTime();
});
addEventListener("keyup", (e) => {
  I.keys[e.code] = false;
});
let sp = null;
const pad = $("pad");
pad.addEventListener("pointerdown", (e) => {
  if (G.mode === "title") {
    start();
    return;
  }
  sp = { id: e.pointerId, x: e.clientX };
  pad.setPointerCapture(e.pointerId);
});
pad.addEventListener("pointermove", (e) => {
  if (sp && sp.id === e.pointerId)
    I.steer = clamp(
      (e.clientX - sp.x) / (Math.min(innerWidth, innerHeight) * 0.17),
      -1,
      1,
    );
});
const padUp = (e) => {
  if (sp && sp.id === e.pointerId) {
    sp = null;
    I.steer = 0;
  }
};
pad.addEventListener("pointerup", padUp);
pad.addEventListener("pointercancel", padUp);
const hold = (el, key) => {
  const on = (e) => {
      e.preventDefault();
      I[key] = true;
      el.classList.add("on");
      try {
        el.setPointerCapture(e.pointerId);
      } catch (_) {}
    },
    off = () => {
      I[key] = false;
      el.classList.remove("on");
    };
  el.addEventListener("pointerdown", on);
  el.addEventListener("pointerup", off);
  el.addEventListener("pointercancel", off);
};
hold($("jump"), "jump");
hold($("brake"), "brake");
const snowfall = (WX.fall = makeSnowfall(scene, mobile ? 900 : 1700));
snowfall.setPx(innerHeight * pr * 0.9);
function setWeather(on, quick) {
  WX.on = !!on;
  kit.trip = on
    ? [
        [0, "snow"],
        [0.6, "snow"],
        [1, "snowEve"],
      ]
    : null;
  snowfall.set(on ? 1 : 0);
  kit.set(on ? "snow" : WX.prev || "golden", quick ? 0.01 : 1.2);
  $("wx").textContent = on ? "눈 오는 날 ✓" : "눈 오는 날";
  $("wx").classList.toggle("on", !!on);
  $("time").style.display = on ? "none" : "";
  try {
    localStorage.setItem("ridge-dh-wx", on ? "1" : "0");
  } catch (e) {}
}
$("wx").addEventListener("click", () => {
  if (!WX.on) WX.prev = kit.key;
  setWeather(!WX.on);
});
function nextTime() {
  const n = kit.next();
  $("time").textContent = n;
}
$("time").addEventListener("click", nextTime);
$("snd").addEventListener("click", () => {
  snd.on = !snd.on;
  $("snd").textContent = snd.on ? "소리 켬" : "소리 끔";
  if (snd.on) audioInit();
});
function start() {
  if (G.mode !== "title") return;
  newRun();
  G.mode = "run";
  document.body.classList.add("run");
  if (Q.has("sec")) {
    const n = +Q.get("sec");
    ensureSections(FIRST + (n + 2) * 420);
    const T = around(0, 1e9)[n];
    if (T) {
      place(T.a - (+Q.get("back") || 12));
      course.update(-G.z, 99, G.x, G.z);
    }
  }
  if (snd.on) {
    audioInit();
    if (snd.ctx && snd.ctx.state === "suspended")
      snd.ctx.resume().catch(() => {});
  }
}
$("title").addEventListener("click", start);
$("over").addEventListener("click", restart);

// ---- 돌리기
course.update(-G.z, 99, G.x, G.z);
if (Q.has("t")) kit.set(Q.get("t"), 0);
{
  let on = false;
  try {
    on = localStorage.getItem("ridge-dh-wx") === "1";
  } catch (e) {}
  if (Q.has("wx")) on = Q.get("wx") !== "0";
  WX.prev = kit.key;
  if (on) setWeather(true, true);
}
$("time").textContent = PRESETS[kit.key].name;
let last = performance.now();
function frame(now) {
  const ms = now - last;
  last = now;
  const dt = Math.min(0.033, Math.max(0.001, ms / 1000));
  if (!window.__freeze) {
    step(dt);
    hud(dt);
    kit.render();
  }
  govern(ms);
  requestAnimationFrame(frame);
}
// 시험용: 화면 없이 빨리 감기
const _dv = new THREE.Vector3();
window.__mtb = {
  G,
  I,
  kit,
  start,
  height,
  step,
  secAt,
  logGuide,
  logSlip,
  cx,
  dcx,
  restart,
  course,
  // 시험용: 새 판을 짜고 n번째 구간 앞에 놓는다
  goto(n, back = 12) {
    document.body.classList.remove("over");
    document.body.classList.add("run");
    newRun();
    G.mode = "run";
    ensureSections(FIRST + (n + 2) * 420);
    const T = around(0, 1e9)[n];
    place(T.a - back);
    G.v = 20;
    course.update(-G.z, 99, G.x, G.z);
    return T;
  },
  // 자전거·라이더 꼭짓점 중 땅에서 가장 낮은 높이(음수면 땅속)
  depth() {
    let lo = 9;
    bike.root.updateMatrixWorld(true);
    bike.root.traverse((o) => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position,
        st = Math.max(1, Math.floor(p.count / 400));
      for (let i = 0; i < p.count; i += st) {
        _dv.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        const d = _dv.y - height(_dv.x, _dv.z);
        if (d < lo) lo = d;
      }
    });
    return lo;
  },
  sim(sec, fn) {
    for (let t = 0; t < sec; t += 1 / 60) {
      if (fn) fn(t);
      step(1 / 60);
    }
    kit.render();
    return {
      s: -G.z,
      v: G.v,
      x: G.x - cx(-G.z),
      y: G.y,
      ground: G.ground,
      crash: G.crash,
      best: G.best,
      top: G.top,
    };
  },
};
if (Q.has("start")) start();
requestAnimationFrame(frame);
