// 코스에 세우는 물건: 깃대(끝마개·이음띠가 있는 둥근 대), 두 깃대 사이에 매여 바람에 부푸는 천, 나무 말뚝
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { lit } from "./scenery.js";

// 가운데가 원점. 밑동은 눈·흙에 묻히게 조금 더 길다
export function poleGeo(h, r) {
  const L = [
    [r * 1.05, -h / 2 - 0.5],
    [r, -h / 2],
    [r * 0.92, h * 0.2],
    [r * 1.5, h * 0.2 + 0.01],
    [r * 1.5, h * 0.2 + 0.1],
    [r * 0.9, h * 0.2 + 0.11],
    [r * 0.82, h / 2 - 0.08],
    [r * 1.35, h / 2 - 0.07],
    [r * 1.35, h / 2],
    [r * 0.8, h / 2 + r],
    [0.001, h / 2 + r * 1.4],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(L, 10);
}
export const clothGeo = (w, h) => new THREE.PlaneGeometry(w, h, 12, 7);
export function clothMat(color) {
  return lit(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }), "std_cloth", (sh) => {
    sh.vertexShader =
      "uniform float uTime; varying vec2 vCl;\n" +
      sh.vertexShader
        .replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>
        vCl = uv; float cph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.4, ed = sin(uv.x * 3.14159), cw = uv.x * 9.0 - uTime * 7.0 + cph + uv.y * 1.6;
        objectNormal = normalize(vec3(-(cos(uv.x * 3.14159) * 0.55 + cos(cw) * 0.30 * ed), 0.10 - 0.35 * (uv.y - 0.5), 1.0));`,
        )
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed.z -= ed * (0.16 + 0.05 * sin(cw)); transformed.y -= ed * 0.05 * (1.0 - uv.y);");
    sh.fragmentShader =
      "varying vec2 vCl;\n" +
      sh.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float hemC = step(vCl.y, 0.06) + step(0.94, vCl.y) + step(vCl.x, 0.035) + step(0.965, vCl.x);
        float bandC = step(abs(vCl.y - 0.5 - (vCl.x - 0.5) * 0.35), 0.11); // 가운데를 비스듬히 지나는 흰 띠
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92), bandC);
        diffuseColor.rgb *= (hemC > 0.5 ? 0.72 : 1.0) * (0.90 + 0.10 * sin(vCl.x * 420.0) * sin(vCl.y * 300.0));`,
      );
  });
}
// 길가 말뚝: 거칠게 깎아 위를 뾰족하게 한 나무에 색 띠(인스턴스 색)를 둘렀다. 밑면이 y=0
export function stakeGeo(h = 1.5, r = 0.08) {
  const L = [
    [r * 1.1, -0.4],
    [r * 1.08, 0],
    [r, h * 0.45],
    [r * 0.94, h - 0.16],
    [0.012, h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(L, 9),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = Math.atan2(z, x),
      k = 1 + 0.12 * Math.sin(a * 3 + y * 2) + 0.07 * Math.sin(a * 5 + 1);
    p.setXYZ(i, x * k + 0.02 * Math.sin(y * 3), y, z * k);
  }
  const band = new THREE.CylinderGeometry(r * 1.12, r * 1.14, 0.2, 12, 1, true).translate(0.018, h * 0.74, 0);
  const g1 = g.toNonIndexed(),
    b1 = band.toNonIndexed();
  const mark = (q, v) => q.setAttribute("aBand", new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count).fill(v), 1));
  mark(g1, 0);
  mark(b1, 1);
  const out = mergeGeometries([g1, b1]);
  out.computeVertexNormals();
  return out;
}
export function stakeMat() {
  return lit(new THREE.MeshLambertMaterial({ color: 0xffffff }), "std_stake", (sh) => {
    sh.vertexShader =
      "attribute float aBand; varying float vBand; varying vec3 vStk;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vBand = aBand; vStk = position;");
    sh.fragmentShader =
      "varying float vBand; varying vec3 vStk;\n" +
      sh.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        if (vBand < 0.5) { float gr = vnoise(vec2(atan(vStk.z, vStk.x) * 6.0, vStk.y * 2.2)), gr2 = vnoise(vec2(atan(vStk.z, vStk.x) * 21.0, vStk.y * 5.0));
          diffuseColor.rgb = mix(vec3(0.20, 0.13, 0.07), vec3(0.47, 0.35, 0.21), gr * 0.7 + gr2 * 0.4) * (0.55 + 0.45 * smoothstep(0.0, 0.5, vStk.y)); }
        else diffuseColor.rgb *= 0.92;`,
      );
  });
}
// 부표: 가운데 이음테와 흰 띠, 위쪽 손잡이 고리가 있는 물뜨개
export function buoyGeo(R = 0.42) {
  const prof = [];
  for (let i = 0; i <= 22; i++) {
    const a = -Math.PI / 2 + (i / 22) * Math.PI,
      y = Math.sin(a) * R * 1.05,
      seam = Math.abs(y) < 0.035 ? 1.09 : 1;
    prof.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * R * seam), y));
  }
  const body = new THREE.LatheGeometry(prof, 22).toNonIndexed(),
    neck = new THREE.CylinderGeometry(0.07, 0.1, 0.12, 12).translate(0, R * 1.05 + 0.03, 0).toNonIndexed(),
    ring = new THREE.TorusGeometry(0.085, 0.022, 7, 16).translate(0, R * 1.05 + 0.15, 0).toNonIndexed();
  const tint = (g, f) => {
    const n = g.attributes.position.count,
      c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set(f(g.attributes.position.getY(i - (i % 3))), i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    return g;
  };
  const dark = () => [0.05, 0.05, 0.06];
  return mergeGeometries([tint(body, (y) => (Math.abs(y - 0.17) < 0.06 ? [0.85, 0.85, 0.82] : y < -0.12 ? [0.42, 0.1, 0.03] : [0.86, 0.13, 0.02])), tint(neck, dark), tint(ring, dark)]);
}
// 모서리를 둥글게 깎은 상자(uv 없이). r: 모서리 반지름
export function blockG(w, h, d, r) {
  const g = new THREE.BoxGeometry(w, h, d, 6, 6, 6),
    p = g.attributes.position,
    n = g.attributes.normal,
    a = new THREE.Vector3(),
    c = new THREE.Vector3(),
    lim = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i);
    // 끝 칸은 모서리 원 안으로, 나머지는 평평한 면에 고르게
    for (const k of ["x", "y", "z"]) if (Math.abs(a[k]) > lim[k]) a[k] = Math.sign(a[k]) * (lim[k] + r * Math.min(1, (Math.abs(a[k]) - lim[k]) / r));
    c.copy(a).clamp(lim.clone().negate(), lim);
    const o = a.clone().sub(c);
    if (o.lengthSq() > 1e-12) {
      o.normalize();
      p.setXYZ(i, c.x + o.x * r, c.y + o.y * r, c.z + o.z * r);
      n.setXYZ(i, o.x, o.y, o.z);
    }
  }
  return g;
}
