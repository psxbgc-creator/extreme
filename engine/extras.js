// 구간에 쓰는 것들: 물(하늘을 비추고 옆으로 흐르는 잔물결), 통나무, 글씨 없이 그림을 새긴 나무 표지판.
import * as THREE from 'three';
import { lit, U } from './scenery.js';

export function waterMaterial() {
  const m = new THREE.ShaderMaterial({
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U },
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      attribute float aEdge; varying float vEdge;
      void main(){ vEdge = aEdge; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      varying float vEdge;
      float wav(vec2 q, float t){ return vnoise(q * 1.3 + vec2(-t * 0.9, t * 0.15)) * 0.6 + vnoise(q * 3.1 + vec2(-t * 1.6, -t * 0.3)) * 0.3 + vnoise(q * 7.0 + vec2(-t * 2.4, t * 0.5)) * 0.1; }
      void main(){
        vec3 wp = vFogV + cameraPosition, V = normalize(-vFogV); vec2 p = wp.xz; float e = 0.09;
        float h0 = wav(p, uTime), hx = wav(p + vec2(e, 0.0), uTime), hz = wav(p + vec2(0.0, e), uTime);
        vec3 n = normalize(vec3(-(hx - h0) / e * 0.11, 1.0, -(hz - h0) / e * 0.11));
        float fr = 0.05 + 0.95 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 rd = reflect(-V, n); rd.y = abs(rd.y);
        vec3 refl = atmos(rd) * 0.9;
        float spec = pow(max(dot(rd, uSunDir), 0.0), 180.0) * step(0.0, uSunDir.y);
        vec3 deep = mix(vec3(0.02, 0.11, 0.12), vec3(0.07, 0.25, 0.22), h0) * (0.3 + dot(uHor, vec3(0.45)));
        vec3 col = mix(deep, refl, clamp(fr + 0.10, 0.0, 1.0)) + uGlow * spec * 7.0;
        float foam = smoothstep(0.62, 1.0, vEdge + (h0 - 0.5) * 0.7);
        col = mix(col, vec3(0.86, 0.91, 0.93) * (0.45 + dot(uHor, vec3(0.4))), foam * 0.75);
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
  });
  return m;
}

export function logGeometry() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 16, 1).rotateX(Math.PI / 2).toNonIndexed(),
    p = g.attributes.position,
    n = g.attributes.normal,
    col = [];
  const bark = new THREE.Color('#5b4433'),
    wood = new THREE.Color('#d2b384'),
    ring = new THREE.Color('#a8845a'),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(n.getZ(i)) > 0.9) {
      const r = Math.hypot(p.getX(i), p.getY(i));
      c.copy(ring).lerp(wood, r);
    } else c.copy(bark);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
