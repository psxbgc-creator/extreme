// 배경 키트: 하늘(대기 그라데이션·해·새털구름·먼 산맥 3겹·별), 하늘색을 따라가는 안개, 시간대 프리셋, 후처리.
// 그림 파일 없음. three.js 기본 재질에 lit()만 씌우면 같은 안개·빛을 쓴다.
import { mountainPano, PANO_GLSL, T0, T1, FAR } from "./pano.js";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// 시간대 프리셋 — 숫자만 바꾸면 분위기가 바뀐다
export const PRESETS = {
  golden: {
    name: "노을 무렵",
    el: 0.25,
    az: 0.42,
    sun: [1.0, 0.63, 0.34],
    sunI: 8.2,
    zen: [0.1, 0.23, 0.55],
    hor: [1.05, 0.66, 0.4],
    glow: [1.25, 0.6, 0.22],
    hemiSky: [0.52, 0.62, 0.92],
    hemiGnd: [0.5, 0.36, 0.24],
    hemiI: 2.3,
    fog: 0.00155,
    exp: 0.86,
    stars: 0,
    cloud: [1.25, 0.86, 0.66],
    tint: [0.8, 0.9, 1.18],
    bloom: 0.34,
    rock: [0.2, 0.21, 0.27],
    snow: [1.15, 0.86, 0.72],
  },
  day: {
    name: "한낮",
    el: 0.95,
    az: 0.7,
    sun: [1.0, 0.95, 0.86],
    sunI: 8.4,
    zen: [0.11, 0.3, 0.78],
    hor: [0.62, 0.78, 0.98],
    glow: [0.55, 0.52, 0.42],
    hemiSky: [0.55, 0.72, 1.0],
    hemiGnd: [0.42, 0.4, 0.3],
    hemiI: 2.5,
    fog: 0.00105,
    exp: 0.8,
    stars: 0,
    cloud: [1.35, 1.35, 1.35],
    tint: [0.9, 0.97, 1.1],
    bloom: 0.22,
    rock: [0.34, 0.35, 0.4],
    snow: [1.45, 1.45, 1.5],
  },
  dusk: {
    name: "해 진 뒤",
    el: -0.035,
    az: 0.3,
    sun: [0.62, 0.5, 0.72],
    sunI: 1.3,
    zen: [0.022, 0.04, 0.13],
    hor: [0.6, 0.26, 0.24],
    glow: [0.95, 0.3, 0.12],
    hemiSky: [0.26, 0.34, 0.7],
    hemiGnd: [0.22, 0.15, 0.17],
    hemiI: 2.2,
    fog: 0.0019,
    exp: 1.12,
    stars: 1,
    cloud: [0.75, 0.34, 0.36],
    tint: [0.72, 0.84, 1.3],
    bloom: 0.42,
    rock: [0.07, 0.08, 0.13],
    snow: [0.42, 0.36, 0.52],
  },
  night: {
    name: "밤",
    el: -0.2,
    az: 0.3,
    sun: [0.42, 0.52, 0.9],
    sunI: 1.7,
    zen: [0.006, 0.011, 0.042],
    hor: [0.085, 0.1, 0.22],
    glow: [0.3, 0.22, 0.38],
    hemiSky: [0.24, 0.32, 0.62],
    hemiGnd: [0.1, 0.08, 0.1],
    hemiI: 1.6,
    fog: 0.0021,
    exp: 1.4,
    stars: 1.3,
    cloud: [0.2, 0.22, 0.36],
    tint: [0.7, 0.85, 1.35],
    bloom: 0.62,
    rock: [0.035, 0.045, 0.085],
    snow: [0.3, 0.34, 0.52],
  },
  // 별밤: 달빛에 땅이 은빛으로 읽히고, 하늘은 깊게 어두워 별과 은하수가 주인공
  starry: {
    name: "별밤",
    el: -0.22,
    az: 0.3,
    sun: [0.46, 0.58, 1.0],
    sunI: 1.9,
    zen: [0.002, 0.004, 0.02],
    hor: [0.014, 0.024, 0.075],
    glow: [0.035, 0.045, 0.1],
    hemiSky: [0.17, 0.25, 0.58],
    hemiGnd: [0.05, 0.05, 0.09],
    hemiI: 0.95,
    fog: 0.0019,
    exp: 1.06,
    stars: 2.9,
    cloud: [0.016, 0.02, 0.042],
    tint: [0.72, 0.86, 1.32],
    bloom: 0.55,
    rock: [0.012, 0.017, 0.04],
    snow: [0.085, 0.11, 0.21],
  },
  // 눈 오는 날: 낮게 깔린 흐린 하늘, 해는 구름 뒤의 뿌연 빛, 눈발에 먼 곳이 묻힌다
  // 맑게 갠 설산의 아침: 낮은 해, 짙푸른 하늘, 푸른 그림자
  powder: {
    name: "맑은 설산",
    el: 0.3,
    az: 0.62,
    sun: [1.0, 0.9, 0.74],
    sunI: 8.2,
    zen: [0.06, 0.2, 0.58],
    hor: [0.46, 0.62, 0.9],
    glow: [0.34, 0.28, 0.22],
    hemiSky: [0.42, 0.6, 1.0],
    hemiGnd: [0.46, 0.56, 0.84],
    hemiI: 1.45,
    fog: 0.0008,
    exp: 0.5,
    stars: 0,
    cloud: [1.3, 1.24, 1.18],
    tint: [0.84, 0.94, 1.16],
    bloom: 0.18,
    rock: [0.26, 0.28, 0.36],
    snow: [1.4, 1.38, 1.42],
  },
  // 해 질 녘 설산: 봉우리가 분홍빛으로 물든다
  // 구름 바다 위의 노을: 해가 지평선 바로 위, 진분홍 지평선과 짙은 파랑 하늘
  skyfire: {
    name: "구름 위 노을",
    el: 0.15,
    az: 0.3,
    sun: [1.0, 0.6, 0.28],
    sunI: 10.5,
    zen: [0.04, 0.08, 0.5],
    hor: [1.8, 0.34, 0.2],
    glow: [1.9, 0.78, 0.2],
    hemiSky: [0.3, 0.42, 1.1],
    hemiGnd: [0.55, 0.3, 0.35],
    hemiI: 1.35,
    fog: 0.00032,
    exp: 0.74,
    stars: 0,
    cloud: [1.6, 0.48, 0.42],
    tint: [0.68, 0.84, 1.55],
    bloom: 0.42,
    rock: [0.2, 0.18, 0.3],
    snow: [1.2, 0.8, 0.86],
  },
  skyfireDeep: {
    name: "구름 위 노을(짙게)",
    el: 0.15,
    az: 0.3,
    sun: [1.0, 0.6, 0.28],
    sunI: 8.5,
    zen: [0.01, 0.025, 0.26],
    hor: [1.45, 0.2, 0.16],
    glow: [1.7, 0.55, 0.14],
    hemiSky: [0.16, 0.3, 1.15],
    hemiGnd: [0.3, 0.16, 0.24],
    hemiI: 0.95,
    fog: 0.00032,
    exp: 0.56,
    stars: 0,
    cloud: [1.2, 0.3, 0.36],
    tint: [0.48, 0.66, 1.9],
    bloom: 0.55,
    rock: [0.2, 0.18, 0.3],
    snow: [1.2, 0.8, 0.86],
  },
  alpenglow: {
    name: "설산의 노을",
    el: 0.14,
    az: 0.45,
    sun: [1.0, 0.62, 0.42],
    sunI: 6.8,
    zen: [0.08, 0.15, 0.42],
    hor: [1.0, 0.64, 0.52],
    glow: [1.2, 0.56, 0.3],
    hemiSky: [0.44, 0.5, 0.88],
    hemiGnd: [0.44, 0.44, 0.7],
    hemiI: 2.1,
    fog: 0.0014,
    exp: 0.74,
    stars: 0,
    cloud: [1.25, 0.82, 0.72],
    tint: [0.8, 0.88, 1.2],
    bloom: 0.34,
    rock: [0.24, 0.22, 0.3],
    snow: [1.3, 0.92, 0.84],
  },
  snow: {
    name: "눈 오는 날",
    el: 0.55,
    az: 0.6,
    sun: [1.0, 0.93, 0.84],
    sunI: 4.6,
    zen: [0.3, 0.36, 0.48],
    hor: [0.6, 0.66, 0.76],
    glow: [0.22, 0.22, 0.26],
    hemiSky: [0.56, 0.66, 0.92],
    hemiGnd: [0.4, 0.44, 0.56],
    hemiI: 2.2,
    fog: 0.003,
    exp: 0.7,
    stars: 0,
    cloud: [0.8, 0.83, 0.9],
    tint: [0.92, 0.98, 1.08],
    bloom: 0.22,
    rock: [0.3, 0.32, 0.38],
    snow: [0.95, 0.97, 1.0],
  },
  snowEve: {
    name: "눈 오는 저녁",
    el: 0.12,
    az: 0.4,
    sun: [0.6, 0.66, 0.9],
    sunI: 1.9,
    zen: [0.1, 0.13, 0.22],
    hor: [0.34, 0.38, 0.52],
    glow: [0.2, 0.18, 0.26],
    hemiSky: [0.42, 0.5, 0.78],
    hemiGnd: [0.3, 0.33, 0.46],
    hemiI: 2.2,
    fog: 0.0036,
    exp: 1.0,
    stars: 0,
    cloud: [0.42, 0.46, 0.6],
    tint: [0.8, 0.9, 1.22],
    bloom: 0.42,
    rock: [0.12, 0.14, 0.2],
    snow: [0.5, 0.55, 0.72],
  },
  // 비 오는 날: 낮고 어두운 구름, 해는 보이지 않고 먼 곳은 빗속에 묻힌다
  rain: {
    name: "비 오는 날",
    el: 0.6,
    az: 0.5,
    sun: [0.8, 0.86, 0.96],
    sunI: 2.4,
    zen: [0.17, 0.2, 0.25],
    hor: [0.4, 0.44, 0.5],
    glow: [0.1, 0.11, 0.13],
    hemiSky: [0.52, 0.6, 0.76],
    hemiGnd: [0.28, 0.31, 0.34],
    hemiI: 2.4,
    fog: 0.005,
    exp: 0.86,
    stars: 0,
    cloud: [0.46, 0.49, 0.56],
    tint: [0.88, 0.97, 1.1],
    bloom: 0.24,
    rock: [0.14, 0.16, 0.2],
    snow: [0.45, 0.48, 0.55],
  },
  rainEve: {
    name: "비 오는 저녁",
    el: 0.15,
    az: 0.4,
    sun: [0.55, 0.62, 0.85],
    sunI: 1.5,
    zen: [0.06, 0.08, 0.13],
    hor: [0.2, 0.23, 0.31],
    glow: [0.1, 0.1, 0.14],
    hemiSky: [0.34, 0.42, 0.66],
    hemiGnd: [0.18, 0.2, 0.26],
    hemiI: 2.3,
    fog: 0.0056,
    exp: 1.08,
    stars: 0,
    cloud: [0.24, 0.27, 0.36],
    tint: [0.8, 0.92, 1.2],
    bloom: 0.36,
    rock: [0.07, 0.08, 0.12],
    snow: [0.26, 0.3, 0.42],
  },
};
export const ORDER = ["golden", "day", "dusk"];
// 내려간 정도(0~1)에 따라 바뀌는 하늘: 한낮 → 노을 → 해 진 뒤 → 밤(결승 문)
const TRIP = [
  [0, "day"],
  [0.45, "golden"],
  [0.82, "dusk"],
  [1.0, "night"],
];

