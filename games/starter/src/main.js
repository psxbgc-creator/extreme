// 가장 작은 예제 — 썰매로 눈 골짜기를 내려가 결승 문까지.
// 새 게임을 만들 때 이 파일을 복사해서 시작한다. 엔진의 조각을 하나씩, 필요한 만큼만 쓴다.
import * as THREE from "three";
import { Scenery, U, lit } from "../../../engine/scenery.js";
import { spruce, boulder } from "../../../engine/props.js";
import { makeMaterials } from "../../../engine/materials.js";
import { makeFinish } from "../../../engine/finish.js";
import { makeSnowfall } from "../../../engine/weather.js";

const $ = (id) => document.getElementById(id);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ───────── 1. 화면: 렌더러·장면·카메라를 만들고 배경 키트(하늘·빛·안개·후처리)에 넘긴다
const renderer = new THREE.WebGLRenderer({
  canvas: $("c"),
  antialias: false,
  powerPreference: "high-performance",
});
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.3, 4000);
const pixelRatio = Math.min(devicePixelRatio || 1, 2);
const kit = new Scenery(renderer, scene, camera, {
  range: 60, // 그림자가 덮는 반경(m)
  trip: [
    [0, "snow"],
    [1, "snowEve"],
  ], // 내려간 정도(0~1)에 따라 바뀌는 하늘. 프리셋 이름은 scenery.js 의 PRESETS
});
kit.set("snow", 0);
U.uSnowK.value = 1; // 눈 쌓임 켜기: lit() 으로 만든 모든 재질에 적용된다

// ───────── 2. 땅: 높이 함수 하나를 "물리"와 "화면"이 같이 쓴다. 이것이 이 엔진의 핵심 약속이다
const START = 20,
  GOAL = 900; // s = 내려온 거리(m). 세계 좌표로는 z = -s
const centerX = (s) => 40 * Math.sin(s * 0.006) + 14 * Math.sin(s * 0.017 + 1); // 굽이치는 골짜기 가운데
function ground(x, z) {
  const s = -z,
    d = x - centerX(s);
  return (
    -0.2 * s + // 전체 내리막
    34 * (1 - Math.exp(-(d * d) / (2 * 42 * 42))) + // 양옆으로 올라가는 골짜기 벽
    0.5 * Math.sin(x * 0.21) * Math.sin(z * 0.17)
  ); // 잔 굴곡
}

