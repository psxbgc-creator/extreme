// 나무·바위 재질(공용). 가지 끝을 톱니처럼 잘라 내고, 바람에 흔들리고, 역광에 잎이 비치는 나무 / 얼룩과 이끼가 낀 바위.
// props.js 의 spruce()·boulder() 로 만든 형체에 입힌다. (세 게임은 아직 각자 코스 파일 안에 같은 재질을 갖고 있다 — 합치는 일이 남았다)
import * as THREE from 'three';
import { lit } from './scenery.js';

export function makeMaterials() {
  const sway = (sh) => {
    sh.vertexShader =
      'uniform float uTime;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29, bend = pow(max(position.y, 0.0) * 0.1, 2.0) * 0.10;
        transformed.x += (sin(uTime * 1.7 + ph) + 0.5 * sin(uTime * 3.1 + ph * 1.7)) * bend; transformed.z += cos(uTime * 1.3 + ph) * bend * 0.6;
        #endif`,
      );
  };
  const tree = lit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true }), 'tree', (sh) => {
    sway(sh);
    sh.vertexShader =
      'attribute vec2 aBr; varying vec2 vBr;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBr = aBr;');
    sh.fragmentShader =
      'varying vec2 vBr;\n' +
      sh.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        float nearD = length(vFogV), fade = smoothstep(140.0, 50.0, nearD), cov = 1.0; vec3 twp = vFogV + cameraPosition;
        if (vBr.y > 0.001) { float m = vBr.x * 5.6 - vBr.y * 1.7, id = floor(m), dt = abs(fract(m) - 0.5), vend = 0.72 + 0.28 * hash21(vec2(id, 3.0));
          float hw = 0.34 * (1.0 - smoothstep(vend - 0.3, vend, vBr.y)); hw = max(hw, 0.5 * (1.0 - smoothstep(0.06, 0.2, vBr.y)));
          float aa = fwidth(m) * 0.9 + 1e-4; cov = mix(1.0, 1.0 - smoothstep(hw - aa, hw + aa, dt), fade);
          diffuseColor.rgb *= mix(1.0, (0.66 + 0.6 * clamp(dt / max(hw, 0.05), 0.0, 1.0)) * (0.8 + 0.4 * hash21(vec2(id, 7.0))), fade); }
        if (cov < 0.06) discard; diffuseColor.a = cov;
        if (vBr.x < -0.5) diffuseColor.rgb *= 0.5 + 0.9 * vnoise(vec2((twp.x + twp.z) * 9.0, twp.y * 1.4));
        else diffuseColor.rgb *= mix(1.0, 0.66 + 0.7 * vnoise(twp.xz * 3.0 + twp.y * 2.0), smoothstep(300.0, 30.0, nearD));`,
        )
        .replace(
          '#include <opaque_fragment>',
          `float thru = pow(max(dot(normalize(vFogV), uSunDir), 0.0), 3.0);
        outgoingLight += diffuseColor.rgb * (uGlow * thru * 0.9 + uHor * 0.10);
        #include <opaque_fragment>`,
        );
  });
  const rock = lit(new THREE.MeshLambertMaterial({ vertexColors: true }), 'rock', (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
        vec3 rwp = vFogV + cameraPosition; vec3 rwn = inverseTransformDirection(normalize(vNormal), viewMatrix);
        float mot = vnoise(rwp.xz * 0.9 + rwp.y * 0.7) * 0.5 + vnoise(rwp.xy * 2.6 + rwp.z * 1.9) * 0.3 + vnoise(rwp.zy * 7.0) * 0.2;
        diffuseColor.rgb *= (0.6 + 0.8 * mot);
        float moss = smoothstep(0.5, 0.88, rwn.y) * smoothstep(0.36, 0.6, vnoise(rwp.xz * 0.5 + 3.0) * 0.6 + mot * 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.27, 0.08) * (0.7 + 0.6 * mot), moss * 0.7);`,
    );
  });
  return { tree, rock };
}
