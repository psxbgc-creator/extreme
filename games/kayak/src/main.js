// 급류 카약 — 숲 골짜기의 강을 타고 호숫가 마을까지. 물살이 배를 실어 가고, 끌어서 방향을 잡고, 누를 때마다 한 번 힘껏 젓는다.
// 손을 떼면 물살에 실려 갈 뿐 알아서 피하지 않는다. 바위에 정면으로 부딪히거나, 큰 폭포를 그냥 넘거나, 소용돌이에 잡히면 뒤집혀 처음부터.
import "../../../engine/i18n.js"; // 화면 글자를 고른 언어로(맨 먼저)
import * as THREE from "three";
import { Scenery, U } from "../../../engine/scenery.js";
import {
  Course,
  ground,
  cx,
  dcx,
  waterY,
  halfW,
  current,
  rapid,
  gorge,
  waveH,
  secAt,
  cleared,
  guide,
  village,
  goalS,
  sections,
  rocks,
  pools,
  drops,
  holes,
  START,
  TOTAL,
  NAMES,
} from "./river.js";
import { makeBoat } from "./boat.js";
import { makeRain } from "../../../engine/weather.js";
const WX = { on: false, k: 1 }; // 비 오는 날: 조작은 같고 물 튀김·물보라만 세진다(k)

const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const mobile = matchMedia("(pointer:coarse)").matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const renderer = new THREE.WebGLRenderer({
  canvas: $("c"),
  antialias: false,
  powerPreference: "high-performance",
});
let pr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(68, 1, 0.3, 4000);
const kit = new Scenery(renderer, scene, camera, {
  shadow: mobile ? 1024 : 2048,
  samples: mobile ? 2 : 4,
  range: 70,
  fogScale: 0.55,
  trip: [
    [0, "day"],
    [0.5, "day"],
    [0.8, "golden"],
    [1, "dusk"],
  ],
});
kit.set("day", 0);
U.uFogFar.value = 1500;
const course = new Course(scene, { low: mobile });
const boat = makeBoat();
scene.add(boat.root);
boat.root.rotation.order = "YXZ";