// 화면용 땅: 코스 전체를 4m 격자 한 장으로. (긴 코스는 조각으로 나눠 앞에서 만들고 뒤에서 버린다 — games/kayak/src/river.js 의 Course 참고)
{
  const NX = 70,
    NZ = 260,
    W = 280,
    L = GOAL + 160,
    pos = [],
    col = [],
    idx = [];
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) {
      const s = -40 + (j / NZ) * L,
        x = centerX(s) + (i / NX - 0.5) * W,
        z = -s;
      pos.push(x, ground(x, z), z);
      const g = 0.45 + 0.2 * Math.sin(x * 0.3) * Math.sin(z * 0.23); // 눈 밑에 깔린 풀빛(가파른 곳에서만 드러난다)
      col.push(0.3 * g, 0.55 * g, 0.22 * g);
    }
  for (let j = 0; j < NZ; j++)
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
  // lit(재질, 이름, 손보기) — 엔진의 빛·안개·눈을 받는 재질은 반드시 lit() 을 거친다. 이름이 같으면 셰이더를 같이 쓴다
  const mesh = new THREE.Mesh(
    geo,
    lit(new THREE.MeshLambertMaterial({ vertexColors: true }), "terrain"),
  );
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// ───────── 3. 나무와 바위: 형체 하나를 여러 번 찍는다(InstancedMesh). 부딪힘 판정용 목록도 같이 만든다
const obstacles = []; // { x, z, r }
{
  const mats = makeMaterials(),
    N_TREE = 420,
    N_ROCK = 60;
  const trees = new THREE.InstancedMesh(spruce(1), mats.tree, N_TREE),
    rocks = new THREE.InstancedMesh(boulder(3, 2), mats.rock, N_ROCK);
  const m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    sc = new THREE.Vector3(),
    e = new THREE.Euler();
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // 씨앗이 같으면 배치도 같다
  for (let i = 0; i < N_TREE; i++) {
    const s = rand() * (GOAL + 100),
      side = rand() < 0.5 ? -1 : 1;
    const near = i < 60; // 60그루는 길 위에(피해야 하는 것), 나머지는 양옆 숲
    const d = near ? (rand() - 0.5) * 30 : side * (20 + rand() * 110),
      x = centerX(s) + d,
      z = -s,
      k = 0.8 + rand() * 0.7;
    if (near && s < 90) {
      i--;
      continue;
    } // 출발 지점은 비워 둔다
    p.set(x, ground(x, z) - 0.4, z);
    e.set(0, rand() * 6.28, 0);
    q.setFromEuler(e);
    sc.set(k, k, k);
    trees.setMatrixAt(i, m.compose(p, q, sc));
    if (near) obstacles.push({ x, z, r: 0.7 * k });
  }
  for (let i = 0; i < N_ROCK; i++) {
    const s = 60 + rand() * GOAL,
      d = (rand() < 0.5 ? -1 : 1) * (10 + rand() * 60),
      x = centerX(s) + d,
      z = -s,
      k = 0.8 + rand() * 2;
    p.set(x, ground(x, z) - k * 0.3, z);
    e.set(rand(), rand() * 6.28, rand());
    q.setFromEuler(e);
    sc.set(k, k * 0.8, k);
    rocks.setMatrixAt(i, m.compose(p, q, sc));
  }
  trees.castShadow = rocks.castShadow = true;
  trees.frustumCulled = rocks.frustumCulled = false;
  scene.add(trees, rocks);
}

// ───────── 4. 썰매: 상자 몇 개. 사람처럼 복잡한 형체는 거리 함수로 빚는다(engine/sdf.js, games/wing/src/flyer.js 참고)
const sled = new THREE.Group();
{
  const red = lit(
    new THREE.MeshStandardMaterial({ color: 0xd8342a, roughness: 0.5 }),
    "std",
  ); // 'std' 로 시작하는 이름은 눈이 덮이지 않는다
  const dark = lit(
    new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6 }),
    "std",
  );
  const box = (w, h, d, mat, x, y, z) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set(x, y, z);
    b.castShadow = true;
    sled.add(b);
  };
  box(0.55, 0.12, 1.2, red, 0, 0.26, 0);
  box(0.06, 0.2, 1.4, dark, -0.24, 0.1, 0);
  box(0.06, 0.2, 1.4, dark, 0.24, 0.1, 0);
  sled.scale.setScalar(1.4);
  scene.add(sled);
}

// ───────── 5. 도착 지점과 날씨
const finish = makeFinish({ width: 14, height: 6, flags: 8 });
{
  const x = centerX(GOAL),
    z = -GOAL;
  finish.arch.position.set(x, ground(x, z), z);
  finish.line.position.set(x, ground(x, z) + 0.1, z);
  finish.flags.forEach((f, i) => {
    const s = GOAL - 100 + (i >> 1) * 30,
      fx = centerX(s) + (i % 2 ? 9 : -9);
    f.position.set(fx, ground(fx, -s), -s);
  });
  scene.add(finish.group);
}
const snowfall = makeSnowfall(scene, 1400);
snowfall.set(1);

// ───────── 6. 진행: 상태 하나(G), 한 걸음(step), 그리기(frame)
const G = {
  mode: "title",
  s: START,
  x: centerX(START),
  v: 6,
  steer: 0,
  t: 0,
  endT: 0,
};
const input = { steer: 0, keys: {} };
const focus = new THREE.Vector3();

