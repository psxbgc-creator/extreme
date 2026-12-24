// 새벽 활강 — 윙슈트. 산꼭대기에서 뛰어내려 지형에 아슬아슬하게 붙어 날며 호숫가 마을에 착지한다.
// 조작: 끌기(좌우 = 방향, 위아래 = 띄우기/급강하) + 스킬 셋(좌우 두 번 탭 = 배럴 롤 회피, 부스트, 집중).
import "../../../engine/i18n.js"; // 화면 글자를 고른 언어로(맨 먼저)
import * as THREE from "three";
import { Scenery, U, PRESETS } from "../../../engine/scenery.js";
import {
  Course,
  ground,
  cx,
  dcx,
  centerY,
  secAt,
  cleared,
  guide,
  village,
  goalS,
  START,
  TOTAL,
  CEIL,
  NAMES,
} from "./terrain.js";
import { makeFlyer } from "./flyer.js";
import { around } from "./terrain.js";

const LAND_BEFORE = 14; // 결승 문에서 이만큼 앞이 내려앉을 자리
const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const mobile = matchMedia("(pointer:coarse)").matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const renderer = new THREE.WebGLRenderer({
  canvas: $("c"),
  antialias: false,
  powerPreference: "high-performance",
});
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(72, 1, 0.5, 6000);
const kit = new Scenery(renderer, scene, camera, {
  shadow: mobile ? 1024 : 2048,
  samples: mobile ? 2 : 4,
  range: 170,
  fogScale: 0.2,
  trip: [
    [0, "dusk"],
    [0.34, "golden"],
    [1, "day"],
  ],
});
U.uFogFar.value = 3000;
const course = new Course(scene, { low: mobile });
const fly = makeFlyer();
scene.add(fly.root);
const SPD = 1;

