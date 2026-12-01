// 날씨 알갱이(공용): 눈발과 빗줄기. 둘 다 CPU가 매 프레임 움직이지 않는다 — 카메라를 감싼 상자 안에 씨앗만 뿌려 두고,
// 꼭짓점 셰이더가 시간으로 떨어뜨리며 상자 밖으로 나가면 반대쪽에서 다시 들어오게 한다(mod). 그래서 알갱이 수천 개도 가볍다.
import * as THREE from 'three';
import { U } from './scenery.js';

// 눈발: 가까운 큰 송이와 먼 잔 송이가 섞여, 살랑살랑 흔들리며 바람에 비스듬히 내린다
export function makeSnowfall(scene, n = 1600) {
  const g = new THREE.BufferGeometry(),
    p = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) p[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...U, uPx: { value: 600 }, uK: { value: 0 }, uWind: { value: new THREE.Vector2(2.2, 0.6) } },
    vertexShader: `uniform float uTime; uniform float uPx; uniform float uK; uniform vec2 uWind; varying float vA;
      void main(){ vec3 B = vec3(44.0, 28.0, 44.0), s = position; float t = uTime, fall = 1.5 + s.x * 1.4;
        vec3 q = s * B + vec3(uWind.x * t + sin(t * 0.9 + s.z * 31.0) * 0.7, -fall * t, uWind.y * t + cos(t * 0.7 + s.x * 27.0) * 0.6);
        vec3 w = mod(q - cameraPosition + B * 0.5, B) - B * 0.5; vec4 mv = viewMatrix * vec4(cameraPosition + w, 1.0); gl_Position = projectionMatrix * mv;
        float dist = max(-mv.z, 0.3); gl_PointSize = min((0.035 + 0.06 * fract(s.y * 13.7)) * uPx / dist, uPx * 0.03);
        vA = uK * smoothstep(0.6, 2.0, dist) * smoothstep(22.0, 12.0, length(w)) * (0.55 + 0.45 * fract(s.z * 7.3)); }`,
    fragmentShader: `precision highp float; uniform vec3 uHor; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.25, 0.02, dot(q, q)); if (a * vA < 0.01) discard; gl_FragColor = vec4(vec3(0.96, 0.98, 1.0) * (0.55 + dot(uHor, vec3(0.2))), a * vA); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 7;
  pts.visible = false;
  scene.add(pts);
  return {
    m,
    set(k) {
      m.uniforms.uK.value = k;
      pts.visible = k > 0.01;
    },
    setPx(px) {
      m.uniforms.uPx.value = px;
    },
  };
}

// 빗줄기: 떨어지는 속도와 내가 움직이는 속도를 더한 방향으로 늘어난 짧은 선. 빨리 달릴수록 비가 앞에서 쏟아지는 것처럼 눕는다
export function makeRain(scene, n = 1100) {
  const g = new THREE.BufferGeometry(),
    p = new Float32Array(n * 6),
    e = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = Math.random(),
      y = Math.random(),
      z = Math.random();
    p.set([x, y, z, x, y, z], i * 6);
    e[i * 2 + 1] = 1;
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aEnd', new THREE.BufferAttribute(e, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...U, uK: { value: 0 }, uVel: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(1.6, 0.5) } },
    vertexShader: `uniform float uTime; uniform float uK; uniform vec3 uVel; uniform vec2 uWind; attribute float aEnd; varying float vA;
      void main(){ vec3 B = vec3(30.0, 22.0, 30.0), s = position; float t = uTime, fall = 15.0 + s.x * 5.0;
        vec3 q = s * B + vec3(uWind.x * t, -fall * t, uWind.y * t); vec3 w = mod(q - cameraPosition + B * 0.5, B) - B * 0.5;
        vec3 rel = vec3(uWind.x, -fall, uWind.y) - uVel;                                   // 내 눈에 보이는 빗방울의 속도
        vec3 wp = cameraPosition + w - rel * (0.035 + 0.02 * s.z) * aEnd;
        vec4 mv = viewMatrix * vec4(wp, 1.0); gl_Position = projectionMatrix * mv;
        vA = uK * (1.0 - aEnd * 0.85) * smoothstep(0.8, 3.0, -mv.z) * smoothstep(15.0, 9.0, length(w)) * (0.35 + 0.65 * fract(s.y * 11.3)); }`,
    fragmentShader: `precision highp float; uniform vec3 uHor; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.82, 0.88, 0.95) * (0.5 + dot(uHor, vec3(0.3))), vA); }`,
  });
  const ls = new THREE.LineSegments(g, m);
  ls.frustumCulled = false;
  ls.renderOrder = 7;
  ls.visible = false;
  scene.add(ls);
  return {
    m,
    set(k) {
      m.uniforms.uK.value = k;
      ls.visible = k > 0.01;
    },
    vel(x, y, z) {
      m.uniforms.uVel.value.set(x, y, z);
    },
  };
}
