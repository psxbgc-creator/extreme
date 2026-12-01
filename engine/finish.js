// 도착 지점 꾸미기(세 게임 공용): 바람에 날리는 깃발, 기둥 사이 결승 현수막, 줄지은 삼각 깃발, 바닥 체크 무늬, 색종이.
// 천은 그림 파일 없이 꼭짓점 셰이더로 흔든다: 깃대 쪽은 묶여 있고 끝으로 갈수록 크게, 여러 물결이 겹쳐 흘러가며, 접힌 면마다 빛을 다르게 받는다.
import * as THREE from 'three';
import { lit, U } from './scenery.js';

const PAL = [0xe8432e, 0xf5b62a, 0x1f9d8a, 0x2f6fd0, 0xf2efe6, 0xe86a9a];
let _id = 0;
// kind 0 = 깃발(왼쪽이 깃대), 1 = 현수막(양 끝이 묶임), 2 = 줄에 매단 삼각 깃발
function cloth(kind, W, H, paint, map) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: 0xffffff, map: map || null });
  return lit(m, 'cloth' + _id++, (sh) => {
    sh.vertexShader =
      `uniform float uTime; varying vec2 vCl;
      vec3 clothP(vec2 uv, float ph, vec3 p0){ float u = uv.x, v = uv.y, t = uTime, W = ${W.toFixed(3)}, H = ${H.toFixed(3)}; float gust = 0.72 + 0.28 * sin(t * 0.83 + ph) * sin(t * 0.31 + ph * 1.7);
        ${
          kind === 0
            ? `u = max(u, 0.0); float A = H * 0.30 * pow(u, 0.85);
        float z = A * (0.50 * sin(u * 7.5 - t * 7.2 + ph + v * 1.4) + 0.28 * sin(u * 14.0 - t * 11.5 + ph * 1.7 - v * 2.3) + 0.36 * sin(u * 3.2 - t * 3.7 + ph * 0.6));
        float droop = H * (0.26 - 0.16 * gust) * u * u;
        float y = (v - 1.0) * H - droop * (0.35 + 0.65 * (1.0 - v)) + H * 0.04 * u * sin(u * 9.0 - t * 8.3 + v * 5.0 + ph);
        return vec3(u * W * (1.0 - 0.08 * u * (1.2 - gust)), y, z * gust);`
            : kind === 1
              ? `float pin = pow(max(sin(3.14159 * clamp(u, 0.0, 1.0)), 0.0), 0.75), A = H * 0.20 * pin;
        float z = A * (0.55 * sin(u * 11.0 - t * 6.0 + ph + v * 1.2) + 0.3 * sin(u * 23.0 - t * 9.5 - v * 2.5) + 0.4 * sin(u * 4.0 - t * 2.8 + ph)) + H * 0.25 * pin * gust;
        return vec3((u - 0.5) * W, (v - 1.0) * H - H * 0.10 * pin - H * 0.05 * (1.0 - v) * pin * sin(u * 17.0 - t * 7.0), z);`
              : `float k = 1.0 - v; return p0 + vec3(0.0, 0.03 * k * sin(t * 9.0 + p0.x * 5.0), k * (0.16 + 0.26 * gust) * (0.6 + 0.4 * sin(t * 6.5 + p0.x * 2.6 + p0.z * 2.1 + ph)));`
        } }
      ` +
      sh.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `float cph = modelMatrix[3].x * 0.37 + modelMatrix[3].z * 0.23;
        vec3 P0 = clothP(uv, cph, position), Pu = clothP(uv + vec2(0.02, 0.0), cph, position + vec3(0.02, 0.0, 0.0)), Pv = clothP(uv + vec2(0.0, 0.02), cph, position + vec3(0.0, 0.02, 0.0));
        vec3 objectNormal = normalize(cross(Pu - P0, Pv - P0)); vCl = uv;`,
        )
        .replace('#include <begin_vertex>', 'vec3 transformed = P0;');
    sh.fragmentShader =
      'varying vec2 vCl;\n' +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        ${paint || ''}`,
        )
        .replace(
          '#include <opaque_fragment>',
          `float thru = pow(max(dot(normalize(vFogV), uSunDir), 0.0), 2.0);
        outgoingLight += diffuseColor.rgb * (uGlow * thru * 0.55 + uHor * 0.16);
        #include <opaque_fragment>`,
        );
  });
}
const sheet = (W, H, nx, ny) => {
  const g = new THREE.PlaneGeometry(W, H, nx, ny);
  g.translate(W / 2, -H / 2, 0);
  return g;
};
const col3 = (hex) => {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`;
};
const CHECK = (nx, ny) => `float ck = mod(floor(vCl.x * ${nx}.0) + floor(vCl.y * ${ny}.0), 2.0); diffuseColor.rgb = mix(vec3(0.05), vec3(0.96), ck);`;
const BAND = (hex, hex2) =>
  `diffuseColor.rgb = mix(${col3(hex)}, ${col3(hex2)}, step(abs(vCl.y - 0.5), 0.14)); diffuseColor.rgb = mix(diffuseColor.rgb, ${col3(hex2)}, step(vCl.x, 0.06));`;
const TRI = (hex, hex2) => `diffuseColor.rgb = mix(${col3(hex)}, ${col3(hex2)}, step(vCl.x * 0.9 + abs(vCl.y - 0.5), 0.5));`;

function bannerTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f0e6';
  g.fillRect(0, 0, 1024, 160);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++)
      if ((i + j) % 2) {
        g.fillStyle = '#111';
        g.fillRect(i * 40, j * 40, 40, 40);
        g.fillRect(1024 - 240 + i * 40, j * 40, 40, 40);
      }
  g.fillStyle = '#e8432e';
  g.fillRect(240, 0, 544, 160);
  g.fillStyle = '#f4f0e6';
  g.fillRect(240, 0, 544, 12);
  g.fillRect(240, 148, 544, 12);
  g.fillStyle = '#fff';
  g.font = '900 104px system-ui, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('FINISH', 512, 84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function makeFinish(opt = {}) {
  const W = opt.width || 10,
    H = opt.height || 6,
    nFlag = opt.flags === undefined ? 12 : opt.flags,
    fs = opt.flagScale || 1;
  const group = new THREE.Group(),
    poleM = lit(new THREE.MeshLambertMaterial({ color: 0xe9e6de }), 'plain'),
    darkM = lit(new THREE.MeshLambertMaterial({ color: 0x2a2c30 }), 'plain'),
    goldM = lit(new THREE.MeshLambertMaterial({ color: 0xf2b632 }), 'plain');
  const pole = (h, r) => {
    const g = new THREE.Group(),
      p = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r, h, 10), poleM);
    p.position.y = h / 2;
    p.castShadow = true;
    const k = new THREE.Mesh(new THREE.SphereGeometry(r * 1.7, 10, 8), goldM);
    k.position.y = h + r;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 2.2, r * 2.6, 0.25, 10), darkM);
    b.position.y = 0.12;
    g.add(p, k, b);
    return g;
  };
  // 결승 문: 두 기둥 사이 현수막 + 기둥 꼭대기에서 바깥으로 늘어진 삼각 깃발 줄 + 기둥마다 큰 체크 깃발
  const arch = new THREE.Group(),
    bh = W * 0.15;
  group.add(arch);
  for (const sx of [-1, 1]) {
    const p = pole(H + bh * 0.4, W * 0.014 + 0.06);
    p.position.x = (sx * W) / 2;
    arch.add(p);
    const f = new THREE.Mesh(sheet(W * 0.2, W * 0.13, 22, 12), cloth(0, W * 0.2, W * 0.13, CHECK(6, 4)));
    f.position.set((sx * W) / 2, H + bh * 0.4, 0);
    f.rotation.y = -Math.PI / 2;
    arch.add(f);
  }
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(W, bh, 64, 8), cloth(1, W, bh, '', bannerTexture()));
  ban.position.y = H;
  arch.add(ban);
  const bunting = (ax, ay, az, bx, by, bz, sag, n) => {
    const P = [],
      UV = [],
      C = [],
      I = [],
      col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const t0 = (i + 0.08) / n,
        t1 = (i + 0.92) / n,
        at = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t - sag * Math.sin(Math.PI * t), az + (bz - az) * t],
        a = at(t0),
        b = at(t1),
        h = Math.hypot(b[0] - a[0], b[2] - a[2]) * 1.25,
        o = P.length / 3;
      P.push(a[0], a[1], a[2], b[0], b[1], b[2], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h, (a[2] + b[2]) / 2);
      UV.push(0, 1, 1, 1, 0.5, 0);
      col.set(PAL[i % PAL.length]);
      for (let k = 0; k < 3; k++) C.push(col.r, col.g, col.b);
      I.push(o, o + 1, o + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  };
  const buntM = cloth(2, 1, 1, '');
  buntM.vertexColors = true;
  for (const sx of [-1, 1]) {
    const m = new THREE.Mesh(bunting((sx * W) / 2, H + bh * 0.3, 0, sx * (W / 2 + H * 1.25), 0.3, 0, H * 0.12, Math.round(H * 2.2)), buntM);
    m.frustumCulled = false;
    arch.add(m);
  }
  // 길가 깃발들
  const mats = [
    cloth(0, 2.4 * fs, 1.5 * fs, CHECK(6, 4)),
    cloth(0, 2.4 * fs, 1.5 * fs, BAND(PAL[0], PAL[4])),
    cloth(0, 2.4 * fs, 1.5 * fs, TRI(PAL[1], PAL[3])),
    cloth(0, 2.4 * fs, 1.5 * fs, BAND(PAL[2], PAL[4])),
    cloth(0, 2.4 * fs, 1.5 * fs, TRI(PAL[4], PAL[0])),
  ];
  const fg = sheet(2.4 * fs, 1.5 * fs, 26, 12),
    flags = [];
  for (let i = 0; i < nFlag; i++) {
    const g = pole(5.6 * fs, 0.055 * fs),
      f = new THREE.Mesh(fg, mats[i % mats.length]);
    f.position.y = 5.55 * fs;
    g.add(f);
    g.userData.cloth = f;
    group.add(g);
    flags.push(g);
  }
  // 바닥 체크 무늬 줄
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(W, W * 0.16, 1, 1),
    lit(new THREE.MeshLambertMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'check', (sh) => {
      sh.vertexShader = 'varying vec2 vCl;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCl = uv;');
      sh.fragmentShader =
        'varying vec2 vCl;\n' +
        sh.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>\n float ck = mod(floor(vCl.x * ${Math.round((W / (W * 0.16)) * 3)}.0) + floor(vCl.y * 3.0), 2.0); diffuseColor.rgb = mix(vec3(0.06), vec3(0.94), ck);`,
        );
    }),
  );
  line.rotation.x = -Math.PI / 2;
  line.receiveShadow = true;
  group.add(line);
  // 색종이: 한 번 터뜨리면 셰이더가 알아서 흩날린다
  const CN = opt.confetti || 320,
    cg = new THREE.BufferGeometry(),
    seed = new Float32Array(CN * 4),
    cpos = new Float32Array(CN * 3);
  for (let i = 0; i < CN * 4; i++) seed[i] = Math.random();
  cg.setAttribute('position', new THREE.BufferAttribute(cpos, 3));
  cg.setAttribute('aS', new THREE.BufferAttribute(seed, 4));
  const cm = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...U, uT0: { value: -99 }, uOrg: { value: new THREE.Vector3() }, uPx: { value: 600 }, uK: { value: 1 } },
    vertexShader: `attribute vec4 aS; uniform float uTime; uniform float uT0; uniform vec3 uOrg; uniform float uPx; uniform float uK; varying vec3 vC; varying float vA;
      void main(){ float age = uTime - uT0 - aS.w * 0.5; float an = aS.x * 6.2832, sp = (2.0 + 7.0 * aS.y) * uK, up = (5.0 + 8.0 * aS.z) * uK, a = max(age, 0.0), k = (1.0 - exp(-1.5 * a)) / 1.5;
        vec3 p = uOrg + vec3(cos(an) * sp * k, up * k - 1.3 * a - 0.35 * a * a, sin(an) * sp * k) + vec3(sin(a * 3.1 + aS.w * 20.0), 0.0, cos(a * 2.7 + aS.x * 20.0)) * 0.5 * min(a, 1.0);
        vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min((0.09 + 0.08 * aS.y) * (0.35 + 0.65 * abs(sin(a * (7.0 + 6.0 * aS.z) + aS.x * 9.0))) * uPx / max(-mv.z, 0.5), uPx * 0.022);
        float h = fract(aS.x * 5.0 + aS.z * 3.0); vC = h < 0.2 ? vec3(0.95, 0.27, 0.2) : h < 0.4 ? vec3(0.98, 0.75, 0.18) : h < 0.6 ? vec3(0.15, 0.68, 0.6) : h < 0.8 ? vec3(0.2, 0.45, 0.9) : vec3(0.97, 0.96, 0.92);
        vA = step(0.0, age) * smoothstep(5.5, 3.5, age); }`,
    fragmentShader: `precision highp float; uniform vec3 uHor; varying vec3 vC; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(vC * (0.55 + dot(uHor, vec3(0.3))), vA); }`,
  });
  const conf = new THREE.Points(cg, cm);
  conf.frustumCulled = false;
  conf.renderOrder = 6;
  group.add(conf);
  return {
    group,
    arch,
    flags,
    line,
    W,
    H,
    celebrate(x, y, z, k = 1) {
      cm.uniforms.uT0.value = U.uTime.value;
      cm.uniforms.uOrg.value.set(x, y, z);
      cm.uniforms.uK.value = k;
    },
    setPx(px) {
      cm.uniforms.uPx.value = px;
    },
  };
}