// ---- 물보라: 중력을 받는 흰 알갱이(노·뱃머리·바위·폭포)와 폭포 밑 물안개
const PN = mobile ? 1500 : 2600;
const spray = (() => {
  const g = new THREE.BufferGeometry(),
    pos = new Float32Array(PN * 3),
    dat = new Float32Array(PN * 3),
    vel = new Float32Array(PN * 3),
    life = new Float32Array(PN),
    age = new Float32Array(PN).fill(9),
    grav = new Float32Array(PN);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aData", new THREE.BufferAttribute(dat, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...U, uPx: { value: 600 } },
    vertexShader: `attribute vec3 aData; uniform float uPx; uniform vec3 uSunDir; varying float vA; varying float vPh; varying float vR;
      void main(){ vR = fract(aData.y * 91.7 + aData.z * 53.1); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = aData.y * (0.6 + aData.x * 1.8) * uPx / max(-mv.z, 0.4);
        vA = aData.z * pow(1.0 - aData.x, 1.3) * smoothstep(0.0, 0.06, aData.x);
        vPh = pow(max(dot(normalize(position - cameraPosition), uSunDir), 0.0), 4.0); }`,
    fragmentShader: `precision highp float; uniform vec3 uGlow; uniform vec3 uHor; varying float vA; varying float vPh; varying float vR;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0; float cl = nz(q * 7.0 + vR * 50.0), dr = nz(q * 19.0 + vR * 90.0);
        float a = smoothstep(1.0, 0.1, r) * (smoothstep(0.35, 0.8, cl) * 0.5 + smoothstep(0.62, 0.78, dr) * 0.75); // 둥근 공이 아니라 물안개 가닥 + 물방울
        if (a < 0.01) discard; vec3 c = vec3(0.93, 0.97, 1.0) * (uHor * 0.5 + 0.5) + uGlow * vPh * 0.5; gl_FragColor = vec4(c, a * vA); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  scene.add(pts);
  let head = 0;
  return {
    m,
    emit(x, y, z, vx, vy, vz, size, a, lf, gr = 9) {
      const i = head;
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
      grav[i] = gr;
    },
    burst(n, x, y, z, vx, vz, sp, up, size, a = 0.7) {
      for (let k = 0; k < n; k++) {
        const an = Math.random() * 6.28,
          s = sp * (0.3 + Math.random());
        this.emit(
          x + Math.cos(an) * 0.2,
          y,
          z + Math.sin(an) * 0.2,
          vx + Math.cos(an) * s,
          up * (0.4 + Math.random()),
          vz + Math.sin(an) * s,
          size * (0.6 + Math.random() * 0.8),
          a,
          0.5 + Math.random() * 0.6,
        );
      }
    },
    update(dt) {
      for (let i = 0; i < PN; i++) {
        if (age[i] >= life[i]) {
          dat[i * 3] = 1;
          continue;
        }
        age[i] += dt;
        const k = i * 3;
        vel[k] *= 1 - dt * 0.8;
        vel[k + 1] -= grav[i] * dt;
        vel[k + 2] *= 1 - dt * 0.8;
        pos[k] += vel[k] * dt;
        pos[k + 1] += vel[k + 1] * dt;
        pos[k + 2] += vel[k + 2] * dt;
        dat[k] = Math.min(1, age[i] / life[i]);
      }
      g.attributes.position.needsUpdate = g.attributes.aData.needsUpdate = true;
    },
  };
})();

// 물기둥: 사방으로 튀는 물방울 + 가운데 솟는 줄기 + 뿌연 물안개 + 수면에 퍼지는 둥근 물결
function crown(x, y, z, vx, vz, pw) {
  pw *= WX.on ? 1.3 : 1;
  const n = Math.round((26 + 80 * pw) * WX.k);
  for (let k = 0; k < n; k++) {
    const an = Math.random() * 6.28,
      sp = (1.8 + 4.5 * pw) * (0.35 + Math.random() * 0.8),
      c = Math.cos(an),
      s = Math.sin(an);
    spray.emit(
      x + c * 0.5,
      y + 0.1,
      z + s * 0.5,
      vx + c * sp,
      (2.8 + 5.5 * pw) * (0.45 + Math.random() * 0.75),
      vz + s * sp,
      0.13 + Math.random() * 0.2,
      0.8,
      0.55 + Math.random() * 0.65,
    );
  }
  for (let k = 0; k < 6 + 12 * pw; k++)
    spray.emit(
      x + (Math.random() - 0.5) * 0.5,
      y + 0.2,
      z + (Math.random() - 0.5) * 0.5,
      vx * 0.7 + (Math.random() - 0.5),
      (5 + 6 * pw) * (0.6 + Math.random() * 0.5),
      vz * 0.7 + (Math.random() - 0.5),
      0.2 + Math.random() * 0.25,
      0.85,
      0.7 + Math.random() * 0.5,
    );
  for (let k = 0; k < 5 + 9 * pw; k++)
    spray.emit(
      x + (Math.random() - 0.5) * 1.6,
      y + 0.4,
      z + (Math.random() - 0.5) * 1.6,
      vx * 0.6 + (Math.random() - 0.5) * 2.5,
      0.8 + Math.random() * 2,
      vz * 0.6 + (Math.random() - 0.5) * 2.5,
      1.5 + Math.random() * 1.9 * pw,
      0.2,
      0.9 + Math.random() * 0.9,
      1.2,
    );
  course.ripple(x, z, 0.55 + pw * 0.5);
}
// ---- 소리(전부 합성): 강물, 폭포 우렁찬 소리, 물 튀는 소리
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
      return { g, fl };
    };
    snd.master = c.createGain();
    snd.master.gain.value = 0.7;
    snd.master.connect(c.destination);
    snd.river = mk("bandpass", 900, 0.5);
    snd.roar = mk("lowpass", 260, 0.7);
    snd.rain = mk("highpass", 2600, 0.3);
    snd.buf = buf;
  } catch (e) {
    snd.ctx = null;
  }
}
function splash(vol = 0.5, f = 1400, len = 0.35) {
  const c = snd.ctx;
  if (!c || !snd.on) return;
  const s = c.createBufferSource();
  s.buffer = snd.buf;
  const fl = c.createBiquadFilter();
  fl.type = "bandpass";
  fl.Q.value = 0.8;
  const g = c.createGain(),
    t = c.currentTime;
  fl.frequency.setValueAtTime(f, t);
  fl.frequency.exponentialRampToValueAtTime(f * 0.35, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(fl);
  fl.connect(g);
  g.connect(snd.master);
  s.start(t, Math.random());
  s.stop(t + len + 0.05);
}
function thump(k) {
  const c = snd.ctx;
  if (!c || !snd.on) return;
  const o = c.createOscillator(),
    g = c.createGain(),
    t = c.currentTime;
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(40, t + 0.16);
  g.gain.setValueAtTime(Math.min(0.7, 0.1 * k), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  o.connect(g);
  g.connect(snd.master);
  o.start(t);
  o.stop(t + 0.26);
}
function chime() {
  const c = snd.ctx;
  if (!c || !snd.on) return;
  [660, 880, 1320].forEach((f, i) => {
    const o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime + i * 0.1;
    o.type = "triangle";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g);
    g.connect(snd.master);
    o.start(t);
    o.stop(t + 0.52);
  });
}

// ---- 상태
const G = {
  mode: "title",
  t: 0,
  s: START,
  d: 0,
  vs: 6,
  vx: 0,
  y: 0,
  vy: 0,
  air: false,
  plunge: false,
  yawRel: 0,
  roll: 0,
  pitch: 0,
  burstT: 0,
  burstCd: 0,
  ph: 0,
  time: 0,
  sec: 0,
  bestDrop: 0,
  grazes: 0,
  wet: 0,
  hold: 0,
  spin: 0,
  deadT: 0,
  endT: 0,
  cause: "",
  top: 0,
  lastSec: -1,
  dip: 0,
  under: false,
  sub: 0,
  seed: 1,
  kick: 0,
  punched: 0,
  eaten: 0,
};
const I = { sx: 0, keys: {} };
const cam = { init: false, shake: 0, yaw: 0, fov: 68 };
const rec = { dist: 0, drop: 0, fin: 0, runs: 0 };
try {
  Object.assign(rec, JSON.parse(localStorage.getItem("rapid-kayak") || "{}"));
} catch (e) {}
const AUTO = Q.has("auto"),
  _v = new THREE.Vector3(),
  _f = new THREE.Vector3(),
  _t = new THREE.Vector3();
const TIPS = [
  [
    1.0,
    "끌어서 방향 — 누를 때마다 한 번 힘껏 젓는다",
    "← → 방향 — Space 로 힘껏 젓기",
  ],
  [
    7,
    "바위는 옆으로 비켜 가자. 정면으로 받으면 뒤집힌다",
    "바위는 옆으로 비켜 가자. 정면으로 받으면 뒤집힌다",
  ],
];

function place(s) {
  Object.assign(G, {
    s,
    d: 0,
    vs: current(s) + 2,
    vx: dcx(s) * current(s),
    y: waterY(s),
    vy: 0,
    air: false,
    plunge: false,
    yawRel: 0,
    roll: 0,
    pitch: 0,
    burstT: 0,
    burstCd: 0,
    hold: 0,
    spin: 0,
    under: false,
    sub: 0,
    kick: 0,
  });
  cam.init = false;
}
function newRun() {
  rec.runs = (rec.runs || 0) + 1;
  G.seed = Q.has("seed") ? +Q.get("seed") : (Math.random() * 1e9) | 0 || 1;
  course.reset(G.seed);
  place(START);
  G.rock = null;
  Object.assign(G, {
    time: 0,
    sec: 0,
    bestDrop: 0,
    grazes: 0,
    wet: 0,
    deadT: 0,
    endT: 0,
    cause: "",
    top: 0,
    lastSec: -1,
    punched: 0,
    eaten: 0,
  });
  course.update(G.s, 99);
}
function toast(txt, cls = "") {
  const e = $("toast");
  e.textContent = txt;
  e.className = "hud " + cls;
  void e.offsetWidth;
  e.classList.add("show");
}
function doStroke() {
  if ((G.mode !== "run" && G.mode !== "title") || G.burstCd > 0 || G.air)
    return;
  G.burstT = 0.62;
  G.burstCd = 0.8;
  G.ph = Math.round(G.ph / Math.PI) * Math.PI + 0.5;
  if (G.mode === "run") splash(0.22, 1900, 0.22);
}
function die(why) {
  if (G.mode === "title") {
    place(START);
    return;
  }
  if (G.mode !== "run") return;
  G.mode = "dead";
  G.deadT = 0;
  G.cause = why;
  cam.shake = 0.8;
  thump(7);
  splash(0.7, 900, 0.7);
  G.wet = 1;
  G.burstT = 0;
  crown(
    cx(G.s) + G.d,
    waterY(G.s),
    -G.s,
    dcx(G.s) * G.vs * 0.4,
    -G.vs * 0.4,
    1.1,
  );
}
function showOver(fin) {
  const dist = Math.round(G.s - START),
    nd = dist > rec.dist;
  if (nd) rec.dist = dist;
  const ndp = G.bestDrop > rec.drop + 0.05;
  if (ndp) rec.drop = G.bestDrop;
  let nt = false;
  if (fin) {
    nt = !rec.fin || G.time < rec.fin;
    if (nt) rec.fin = G.time;
  }
  try {
    localStorage.setItem("rapid-kayak", JSON.stringify(rec));
  } catch (e) {}
  $("oT").textContent = fin ? "마을에 닿았다!" : G.cause;
  document.body.classList.toggle("fin", !!fin);
  $("oSc").textContent = fin ? fmtT(G.time) : dist.toLocaleString() + " m";
  $("oD").textContent = dist.toLocaleString() + " m";
  $("oDr").textContent = G.bestDrop ? G.bestDrop.toFixed(1) + " m" : "–";
  $("oG").textContent = G.grazes + "번";
  $("oV").textContent = Math.round(G.top * 3.6) + " km/h";
  $("oN").style.display = (fin ? nt : nd || ndp) ? "" : "none";
  $("oB").textContent =
    "최고 기록 " +
    rec.dist.toLocaleString() +
    " m · 낙차 " +
    (rec.drop ? rec.drop.toFixed(1) + " m" : "–") +
    (rec.fin ? " · 완주 " + fmtT(rec.fin) : "");
  $("oGo").textContent = fin ? "한 번 더 내려가기" : "처음부터 다시";
  document.body.classList.add("over");
}
const fmtT = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
function restart() {
  if (!document.body.classList.contains("over")) return;
  document.body.classList.remove("over", "fin");
  newRun();
  G.mode = "run";
}

function step(dt) {
  G.t += dt;
  const title = G.mode === "title",
    live = G.mode === "run" || title;
  let sx = clamp(
    I.sx +
      (I.keys.ArrowRight || I.keys.KeyD ? 1 : 0) -
      (I.keys.ArrowLeft || I.keys.KeyA ? 1 : 0),
    -1,
    1,
  );
  if (title || AUTO) {
    const g = guide(G.s, G.d, G.vs);
    sx = clamp((g.d - G.d) * 0.5, -1, 1);
    if (g.tap) doStroke();
  }
  if (!live) sx = 0;
  G.burstT = Math.max(0, G.burstT - dt);
  G.burstCd = Math.max(0, G.burstCd - dt);
  const bk = G.burstT > 0 ? 1 : 0;
  const th = Math.atan(dcx(G.s)),
    sl = dcx(G.s),
    hw = halfW(G.s),
    rap = rapid(G.s),
    cur = current(G.s) * (1 - 0.35 * (G.d / hw) ** 2),
    s0 = G.s;
  if (live) {
    if (!title) {
      const t0 = G.time;
      G.time += dt;
      for (const [at, a, b] of TIPS)
        if (t0 < at && G.time >= at && rec.runs < 3)
          toast(mobile ? a : b, "cool");
    }
    if (!G.air) {
      G.vs +=
        (cur + 2.6 + 5.2 * bk - G.vs) * Math.min(1, dt * (bk ? 4.5 : 2.2));
      // 조종: 물살이 셀수록 배가 말을 늦게 듣는다. 힘껏 젓는 동안에는 확 먹는다. 여울에서는 옆물살이 이리저리 민다
      const cross =
        rap *
        4.6 *
        (Math.sin(G.s * 0.071 + (G.seed % 7)) * 0.6 +
          Math.sin(G.s * 0.173 + G.t * 0.7) * 0.4);
      G.vx +=
        (sl * cur + sx * (5.0 + 2.8 * bk) - G.vx) *
        Math.min(1, dt * (bk ? 4.6 : 2.0 - rap * 0.6));
      G.vx += (cross + G.kick) * dt;
      G.kick *= 1 - Math.min(1, dt * 3);
    }
    // 소용돌이: 가운데로 끌어당기며 돌린다. 힘껏 저으면 덜 끌린다
    let inPool = false;
    for (const p of pools) {
      const ds = G.s - p.s;
      if (ds < -24 || ds > 24) continue;
      const dd = G.d - p.d,
        q = Math.hypot(ds, dd),
        Rr = p.r * 2.1;
      if (q > Rr || q < 0.01) continue;
      const k = (1 - q / Rr) * (bk ? 0.3 : 1) * dt;
      G.vs -= (ds / q) * 24 * k;
      G.vx -= (dd / q) * 24 * k;
      G.vs += (dd / q) * 9 * k;
      G.vx -= (ds / q) * 9 * k;
      G.spin += k * 3;
      if (q < p.r) {
        const dmp = Math.min(1, dt * 5 * (1 - q / p.r + 0.3)) * (bk ? 0.15 : 1);
        G.vs += (1.2 - G.vs) * dmp;
        G.vx += (sl * 1.2 - G.vx) * dmp;
      }
      if (q < p.r * 0.45) inPool = true;
    }
    G.hold = inPool ? G.hold + dt : Math.max(0, G.hold - dt * 2);
    if (G.hold > 0.5) die("소용돌이에 빨려 들어갔다");
    G.vs = Math.max(1.5, G.vs);
    G.s += G.vs * dt;
    G.d += (G.vx - sl * G.vs) * dt;
    G.top = Math.max(G.top, G.vs);
    // 강가: 긁히며 느려질 뿐 뒤집히지는 않는다
    const lim = halfW(G.s) - 0.75;
    if (Math.abs(G.d) > lim) {
      const sg = Math.sign(G.d);
      G.d = sg * lim;
      const into = (G.vx - sl * G.vs) * sg,
        gw = gorge(G.s);
      if (into > 0) {
        G.vx -= into * sg * (1 + (gw > 0.5 && into > 2.2 ? 0.75 : 0));
        if (gw > 0.5 && into > 2.2) {
          G.vs *= 0.9;
          cam.shake = Math.max(cam.shake, 0.4);
          thump(3);
          splash(0.4, 1200, 0.3);
          G.wet = Math.max(G.wet, 0.5);
          crown(
            cx(G.s) + G.d + sg * 0.3,
            waterY(G.s),
            -G.s,
            0,
            -G.vs * 0.3,
            0.3,
          );
          if (!title) toast("벽에 튕겼다!", "hot");
        }
      }
      if (G.vs > cur * 0.55 + 2) G.vs *= 1 - dt * 1.3;
      if (Math.random() < dt * 20)
        spray.burst(
          2,
          cx(G.s) + G.d + sg * 0.3,
          G.y + 0.1,
          -G.s,
          0,
          -G.vs * 0.4,
          1.5,
          2,
          0.16,
          0.5,
        );
    }
    // 바위: 정면이면 뒤집히고, 비껴 맞으면 밀려나며 물이 튄다
    if (!G.air)
      for (const r of rocks) {
        const ds = r.s - G.s;
        if (ds < -1.3 - r.r || ds > 1.5 + r.r) continue;
        const dd = G.d - r.d,
          reach = r.r + 0.42;
        if (Math.abs(dd) >= reach) continue;
        if (Math.abs(dd) < r.r * 0.58 && ds > 0 && G.vs > 4.5 && !r.hit) {
          die("바위에 부딪혔다");
          G.rock = r;
          G.vs = -1.2;
          break;
        }
        const sg = dd >= 0 ? 1 : -1;
        G.d += sg * (reach - Math.abs(dd)) * Math.min(1, dt * 14);
        G.vx += sg * 22 * dt;
        if (!r.hit) {
          r.hit = true;
          G.vs *= 0.84;
          cam.shake = 0.45;
          G.wet = Math.max(G.wet, 0.6);
          G.grazes++;
          thump(4);
          splash(0.5, 1300, 0.4);
          crown(
            cx(r.s) + r.d + sg * r.r,
            waterY(r.s),
            -r.s,
            sl * G.vs * 0.3,
            -G.vs * 0.3,
            0.45,
          );
          G.kick += sg * 6;
          if (!title) toast("바위에 긁혔다!", "hot");
        }
      }
    // 낙차: 큰 폭포는 끝에서 힘껏 저어야(붕 뜨기) 무사히 넘는다
    for (const D of drops) {
      if (!(s0 < D.s && G.s >= D.s)) continue;
      G.air = true;
      G.dropH = D.H;
      G.plunge = D.need && !bk;
      G.vy = D.need ? (bk ? 2.6 : -1.5) : 0.8;
      G.need = D.need;
      G.y = waterY(D.s - 0.3) + 0.05;
      if (bk && D.need && !title) toast("붕!", "hot");
    }
    // 물마루: 힘껏 저으며 들어가면 뚫고 나가고, 그냥 들어가면 물에 먹혀 처박히고 옆으로 내동댕이쳐진다
    if (!G.air)
      for (const h of holes) {
        if (!(s0 < h.s && G.s >= h.s) || Math.abs(G.d - h.d) > h.w) continue;
        const x = cx(G.s) + G.d,
          wy = waterY(G.s);
        if (bk) {
          G.vs *= 0.93;
          G.vy = Math.min(G.vy, -1.6);
          G.wet = Math.max(G.wet, 0.7);
          cam.shake = Math.max(cam.shake, 0.4);
          crown(x, wy + 0.4, -G.s, sl * G.vs * 0.5, -G.vs * 0.5, 0.8);
          splash(0.55, 1300, 0.4);
          thump(3);
          G.punched++;
          if (!title) toast("뚫었다!", "hot");
        } else {
          G.vs = Math.min(G.vs, 3.0);
          G.vy = -4.2;
          G.wet = 1;
          cam.shake = 0.7;
          G.kick += (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 5);
          G.spin += (Math.random() < 0.5 ? -1 : 1) * 2.2;
          crown(x, wy + 0.4, -G.s, sl * 2, -2, 1.3);
          splash(0.8, 800, 0.8);
          thump(7);
          G.eaten++;
          if (!title) toast("물마루에 먹혔다! — 들어갈 때 힘껏 젓기", "hot");
        }
      }
    const surf = waterY(G.s) + waveH(G.s, G.d, G.t);
    if (G.air) {
      G.vy -= 13 * dt;
      G.y += G.vy * dt;
      if (G.y <= surf) {
        G.air = false;
        const x = cx(G.s) + G.d,
          big = G.dropH > 2;
        G.vy = Math.max(-6.5, G.vy * (big ? 0.6 : 0.4));
        crown(x, surf, -G.s, sl * G.vs * 0.5, -G.vs * 0.5, big ? 1.5 : 0.6);
        if (big)
          crown(
            x - Math.sin(th) * 1.5,
            surf,
            -G.s + Math.cos(th) * 1.5,
            0,
            -G.vs * 0.2,
            1.0,
          );
        G.wet = big ? 1 : 0.7;
        cam.shake = big ? 0.8 : 0.3;
        thump(big ? 8 : 3);
        splash(big ? 0.85 : 0.4, 1000, big ? 0.9 : 0.4);
        if (G.plunge) die("폭포에 처박혔다");
        else {
          G.vs *= 0.86;
          if (G.need) {
            G.bestDrop = Math.max(G.bestDrop, G.dropH);
            if (!title) toast("낙차 " + G.dropH.toFixed(1) + " m!", "hot");
          }
        }
      }
    }
    // 뜨는 힘: 용수철처럼 수면을 따라가되 한 박자 늦는다. 그래서 물결 마루를 뚫고, 떨어지면 잠겼다가 솟아오른다
    else {
      G.vy += (62 * (surf - G.y) - 6.6 * G.vy) * dt;
      G.y += G.vy * dt;
      if (G.y < surf - 1.2) {
        G.y = surf - 1.2;
        G.vy = Math.max(G.vy, 0);
      }
      if (G.y > surf + 0.5) {
        G.y = surf + 0.5;
        G.vy = Math.min(G.vy, 0);
      }
    }
    G.sub = surf - G.y;
    if (!G.under && G.sub > 0.26) {
      G.under = true;
      G.wet = Math.max(G.wet, 0.75);
      const x = cx(G.s) + G.d;
      for (const sg of [-1, 1])
        for (let k = 0; k < 12; k++)
          spray.emit(
            x + Math.cos(th) * sg * 0.3,
            surf + 0.1,
            -G.s - Math.sin(th) * sg * 0.3,
            Math.cos(th) * sg * (2.5 + Math.random() * 3.5) +
              Math.sin(th) * G.vs * 0.5,
            1.5 + Math.random() * 3,
            Math.sin(th) * sg * (2.5 + Math.random() * 3.5) -
              Math.cos(th) * G.vs * 0.5,
            0.15 + Math.random() * 0.2,
            0.75,
            0.5 + Math.random() * 0.4,
          );
      splash(0.35, 700, 0.35);
    }
    if (G.under && G.sub < 0.05) {
      G.under = false;
      const x = cx(G.s) + G.d;
      crown(
        x + Math.sin(th) * 0.8,
        surf,
        -G.s - Math.cos(th) * 0.8,
        sl * G.vs * 0.6,
        -G.vs * 0.6,
        0.35 + Math.min(0.6, Math.max(0, G.vy) * 0.2),
      );
      splash(0.3, 1700, 0.3);
    }
    // 자세
    const slp =
        (waterY(G.s + 1.3) +
          waveH(G.s + 1.3, G.d, G.t) -
          waterY(G.s - 1.3) -
          waveH(G.s - 1.3, G.d, G.t)) /
        2.6,
      pt = G.air ? (G.plunge ? -0.95 : 0.1) : Math.atan(slp);
    G.pitch +=
      (clamp(pt, -1.1, 0.6) - G.pitch) * Math.min(1, dt * (G.air ? 5 : 10));
    G.roll +=
      (sx * 0.32 +
        rap * 0.2 * Math.sin(G.t * 3.1 + G.s * 0.4) +
        clamp(G.kick * 0.03, -0.45, 0.45) -
        G.roll) *
      Math.min(1, dt * 6);
    G.yawRel +=
      (Math.atan2(G.vx - sl * G.vs, G.vs + 3) * 0.9 +
        sx * 0.22 +
        rap * 0.16 * Math.sin(G.t * 1.9 + G.s * 0.23) -
        G.yawRel) *
      Math.min(1, dt * 5);
    // 구간 안내·통과
    if (!title) {
      const S = secAt(G.s + 30);
      if (S && S.n !== G.lastSec && S.type < 5) {
        G.lastSec = S.n;
        toast(
          NAMES[S.type] +
            (S.type === 2
              ? S.tier
                ? " 셋 — 떨어질 때마다 힘껏 젓기!"
                : " — 끝에서 힘껏 젓기!"
              : S.type === 4
                ? " — 힘껏 저어 벗어나자"
                : S.type === 0
                  ? " — 물마루는 힘껏 저어 뚫기"
                  : ""),
          "cool",
        );
      }
      const c = cleared(G.s);
      if (c > G.sec) {
        G.sec = c;
        chime();
      }
      if (G.s >= goalS()) {
        G.mode = "fin";
        G.endT = 0;
        chime();
        setTimeout(chime, 300);
        toast("도착!", "hot");
        course.fin.celebrate(cx(G.s) + G.d, G.y + 1.5, -G.s - 4, 1);
      }
    } else if (G.s > goalS() - 40) place(START);
  } else if (G.mode === "dead") {
    G.deadT += dt;
    G.vs += (current(G.s) * 0.6 - G.vs) * Math.min(1, dt * 2);
    G.s += G.vs * dt;
    if (G.rock) {
      // 바위 속으로 떠밀려 들어가지 않게: 앞에서 막히고, 옆으로 밀려나 바위를 벗어나면 다시 흘러간다
      const r = G.rock,
        dd = G.d - r.d,
        reach = r.r + 0.75;
      if (Math.abs(dd) < reach) {
        G.s = Math.min(G.s, r.s - r.r - 0.95);
        G.d += (dd >= 0 ? 1 : -1) * dt * 1.6;
      } else G.rock = null;
    }
    G.vx *= 1 - dt * 2;
    G.roll += (Math.PI - G.roll) * Math.min(1, dt * 5);
    G.pitch *= 1 - dt * 3;
    G.y +=
      (waterY(G.s) + waveH(G.s, G.d, G.t) - 0.05 - G.y) * Math.min(1, dt * 10);
    const lim = halfW(G.s) - 0.8;
    G.d = clamp(G.d, -lim, lim);
    if (G.deadT > 1.4 && !document.body.classList.contains("over"))
      showOver(false);
  } else if (G.mode === "fin") {
    G.endT += dt;
    G.vs += (1.6 - G.vs) * Math.min(1, dt * 0.8);
    G.s += G.vs * dt;
    G.d += (G.vx - sl * G.vs) * dt * 0.3;
    G.vx *= 1 - dt;
    G.roll *= 1 - dt * 3;
    G.yawRel *= 1 - dt * 2;
    G.y += (waterY(G.s) + waveH(G.s, G.d, G.t) - G.y) * Math.min(1, dt * 10);
    if (G.endT > 4.2 && !document.body.classList.contains("over"))
      showOver(true);
  }
  G.wet = Math.max(0, G.wet - dt * 0.35);
  G.spin *= 1 - dt * 2;

  // 배와 노
  const bx = cx(G.s) + G.d,
    bz = -G.s,
    r = boat.root,
    yaw = th + G.yawRel + G.spin * 0.25;
  r.position.set(bx, G.y - 0.09, bz);
  r.rotation.set(G.pitch, -yaw, 0);
  boat.tilt.rotation.z = -G.roll;
  const fx = Math.sin(yaw),
    fz = -Math.cos(yaw),
    rate = live ? (bk ? 12 : G.air ? 0 : 4.6) : G.mode === "fin" ? 2 : 0;
  G.ph += rate * dt;
  const P = boat.pose(G.ph, sx, bk);
  r.updateMatrixWorld(true);
  if (live && P.dip > 0.35 && !G.air) {
    _t.copy(P.tip);
    _t.y = 0;
    boat.tilt.localToWorld(_t);
    const n = bk ? 3 : Math.random() < 0.5 ? 1 : 0;
    for (let k = 0; k < n; k++)
      spray.emit(
        _t.x,
        G.y + 0.1,
        _t.z,
        -fx * (2 + Math.random() * 3) + (Math.random() - 0.5) * 2,
        1.5 + Math.random() * (bk ? 4 : 2),
        -fz * (2 + Math.random() * 3) + (Math.random() - 0.5) * 2,
        0.12 + Math.random() * 0.12,
        0.7,
        0.4 + Math.random() * 0.3,
      );
  }
  // 뱃머리 물보라: 여울이 셀수록, 빨리 저을수록
  if (live && !G.air) {
    const bury = clamp(G.sub * 3.2, 0, 1.6),
      pw = (rap * 0.9 + bk * 0.8 + 0.15 + bury) * WX.k + (WX.on ? 0.25 : 0),
      n = Math.random() < pw * 0.9 ? (pw > 1.6 ? 5 : pw > 0.8 ? 3 : 1) : 0;
    for (let k = 0; k < n; k++) {
      const sg = Math.random() < 0.5 ? -1 : 1;
      spray.emit(
        bx + fx * 1.15 + fz * sg * 0.15,
        Math.max(G.y, G.y + G.sub) + 0.08,
        bz + fz * 1.15 - fx * sg * 0.15,
        fx * G.vs * 0.55 - fz * sg * (1.5 + Math.random() * 2),
        1.2 + Math.random() * 2.5 * pw,
        fz * G.vs * 0.55 + fx * sg * (1.5 + Math.random() * 2),
        0.14 + Math.random() * 0.16,
        0.65,
        0.35 + Math.random() * 0.35,
      );
    }
  }
  // 폭포 밑 물안개와 떨어지는 물방울, 바위에 부서지는 물
  for (const D of drops) {
    const ds = D.s - G.s;
    if (ds < -50 || ds > 220) continue;
    const hwD = halfW(D.s + 3),
      n = D.need ? 3 : 1;
    for (let k = 0; k < n; k++) {
      const dd = (Math.random() * 2 - 1) * hwD,
        s = D.s + 2.4 + Math.random() * 2,
        x = cx(s) + dd,
        wy = waterY(s);
      spray.emit(
        x,
        wy + 0.2,
        -s,
        (Math.random() - 0.5) * 1.5,
        0.6 + Math.random() * 1.6 * D.H * 0.5,
        -1 - Math.random() * 2,
        1.4 + Math.random() * 1.8 * Math.min(2, D.H * 0.5),
        0.16,
        1.6 + Math.random() * 1.4,
        -0.15,
      );
      if (ds < 90)
        spray.emit(
          x,
          wy + 0.2,
          -s,
          (Math.random() - 0.5) * 3,
          2 + Math.random() * 3,
          -2 - Math.random() * 3,
          0.16 + Math.random() * 0.2,
          0.7,
          0.5 + Math.random() * 0.4,
        );
    }
  }
  for (const k of rocks) {
    const ds = k.s - G.s;
    if (ds < -8 || ds > 70 || Math.random() > (WX.on ? 0.6 : 0.3)) continue;
    const cu = current(k.s),
      an = Math.random() * 2.4 - 1.2,
      x = cx(k.s) + k.d + Math.sin(an) * k.r,
      s = k.s - Math.cos(an) * k.r * 0.9;
    spray.emit(
      x,
      waterY(s) + 0.15,
      -s,
      Math.sin(an) * 2.2,
      1 + Math.random() * 2 * (cu / 9),
      Math.cos(an) * 1.0 - 0.5,
      0.14 + Math.random() * 0.18,
      0.6,
      0.4 + Math.random() * 0.3,
    );
  }
  if (
    course.vil.group.visible &&
    course.vil.chim.length &&
    Math.random() < dt * 8
  ) {
    const c = course.vil.chim[(Math.random() * course.vil.chim.length) | 0];
    spray.emit(c.x, c.y, c.z, 0.4, 1.2, 0, 1.6, 0.2, 4, -0.1);
  }
  // 비: 빗줄기는 배 속도만큼 눕고, 수면 곳곳에 빗방울이 튀며, 렌즈가 늘 젖어 있다
  if (WX.on) {
    rain.vel(Math.sin(th) * G.vs, 0, -Math.cos(th) * G.vs);
    G.wet = Math.max(G.wet, 0.42 + 0.06 * Math.sin(G.t * 0.7));
    for (let k = 0; k < 7; k++) {
      const an = Math.random() * 6.28,
        rd = 1.5 + Math.random() * 13,
        x = bx + Math.sin(th) * 7 + Math.cos(an) * rd,
        z = bz - Math.cos(th) * 7 + Math.sin(an) * rd,
        s = -z;
      spray.emit(
        x,
        waterY(s) + waveH(s, x - cx(s), G.t) + 0.04,
        z,
        (Math.random() - 0.5) * 0.8,
        1.1 + Math.random() * 1.3,
        (Math.random() - 0.5) * 0.8,
        0.06 + Math.random() * 0.05,
        0.6,
        0.2 + Math.random() * 0.12,
      );
    }
  }
  course.waterMat.uniforms.uRain.value +=
    ((WX.on ? 1 : 0) - course.waterMat.uniforms.uRain.value) *
    Math.min(1, dt * 2);
  course.update(G.s, 1);
  course.tick(dt);
  spray.update(dt);
  const wu = course.waterMat.uniforms;
  wu.uBoat.value.set(bx, bz, -fx, -fz);
  wu.uBoatK.value = G.mode === "dead" ? 0.2 : 0.34 + 0.4 * bk;

  // 카메라: 물길을 따라 배 뒤 위에서. 폭포에서는 조금 물러나 떨어지는 모습이 보이게
  const port = innerHeight > innerWidth,
    g = gorge(G.s),
    backT = (5.4 + (G.air ? 1.6 : 0) + bk * 0.7) * (port ? 1.15 : 1);
  cam.back =
    cam.back === undefined
      ? backT
      : cam.back + (backT - cam.back) * Math.min(1, dt * 3);
  let dy = th + G.yawRel * 0.35 - cam.yaw;
  cam.yaw += dy * Math.min(1, dt * 3.2);
  if (!cam.init) cam.yaw = th;
  let orbit = 0;
  if (G.mode === "fin") orbit = G.endT * 0.3;
  if (G.mode === "dead") orbit = G.deadT * 0.25;
  const cyw = cam.yaw + orbit + (Q.has("look") ? Math.PI : 0),
    cfx = Math.sin(cyw),
    cfz = -Math.cos(cyw);
  _v.set(
    bx - cfx * cam.back,
    G.y + 2.25 + (G.air ? 0.7 : 0),
    bz - cfz * cam.back,
  );
  const gy = Math.max(ground(_v.x, _v.z) + 0.9, waterY(-_v.z) + 1.0);
  if (_v.y < gy) _v.y = gy;
  if (!cam.init) {
    camera.position.copy(_v);
    cam.init = true;
  } else {
    camera.position.x += cfx * 0 + Math.sin(th) * G.vs * dt * (live ? 1 : 0);
    camera.position.z += -Math.cos(th) * G.vs * dt * (live ? 1 : 0);
    camera.position.lerp(_v, 1 - Math.exp(-dt * 7));
  }
  cam.shake = Math.max(0, cam.shake - dt * 1.6);
  const sh = cam.shake * 0.5 + rap * 0.035 * (live ? 1 : 0);
  camera.lookAt(
    bx + cfx * 6.5 + (Math.random() - 0.5) * sh,
    G.y + 0.7 + (Math.random() - 0.5) * sh,
    bz + cfz * 6.5,
  );
  const fov = (port ? 82 : 66) + clamp((G.vs - 8) * 0.9, -3, 9) + bk * 4;
  cam.fov += (fov - cam.fov) * Math.min(1, dt * 4);
  camera.fov = cam.fov;
  camera.updateProjectionMatrix();
  const prog = clamp((G.s - START) / (goalS() - START), 0, 1);
  kit.drive(title ? 0 : prog, dt);
  course.setNight(kit.night());
  kit.finish.uniforms.uWet.value = G.wet;
  kit.finish.uniforms.uBoost.value +=
    ((bk ? 0.5 : 0) - kit.finish.uniforms.uBoost.value) * Math.min(1, dt * 6);
  _f.set(bx, G.y, bz);
  kit.update(dt, G.t, _f, clamp((G.vs - 9) / 10, 0, 0.7) + bk * 0.3);
}

let hudT = 0;
function hud(dt) {
  hudT -= dt;
  if (hudT > 0) return;
  hudT = 0.1;
  $("sc").textContent = Math.max(0, Math.round(G.s - START)).toLocaleString();
  $("spd").textContent = Math.round(G.vs * 3.6);
  $("lv").textContent = G.sec;
  $("dr").textContent = G.bestDrop ? G.bestDrop.toFixed(1) : "–";
  $("prog").firstChild.style.width =
    (clamp((G.s - START) / (goalS() - START), 0, 1) * 100).toFixed(1) + "%";
  if (snd.ctx && snd.river) {
    const t = snd.ctx.currentTime,
      on = snd.on && G.mode !== "title" ? 1 : 0,
      rap = rapid(G.s);
    let near = 0;
    for (const D of drops) {
      const ds = D.s - G.s;
      if (ds > -40 && ds < 160)
        near = Math.max(near, (1 - Math.abs(ds) / 160) * Math.min(1, D.H / 3));
    }
    snd.river.g.gain.setTargetAtTime(on * (0.1 + rap * 0.34), t, 0.3);
    snd.river.fl.frequency.setTargetAtTime(700 + rap * 900, t, 0.3);
    snd.roar.g.gain.setTargetAtTime(on * near * near * 0.9, t, 0.25);
    snd.rain.g.gain.setTargetAtTime(on * (WX.on ? 0.11 : 0), t, 0.4);
  }
}

const rain = makeRain(scene, mobile ? 700 : 1200),
  DAY_TRIP = [
    [0, "day"],
    [0.5, "day"],
    [0.8, "golden"],
    [1, "dusk"],
  ],
  RAIN_TRIP = [
    [0, "rain"],
    [0.7, "rain"],
    [1, "rainEve"],
  ];
function setWeather(on, quick) {
  WX.on = !!on;
  WX.k = on ? 1.7 : 1;
  kit.trip = on ? RAIN_TRIP : DAY_TRIP;
  kit.set(on ? "rain" : "day", quick ? 0.01 : 1.2);
  rain.set(on ? 1 : 0);
  kit.finish.uniforms.uRays.value = on ? 0 : 1;
  kit.finish.uniforms.uFocus.value = on ? 0.42 : 0;
  $("wx").textContent = on ? "비 오는 날 ✓" : "비 오는 날";
  $("wx").classList.toggle("on", !!on);
  try {
    localStorage.setItem("rapid-kayak-wx", on ? "1" : "0");
  } catch (e) {}
}
$("wx").addEventListener("click", () => setWeather(!WX.on));
function resize() {
  const w = innerWidth,
    h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  kit.resize(w, h, pr);
  spray.m.uniforms.uPx.value = h * pr * 0.9;
  course.fin.setPx(h * pr * 0.9);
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

// ---- 입력: 끌기 = 방향, 누를 때마다 = 힘껏 한 번 젓기
addEventListener("keydown", (e) => {
  if (e.repeat) return;
  I.keys[e.code] = true;
  if (
    ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
      e.code,
    )
  )
    e.preventDefault();
  if (G.mode === "title" && (e.code === "Space" || e.code === "Enter"))
    return start();
  if (
    document.body.classList.contains("over") &&
    (e.code === "Space" || e.code === "Enter")
  )
    return restart();
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW")
    doStroke();
});
addEventListener("keyup", (e) => {
  I.keys[e.code] = false;
});
let dp = null;
const pad = $("pad");
pad.addEventListener("pointerdown", (e) => {
  if (G.mode === "title") return start();
  doStroke();
  dp = { id: e.pointerId, x: e.clientX };
  try {
    pad.setPointerCapture(e.pointerId);
  } catch (_) {}
});
pad.addEventListener("pointermove", (e) => {
  if (!dp || dp.id !== e.pointerId) return;
  const k = Math.min(innerWidth, innerHeight) * 0.18;
  I.sx = clamp((e.clientX - dp.x) / k, -1, 1);
});
const padUp = (e) => {
  if (dp && dp.id === e.pointerId) {
    dp = null;
    I.sx = 0;
  }
};
pad.addEventListener("pointerup", padUp);
pad.addEventListener("pointercancel", padUp);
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
  if (snd.on) {
    audioInit();
    if (snd.ctx && snd.ctx.state === "suspended")
      snd.ctx.resume().catch(() => {});
  }
  if (Q.has("sec")) {
    const T = +Q.get("sec") >= TOTAL ? village() : sections()[+Q.get("sec")];
    if (T) {
      place(T.a - (+Q.get("back") || 60));
      course.update(G.s, 99);
    }
  }
}
$("title").addEventListener("click", start);
$("over").addEventListener("click", restart);

course.reset(Q.has("seed") ? +Q.get("seed") : 4242);
place(START);
course.update(G.s, 99);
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
window.__kayak = {
  G,
  I,
  kit,
  course,
  start,
  restart,
  step,
  guide,
  doStroke,
  sections,
  village,
  rocks: () => rocks,
  pools: () => pools,
  drops: () => drops,
  halfW,
  current,
  goto(n, back = 60) {
    document.body.classList.remove("over", "fin");
    document.body.classList.add("run");
    newRun();
    G.mode = "run";
    const T = n >= TOTAL ? village() : sections()[n];
    place(T.a - back);
    course.update(G.s, 99);
    return T;
  },
};
{
  let on = false;
  try {
    on = localStorage.getItem("rapid-kayak-wx") === "1";
  } catch (e) {}
  if (Q.has("wx")) on = Q.get("wx") !== "0";
  if (on) setWeather(true, true);
}
if (Q.has("start")) start();
requestAnimationFrame(frame);