// 모든 재질이 함께 쓰는 값
export const U = {
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uZen: { value: new THREE.Vector3() },
  uHor: { value: new THREE.Vector3() },
  uGlow: { value: new THREE.Vector3() },
  uFogDen: { value: 0.0015 },
  uFogFar: { value: 3300 },
  uTime: { value: 0 },
  uSnowK: { value: 0 },
  uFocus: { value: new THREE.Vector4(0, 0, 0, 1) },
  uNear: { value: new THREE.Vector4(0, 0, 0, 0) },
};

// 바위 결(입체 잡음): 덩어리 + 비스듬한 지층 + 금. rockN 은 그 높낮이로 면의 방향을 흔들어 빛과 그늘이 지게 한다
const ROCK_LIB = /* glsl */ `
float h31(vec3 p){ p = fract(mod(p, 289.0) * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
// 큰 덩어리 → 비스듬한 지층 턱(군데군데만) → 넓게 파인 골 → 잔 거칠기. 가는 선을 긋지 않는다(지렁이 무늬가 된다)
float rockHt(vec3 p){ float w = vn3(p * 0.45), m = vn3(p * 0.8 + 21.0); float st = p.y * 1.3 + p.x * 0.4 + p.z * 0.2 + w * 1.6 + m * 0.7; float lf = fract(st), lay = smoothstep(0.0, 0.82, lf) * smoothstep(1.0, 0.86, lf);
  float a = vn3(p * vec3(1.7, 1.1, 1.7) + 7.0 + w * 1.5), b = vn3(p * vec3(3.9, 2.7, 3.9) + 3.0);
  return w * 0.45 + 0.20 * lay * smoothstep(0.35, 0.65, m) + 0.42 * smoothstep(0.1, 0.75, a) + 0.24 * abs(b * 2.0 - 1.0) + 0.12 * vn3(p * 8.7); }
vec3 rockN(vec3 n, vec3 p, float k, out float h){ h = rockHt(p); vec2 e = vec2(0.045, 0.0);
  vec3 g = (vec3(rockHt(p + e.xyy), rockHt(p + e.yxy), rockHt(p + e.yyx)) - h) / e.x; g -= n * dot(g, n); return normalize(n - g * k); }
`;