export const logMaterial = () =>
  lit(new THREE.MeshLambertMaterial({ vertexColors: true }), 'log', (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
    vec3 lwp = vFogV + cameraPosition; float bk = vnoise(vec2(lwp.y * 9.0 + lwp.x * 5.0, (lwp.x + lwp.z) * 1.1)) * 0.6 + vnoise(lwp.xz * 14.0) * 0.4;
    diffuseColor.rgb *= 0.6 + 0.8 * bk;`,
    );
  });

// 표지판 그림: 나무판에 홈을 파 새긴 느낌(어두운 홈 + 한쪽에 밝은 모서리). tier+1 개의 눈금으로 난이도를 표시
const texCache = new Map();
export function signTexture(type, tier) {
  const key = type + ':' + Math.min(tier, 4);
  if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#b88852';
  g.fillRect(0, 0, 256, 256);
  let sd = type * 97 + 13;
  const rnd = () => {
    sd = (sd * 16807) % 2147483647;
    return sd / 2147483647;
  };
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = `rgba(${(60 + rnd() * 40) | 0},${(35 + rnd() * 25) | 0},15,${0.08 + rnd() * 0.16})`;
    g.lineWidth = 1 + rnd() * 2.5;
    const y = rnd() * 256;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(80, y + rnd() * 14 - 7, 170, y + rnd() * 14 - 7, 256, y + rnd() * 10 - 5);
    g.stroke();
  }
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const carve = (draw, w = 13) => {
    g.save();
    g.translate(2.5, 3);
    g.strokeStyle = 'rgba(240,205,150,0.75)';
    g.fillStyle = 'rgba(240,205,150,0.75)';
    g.lineWidth = w;
    draw();
    g.restore();
    g.strokeStyle = '#3a2210';
    g.fillStyle = '#3a2210';
    g.lineWidth = w;
    draw();
  };
  carve(() => {
    g.strokeRect(14, 14, 228, 228);
  }, 6);
  const wave = (y, x0 = 44, x1 = 212) => {
    g.beginPath();
    g.moveTo(x0, y);
    for (let x = x0; x < x1; x += 28) (g.quadraticCurveTo(x + 7, y - 11, x + 14, y), g.quadraticCurveTo(x + 21, y + 11, x + 28, y));
    g.stroke();
  };
  const arrow = (x, y, ang) => {
    g.beginPath();
    g.moveTo(x + Math.cos(ang + 2.5) * 24, y + Math.sin(ang + 2.5) * 24);
    g.lineTo(x, y);
    g.lineTo(x + Math.cos(ang - 2.5) * 24, y + Math.sin(ang - 2.5) * 24);
    g.stroke();
  };
  const blob = (x, y, rx, ry) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 6.283);
    g.fill();
  };
  if (type === 0)
    carve(() => {
      g.beginPath();
      g.moveTo(48, 70);
      g.lineTo(206, 196);
      g.lineTo(48, 196);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.moveTo(104, 74);
      g.lineTo(190, 142);
      g.stroke();
      arrow(190, 142, 0.67);
    });
  else if (type === 1)
    carve(() => {
      g.beginPath();
      g.moveTo(36, 176);
      g.lineTo(92, 176);
      g.lineTo(92, 148);
      g.closePath();
      g.stroke();
      wave(196, 104, 188);
      wave(218, 104, 188);
      g.beginPath();
      g.moveTo(170, 176);
      g.lineTo(222, 176);
      g.stroke();
      g.beginPath();
      g.moveTo(92, 132);
      g.quadraticCurveTo(146, 44, 204, 138);
      g.stroke();
      arrow(204, 138, 1.05);
    });
  else if (type === 2)
    carve(() => {
      blob(86, 96, 30, 26);
      blob(172, 150, 32, 27);
      blob(92, 200, 28, 24);
      g.beginPath();
      g.moveTo(186, 52);
      g.bezierCurveTo(120, 60, 60, 150, 126, 152);
      g.bezierCurveTo(190, 156, 196, 196, 160, 214);
      g.stroke();
      arrow(160, 214, 2.6);
    }, 11);
  else if (type === 3)
    carve(() => {
      g.beginPath();
      g.roundRect(40, 108, 176, 40, 20);
      g.stroke();
      g.beginPath();
      g.ellipse(196, 128, 9, 14, 0, 0, 6.283);
      g.stroke();
      g.beginPath();
      g.moveTo(70, 122);
      g.lineTo(150, 122);
      g.stroke();
      wave(184);
      wave(212);
    }, 11);
  else if (type === 5)
    carve(() => {
      g.beginPath();
      g.moveTo(60, 214);
      g.lineTo(60, 60);
      g.stroke();
      g.strokeRect(60, 62, 120, 72);
      g.fillRect(60, 62, 40, 24);
      g.fillRect(140, 62, 40, 24);
      g.fillRect(100, 86, 40, 24);
      g.fillRect(60, 110, 40, 24);
      g.fillRect(140, 110, 40, 24);
      g.beginPath();
      g.moveTo(132, 214);
      g.lineTo(132, 176);
      g.lineTo(168, 148);
      g.lineTo(204, 176);
      g.lineTo(204, 214);
      g.closePath();
      g.stroke();
    }, 10);
  else
    carve(() => {
      blob(62, 158, 26, 16);
      blob(128, 158, 26, 16);
      blob(196, 158, 26, 16);
      wave(196);
      wave(220);
      g.beginPath();
      g.moveTo(62, 130);
      g.quadraticCurveTo(95, 66, 124, 126);
      g.stroke();
      g.beginPath();
      g.moveTo(130, 130);
      g.quadraticCurveTo(163, 66, 192, 126);
      g.stroke();
      arrow(192, 126, 1.15);
    }, 11);
  if (type < 5)
    carve(() => {
      for (let i = 0; i <= Math.min(tier, 4); i++) blob(40 + i * 22, 38, 7, 7);
    }, 4);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
export function makeSign() {
  const grp = new THREE.Group(),
    wood = lit(new THREE.MeshLambertMaterial({ color: 0x6b4a2e }), 'plain');
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.0, 0.1), lit(new THREE.MeshLambertMaterial({ color: 0xffffff }), 'signmap'));
  board.position.y = 2.5;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.6, 7), wood);
  post.position.set(0, 1.5, -0.1);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.36), wood);
  cap.position.set(0, 3.56, 0);
  cap.rotation.x = 0.1;
  for (const m of [board, post, cap]) {
    m.castShadow = true;
    grp.add(m);
  }
  grp.userData.board = board;
  return grp;
}

// 마을: 결승 문(통나무 기둥 + 가로대 + 체크무늬 깃발 + 매단 등불), 길가 등불 기둥 10개, 통나무 오두막 5채(창문 불빛, 굴뚝).
// 불빛은 모두 한 재질(glow)이라, 밤이 될수록 그 색만 밝게 바꾼다.
export function makeVillage() {
  const group = new THREE.Group(),
    glow = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const logM = logMaterial(),
    lg = logGeometry();
  const wall = lit(new THREE.MeshLambertMaterial({ color: 0x8a5d3b }), 'cabin', (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 cwp = vFogV + cameraPosition; float ring = abs(fract(cwp.y * 3.2) - 0.5);
      diffuseColor.rgb *= (0.62 + 0.38 * smoothstep(0.0, 0.16, ring)) * (0.85 + 0.3 * vnoise(vec2((cwp.x + cwp.z) * 2.0, floor(cwp.y * 3.2))));`,
    );
  });
  const roofM = lit(new THREE.MeshLambertMaterial({ color: 0x5a4136 }), 'roof', (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 rwp = vFogV + cameraPosition; diffuseColor.rgb *= 0.7 + 0.3 * step(0.5, fract((rwp.x + rwp.z) * 2.6 + floor(rwp.y * 4.0) * 0.5)) + 0.15 * vnoise(rwp.xz * 3.0);`,
    );
  });
  const stone = lit(new THREE.MeshLambertMaterial({ color: 0x77736d }), 'plain'),
    dark = lit(new THREE.MeshLambertMaterial({ color: 0x2b211b }), 'plain');
  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const log = (parent, x1, y1, z1, x2, y2, z2, r) => {
    const a = new THREE.Vector3(x1, y1, z1),
      b = new THREE.Vector3(x2, y2, z2),
      m = new THREE.Mesh(lg, logM);
    m.position.addVectors(a, b).multiplyScalar(0.5);
    m.scale.set(r, r, a.distanceTo(b));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize());
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // 결승 문
  const gate = new THREE.Group();
  group.add(gate);
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 4.6, 9), logM);
    p.geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(
        new Array(p.geometry.attributes.position.count * 3).fill(0).map((_, i) => [0.36, 0.27, 0.2][i % 3]),
        3,
      ),
    );
    p.position.set(sx * 3.6, 2.3, 0);
    p.castShadow = true;
    gate.add(p);
  }
  const beam = new THREE.Mesh(lg, logM);
  beam.rotation.y = Math.PI / 2;
  beam.scale.set(0.22, 0.22, 8.4);
  beam.position.set(0, 4.35, 0);
  beam.castShadow = true;
  gate.add(beam);
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const g = cv.getContext('2d');
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 16; x++) {
      g.fillStyle = (x + y) % 2 ? '#f4efe4' : '#1f1b18';
      g.fillRect(x * 32, y * 32, 32, 32);
    }
  g.fillStyle = 'rgba(80,40,10,0.25)';
  for (let i = 0; i < 30; i++) g.fillRect(Math.random() * 512, Math.random() * 128, 2 + Math.random() * 30, 1.5);
  const ft = new THREE.CanvasTexture(cv);
  ft.colorSpace = THREE.SRGBColorSpace;
  const flagGeo = new THREE.PlaneGeometry(6.4, 1.1, 24, 2),
    fp = flagGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 1.6) * 0.07);
  flagGeo.computeVertexNormals();
  const flag = mesh(flagGeo, lit(new THREE.MeshLambertMaterial({ map: ft, side: THREE.DoubleSide }), 'flag'), gate, 0, 3.62, 0.02);
  for (const sx of [-2.6, 2.6]) {
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), dark, gate, sx, 4.0, 0.12, false);
    mesh(new THREE.BoxGeometry(0.26, 0.34, 0.26), dark, gate, sx, 3.66, 0.12);
    mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), glow, gate, sx, 3.66, 0.12, false);
  }

  // 길가 등불 기둥
  // 등불 둘레의 은은한 빛무리(밤에만 보임)
  const haloM = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uK: { value: 0 } },
    vertexShader:
      'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader:
      'uniform float uK; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(max(dot(vN, vV), 0.0), 3.0); gl_FragColor = vec4(vec3(1.0, 0.62, 0.28) * f * uK * 0.5, 1.0); }',
  });
  const lamps = [];
  for (let i = 0; i < 11; i++) {
    const l = new THREE.Group();
    group.add(l);
    lamps.push(l);
    mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.3, 6), dark, l, 0, 1.15, 0);
    mesh(new THREE.BoxGeometry(0.08, 0.06, 0.55), dark, l, 0, 2.25, 0.22);
    mesh(new THREE.BoxGeometry(0.34, 0.08, 0.34), dark, l, 0, 2.2, 0.45);
    mesh(new THREE.BoxGeometry(0.28, 0.34, 0.28), glow, l, 0, 2.0, 0.45, false);
    mesh(new THREE.SphereGeometry(0.6, 10, 8), haloM, l, 0, 2.0, 0.45, false);
  }

  // 통나무 오두막: 앞(+z)이 길을 본다
  const cabins = [];
  const boxW = new THREE.BoxGeometry(5.2, 2.7, 4.0),
    roofP = new THREE.BoxGeometry(5.9, 0.16, 3.3);
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Group();
    group.add(c);
    cabins.push(c);
    const sc = 0.85 + (i % 3) * 0.12;
    c.scale.setScalar(sc);
    mesh(new THREE.BoxGeometry(5.6, 0.45, 4.4), stone, c, 0, 0.2, 0);
    mesh(boxW, wall, c, 0, 1.75, 0);
    const gable = new THREE.BufferGeometry();
    gable.setAttribute('position', new THREE.Float32BufferAttribute([-2.6, 0, 0, 2.6, 0, 0, 0, 1.55, 0], 3));
    gable.computeVertexNormals();
    for (const z of [2.0, -2.0]) {
      mesh(gable, lit(new THREE.MeshLambertMaterial({ color: 0x8a5d3b, side: THREE.DoubleSide }), 'plain'), c, 0, 3.1, z);
    }
    for (const sx of [-1, 1]) {
      const r = mesh(roofP, roofM, c, sx * 1.42, 3.88, 0);
      r.scale.set(4.8 / 5.9, 1, 1);
      r.rotation.set(0, Math.PI / 2, 0);
      r.rotateX(sx * 0.54);
    } // 지붕 두 장: 용마루에서 만나 처마로 내려간다
    const ch = mesh(new THREE.BoxGeometry(0.55, 1.6, 0.55), stone, c, 1.5, 4.2, -0.9);
    mesh(new THREE.BoxGeometry(0.95, 1.75, 0.08), dark, c, -1.2, 1.35, 2.02); // 문
    for (const wx of [0.4, 1.75]) {
      mesh(new THREE.BoxGeometry(0.85, 0.75, 0.1), dark, c, wx, 2.05, 2.01);
      mesh(new THREE.BoxGeometry(0.7, 0.6, 0.12), glow, c, wx, 2.05, 2.02, false);
    }
    mesh(new THREE.BoxGeometry(0.9, 0.7, 0.1), dark, c, 2.62, 2.0, 0);
    mesh(new THREE.BoxGeometry(0.12, 0.56, 0.74), glow, c, 2.62, 2.0, 0, false);
    c.userData.chimney = new THREE.Vector3(1.5, 5.1, -0.9);
    // 처마 기둥과 장작더미
    log(c, -2.4, 0.4, 2.6, -2.4, 3.0, 2.6, 0.09);
    log(c, 2.4, 0.4, 2.6, 2.4, 3.0, 2.6, 0.09);
    for (let k = 0; k < 6; k++) {
      const w = new THREE.Mesh(lg, logM);
      w.scale.set(0.13, 0.13, 0.9);
      w.rotation.y = Math.PI / 2;
      w.position.set(-2.95 - (k % 2) * 0.0, 0.5 + Math.floor(k / 3) * 0.24, -1 + (k % 3) * 0.27);
      c.add(w);
    }
  }
  return { group, gate, lamps, cabins, glow, haloM, chim: [] };
}