// ---- 먼지와 공중의 빛 알갱이
const PN = 420;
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
    vertexShader: `attribute vec3 aData; attribute float aTint; varying float vT; varying float vR; uniform float uPx; uniform vec3 uSunDir; varying float vA; varying float vPh;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = aData.y * (0.5 + aData.x * 2.6) * uPx / max(-mv.z, 0.5);
        vR = fract(aData.y * 91.7 + aData.z * 53.1); vT = aTint; vA = aData.z * pow(1.0 - aData.x, 1.4) * smoothstep(0.0, 0.08, aData.x);
        vPh = pow(max(dot(normalize(position - cameraPosition), uSunDir), 0.0), 3.0); }`,
    fragmentShader: `precision highp float; uniform vec3 uCol; uniform vec3 uGlow; uniform vec3 uHor; varying float vA; varying float vPh; varying float vT; varying float vR;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0; float a = smoothstep(1.0, 0.0, r); a *= a; float cl = nz(q * 5.0 + vR * 50.0) * 0.6 + nz(q * 12.0 + vR * 90.0) * 0.4; a *= smoothstep(0.3, 0.75, cl) * 0.7; // 가닥진 먼지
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
      tin[i] = tint;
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

// ---- 바람 줄기: 공중에 멈춰 있는 가는 선들이 속도만큼 길게 스쳐 지나간다
const wind = (() => {
  const n = mobile ? 110 : 190,
    g = new THREE.BufferGeometry(),
    p = new Float32Array(n * 6),
    e = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = Math.random(),
      y = Math.random(),
      z = Math.random();
    p.set([x, y, z, x, y, z], i * 6);
    e[i * 2 + 1] = 1;
  }
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("aEnd", new THREE.BufferAttribute(e, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      ...U,
      uDir: { value: new THREE.Vector3(0, 0, -1) },
      uLen: { value: 0 },
      uA: { value: 0 },
    },
    vertexShader: `attribute float aEnd; uniform vec3 uDir; uniform float uLen; uniform float uA; varying float vA;
      void main(){ vec3 B = vec3(36.0, 24.0, 70.0); vec3 w = mod(position * B - cameraPosition + B * 0.5, B) - B * 0.5; vec3 wp = cameraPosition + w - uDir * uLen * aEnd * (0.5 + fract(position.x * 31.7));
        vec4 mv = viewMatrix * vec4(wp, 1.0); gl_Position = projectionMatrix * mv; float rad = length(mv.xy) / max(-mv.z, 0.5);
        vA = uA * (1.0 - aEnd) * smoothstep(0.12, 0.45, rad) * smoothstep(35.0, 18.0, length(w)) * smoothstep(1.5, 5.0, -mv.z) * (0.4 + 0.6 * fract(position.y * 17.3)); }`,
    fragmentShader: `precision highp float; uniform vec3 uHor; varying float vA; void main(){ gl_FragColor = vec4((uHor * 0.5 + 0.55) * vA, 1.0); }`,
  });
  const ls = new THREE.LineSegments(g, m);
  ls.frustumCulled = false;
  scene.add(ls);
  return { m };
})();
// ---- 날개 끝 자취: 양쪽 날개 끝에서 가늘게 끌려 나오는 흰 띠
const trails = (() => {
  const H = 9,
    mk = () => {
      const g = new THREE.BufferGeometry(),
        pos = new Float32Array(H * 6),
        al = new Float32Array(H * 2),
        idx = [];
      for (let i = 0; i < H - 1; i++)
        idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("aA", new THREE.BufferAttribute(al, 1));
      g.setIndex(idx);
      return { g, pos, al, pts: new Float32Array(H * 3), n: 0 };
    };
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { ...U },
    vertexShader: `attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp float; uniform vec3 uHor; uniform vec3 uGlow; varying float vA; void main(){ gl_FragColor = vec4((uHor * 0.45 + uGlow * 0.3 + 0.4) * vA, 1.0); }`,
  });
  const T = [mk(), mk()];
  for (const t of T) {
    const me = new THREE.Mesh(t.g, m);
    me.frustumCulled = false;
    scene.add(me);
  }
  const a = new THREE.Vector3(),
    d = new THREE.Vector3(),
    c = new THREE.Vector3(),
    s = new THREE.Vector3();
  return {
    reset() {
      for (const t of T) t.n = 0;
    },
    push(k, x, y, z, str, cp) {
      const t = T[k],
        P = t.pts;
      P.copyWithin(3, 0, (H - 1) * 3);
      P[0] = x;
      P[1] = y;
      P[2] = z;
      t.n = Math.min(H, t.n + 1);
      t.str = t.str === undefined ? str : t.str + (str - t.str) * 0.2;
      for (let i = 0; i < H; i++) {
        const j = Math.min(i, t.n - 1),
          j2 = Math.min(j + 1, t.n - 1),
          j0 = Math.max(j - 1, 0);
        a.set(P[j * 3], P[j * 3 + 1], P[j * 3 + 2]);
        d.set(
          P[j0 * 3] - P[j2 * 3],
          P[j0 * 3 + 1] - P[j2 * 3 + 1],
          P[j0 * 3 + 2] - P[j2 * 3 + 2],
        );
        c.copy(cp).sub(a);
        s.crossVectors(d, c);
        const l = s.length();
        if (l > 1e-5) s.multiplyScalar(1 / l);
        else s.set(0, 1, 0);
        const f = i / (H - 1),
          wd = (0.02 + 0.05 * f) * (0.7 + t.str * 0.6);
        t.pos.set(
          [
            a.x + s.x * wd,
            a.y + s.y * wd,
            a.z + s.z * wd,
            a.x - s.x * wd,
            a.y - s.y * wd,
            a.z - s.z * wd,
          ],
          i * 6,
        );
        const al =
          i >= t.n
            ? 0
            : t.str * 0.55 * Math.pow(1 - f, 2.6) * Math.min(1, i / 1.5);
        t.al[i * 2] = t.al[i * 2 + 1] = al;
      }
      t.g.attributes.position.needsUpdate =
        t.g.attributes.aA.needsUpdate = true;
    },
  };
})();
const fxS = { boost: 0, focus: 0 };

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

// ---- 상태
const G0 = -0.36; // 손을 놓았을 때의 활공각(골짜기 평균 기울기와 같다)
const gamUp = (v) => clamp(-0.1 + (v - 45) * 0.022, -0.1, 0.45); // 당겼을 때 올라갈 수 있는 각: 빠를수록 더 치솟는다
const WX = { on: false }; // 밤 비행
const G = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  gam: G0,
  v: 48,
  roll: 0,
  lat: 0,
  spin: 0,
  spinDir: 0,
  rollCd: 0,
  boostT: 0,
  focusT: 0,
  gauge: 0,
  score: 0,
  mult: 1,
  streak: 0,
  away: 0,
  nm: 99,
  nmKind: 0,
  grazes: 0,
  top: 0,
  mode: "title",
  t: 0,
  deadT: 0,
  endT: 0,
  time: 0,
  sec: 0,
  seed: 1,
  warn: 0,
  c: 99,
  agl: 99,
  bonus: 0,
  cause: "",
};
const I = { sx: 0, py: 0, keys: {}, roll: 0, boost: false, focus: false };
const cam = { init: false, shake: 0, fov: 72 };
const P = { c: 99, hit: 0, kind: 0, g: 0 },
  PP = { c: 99, hit: 0, kind: 0, g: 0 };
const rec = { score: 0, fin: 0 };
try {
  Object.assign(rec, JSON.parse(localStorage.getItem("dawn-wing") || "{}"));
} catch (e) {}
const TIPS = [
  [
    1.2,
    "끌어서 조종 — 땅 가까이 붙을수록 점수",
    "방향키로 조종 — 땅 가까이 붙을수록 점수",
  ],
  [6, "좌우를 두 번 탭하면 배럴 롤 회피", "← ← / → → 로 배럴 롤 회피"],
  [11, "스릴이 차면 부스트 · 집중", "스릴이 차면 Space 부스트 · Shift 집중"],
];
function place(s, agl = 55) {
  G.z = -s;
  G.x = cx(s);
  G.y = ground(G.x, G.z) + agl;
  G.yaw = Math.atan(dcx(s));
  G.gam = G0;
  G.v = 48;
  G.roll = G.lat = G.spin = 0;
  G.rollCd = G.boostT = G.focusT = 0;
  cam.init = false;
  fly.chute.visible = false;
  G.hang = 0;
  G.chuteT = 0;
  if (typeof trails !== "undefined") trails.reset();
}
function newRun() {
  rec.runs = (rec.runs || 0) + 1;
  G.seed = Q.has("seed") ? +Q.get("seed") : (Math.random() * 1e9) | 0 || 1;
  course.reset(G.seed);
  fly.fell.reset();
  place(START);
  Object.assign(G, {
    gauge: 0,
    score: 0,
    mult: 1,
    streak: 0,
    away: 0,
    grazes: 0,
    top: 0,
    time: 0,
    sec: 0,
    nm: 99,
    deadT: 0,
    endT: 0,
    bonus: 0,
  });
  course.update(-G.z, 99);
}
function toast(txt, cls = "") {
  const e = $("toast");
  e.textContent = txt;
  e.className = "hud " + cls;
  void e.offsetWidth;
  e.classList.add("show");
}

// ---- 길잡이 조종(제목 화면의 자동 비행, 시험용 봇)
function pilot() {
  const s = -G.z,
    g = guide(s),
    th = Math.atan(dcx(s)),
    d = G.x - cx(s),
    des = th + clamp((g.d - d) * 0.014, -0.55, 0.55),
    sx = clamp((des - G.yaw) * 3, -1, 1);
  const fx = Math.sin(G.yaw),
    fz = -Math.cos(G.yaw);
  let need = -9;
  for (const t of [0.3, 0.6, 1.0, 1.5, 2.2]) {
    const dist = G.v * t,
      gy = ground(G.x + fx * dist, G.z + fz * dist) + g.agl;
    need = Math.max(need, Math.atan2(gy - G.y, dist));
  }
  // 앞에 나무·바위가 있으면 여유가 더 큰 쪽으로 피한다
  let sx2 = sx;
  const rx = -fz,
    rz = fx,
    sg = Math.sin(G.gam);
  for (const t of [0.4, 0.8, 1.2]) {
    const d2 = G.v * t,
      px = G.x + fx * d2,
      pz = G.z + fz * d2,
      pyy = G.y + G.v * sg * t;
    course.probe(px, pyy, pz, PP);
    if (PP.c < 10 && PP.kind >= 1 && PP.kind <= 3) {
      course.probe(px + rx * 16, pyy, pz + rz * 16, PP);
      const cr = PP.c;
      course.probe(px - rx * 16, pyy, pz - rz * 16, PP);
      sx2 = cr >= PP.c ? 1 : -1;
      break;
    }
  }
  const up = gamUp(G.v),
    py =
      need > G0
        ? clamp((need - G0) / Math.max(0.05, up - G0), 0, 1)
        : -clamp((G0 - need) / 0.64, 0, 1);
  return [sx2, py];
}

// ---- 스킬
function doRoll(dir) {
  if (G.mode !== "run" || G.rollCd > 0) return;
  G.rollCd = 0.95;
  G.lat = dir * 46;
  G.spinDir = dir;
  G.spin = 0.0001;
  whoosh(520, 0.22);
}
function doBoost() {
  if (G.mode !== "run" || G.boostT > 0 || G.gauge < 30) {
    if (G.mode === "run" && G.gauge < 30) deny("boost");
    return;
  }
  G.gauge -= 30;
  G.boostT = 1.7;
  cam.shake = 0.25;
  whoosh(180, 0.6);
  toast("부스트!", "hot");
}
function doFocus() {
  if (G.mode !== "run" || G.focusT > 0 || G.gauge < 45) {
    if (G.mode === "run" && G.gauge < 45) deny("focus");
    return;
  }
  G.gauge -= 45;
  G.focusT = 3.2;
  whoosh(90, 0.9);
  toast("집중", "cool");
}
function deny(id) {
  const e = $(id);
  e.classList.remove("deny");
  void e.offsetWidth;
  e.classList.add("deny");
}
function whoosh(f, len) {
  const c = snd.ctx;
  if (!c || !snd.on) return;
  const s = c.createBufferSource();
  s.buffer = snd.buf;
  const fl = c.createBiquadFilter();
  fl.type = "bandpass";
  fl.Q.value = 1.4;
  const g = c.createGain(),
    t = c.currentTime;
  fl.frequency.setValueAtTime(f, t);
  fl.frequency.exponentialRampToValueAtTime(f * 4, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + len * 0.25);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(fl);
  fl.connect(g);
  g.connect(snd.master);
  s.start(t);
  s.stop(t + len + 0.05);
}

const _w = new THREE.Vector3(),
  fallHit = (p, r, n) => course.collide(p, r, n);
function die(kind) {
  if (G.mode === "title") {
    place(START);
    return;
  }
  if (G.mode !== "run") return;
  G.mode = "dead";
  G.deadT = 0;
  {
    // 부딪힌 힘으로 튕겨 구른다(땅·나무·바위에 실제로 부딪힌다)
    const v = Math.min(G.v, 40) * (kind === 1 ? 0.42 : 0.2) * (kind === 1 ? 1 : -1),
      cg = Math.cos(G.gam);
    fly.fell.start(_v.set(Math.sin(G.yaw) * cg * v, kind === 1 ? 4 : 1, -Math.cos(G.yaw) * cg * v), _w.set(-Math.cos(G.yaw) * 2.2, (Math.random() - 0.5) * 1.2, -Math.sin(G.yaw) * 2.2));
  }
  G.cause =
    kind === 1
      ? "땅에 부딪혔다"
      : kind === 2
        ? "나무에 부딪혔다"
        : "바위에 부딪혔다";
  if (kind >= 2) {
    // 뚫고 지나가지 않게: 부딪힌 자리에서 조금 물러나 뒤로 튕긴다
    G.x -= Math.sin(G.yaw) * 1.6;
    G.z += Math.cos(G.yaw) * 1.6;
    G.v = -Math.min(9, G.v * 0.18);
  }
  cam.shake = 0.9;
  thump(9);
  G.focusT = G.boostT = 0;
  for (let n = 0; n < 60; n++) {
    const an = Math.random() * 6.28,
      sp = 2 + Math.random() * 9;
    dust.emit(
      G.x,
      G.y + 0.3,
      G.z,
      Math.cos(an) * sp,
      1 + Math.random() * 6,
      Math.sin(an) * sp,
      1.2 + Math.random() * 1.6,
      0.35,
      1.4 + Math.random(),
      kind === 1 ? 0 : 0.3,
    );
  }
}
function showOver(fin) {
  const total = Math.round(G.score + G.bonus),
    ns = total > rec.score;
  if (ns) rec.score = total;
  if (fin) rec.fin = (rec.fin || 0) + 1;
  try {
    localStorage.setItem("dawn-wing", JSON.stringify(rec));
  } catch (e) {}
  $("oT").textContent = fin
    ? G.bonus > 0
      ? "착지 성공!"
      : G.cause || "착지!"
    : G.cause;
  document.body.classList.toggle("fin", !!fin);
  $("oSc").textContent = total.toLocaleString();
  $("oD").textContent = ((-G.z - START) / 1000).toFixed(2) + " km";
  $("oV").textContent = Math.round(G.top * 3.6) + " km/h";
  $("oG").textContent = G.grazes + "번";
  $("oBn").textContent = fin ? "+" + Math.round(G.bonus).toLocaleString() : "–";
  $("oB").textContent = "최고 점수 " + rec.score.toLocaleString();
  $("oN").style.display = ns ? "" : "none";
  document.body.classList.add("over");
}
function restart() {
  if (!document.body.classList.contains("over")) return;
  document.body.classList.remove("over", "fin");
  newRun();
  G.mode = "run";
}

const _v = new THREE.Vector3(),
  _ls = new THREE.Vector3(),
  _f = new THREE.Vector3();
function step(dt) {
  G.t += dt;
  const title = G.mode === "title",
    ts = G.focusT > 0 ? 0.4 : 1,
    sdt = dt * ts;
  let sx = 0,
    py = 0;
  if (title || Q.has("auto")) [sx, py] = pilot();
  else if (G.mode === "run" || G.mode === "chute") {
    sx = clamp(
      I.sx +
        (I.keys.ArrowRight || I.keys.KeyD ? 1 : 0) -
        (I.keys.ArrowLeft || I.keys.KeyA ? 1 : 0),
      -1,
      1,
    );
    py = clamp(
      I.py +
        (I.keys.ArrowUp || I.keys.KeyW ? 1 : 0) -
        (I.keys.ArrowDown || I.keys.KeyS ? 1 : 0),
      -1,
      1,
    );
  }
  G.pyIn = py;
  const s = -G.z,
    th = Math.atan(dcx(s)),
    S = secAt(s);
  if (title && s > 780) place(START);
  if (G.mode === "run") {
    const t0 = G.time;
    G.time += sdt; // 처음 몇 초 동안 조작을 한 줄씩 알려 준다
    for (const [at, a, b] of TIPS)
      if (t0 < at && G.time >= at && (rec.runs || 0) < 3)
        toast(mobile ? a : b, "cool");
  }

  if (G.mode === "dead") {
    // 떨어져 구른다
    G.deadT += dt;
    G.v *= 1 - dt * 2.5;
    G.gam += (-0.1 - G.gam) * Math.min(1, dt * 2);
    fly.fell.step(dt, fallHit);
    G.x = fly.fell.pos.x;
    G.y = fly.fell.pos.y;
    G.z = fly.fell.pos.z;
    if (G.deadT > 1.4 && !document.body.classList.contains("over"))
      showOver(false);
  } else if (G.mode === "chute" || G.mode === "land") {
    // 낙하산: 천천히 내려오며 좌우로 틀고, 위/아래로 내려오는 빠르기를 고른다
    if (G.mode === "chute") {
      G.yaw += sx * 0.75 * dt;
      // 문이 아직 멀면 조금 더 빠르게 미끄러져 간다
      const farK = clamp(
        (Math.hypot(cx(village().gate) - G.x, -village().gate - G.z) - 60) /
          200,
        0,
        1,
      );
      G.v += (17 + 11 * farK - G.v) * Math.min(1, dt * 1.8);
      // 손을 놓고 있으면 결승 문 바로 앞에 닿는 기울기로 내려온다. 위/아래로 더 멀리·더 빨리 내릴 수 있다
      let base = -0.3;
      {
        const V = village(),
          tx = cx(V.gate - LAND_BEFORE),
          tz = -(V.gate - LAND_BEFORE),
          ahead = (tx - G.x) * Math.sin(G.yaw) - (tz - G.z) * Math.cos(G.yaw);
        if (ahead > 4)
          base = clamp(
            -Math.atan2(
              G.y - (ground(tx, tz) + 1.7),
              Math.hypot(tx - G.x, tz - G.z),
            ),
            -0.62,
            -0.03,
          );
        // 문이 아직 먼데 땅이 가까우면 닿지 않게 살짝 띄운다
        const agl = G.y - ground(G.x, G.z);
        if (ahead > 30 && agl < 7)
          base = Math.max(base, Math.min(0.2, (7 - agl) * 0.06));
      }
      G.gam +=
        ((py > 0 ? base + 0.2 * py : base + 0.45 * py) - G.gam) *
        Math.min(1, dt * 2);
      if (title || Q.has("auto")) {
        const V = village(),
          tx = cx(V.gate),
          tz = -V.gate,
          dist = Math.hypot(tx - G.x, tz - G.z);
        G.yaw +=
          (Math.atan2(tx - G.x, -(tz - G.z)) - G.yaw) * Math.min(1, dt * 2);
        G.gam = clamp(
          Math.atan2(ground(tx, tz) + 1 - G.y, Math.max(8, dist)),
          -0.75,
          -0.1,
        );
      }
      G.x += Math.sin(G.yaw) * G.v * Math.cos(G.gam) * dt;
      G.z -= Math.cos(G.yaw) * G.v * Math.cos(G.gam) * dt;
      G.y += G.v * Math.sin(G.gam) * dt;
      G.roll += (sx * 0.4 - G.roll) * Math.min(1, dt * 3);
      const V = village(),
        gy = ground(G.x, G.z),
        wet = gy < V.waterY - 0.3,
        floor = wet ? V.waterY : gy;
      if (G.y <= floor + (wet ? 0.7 : 1.72)) {
        G.mode = "land";
        G.endT = 0;
        G.y = floor + (wet ? 0.55 : 1.6);
        const dist = Math.hypot(cx(V.gate) - G.x, -V.gate - G.z);
        if (wet) {
          G.bonus = 0;
          G.cause = "호수에 착수!";
          for (let n = 0; n < 60; n++) {
            const an = Math.random() * 6.28,
              sp = 1 + Math.random() * 4;
            dust.emit(
              G.x,
              V.waterY + 0.2,
              G.z,
              Math.cos(an) * sp,
              3 + Math.random() * 6,
              Math.sin(an) * sp,
              1,
              0.5,
              1,
              1,
            );
          }
        } else {
          G.bonus = Math.max(0, 3000 - dist * 30) + 1000;
          G.cause = "";
          toast(dist < 15 ? "정확한 착지!" : "착지!", "hot");
          course.fin.celebrate(G.x, G.y + 1.5, G.z, 1.5);
          setTimeout(chime, 280);
          for (let n = 0; n < 14; n++) {
            const an = Math.random() * 6.28;
            dust.emit(
              G.x,
              floor + 0.2,
              G.z,
              Math.cos(an) * 2.5,
              0.6,
              Math.sin(an) * 2.5,
              0.9,
              0.3,
              0.9,
              0.3,
            );
          }
        }
        chime();
        thump(3);
      }
    } else {
      G.endT += dt;
      G.v *= 1 - dt * 4;
      G.roll *= 1 - Math.min(1, dt * 4);
      if (G.endT > 4.2 && !document.body.classList.contains("over"))
        showOver(true);
    }
  } else {
    // ---- 활강
    const up = gamUp(G.v),
      stall = G.v < 27;
    let tgt = py > 0 ? G0 + (up - G0) * py : G0 + (-1.0 - G0) * -py;
    if (stall) tgt = Math.min(tgt, -0.55);
    G.gam += (tgt - G.gam) * Math.min(1, 2.4 * sdt);
    const spinning = G.spin > 0;
    if (!spinning) G.yaw += sx * 0.95 * sdt;
    G.yaw = clamp(G.yaw, th - 1.25, th + 1.25);
    G.roll += (sx * 0.9 - G.roll) * Math.min(1, 6 * sdt);
    let acc =
      -9.8 * Math.sin(G.gam) - 0.0014 * (1 + 1.0 * Math.max(0, py)) * G.v * G.v;
    if (G.boostT > 0) acc += 19;
    G.v = Math.max(12, G.v + acc * sdt);
    if (G.v > G.top) G.top = G.v;
    if (G.spin > 0) {
      G.spin += sdt / 0.55;
      if (G.spin >= 1) G.spin = 0;
    }
    G.rollCd = Math.max(0, G.rollCd - sdt);
    G.lat *= Math.exp(-4.2 * sdt);
    G.boostT = Math.max(0, G.boostT - sdt);
    G.focusT = Math.max(0, G.focusT - dt);
    const fx = Math.sin(G.yaw),
      fz = -Math.cos(G.yaw),
      cg = Math.cos(G.gam);
    G.x += (fx * G.v * cg - fz * G.lat) * sdt;
    G.z += (fz * G.v * cg + fx * G.lat) * sdt;
    G.y += G.v * Math.sin(G.gam) * sdt;
    // 너무 높이 뜨면 내려누르는 바람(지형에서 멀어지지 못하게)
    const over =
      G.y - centerY(-G.z) - CEIL - (S && S.type === 1 ? S.H * 0.55 : 0);
    G.warn = over > -18 ? clamp((over + 18) / 30, 0, 1) : 0;
    if (over > 0) {
      G.y -= over * 1.6 * sdt;
      G.gam -= 0.5 * sdt;
    }
    course.probe(G.x, G.y, G.z, P);
    G.c = P.c;
    G.agl = G.y - P.g;
    if (P.hit) die(P.hit);
    else if (G.mode === "run") {
      // 근접 점수: 가까울수록 많이, 붙어 있는 동안 배율이 오른다
      if (P.c < 20) {
        const rate = (20 - P.c) / 20,
          k = (G.boostT > 0 ? 2 : 1) * (G.focusT > 0 ? 1.5 : 1);
        G.score += rate * rate * 160 * G.mult * k * sdt * (G.v / 50);
        G.gauge = Math.min(100, G.gauge + rate * 13 * sdt);
        G.streak += sdt;
        G.away = 0;
        G.mult = Math.min(8, 1 + Math.floor(G.streak / 3));
      } else {
        G.away += sdt;
        if (G.away > 2.5 && G.mult > 1) {
          G.streak = 0;
          G.mult = 1;
        }
      }
      // 스침: 나무·바위·기둥·문을 5m 안으로 지나치면
      if (P.c < 5.5 && P.kind >= 1 && P.kind <= 4) {
        G.nm = Math.min(G.nm, P.c);
        G.nmKind = P.kind;
      } else if (G.nm < 5.5) {
        const style = spinning ? 2 : 1,
          pts = Math.round((200 + (5.5 - G.nm) * 90) * G.mult * style);
        G.score += pts;
        G.gauge = Math.min(100, G.gauge + 12 * style);
        G.grazes++;
        toast(
          (style > 1
            ? "회전 스침! +"
            : G.nmKind === 4
              ? "문 통과! +"
              : "스침! +") + pts,
          style > 1 ? "hot" : "",
        );
        tick();
        G.nm = 99;
      }
      {
        const Sw = secAt(-G.z);
        if (Sw && Sw.type === 3 && Sw.tier >= 1 && !Sw.told) {
          Sw.told = 1;
          toast("빽빽한 기둥 숲 — 틈을 잘 골라야 한다", "cool");
        }
      }
      const c = Math.min(cleared(-G.z), TOTAL);
      if (c > G.sec) {
        G.sec = c;
        G.score += 500 * c;
        toast("구간 " + c + " 통과 +" + 500 * c, "cool");
        chime();
      }
      const V = village();
      // 낙하산은 결승 문 바로 앞에 내려앉을 수 있는 거리에서 편다(높이 ÷ 내려오는 기울기). 너무 낮으면 문 가까이에서 편다
      const lx = cx(V.gate - LAND_BEFORE),
        lz = -(V.gate - LAND_BEFORE),
        ld = Math.hypot(lx - G.x, lz - G.z),
        lh = G.y - (ground(lx, lz) + 1.7);
      if (
        -G.z > V.a + 150 &&
        (ld <= Math.max(12, lh / 0.31) ||
          -G.z > V.gate - LAND_BEFORE - 10 ||
          G.y - ground(G.x, G.z) < 12) // 너무 낮게 들어오면 바로 펴서 문 앞까지 미끄러져 간다
      ) {
        G.mode = "chute";
        fly.chute.visible = true;
        G.chuteT = 0;
        G.hang = 0;
        G.focusT = G.boostT = 0;
        toast("낙하산! 문 앞에 내려앉자", "cool");
        whoosh(140, 0.7);
        cam.shake = 0.3;
      }
      // 날개 끝 소용돌이: 지형에 붙었거나 부스트 중일 때
      if (P.c < 20 || G.boostT > 0)
        for (const sg of [-1, 1])
         for (let q = 0; q < 1; q += 0.25)
          dust.emit(
            G.x - fz * sg * 1.0 * Math.cos(G.roll) - fx * G.v * dt * q,
            G.y - sg * Math.sin(G.roll) * 0.9 - G.v * Math.sin(G.gam) * dt * q,
            G.z + fx * sg * 1.0 * Math.cos(G.roll) - fz * G.v * dt * q,
            fx * G.v * 0.9,
            G.v * Math.sin(G.gam) * 0.9,
            fz * G.v * 0.9,
            0.07 + (G.boostT > 0 ? 0.05 : 0),
            0.2,
            0.42,
            1,
          );
    }
  }
  // 몸 자세
  const r = fly.root;
  if (!fly.fell.on) r.position.set(G.x, G.y, G.z);
  const chute = G.mode === "chute" || G.mode === "land";
  if (chute) {
    G.chuteT += dt;
    G.hang += (1 - G.hang) * Math.min(1, dt * 4.5);
    const op = Math.min(1, G.chuteT / 0.7),
      ez = 1 - (1 - op) * (1 - op),
      br = 1 + 0.018 * Math.sin(G.t * 3.1),
      fall = G.mode === "land" ? Math.min(1, G.endT / 1.5) : 0,
      fe = fall * fall * (3 - 2 * fall);
    const pit = G.gam + (1.3 + (G.mode === "land" ? 0.17 : 0) - G.gam) * G.hang;
    G.pit = pit;
    fly.canopy.scale.set(
      (0.2 + 0.8 * ez) * br,
      0.45 + 0.55 * ez,
      0.3 + 0.7 * ez,
    );
    fly.chute.rotation.set(
      -pit + 0.06 * Math.sin(G.t * 1.1) * (1 - fe) + fe * 1.72,
      0,
      0.05 * Math.sin(G.t * 1.5) * (1 - fe) + G.roll * 0.5,
    );
    fly.lines.material.opacity = 0.75 * (1 - fe * 0.6);
    fly.lines.scale.copy(fly.canopy.scale);
  }
  if (!fly.fell.on) r.rotation.set(
    chute ? G.pit : G.gam + (G.mode === "dead" ? G.spin : 0),
    -G.yaw,
    -G.roll -
      (G.spin > 0 && G.mode !== "dead" ? G.spinDir * G.spin * Math.PI * 2 : 0),
  );
  course.update(-G.z, 1);
  dust.update(dt);
  // 카메라: 날아가는 방향 뒤에서, 기울기를 조금 따라 돈다
  const port = innerHeight > innerWidth,
    spK = clamp((G.v - 36) / 22, 0, 1),
    backT =
      (chute
        ? 15
        : G.boostT > 0
          ? 9.2
          : 4.7 + spK * spK * (3 - 2 * spK) * 2.1) * (port ? 1.12 : 1),
    fx = Math.sin(G.yaw),
    fz = -Math.cos(G.yaw),
    cg = Math.cos(G.gam),
    sgm = Math.sin(G.gam);
  if (!cam.init || cam.back === undefined) cam.back = backT;
  cam.back +=
    (backT - cam.back) *
    Math.min(1, dt * (G.boostT > 0 ? 5 : backT > cam.back ? 2.2 : 1.6));
  const back = cam.back,
    lift = chute ? 5 : 2.0 + (back - 4.7) * 0.16;
  let orbit = 0;
  if (G.mode === "land") orbit = Math.min(1.25, G.endT * 0.35);
  const bx = Math.sin(G.yaw + orbit),
    bz = -Math.cos(G.yaw + orbit);
  _v.set(
    G.x - bx * cg * back,
    G.y - sgm * back * 0.55 + lift,
    G.z - bz * cg * back,
  );
  const gy = ground(_v.x, _v.z) + 1.6;
  if (_v.y < gy) _v.y = gy;
  if (!cam.init) {
    camera.position.copy(_v);
    cam.init = true;
  } else if (G.mode === "run" || G.mode === "title") {
    const ts = sdt;
    camera.position.x += fx * cg * G.v * ts;
    camera.position.y += sgm * G.v * ts;
    camera.position.z += fz * cg * G.v * ts;
  }
  camera.position.lerp(_v, 1 - Math.exp(-dt * (G.mode === "dead" ? 2 : 9)));
  cam.shake = Math.max(0, cam.shake - dt * 1.5);
  const sh =
    cam.shake +
    (G.boostT > 0 ? 0.05 : 0) +
    Math.max(0, (14 - G.c) / 14) * 0.035 * (G.mode === "run" ? 1 : 0);
  camera.up
    .set(Math.sin(-G.roll * 0.3) * fz * -1, 1, Math.sin(-G.roll * 0.3) * fx)
    .normalize();
  camera.lookAt(
    G.x + fx * cg * 26 + (Math.random() - 0.5) * sh,
    G.y + sgm * 26 + 0.8 + (Math.random() - 0.5) * sh,
    G.z + fz * cg * 26,
  );
  if (G.mode === "land") camera.lookAt(G.x, G.y + 1.6, G.z);
  if (G.mode === "dead") camera.lookAt(G.x, G.y + 0.4, G.z); // 구르는 몸을 본다
  const fov =
    (port ? 86 : 70) +
    clamp((G.v - 45) * 0.45, -6, 14) +
    (G.boostT > 0 ? 8 : 0) -
    (G.focusT > 0 ? 9 : 0);
  cam.fov += (fov - cam.fov) * Math.min(1, dt * 4);
  camera.fov = cam.fov;
  camera.updateProjectionMatrix();
  // 바람·빛 효과
  {
    const flying = G.mode === "run" || G.mode === "title",
      bo = G.boostT > 0 ? 1 : 0,
      spk = clamp((G.v - 36) / 24, 0, 1);
    fxS.boost += (bo - fxS.boost) * Math.min(1, dt * 6);
    fxS.focus += ((G.focusT > 0 ? 1 : 0) - fxS.focus) * Math.min(1, dt * 5);
    kit.finish.uniforms.uBoost.value = fxS.boost;
    kit.finish.uniforms.uFocus.value = fxS.focus;
    wind.m.uniforms.uDir.value.set(fx * cg, sgm, fz * cg);
    wind.m.uniforms.uLen.value = flying
      ? G.v * (0.03 + 0.05 * fxS.boost) * (1 + fxS.focus)
      : 0;
    wind.m.uniforms.uA.value = flying ? spk * 0.3 + fxS.boost * 0.45 : 0;
    if (flying && sdt > 0) {
      const cr = Math.cos(G.roll),
        sr = Math.sin(G.roll),
        str =
          spk * 0.16 +
          fxS.boost * 0.55 +
          clamp((16 - G.c) / 16, 0, 1) * 0.4 +
          Math.min(0.5, Math.abs(G.lat) * 0.02);
      for (const sg of [-1, 1])
        trails.push(
          sg < 0 ? 0 : 1,
          G.x - fz * sg * 1.18 * cr + fx * 0.05,
          G.y - sg * sr * 1.18 - 0.1,
          G.z + fx * sg * 1.18 * cr + fz * 0.05,
          str,
          camera.position,
        );
      // 땅에 바짝 붙으면 풀과 흙먼지가 뒤로 쓸린다
      if (G.mode === "run" && G.agl < 13 && Math.random() < 0.75) {
        const side = (Math.random() - 0.5) * 3,
          gx = G.x - fz * side,
          gz = G.z + fx * side;
        dust.emit(
          gx,
          ground(gx, gz) + 0.3,
          gz,
          fx * G.v * 0.25 - fz * side * 2,
          1.5 + Math.random() * 2.5,
          fz * G.v * 0.25 + fx * side * 2,
          0.5 + Math.random() * 0.5,
          0.22 * (1 - G.agl / 13),
          0.7 + Math.random() * 0.5,
          0.25,
        );
      }
      r.rotation.z +=
        Math.sin(G.t * 31) * 0.008 * spk +
        Math.sin(G.t * 53) * 0.012 * fxS.boost;
      r.rotation.x += Math.sin(G.t * 27 + 1) * 0.006 * spk;
    } else if (!flying) trails.reset();
  }
  const prog = clamp((-G.z - START) / (goalS() - START), 0, 1);
  kit.drive(WX.on && title ? 0 : prog, dt);
  course.setNight(kit.night());
  if (WX.on) fly.strobe.visible = G.t % 1.2 < 0.12;
  if (course.vil.group.visible && Math.random() < dt * 9) {
    const c = course.vil.chim[(Math.random() * course.vil.chim.length) | 0];
    if (c) dust.emit(c.x, c.y, c.z, 0.5, 1.4, 0, 2, 0.35, 4, 1);
  }
  _f.set(G.x, G.y - Math.min(60, Math.max(0, G.agl)), G.z);
  // 부스트·급강하: 돌리 줌 + 어안
  kit.setLens(
    G.mode === "run"
      ? Math.max(G.boostT > 0 ? 0.7 : 0, clamp(-(G.pyIn || 0), 0, 1) * 0.5)
      : 0,
    _ls.set(G.x, G.y, G.z),
    dt,
    ground,
  );
  kit.update(
    dt,
    G.t,
    _f,
    clamp((G.v - 44) / 30, 0, 1) + (G.boostT > 0 ? 0.6 : 0),
  );
}

// ---- 화면 글자·소리
function tick() {
  const c = snd.ctx;
  if (!c || !snd.on) return;
  const o = c.createOscillator(),
    g = c.createGain(),
    t = c.currentTime;
  o.type = "triangle";
  o.frequency.setValueAtTime(1250, t);
  o.frequency.exponentialRampToValueAtTime(1900, t + 0.07);
  g.gain.setValueAtTime(0.14, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  o.connect(g);
  g.connect(snd.master);
  o.start(t);
  o.stop(t + 0.13);
}
let hudT = 0;
function hud(dt) {
  hudT -= dt;
  if (hudT > 0) return;
  hudT = 0.08;
  $("sc").textContent = Math.round(G.score).toLocaleString();
  $("mul").textContent = "×" + G.mult;
  $("mul").className = G.mult > 1 ? "on" : "";
  $("spd").textContent = Math.round(G.v * 3.6);
  $("agl").textContent = Math.max(0, Math.round(G.agl));
  $("lv").textContent = G.sec;
  $("prog").firstChild.style.width =
    (clamp((-G.z - START) / (goalS() - START), 0, 1) * 100).toFixed(1) + "%";
  $("gz").style.width = G.gauge.toFixed(0) + "%";
  $("boost").classList.toggle("ready", G.gauge >= 30 && G.boostT <= 0);
  $("focus").classList.toggle("ready", G.gauge >= 45 && G.focusT <= 0);
  $("boost").classList.toggle("on", G.boostT > 0);
  $("focus").classList.toggle("on", G.focusT > 0);
  document.body.classList.toggle("focus", G.focusT > 0);
  document.body.classList.toggle("close", G.mode === "run" && G.c < 9);
  $("warn").style.opacity = G.mode === "run" ? G.warn : 0;
  if (snd.ctx && snd.wind) {
    const t = snd.ctx.currentTime,
      on = snd.on && (G.mode === "run" || G.mode === "chute") ? 1 : 0,
      k = G.focusT > 0 ? 0.55 : 1;
    snd.wind.g.gain.setTargetAtTime(
      on * Math.min(0.6, G.v * G.v * 0.00016),
      t,
      0.15,
    );
    snd.wind.fl.frequency.setTargetAtTime((260 + G.v * 14) * k, t, 0.2);
    snd.tire.g.gain.setTargetAtTime(
      on * clamp((22 - G.c) / 22, 0, 1) * 0.5,
      t,
      0.08,
    );
    snd.tire.fl.frequency.setTargetAtTime(
      (300 + (22 - Math.min(22, G.c)) * 60) * k,
      t,
      0.1,
    );
  }
}

// ---- 크기·화질
let pr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
const DAY_TRIP = [
    [0, "dusk"],
    [0.34, "golden"],
    [1, "day"],
  ],
  NIGHT_TRIP = [
    [0, "starry"],
    [0.76, "starry"],
    [1, "dusk"],
  ]; // 밤 비행: 별밤을 날다가 도착할 즈음 동이 튼다
function setWeather(on, quick) {
  WX.on = !!on;
  kit.trip = on ? NIGHT_TRIP : DAY_TRIP;
  kit.set(on ? "starry" : "dusk", quick ? 0.01 : 1.2);
  fly.lamps.visible = !!on;
  $("wx").textContent = on ? "밤 비행 ✓" : "밤 비행";
  $("wx").classList.toggle("on", !!on);
  try {
    localStorage.setItem("dawn-wing-wx", on ? "1" : "0");
  } catch (e) {}
}
$("wx").addEventListener("click", () => setWeather(!WX.on));
function resize() {
  const w = innerWidth,
    h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  kit.resize(w, h, pr);
  course.fin.setPx(innerHeight * pr * 0.9);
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

// ---- 입력: 끌기 = 조종, 좌우 두 번 탭 = 그쪽으로 배럴 롤
const lastKey = { code: "", t: 0 };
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
  const now = performance.now(),
    side =
      e.code === "ArrowLeft" || e.code === "KeyA"
        ? -1
        : e.code === "ArrowRight" || e.code === "KeyD"
          ? 1
          : 0;
  if (side && lastKey.code === e.code && now - lastKey.t < 270) doRoll(side);
  lastKey.code = e.code;
  lastKey.t = now;
  if (e.code === "KeyQ") doRoll(-1);
  if (e.code === "KeyE") doRoll(1);
  if (e.code === "Space") doBoost();
  if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyF")
    doFocus();
});
addEventListener("keyup", (e) => {
  I.keys[e.code] = false;
});
let dp = null,
  lastTap = { t: 0, x: 0, y: 0 };
const pad = $("pad");
pad.addEventListener("pointerdown", (e) => {
  if (G.mode === "title") return start();
  const now = performance.now();
  if (
    now - lastTap.t < 300 &&
    Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 90
  ) {
    doRoll(e.clientX < innerWidth / 2 ? -1 : 1);
    lastTap.t = 0;
  } else lastTap = { t: now, x: e.clientX, y: e.clientY };
  dp = { id: e.pointerId, x: e.clientX, y: e.clientY };
  try {
    pad.setPointerCapture(e.pointerId);
  } catch (_) {}
});
pad.addEventListener("pointermove", (e) => {
  if (!dp || dp.id !== e.pointerId) return;
  const k = Math.min(innerWidth, innerHeight) * 0.2;
  I.sx = clamp((e.clientX - dp.x) / k, -1, 1);
  I.py = clamp(-(e.clientY - dp.y) / k, -1, 1);
});
const padUp = (e) => {
  if (dp && dp.id === e.pointerId) {
    dp = null;
    I.sx = I.py = 0;
  }
};
pad.addEventListener("pointerup", padUp);
pad.addEventListener("pointercancel", padUp);
$("boost").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  doBoost();
});
$("focus").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  doFocus();
});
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
    const T = around0(+Q.get("sec"));
    if (T) {
      place(T.a - (+Q.get("back") || 120), 40);
      course.update(-G.z, 99);
    }
  }
}
const around0 = (n) => around(0, 1e9)[n];
$("title").addEventListener("click", start);
$("over").addEventListener("click", restart);

// ---- 돌리기
course.reset(Q.has("seed") ? +Q.get("seed") : 4242);
place(START);
course.update(-G.z, 99);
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
window.__wing = {
  G,
  I,
  P,
  kit,
  course,
  start,
  restart,
  step,
  pilot,
  ground,
  cx,
  dcx,
  secAt,
  guide,
  village,
  doRoll,
  doBoost,
  doFocus,
  goto(n, back = 150) {
    document.body.classList.remove("over", "fin");
    document.body.classList.add("run");
    newRun();
    G.mode = "run";
    const T = around0(n);
    place(T.a - back, 40);
    course.update(-G.z, 99);
    return T;
  },
};
{
  let on = false;
  try {
    on = localStorage.getItem("dawn-wing-wx") === "1";
  } catch (e) {}
  if (Q.has("wx")) on = Q.get("wx") !== "0";
  if (on) setWeather(true, true);
}
if (Q.has("start")) start();
requestAnimationFrame(frame);