const SKY_LIB = /* glsl */ `
uniform vec3 uSunDir; uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uGlow; uniform float uFogDen; uniform float uFogFar; uniform float uTime; uniform float uSnowK; uniform vec4 uFocus;
vec3 atmos(vec3 d){
  float y = max(d.y, 0.0);
  float t = pow(1.0 - y, 5.0);
  vec3 c = mix(uZen, uHor, t);
  float sd = max(dot(d, uSunDir), 0.0);
  c += uGlow * (pow(sd, 5.0) * 0.50 * (0.30 + t) + pow(sd, 40.0) * 0.85);
  return c;
}
float hash21(vec2 p){ p = fract(mod(p, 289.0) * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash21(i), hash21(i+vec2(1,0)), f.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<4;i++){ s += a*vnoise(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
`;

// three 기본 안개를 "보는 방향의 하늘색으로 물드는 안개"로 바꾼다 (재질을 만들기 전에 한 번)
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG\nvFogV = (inverse(viewMatrix) * vec4(mvPosition.xyz, 1.0)).xyz - cameraPosition;\n#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vFogV;\n${SKY_LIB}\n${ROCK_LIB}\n#endif`;
THREE.ShaderChunk.fog_fragment = /* glsl */ `#ifdef USE_FOG
  float fogD = length(vFogV);
  vec3 fogDir = vFogV / max(fogD, 1e-4);
  float fogF = 1.0 - exp(-uFogDen * fogD);
  fogF = max(fogF, smoothstep(uFogFar * 0.70, uFogFar, fogD));
  vec3 fogC = atmos(normalize(vec3(fogDir.x, abs(fogDir.y) * 0.22 + 0.035, fogDir.z)));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogC, fogF);
#endif`;

// 재질에 공통 값을 연결한다. hook으로 셰이더를 더 고칠 수 있다(key는 hook마다 달라야 함).
// 눈 덮기(널리 쓰는 방법): 면이 하늘을 향할수록 눈 색을 섞는다. 경계는 잡음으로 흩뜨리고, 흙길은 다져져서 덜 덮이게, 햇빛에 반짝이는 알갱이도 조금
const NO_SNOW = /^(std|cloth|check|signmap)/;
const SNOW_COVER = (
  tree,
) => `if (uSnowK > 0.001) { vec3 sWn = inverseTransformDirection(normal, viewMatrix); vec3 sWp = vFogV + cameraPosition;
    float sDirt = smoothstep(0.03, 0.11, diffuseColor.r - diffuseColor.g) * ${tree ? "0.0" : "1.0"};
    float sK = smoothstep(${tree ? "0.45, 0.95" : "0.28, 0.70"}, sWn.y + (vnoise(sWp.xz * ${tree ? "2.6" : "0.9"} + sWp.y * ${tree ? "1.7" : "0.0"}) - 0.5) * ${tree ? "0.9" : "0.42"}) * uSnowK * ${tree ? "0.8" : "1.0"} * (1.0 - 0.8 * sDirt);
    vec3 sC = mix(vec3(0.80, 0.85, 0.93) * (0.92 + 0.12 * vnoise(sWp.xz * 5.0)), vec3(0.40, 0.39, 0.42), sDirt * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, sC, sK);
    diffuseColor.rgb += step(0.993, hash21(floor(sWp.xz * 26.0) + floor(cameraPosition.xz * 0.6))) * sK * 0.35 * (1.0 - sDirt); }`;
export function lit(mat, key, hook) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    if (hook) hook(sh);
    if (!NO_SNOW.test(key || ""))
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\n" +
          SNOW_COVER(/^tree/.test(key || "")),
      );
  };
  mat.customProgramCacheKey = () => "lit:" + (key || "");
  return mat;
}