function reset() {
  G.s = START;
  G.x = centerX(START);
  G.v = 6;
  G.steer = 0;
  G.endT = 0;
}
function step(dt) {
  G.t += dt;
  const want = clamp(
    input.steer +
      (input.keys.ArrowRight ? 1 : 0) -
      (input.keys.ArrowLeft ? 1 : 0),
    -1,
    1,
  );
  if (G.mode === "run") {
    G.steer += (want - G.steer) * Math.min(1, dt * 6);
    G.v += (24 - G.v) * dt * 0.35; // 내리막이 끌어 주는 속도(시속 86km 까지)
    G.s += G.v * dt;
    G.x += G.steer * 9 * dt; // 손을 떼면 그대로 직진한다(자동 조종 없음)
    for (const o of obstacles)
      if (Math.hypot(o.x - G.x, o.z + G.s) < o.r + 0.4) {
        G.mode = "crash";
        G.endT = 0;
        $("msg").textContent = "나무에 부딪혔다 — 다시!";
      }
    if (Math.abs(G.x - centerX(G.s)) > 45) {
      G.mode = "crash";
      G.endT = 0;
      $("msg").textContent = "길을 벗어났다 — 다시!";
    }
    if (G.s >= GOAL) {
      G.mode = "finish";
      G.endT = 0;
      $("msg").textContent = "도착!";
      finish.celebrate(G.x, ground(G.x, -G.s) + 2, -G.s - 6);
    }
  } else if (G.mode === "finish") {
    G.v *= 1 - dt * 1.5;
    G.s += G.v * dt;
    G.endT += dt;
  } else if (G.mode === "crash") {
    G.endT += dt;
    if (G.endT > 1.2) {
      reset();
      G.mode = "run";
      $("msg").textContent = "";
    }
  }

  // 썰매를 땅에 붙이고 비탈에 맞춰 기울인다
  const z = -G.s,
    y = ground(G.x, z),
    ahead = ground(G.x, z - 1),
    right = ground(G.x + 1, z);
  sled.position.set(G.x, y, z);
  sled.rotation.set(
    Math.atan(ahead - y),
    -G.steer * 0.35,
    Math.atan(right - y) * -1 - G.steer * 0.2,
    "YXZ",
  );

  // 카메라: 뒤 위에서 따라간다
  camera.position.z -= G.v * dt * (G.mode === "run" ? 1 : 0); // 따라가는 지연을 없애려고 먼저 같이 움직인 뒤 부드럽게 맞춘다
  camera.position.lerp(
    focus.set(G.x - G.steer * 1.2, y + 2.3, z + 5.2),
    1 - Math.exp(-dt * 6),
  );
  camera.lookAt(G.x, y + 0.8, z - 8);

  const progress = clamp((G.s - START) / (GOAL - START), 0, 1);
  kit.drive(progress, dt); // 하늘을 진행도에 맞춰 천천히 바꾼다
  kit.update(dt, G.t, focus.set(G.x, y, z), clamp(G.v / 40, 0, 0.6)); // 그림자 중심·시간·속도감(화면 가장자리 흐림)
  $("dist").textContent = Math.max(0, Math.round(GOAL - G.s));
}

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  kit.resize(innerWidth, innerHeight, pixelRatio);
  snowfall.setPx(innerHeight * pixelRatio * 0.9);
  finish.setPx(innerHeight * pixelRatio * 0.9);
}
addEventListener("resize", resize);
resize();

// 조작: 끌기 또는 ← →
let drag = null;
addEventListener("pointerdown", (e) => {
  if (G.mode === "title") {
    G.mode = "run";
    document.body.classList.add("run");
  }
  drag = e.clientX;
});
addEventListener("pointermove", (e) => {
  if (drag !== null)
    input.steer = clamp((e.clientX - drag) / (innerWidth * 0.15), -1, 1);
});
addEventListener("pointerup", () => {
  drag = null;
  input.steer = 0;
});
addEventListener("keydown", (e) => {
  input.keys[e.code] = true;
  if (G.mode === "title" && e.code === "Space") {
    G.mode = "run";
    document.body.classList.add("run");
  }
});
addEventListener("keyup", (e) => {
  input.keys[e.code] = false;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!window.__freeze) {
    step(dt);
    kit.render();
  } // __freeze: 자동 시험이 걸음을 직접 넘길 때 쓴다
  requestAnimationFrame(frame);
}
window.__game = { G, step, kit }; // 자동 시험용 손잡이
requestAnimationFrame(frame);