// 바위 재질: 가까이서는 지층과 금이 입체로 보이고, 틈은 어둡고, 하늘 보는 면에는 이끼가 낀다. scale: 1m 당 결의 촘촘함, moss: 이끼 양
export const rockHook =
  ({ scale = 1, moss = 0.6, far = 110, bump = 0.55 } = {}) =>
  (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      { vec3 rp = vFogV + cameraPosition; float rd = length(vFogV), rk = smoothstep(${far.toFixed(1)}, ${(far * 0.35).toFixed(1)}, rd), rh = 0.72;
        vec3 rn = inverseTransformDirection(normal, viewMatrix); float up0 = rn.y;
        if (rk > 0.0) { rn = rockN(rn, rp * ${scale.toFixed(3)}, ${bump.toFixed(3)} * rk, rh); normal = normalize((viewMatrix * vec4(rn, 0.0)).xyz); }
        float big = vn3(rp * ${(scale * 0.23).toFixed(3)} + 3.0), fine = vnoise(rp.xz * ${(scale * 5).toFixed(2)} + rp.y * 3.1);
        diffuseColor.rgb *= mix(vec3(0.86, 0.90, 0.98), vec3(1.16, 1.05, 0.90), big) * (0.86 + 0.28 * fine) * mix(1.0, smoothstep(0.18, 0.86, rh) * 0.95 + 0.28, rk);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.43, 0.36), smoothstep(0.66, 0.8, vn3(rp * ${(scale * 2.1).toFixed(2)} + 19.0)) * 0.35 * rk);
        float mo = smoothstep(0.45, 0.85, up0) * smoothstep(0.42, 0.62, big * 0.6 + fine * 0.4) * ${moss.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.25, 0.07) * (0.65 + 0.7 * fine), mo); }`,
    );
  };
// 땅 재질에 덧붙이는 줄: 가파른 곳을 바위로 바꾸고(지형 격자보다 촘촘한 결), 완만한 곳은 잔 기복으로 빛을 준다
export const GROUND_DETAIL = ({ scale = 0.35, s0 = 0.8, s1 = 0.55, rock = [0.34, 0.31, 0.28], rock2 = [0.5, 0.46, 0.41], far = 260, tuft = 0.5 } = {}) => `
      { vec3 gp = vFogV + cameraPosition; float gd = length(vFogV); vec3 gn = inverseTransformDirection(normal, viewMatrix);
        float stp = smoothstep(${s0.toFixed(3)}, ${s1.toFixed(3)}, gn.y + (vnoise(gp.xz * 0.13 + gp.y * 0.09) - 0.5) * 0.12), gk = smoothstep(${far.toFixed(1)}, ${(far * 0.3).toFixed(1)}, gd), rh = 0.72;
        if (stp > 0.01) { vec3 rn = gn; float gc = smoothstep(${(far * 0.25).toFixed(1)}, ${(far * 0.8).toFixed(1)}, gd) * smoothstep(${(far * 7).toFixed(1)}, ${(far * 3).toFixed(1)}, gd), rh2 = 0.72;
          if (gk > 0.0) rn = rockN(gn, gp * ${scale.toFixed(3)}, 0.75 * gk, rh);
          if (gc > 0.0) { rn = rockN(rn, gp * ${(scale * 0.16).toFixed(4)}, 0.9 * gc, rh2); rh = mix(rh, rh2, gc); }
          gk = max(gk, gc * 0.85); float big = vn3(gp * vec3(0.03, 0.06, 0.03));
          vec3 rc = mix(vec3(${rock.join(",")}), vec3(${rock2.join(",")}), big * 0.7 + 0.3 * vn3(gp * vec3(0.2, 0.5, 0.2))) * (0.80 + 0.3 * vnoise(gp.xz * 1.3 + gp.y * 0.9));
          rc *= mix(0.9, smoothstep(0.2, 0.9, rh) + 0.22, gk); float grs = smoothstep(0.5, 0.72, gn.y + (vnoise(gp.xz * 0.5 + gp.y * 0.4) - 0.5) * 0.35);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(rc, diffuseColor.rgb, grs * 0.55), stp); gn = normalize(mix(gn, rn, stp)); }
        float tk = (1.0 - stp) * smoothstep(60.0, 8.0, gd) * ${tuft.toFixed(2)};
        if (tk > 0.01) { vec2 q = gp.xz * 2.7, e = vec2(0.12, 0.0); float a0 = vnoise(q) + 0.5 * vnoise(q * 2.9); vec2 dg = vec2(vnoise(q + e.xy) + 0.5 * vnoise((q + e.xy) * 2.9), vnoise(q + e.yx) + 0.5 * vnoise((q + e.yx) * 2.9)) - a0;
          gn = normalize(gn - vec3(dg.x, 0.0, dg.y) * 1.6 * tk); diffuseColor.rgb *= mix(1.0, 0.72 + 0.4 * a0, tk); }
        normal = normalize((viewMatrix * vec4(gn, 0.0)).xyz); }`;
export const groundDetail = (opt) => (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + GROUND_DETAIL(opt));
};

// 가장자리에 하늘빛이 감기는 테두리 빛(형체가 배경에서 떠 보이게)
export const rim = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(
    "#include <opaque_fragment>",
    "outgoingLight += diffuseColor.rgb * uHor * 0.5 * pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);\n#include <opaque_fragment>",
  );
};

const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
${SKY_LIB}
uniform vec3 uSunCol; uniform vec3 uCloud; uniform vec3 uRock; uniform vec3 uSnow; uniform float uStars; uniform float uPar; uniform float uMtn;
uniform sampler2D uPano;
${PANO_GLSL}
void main(){
  vec3 d = normalize(vDir);
  vec3 col = atmos(d);
  float sd = dot(d, uSunDir);
  // 별
  if(uStars > 0.01){
    // 별: 크기가 다른 세 겹. 별마다 색온도(주황~푸른빛)와 깜빡이는 박자가 다르고, 지평선 가까이는 대기에 묻힌다
    float up = smoothstep(0.015, 0.16, d.y), nk = smoothstep(1.02, 1.25, uStars);
    for (int L = 0; L < 3; L++) { float sc = L == 0 ? 55.0 : L == 1 ? 105.0 : 185.0; vec2 sp = d.xz / (abs(d.y) + 0.35) * sc + float(L) * 17.0; vec2 id = floor(sp); float h = hash21(id), h2 = hash21(id + 7.3);
      vec2 off = (vec2(hash21(id + 1.7), hash21(id + 3.1)) - 0.5) * 0.6; float r = length(fract(sp) - 0.5 - off);
      float mag = smoothstep(L == 0 ? 0.972 : L == 1 ? 0.952 : 0.94, 1.0, h), st = mag * smoothstep(L == 0 ? 0.17 : 0.12, 0.0, r);
      float tw = 0.62 + 0.38 * sin(uTime * (1.6 + h2 * 5.0) + h * 90.0) * (L == 0 ? 1.0 : 0.6);
      col += mix(vec3(1.0, 0.80, 0.62), vec3(0.70, 0.84, 1.3), h2) * st * tw * uStars * up * (L == 0 ? 1.7 : L == 1 ? 0.95 : 0.5 * (0.4 + 0.6 * nk)); }
    if (nk > 0.0) {
      // 은하수: 하늘을 비스듬히 가로지르는 띠. 잡음으로 밝은 구름과 어두운 먼지 띠를 만든다
      vec3 ax = normalize(vec3(0.74, 0.62, 0.22)); float band = pow(1.0 - abs(dot(d, ax)), 7.0);
      vec2 mq = vec2(atan(d.z, d.x) * 3.0, d.y * 4.0); float cl = fbm(mq * 1.6 + 3.0), du = fbm(mq * 3.3 + 11.0);
      float mw = band * (0.3 + 1.0 * cl) * smoothstep(0.72, 0.28, du);
      col += (vec3(0.40, 0.47, 0.78) * mw * 0.20 + vec3(0.85, 0.58, 0.62) * mw * mw * 0.07) * nk * up;
      col += vec3(0.8, 0.9, 1.2) * step(0.94, hash21(floor(d.xz / (abs(d.y) + 0.35) * 320.0))) * band * 0.45 * nk * up;
      // 별똥별: 7초쯤에 하나, 짧게 긋고 사라진다
      float tt = uTime / 7.0, kk = floor(tt), ph = fract(tt); vec2 r0 = vec2(hash21(vec2(kk, 1.0)), hash21(vec2(kk, 2.0)));
      vec3 s0 = normalize(vec3(r0.x * 2.0 - 1.0, 0.40 + 0.45 * r0.y, -1.0 + r0.y)), sv = normalize(vec3(0.6 - r0.x, -0.38, 0.25));
      float lt = clamp(ph * 6.0, 0.0, 1.0); vec3 hd = normalize(s0 + sv * lt * 0.32); float al = dot(d - hd, -sv), pp = length((d - hd) + sv * al);
      col += vec3(1.0, 0.95, 0.85) * smoothstep(0.0035, 0.0, pp) * smoothstep(0.11, 0.0, al) * step(0.0, al) * step(ph, 0.166) * sin(lt * 3.14159) * 3.0 * nk;
    }
  }
  // 달: 밤에만(별 세기 1.05 넘을 때) 해 반대쪽 하늘에
  float moonK = smoothstep(1.02, 1.25, uStars);
  if (moonK > 0.0) { vec3 md = normalize(vec3(-uSunDir.x, 0.30, -uSunDir.z)); float mdt = dot(d, md);
    float disc = smoothstep(0.99955, 0.99975, mdt), shade = 0.75 + 0.25 * vnoise(d.xz * 900.0);
    col += vec3(1.0, 0.96, 0.86) * (disc * 3.2 * shade + pow(max(mdt, 0.0), 300.0) * 0.5 + pow(max(mdt, 0.0), 12.0) * 0.05) * moonK; }
  // 해
  col += uSunCol * (smoothstep(0.99955, 0.9998, sd) * 26.0 + pow(max(sd, 0.0), 700.0) * 3.0);
  // 높은 새털구름: 바람결을 따라 길게
  if(d.y > 0.01){
    vec2 p = d.xz / (d.y + 0.16);
    float w = fbm(p * vec2(0.55, 1.9) + vec2(uTime*0.006, 0.0));
    float c = fbm(p * vec2(1.3, 4.6) + w*1.6 + vec2(uTime*0.010, 3.0));
    float cov = smoothstep(0.44, 0.78, c) * smoothstep(0.01, 0.20, d.y) * 0.80;
    vec3 cc = uCloud * (0.50 + 0.6*c) + uGlow * pow(max(sd, 0.0), 3.0) * 1.1;
    col = mix(col, cc, cov);
    // 지평선 가까이 낮은 구름 띠
    float az0 = atan(d.x, -d.z);
    float b = fbm(vec2(az0*5.0 + uTime*0.004, d.y*26.0));
    float band = smoothstep(0.50, 0.78, b) * smoothstep(0.22, 0.05, d.y) * 0.65;
    col = mix(col, uCloud * 0.72 + uGlow * pow(max(sd,0.0), 2.0) * 0.8, band);
  }
  // 먼 산맥: 미리 훑어 둔 산 그림(면의 방향·거리)에 지금의 해와 하늘색으로 빛을 입힌다
  vec3 fogC = atmos(normalize(vec3(d.x, abs(d.y)*0.22 + 0.035, d.z)));
  float hl = max(length(d.xz), 1e-4), tt2 = d.y / hl, az = atan(d.x, -d.z) + uPar * 0.15;
  if (uMtn > 0.01 && tt2 < ${T1.toFixed(3)}) {
    vec4 M = texture2D(uPano, vec2(panoU(az), panoV(max(tt2, ${(T0 + 0.004).toFixed(3)}))));
    float dist = M.b * ${FAR.toFixed(1)}, ht = tt2 * dist; vec3 rad = vec3(d.x, 0.0, d.z) / hl, tan3 = vec3(-rad.z, 0.0, rad.x);
    float nt = M.r * 2.0 - 1.0, nr = M.g * 2.0 - 1.0; vec3 mn = normalize(tan3 * nt + rad * nr + vec3(0.0, sqrt(max(0.03, 1.0 - nt*nt - nr*nr)), 0.0));
    vec2 mp = rad.xz * dist; float g = fbm(mp * 5.0), g2 = fbm(vec2(az * 90.0, ht * 14.0) + 5.0);
    vec3 sl = normalize(vec3(uSunDir.x, max(uSunDir.y, 0.10), uSunDir.z)); float lam = max(dot(mn, sl), 0.0);
    float sunUp = smoothstep(-0.06, 0.12, uSunDir.y), stp = 1.0 - mn.y;
    vec3 rock = uRock * (0.55 + 0.9 * g2) * (0.8 + 0.4 * g);
    vec3 wood = uRock * vec3(0.42, 0.62, 0.42) * (0.55 + 0.7 * g); // 낮은 비탈은 숲빛
    vec3 mc = mix(wood, rock, smoothstep(-0.35, 0.25, ht + (g - 0.5) * 0.5 + stp * 0.5));
    float sn = smoothstep(0.0, 0.5, ht - 0.30 + (g - 0.5) * 0.9 - stp * 1.5);
    mc = mix(mc, uSnow * (0.78 + 0.3 * g), sn);
    vec3 amb = mix(uHor, uZen, 0.45) * 1.05 + 0.10;
    mc = mc * (amb * (0.42 + 0.38 * mn.y) + (uSunCol * 0.95 + uGlow * 0.3) * lam * 1.25 * sunUp);
    vec3 hz = atmos(normalize(vec3(d.x, 0.045 + max(tt2, 0.0) * 0.5, d.z)));
    float haze = 1.0 - exp(-dist * 0.075), low = smoothstep(0.02, -0.26, tt2);
    float mist = clamp(low * 1.15 + smoothstep(0.42, 0.75, fbm(vec2(az * 6.0 + uTime * 0.004, tt2 * 26.0 + dist * 0.2))) * smoothstep(0.05, -0.05, tt2) * 0.55, 0.0, 1.0);
    mc = mix(mc, hz, haze); mc = mix(mc, fogC, mist);
    mc += uGlow * pow(max(sd, 0.0), 6.0) * 0.35 * haze;
    col = mix(col, mc, M.a * uMtn);
  }
  if (uMtn < 0.01) col = mix(col, fogC, smoothstep(0.012, -0.03, d.y));
  else col = mix(col, fogC, smoothstep(-0.12, -0.27, tt2));
  gl_FragColor = vec4(col, 1.0);
}`;

const FINISH = {
  uniforms: {
    tDiffuse: { value: null },
    tBright: { value: null },
    uSunUV: { value: new THREE.Vector2(0.5, 0.7) },
    uSunVis: { value: 0 },
    uGlowC: { value: new THREE.Vector3() },
    uAspect: { value: 1 },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uSat: { value: 1.14 },
    uCon: { value: 1 },
    uT: { value: 0 },
    uSpeed: { value: 0 },
    uBoost: { value: 0 },
    uFocus: { value: 0 },
    uRays: { value: 1 },
    uWet: { value: 0 },
    uLens: { value: 0 },
    uLensC: { value: new THREE.Vector2(0.5, 0.5) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */ `
    precision highp float; varying vec2 vUv; uniform sampler2D tDiffuse; uniform sampler2D tBright; uniform vec2 uSunUV; uniform float uSunVis; uniform vec3 uGlowC;
    uniform float uAspect; uniform vec3 uTint; uniform float uSat; uniform float uCon; uniform float uT; uniform float uSpeed; uniform float uBoost; uniform float uFocus; uniform float uRays; uniform float uWet; uniform float uLens; uniform vec2 uLensC;
    void main(){
      vec2 uv0 = vUv; float glint = 0.0;
      // 어안 렌즈: 주인공 자리를 중심으로 가운데는 부풀고 가장자리는 휜다(가장 먼 모서리는 그대로)
      if (uLens > 0.001) { vec2 d = vUv - uLensC, asp = vec2(uAspect, 1.0);
        vec2 e0 = uLensC * asp, e1 = (vec2(1.0) - uLensC) * asp; float mr = max(max(dot(e0, e0), dot(e1, e1)), max(dot(vec2(e0.x, e1.y), vec2(e0.x, e1.y)), dot(vec2(e1.x, e0.y), vec2(e1.x, e0.y))));
        float r2 = dot(d * asp, d * asp) / mr; uv0 = uLensC + d * (1.0 + uLens * r2) / (1.0 + uLens); }
      // 렌즈에 튄 물방울: 칸마다 하나씩, 젖은 정도(uWet)만큼 나타나 천천히 흘러내린다
      if (uWet > 0.01) { for (int k = 0; k < 2; k++) { float sc = k == 0 ? 7.0 : 13.0; vec2 g = vec2(vUv.x * uAspect, vUv.y + uT * 0.006 * (1.0 + float(k))) * sc; vec2 id = floor(g), fq = fract(g) - 0.5;
          float h = fract(sin(dot(id + float(k) * 31.0, vec2(127.1, 311.7))) * 43758.5453); vec2 off = (vec2(fract(h * 17.3), fract(h * 53.7)) - 0.5) * 0.5; float rad = 0.07 + 0.15 * fract(h * 91.1);
          float dd = length(fq - off) / rad; float on = step(h, uWet * 0.42) * smoothstep(1.0, 0.8, dd) * smoothstep(0.0, 0.25, uWet - h / 0.42 * 0.0 );
          uv0 -= (fq - off) / sc * on * 0.55 * (1.0 - dd * dd * 0.5); glint += on * smoothstep(0.4, 0.1, length(fq - off - vec2(-0.3, 0.35) * rad) / rad) * 0.12; } }
      vec2 v = uv0 - 0.5;
      // 속도가 붙으면 가장자리가 살짝 번진다
      float n = fract(sin(dot(vUv * 913.0 + uT, vec2(12.9898, 78.233))) * 43758.5453);
      vec2 o = v * uSpeed * dot(v, v) * 0.035 * (0.35 + n);
      vec3 c = texture2D(tDiffuse, uv0).rgb * 0.4 + texture2D(tDiffuse, uv0 - o).rgb * 0.35 + texture2D(tDiffuse, uv0 - o*2.0).rgb * 0.25; c += glint;
      // 부스트: 가장자리 색 번짐
      float ca = uBoost * dot(v, v) * 0.022; c.r = mix(c.r, texture2D(tDiffuse, uv0 - v * ca).r, 0.8); c.b = mix(c.b, texture2D(tDiffuse, uv0 + v * ca).b, 0.8);
      vec2 q = vUv - uSunUV; q.x *= uAspect; float r = length(q);
      // 빛줄기: 해 쪽으로 화면을 훑어 밝은 하늘이 산등성이 사이로 새어 나오게 한다
      if (uRays * uSunVis > 0.01) { vec2 st = (uSunUV - vUv) * 0.072; vec2 pp = vUv + st * 0.5; float acc = 0.0, wgt = 1.0;
        for (int i = 0; i < 12; i++) { vec3 sc = texture2D(tBright, pp).rgb; float bl = dot(sc, vec3(0.2126, 0.7152, 0.0722)); acc += bl / (1.0 + bl * 0.35) * wgt; wgt *= 0.9; pp += st; }
        c += uGlowC * acc * 0.075 * uSunVis * uRays * smoothstep(1.1, 0.15, r); }
      // 렌즈에 맺히는 빛 고리
      vec2 gdir = vec2(0.5) - uSunUV; vec2 g1 = vUv - (uSunUV + gdir * 1.45); g1.x *= uAspect; vec2 g2 = vUv - (uSunUV + gdir * 1.9); g2.x *= uAspect;
      c += uGlowC * uSunVis * (0.035 * smoothstep(0.075, 0.03, length(g1)) + 0.03 * smoothstep(0.02, 0.0, abs(length(g2) - 0.11)) * smoothstep(0.0, 0.3, length(gdir)));
      c += uGlowC * uSunVis * (0.07 / (1.0 + r*r*13.0) + 0.05 * exp(-r*7.0));
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c *= pow(max(l, 1e-3) / 0.32, uCon - 1.0); // 대비: 1 이면 그대로
      c = mix(c, c * uTint, smoothstep(0.45, 0.0, l) * 0.55);
      c = mix(c, vec3(l) * vec3(0.84, 0.96, 1.12), uFocus * 0.4);
      c += uGlowC * uBoost * dot(v, v) * 0.22;
      c *= 1.0 - dot(v, v) * (0.62 + uFocus * 0.55);
      c *= 0.985 + 0.03 * n;
      gl_FragColor = vec4(max(c, 0.0), 1.0);
    }`,
};

export class Scenery {
  constructor(renderer, scene, camera, opt = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    scene.fog = new THREE.FogExp2(0x000000, 0.001); // 안개 켜기용(색은 셰이더가 정함)
    this.skyU = {
      ...U,
      uSunCol: { value: new THREE.Vector3() },
      uCloud: { value: new THREE.Vector3() },
      uRock: { value: new THREE.Vector3() },
      uSnow: { value: new THREE.Vector3() },
      uStars: { value: 0 },
      uPar: { value: 0 },
      uMtn: { value: opt.mountains === false ? 0 : 1 },
      uPano: { value: opt.mountains === false ? null : mountainPano() },
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: this.skyU,
        side: THREE.BackSide,
        depthTest: false,
        depthWrite: false,
        fog: false,
        vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
        fragmentShader: SKY_FRAG,
      }),
    );
    sky.frustumCulled = false;
    sky.renderOrder = -1000;
    scene.add(sky);
    this.sky = sky;

    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = true;
    const sm = opt.shadow || 2048;
    this.sun.shadow.mapSize.set(sm, sm);
    const sc = this.sun.shadow.camera;
    this.range = opt.range || 70;
    this.fogScale = opt.fogScale || 1;
    this.trip = opt.trip || TRIP;
    this.sunDist = opt.sunDist || 700;
    this.parallax = opt.parallax || 0.00003;
    if (opt.fogFar) U.uFogFar.value = opt.fogFar;
    sc.left = -this.range;
    sc.right = this.range;
    sc.top = this.range;
    sc.bottom = -this.range;
    sc.near = 1;
    sc.far = opt.shadowFar || 1500;
    // 그림자 밀림은 그림자 한 칸 크기에 맞춘다. 거리 전체의 비율로 두면 그림자가 발밑에서 떨어져 물체가 떠 보인다
    const texel = (2 * this.range) / sm;
    this.sun.shadow.bias = (-0.5 * texel) / (sc.far - sc.near);
    this.sun.shadow.normalBias = Math.max(0.03, texel * 0.6);
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
    scene.add(this.hemi);

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: opt.samples ?? 4,
    });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(size.x / 2, size.y / 2),
      0.3,
      0.75,
      1.0,
    );
    this.composer.addPass(this.bloom);
    this.finish = new ShaderPass(FINISH);
    this.finish.uniforms.tBright.value = this.bloom.renderTargetsVertical[1].texture; // 번진 밝은 곳: 빛줄기의 재료
    this.composer.addPass(this.finish);
    this.composer.addPass(new OutputPass());

    this.cur = {};
    this.from = null;
    this.to = null;
    this.k = 1;
    this.key = "golden";
    this.apply(PRESETS.golden);
    this._v = new THREE.Vector3();
    this._c = new THREE.Vector3(1e9, 0, 0);
  }
  // 시간대 바꾸기 (sec초에 걸쳐 섞임)
  set(key, sec = 2.5) {
    this.key = key;
    this.from = JSON.parse(JSON.stringify(this.cur));
    this.to = PRESETS[key];
    this.k = sec > 0 ? 0 : 1;
    this.dur = sec;
    if (sec <= 0) this.apply(this.to);
  }
  next() {
    const i = (ORDER.indexOf(this.key) + 1) % ORDER.length;
    this.set(ORDER[i]);
    return PRESETS[ORDER[i]].name;
  }
  apply(p) {
    const c = this.cur;
    for (const k in p) c[k] = Array.isArray(p[k]) ? p[k].slice() : p[k];
    const ce = Math.cos(c.el);
    U.uSunDir.value
      .set(Math.sin(c.az) * ce, Math.sin(c.el), -Math.cos(c.az) * ce)
      .normalize();
    U.uZen.value.copy(V3(c.zen));
    U.uHor.value.copy(V3(c.hor));
    U.uGlow.value.copy(V3(c.glow));
    U.uFogDen.value = c.fog * (this.fogScale || 1);
    const s = this.skyU;
    s.uSunCol.value.copy(V3(c.sun));
    s.uCloud.value.copy(V3(c.cloud));
    s.uRock.value.copy(V3(c.rock));
    s.uSnow.value.copy(V3(c.snow));
    s.uStars.value = c.stars;
    this.sun.color.setRGB(c.sun[0], c.sun[1], c.sun[2]);
    this.sun.intensity = c.sunI;
    this.hemi.color.setRGB(c.hemiSky[0], c.hemiSky[1], c.hemiSky[2]);
    this.hemi.groundColor.setRGB(c.hemiGnd[0], c.hemiGnd[1], c.hemiGnd[2]);
    this.hemi.intensity = c.hemiI;
    this.renderer.toneMappingExposure = c.exp;
    this.bloom.strength = this.bloomOn === false ? 0 : c.bloom;
    this.finish.uniforms.uTint.value.copy(V3(c.tint));
    this.finish.uniforms.uGlowC.value.copy(V3(c.glow));
  }
  resize(w, h, pr) {
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.finish.uniforms.uAspect.value = w / h;
  }
  // focus: 그림자를 드리울 중심(주인공 위치)
  update(dt, time, focus, speed = 0) {
    U.uTime.value = time;
    this.finish.uniforms.uT.value = time % 10;
    this.finish.uniforms.uSpeed.value = speed;
    if (this.k < 1 && this.to) {
      this.k = Math.min(1, this.k + dt / this.dur);
      const e = this.k * this.k * (3 - 2 * this.k),
        a = this.from,
        b = this.to,
        m = {};
      for (const k in b)
        m[k] = Array.isArray(b[k])
          ? b[k].map((v, i) => a[k][i] + (v - a[k][i]) * e)
          : typeof b[k] === "number"
            ? a[k] + (b[k] - a[k]) * e
            : b[k];
      this.apply(m);
    }
    // 그림자 상자는 8m 단위로만 옮겨 떨림을 줄인다. 해가 낮으면 그림자 방향만 조금 세워 길이를 제한
    if (this._c.distanceToSquared(focus) > (this.range / 8) ** 2)
      this._c.copy(focus);
    const sd = this._v.copy(U.uSunDir.value);
    sd.y = Math.max(sd.y, 0.16);
    sd.normalize();
    this.sun.target.position.copy(this._c);
    this.sun.position.copy(this._c).addScaledVector(sd, this.sunDist);
    this.skyU.uPar.value = focus.x * this.parallax;
    // 해가 화면 어디에 있는지 → 렌즈에 번지는 빛
    const p = this._v
      .copy(this.camera.position)
      .addScaledVector(U.uSunDir.value, 100)
      .project(this.camera);
    const front = p.z < 1 ? 1 : 0;
    this.finish.uniforms.uSunUV.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
    this.finish.uniforms.uSunVis.value =
      front *
      Math.max(0, 1 - Math.max(Math.abs(p.x), Math.abs(p.y)) * 0.45) *
      (this.cur.el > -0.02 ? 1 : 0.5);
  }
  // 내려간 정도 p(0~1)에 맞춰 하늘을 천천히 바꾼다
  drive(p, dt) {
    const TR = this.trip || TRIP;
    let i = 0;
    while (i < TR.length - 2 && p > TR[i + 1][0]) i++;
    const [p0, ka] = TR[i],
      [p1, kb] = TR[i + 1],
      A = PRESETS[ka],
      B = PRESETS[kb],
      c = this.cur,
      k = Math.min(1, dt * 1.2),
      m = {};
    let t = Math.min(1, Math.max(0, (p - p0) / (p1 - p0)));
    t = t * t * (3 - 2 * t);
    for (const key in B) {
      const b = B[key],
        a = A[key];
      if (typeof b === "string") {
        m[key] = t < 0.5 ? a : b;
        continue;
      }
      if (Array.isArray(b))
        m[key] = b.map((v, j) => {
          const tv = a[j] + (v - a[j]) * t;
          return c[key][j] + (tv - c[key][j]) * k;
        });
      else {
        const tv = a + (b - a) * t;
        m[key] = c[key] + (tv - c[key]) * k;
      }
    }
    this.k = 1;
    this.to = null;
    this.apply(m);
  }
  // 밤 정도(0~1): 해가 지평선 아래로 내려갈수록
  night() {
    return Math.min(1, Math.max(0, (0.06 - this.cur.el) / 0.22));
  }
  setBloom(on) {
    this.bloomOn = on;
    this.bloom.enabled = on;
    if (!on) this.finish.uniforms.uRays.value = 0; // 번짐을 끄면 빛줄기 재료도 없다
  }
  // 돌리 줌 + 어안: w(0~1)만큼 카메라를 주인공 쪽으로 당기면서 화각을 같은 비율로 넓힌다.
  // 주인공 크기와 화면 위치는 그대로, 주변 땅과 배경만 늘어난다. 게임의 카메라 값은 건드리지 않고 그릴 때만 바꾼다.
  setLens(target, subject, dt, ground) {
    this.lensW = this.lensW || 0;
    this.lensW +=
      (target - this.lensW) *
      Math.min(1, dt * (target > this.lensW ? 3.2 : 2.2));
    if (this.lensW < 0.002) this.lensW = 0;
    this.lensSub = subject;
    this.lensGround = ground;
  }
  render() {
    const w = this.lensW || 0,
      cam = this.camera;
    if (w <= 0 || !this.lensSub) return this.composer.render();
    const spread = 1 + 0.72 * w,
      curve = 0.3 * w * w,
      p0 = (this._lp = this._lp || new THREE.Vector3()).copy(cam.position),
      f0 = cam.fov,
      s = this.lensSub;
    // 주인공-카메라 사이를 spread 로 나눈다(같은 선 위라 주인공이 화면에서 움직이지 않는다)
    cam.position.sub(s).divideScalar(spread).add(s);
    if (this.lensGround)
      cam.position.y = Math.max(
        cam.position.y,
        this.lensGround(cam.position.x, cam.position.z) + 0.7,
      );
    const t = Math.tan(((f0 * Math.PI) / 180) * 0.5) * spread * (1 + curve);
    cam.fov = Math.min(150, (Math.atan(t) * 360) / Math.PI);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const v = (this._lv = this._lv || new THREE.Vector3()).copy(s).project(cam),
      u = this.finish.uniforms;
    u.uLens.value = curve;
    u.uLensC.value.set(
      Math.min(0.95, Math.max(0.05, v.x * 0.5 + 0.5)),
      Math.min(0.95, Math.max(0.05, v.y * 0.5 + 0.5)),
    );
    this.composer.render();
    u.uLens.value = 0;
    cam.position.copy(p0);
    cam.fov = f0;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
}
