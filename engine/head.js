// 머리(공용). 목 뿌리가 0, 얼굴은 -z, 정수리는 약 0.29. 거리 함수로 빚고, 색 칸마다 재질 표(살·껍데기·렌즈·천)를 단다.
//   face: 맨얼굴 + 선글라스(도로 자전거 헬멧 / 물놀이 헬멧)   full: 풀페이스 헬멧 + 고글   snow: 스키 헬멧 + 큰 고글 + 목 가리개
import { sd } from "./sdf.js";
const { abs, min, max, sin, cos, hypot } = Math;
export const TAG = { cloth: 0, skin: 1 << 24, leather: 2 << 24, shell: 3 << 24, lens: 4 << 24, knit: 5 << 24 };
const sm = sd.smin,
  sx = (a, b, k = 0.007) => -sd.smin(-a, -b, k), // 모서리를 둥글리며 겹치는 곳만 남긴다
  M = (...a) => a.reduce((p, q) => max(p, q)),
  sst = (a, b, v) => {
    const t = min(1, max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
// 얼굴: 두개골·광대·눈두덩·코·입술·턱·귀·목
function face(x, y, z, slim) {
  const ax = abs(x),
    s = slim;
  let d = sd.ell(x, y, z, 0, 0.178, 0.012, 0.076, 0.094, 0.096);
  d = sm(d, sd.ell(x, y, z, 0, 0.122, -0.03, 0.062 * s, 0.078, 0.068), 0.03);
  d = sm(d, sd.ell(x, y, z, 0, 0.074, -0.038, 0.047 * s, 0.032, 0.052), 0.03); // 턱
  d = sm(d, sd.cap(ax, y, z, 0.052 * s, 0.088, 0.004, 0.018, 0.055, -0.07, 0.014, 0.014), 0.024); // 턱선
  d = sm(d, sd.ell(x, y, z, 0, 0.053, -0.082, 0.017, 0.014, 0.014), 0.016); // 턱끝
  d = sm(d, sd.ell(ax, y, z, 0.038 * s, 0.115, -0.07, 0.022, 0.018, 0.02), 0.02); // 광대
  d = sm(d, sd.cap(ax, y, z, 0.004, 0.156, -0.092, 0.044, 0.158, -0.074, 0.009, 0.008), 0.014); // 눈두덩
  d = max(d, -sd.ell(ax, y, z, 0.031, 0.141, -0.101, 0.017, 0.011, 0.012)); // 눈구멍
  d = min(d, sd.sphere(ax, y, z, 0.03, 0.141, -0.078, 0.0135)); // 눈알
  d = sm(d, sd.cap(x, y, z, 0, 0.148, -0.092, 0, 0.114, -0.114, 0.0065, 0.0105), 0.011); // 콧대
  d = sm(d, sd.ell(ax, y, z, 0.01, 0.11, -0.104, 0.0075, 0.0065, 0.009), 0.006); // 콧방울
  d = sm(d, sd.ell(x, y, z, 0, 0.0895, -0.0905, 0.022, 0.0055, 0.0095), 0.006); // 윗입술
  d = sm(d, sd.ell(x, y, z, 0, 0.0795, -0.0885, 0.018, 0.006, 0.0095), 0.006); // 아랫입술
  d = max(d, -sd.ell(x, y, z, 0, 0.0845, -0.101, 0.02, 0.0012, 0.008));
  d = sm(d, sd.ell(ax, y, z, 0.079, 0.128, 0.012, 0.0085, 0.029, 0.017), 0.006); // 귀
  d = max(d, -sd.ell(ax, y, z, 0.09, 0.128, 0.008, 0.007, 0.017, 0.009));
  let n = sd.cap(x, y, z, 0, -0.05, 0.022, 0, 0.09, 0.016, 0.056, 0.05); // 목
  n = sm(n, sd.cap(ax, y, z, 0.022, -0.04, -0.014, 0.05, 0.09, 0.012, 0.013, 0.012), 0.02); // 목빗근
  return sm(d, n, 0.022);
}
// 얼굴 앞을 감싸는 판(고글·선글라스): 원통면에서 두께만큼, 앞에서 본 모양 안쪽만
const plate = (x, y, z, R, cz, th, reg) => max(sx(abs(hypot(x * 0.92, z - cz) - R) - th, reg, 0.005), z - cz + 0.012);
const rbox = (x, y, hx, hy, r) => {
  const a = max(abs(x) - hx + r, 0),
    b = max(abs(y) - hy + r, 0);
  return hypot(a, b) + min(max(abs(x) - hx + r, abs(y) - hy + r), 0) - r;
};
const strap = (x, y, z, pts, r, fl = 1) => {
  let d = 1e9;
  for (let i = 1; i < pts.length; i++) d = min(d, sd.cap(x * fl, y, z, pts[i - 1][0] * fl, pts[i - 1][1], pts[i - 1][2], pts[i][0] * fl, pts[i][1], pts[i][2], r, r));
  return d;
};
const STRAPS = [
  [0.083, 0.178, -0.03],
  [0.076, 0.098, -0.022],
  [0.05, 0.05, -0.034],
  [0.0, 0.036, -0.052],
];

const glass = (x, y) => max(rbox(x, y - 0.1435 + abs(x) * 0.1, 0.072, 0.0225, 0.015), -(hypot(x * 1.15, y - 0.108) - 0.0185));
// → { parts: [[거리함수, 색, 1(딱 붙이기)]...], paint, lo, hi, cell }
export function headParts(kind, K) {
  const skin = K.skin | TAG.skin,
    hair = K.hair | TAG.cloth,
    shell = K.helmet | TAG.shell,
    shell2 = (K.helmet2 ?? K.jacket) | TAG.shell,
    dark = K.dark | TAG.leather,
    foam = 0x111216 | TAG.cloth,
    lens = K.lens | TAG.lens,
    mask = K.mask | TAG.knit,
    web = 0x16171b | TAG.cloth;
  if (kind === "road" || kind === "water") {
    const road = kind === "road";
    // 헬멧 아래쪽 선: 앞은 이마, 옆은 귀 위(물놀이 헬멧은 귀를 덮는다), 뒤는 뒤통수까지
    const brim = road ? (z) => 0.176 - 0.034 * sst(-0.06, 0.1, z) : (z) => 0.176 - 0.082 * sst(-0.06, -0.012, z) + 0.012 * sst(0.05, 0.12, z);
    const vents = road
      ? (x, y, z) => {
          const ax = abs(x);
          let d = sd.cap(ax, y, z, 0.0, 0.297, -0.05, 0.0, 0.299, 0.05, 0.0125, 0.0105);
          d = min(d, sd.cap(ax, y, z, 0.038, 0.277, -0.072, 0.036, 0.291, 0.04, 0.0115, 0.0095));
          d = min(d, sd.cap(ax, y, z, 0.07, 0.25, -0.05, 0.068, 0.266, 0.03, 0.0125, 0.0115));
          d = min(d, sd.cap(ax, y, z, 0.025, 0.276, 0.08, 0.021, 0.238, 0.135, 0.0115, 0.009));
          d = min(d, sd.cap(ax, y, z, 0.06, 0.25, 0.07, 0.048, 0.224, 0.112, 0.011, 0.009));
          d = min(d, sd.cap(ax, y, z, 0.098, 0.216, -0.055, 0.1, 0.226, 0.03, 0.01, 0.008));
          return min(d, sd.cap(ax, y, z, 0.019, 0.24, -0.113, 0.017, 0.267, -0.088, 0.009, 0.01));
        }
      : (x, y, z) => {
          const ax = abs(x);
          let d = 1e9;
          for (const [a, b, c] of [[0.036, 0.274, -0.055], [0.036, 0.283, 0.005], [0.036, 0.271, 0.065], [0.074, 0.253, -0.03], [0.074, 0.255, 0.035]]) d = min(d, sd.ell(ax, y, z, a, b, c, 0.0095, 0.022, 0.019));
          return min(d, sd.sphere(ax, y, z, 0.108, 0.128, 0.006, 0.012), sd.sphere(ax, y, z, 0.108, 0.152, 0.016, 0.009));
        };
    const shellO = (x, y, z) => {
      let d = road ? sd.ell(x, y, z, 0, 0.196, 0.012, 0.099, 0.1, 0.133) : sd.ell(x, y, z, 0, 0.186, 0.008, 0.104, 0.106, 0.122);
      if (road) d = sm(d, sd.ell(x, y, z, 0, 0.196, 0.105, 0.062, 0.05, 0.062), 0.03); // 뒤로 빠진 꼬리
      else d = sm(d, sd.cap(abs(x), y, z, 0.0, 0.187, -0.112, 0.062, 0.182, -0.092, 0.012, 0.01), 0.02); // 짧은 챙
      return d;
    };
    const parts = [
      [(x, y, z) => face(x, y, z, 1), skin],
      [(x, y, z) => max(sd.ell(x, y, z, 0, 0.17, 0.022, 0.082, 0.1, 0.099), z - 0.13, -0.004 - (z - (y < 0.15 ? 0.012 : -0.05)), 0.075 - y), hair, 1], // 옆·뒷머리
      [(x, y, z) => M(sx(shellO(x, y, z), brim(z) - y, 0.01), -(shellO(x, y, z) + 0.02), -vents(x, y, z)), shell, 1],
      [(x, y, z) => M(shellO(x, y, z) + 0.017, brim(z) + 0.004 - y), foam, 1], // 속 완충재(구멍으로 보인다)
      [(x, y, z) => strap(abs(x), y, z, STRAPS, 0.0042), web, 1],
      [(x, y, z) => strap(abs(x), y, z, [[0.084, 0.18, 0.045], [0.077, 0.1, -0.018]], 0.0038), web, 1],
      // 선글라스: 이마 테가 곧고 코 자리가 파인 통렌즈
      [(x, y, z) => plate(x, y, z, 0.1065, 0.002, 0.0054, glass(x, y)), dark, 1],
      [(x, y, z) => sd.cap(abs(x), y, z, 0.0765, 0.15, -0.06, 0.083, 0.146, 0.022, 0.0042, 0.0036), dark, 1],
      [(x, y, z) => (road ? max(abs(shellO(x, y, z) - 0.001) - 0.004, abs(y - brim(z) - 0.004) - 0.005) : 1e9), dark, 1],
    ];
    return {
      parts,
      k: 0.004,
      lo: [-0.125, -0.06, -0.15],
      hi: [0.125, 0.312, 0.19],
      cell: 0.0054,
      paint(c, x, y, z) {
        const ax = abs(x);
        if (c === skin) {
          if (hypot(ax - 0.03, y - 0.141, z + 0.078) < 0.0142) return hypot(ax - 0.03, y - 0.141) < 0.006 ? 0x2a1c14 | TAG.lens : 0xe9e4dc | TAG.lens;
          if (y > 0.0742 && y < 0.0945 && z < -0.086 && ax < 0.021 - abs(y - 0.0845) * 0.9) return K.lip | TAG.skin;
          if (y < 0.012) return road ? skin : K.jacket | TAG.cloth;
        }
        if (c === dark && z < -0.045 && glass(x, y) < -0.0022 && y + ax * 0.09 < 0.1605) return lens;
        if (c === shell) {
          if (shellO(x, y, z) < -0.0045 && y > brim(z) + 0.012) return foam; // 통풍구 속
          if (road && y > brim(z) + 0.016 && y < brim(z) + 0.03 + 0.06 * max(0, z) && ax > 0.03) return shell2;
          if (!road && ax < 0.014) return shell2;
          if (!road && abs(ax - 0.022) < 0.0025) return shell2;
        }
        return c;
      },
    };
  }
  if (kind === "full") {
    // 풀페이스: 껍데기 + 턱 보호대 + 챙. 눈구멍 안에 고글
    const port = (x, y, z) => max(rbox(x, y - 0.146, 0.09, 0.044, 0.03), z + 0.012);
    const outer = (x, y, z) => {
      const ax = abs(x);
      let d = sd.ell(x, y, z, 0, 0.176, 0.012, 0.117, 0.123, 0.138);
      d = sm(d, sd.ell(x, y, z, 0, 0.11, 0.03, 0.104, 0.09, 0.106), 0.03);
      let c = sd.cap(ax, y, z, 0.09, 0.09, 0.0, 0.07, 0.072, -0.09, 0.046, 0.038);
      c = sm(c, sd.cap(ax, y, z, 0.066, 0.072, -0.09, 0.0, 0.068, -0.126, 0.038, 0.036), 0.03);
      c = sm(c, sd.cap(ax, y, z, 0.0, 0.05, -0.145, 0.02, 0.05, -0.14, 0.018, 0.018), 0.03); // 턱 가운데가 뾰족하게 나온다
      d = sm(d, c, 0.03);
      return max(d, 0.022 - y - 0.03 * sst(0, 0.1, z));
    };
    const parts = [
      [(x, y, z) => sd.cap(x, y, z, 0, -0.05, 0.02, 0, 0.08, 0.014, 0.06, 0.056), mask],
      [(x, y, z) => M(outer(x, y, z), -(outer(x, y, z) + 0.02), -port(x, y, z)), shell, 1],
      [(x, y, z) => max(outer(x, y, z) + 0.016, -port(x, y, z - 0.03)), foam, 1],
      [(x, y, z) => face(x, y, z, 1), mask],
      // 고글: 테와 렌즈, 옆으로 도는 끈
      [(x, y, z) => plate(x, y, z, 0.1195, 0.006, 0.0105, max(rbox(x, y - 0.142, 0.079, 0.041, 0.028), -(hypot(x, y - 0.094) - 0.019))), dark, 1],
      [(x, y, z) => M(abs(outer(x, y, z) - 0.002) - 0.0035, abs(y - 0.146 - 0.12 * max(0, z)) - 0.015, -z - 0.012), K.cuff | TAG.knit, 1],
      // 챙: 이마에서 앞으로 뻗는 얇은 판(가운데가 솟고 옆이 접힌다)
      [
        (x, y, z) => {
          const ax = abs(x),
            t = -(z + 0.06),
            top = 0.258 + t * 0.02 - ax * ax * 3.2 - (ax > 0.03 ? (ax - 0.03) * 0.16 : 0);
          return K.peak === false ? 1e9 : M(abs(y - top) - 0.0062, ax - 0.092 + max(0, t - 0.06) * 0.32, z + 0.05, -0.215 - z + ax * ax * 2.2);
        },
        shell2,
        1,
      ],
      [(x, y, z) => (K.peak === false ? 1e9 : sd.cap(abs(x), y, z, 0.108, 0.222, -0.042, 0.119, 0.222, -0.042, 0.009, 0.009)), dark, 1],
    ];
    return {
      parts,
      k: 0.004,
      lo: [-0.135, -0.06, -0.226],
      hi: [0.135, 0.31, 0.165],
      cell: 0.0062,
      paint(c, x, y, z) {
        const ax = abs(x);
        if (c === shell) {
          // 옆으로 흐르는 무늬
          const w = y - 0.2 - 0.55 * z - 0.5 * z * z;
          if (z > -0.09 && ax > 0.045 && w > -0.028 && w < 0.008) return shell2;
          if (z > -0.09 && ax > 0.045 && w > 0.014 && w < 0.02) return dark;
          if (y < 0.036) return dark;
          if (z < -0.1 && rbox(x, y - 0.066, 0.034, 0.0125, 0.009) < 0) return abs((((x / 0.0125 + 0.5) % 1) + 1) % 1 - 0.5) < 0.13 ? shell : foam; // 턱의 공기 구멍
          if (z < -0.02 && z > -0.1 && rbox(z + 0.062 + (y - 0.075) * 0.7, y - 0.075, 0.017, 0.0075, 0.006) < 0) return foam;
          if (z < -0.062 && y < 0.09 + (z + 0.062) * 0.12) return y > 0.086 + (z + 0.062) * 0.12 ? dark : shell2; // 턱 보호대
        }
        if (c === dark && z < -0.05 && max(rbox(x, y - 0.144, 0.068, 0.031, 0.022), -(hypot(x, y - 0.1) - 0.02)) < 0) return lens;
        if (c === mask && y < 0.0) return K.jacket | TAG.cloth;
        return c;
      },
    };
  }
  // 눈: 스키 헬멧(귀 덮개까지 하나로) + 큰 고글 + 목 가리개
  const edge = (z) => 0.182 - 0.1 * sst(-0.075, -0.025, z) + 0.004 * sst(0.03, 0.12, z);
  const cap = (x, y, z) => sd.ell(x, y, z, 0, 0.182, 0.01, 0.111, 0.112, 0.13);
  const parts = [
    [(x, y, z) => face(x, y, z, 1.06) - 0.004, mask],
    [(x, y, z) => max(sd.cap(x, y, z, 0, -0.05, 0.018, 0, 0.045, 0.008, 0.074, 0.063) - 0.0022 * sin(y * 120 + 2.4 * sin(x * 24 + z * 17) + z * 30), y - 0.062), mask],
    [
      (x, y, z) => {
        const ax = abs(x);
        let v = 1e9;
        for (const [a, b, c, l] of [[0.03, 0.281, -0.045, 0.026], [0.03, 0.287, 0.03, 0.026], [0.066, 0.263, -0.03, 0.024], [0.064, 0.263, 0.045, 0.024], [0.0, 0.262, 0.112, 0.004]]) v = min(v, sd.cap(ax, y, z, a, b, c - l / 2, a, b, c + l / 2, 0.0085, 0.0085));
        const d = sm(cap(x, y, z), sd.cap(ax, y, z, 0, 0.196, -0.114, 0.064, 0.19, -0.094, 0.0085, 0.008), 0.018);
        return M(sx(d, edge(z) + 0.03 * sst(-0.03, 0, z) - y, 0.01), -(cap(x, y, z) + 0.022), -v);
      },
      shell,
      1,
    ],
    [(x, y, z) => max(cap(x, y, z) + 0.016, edge(z) + 0.004 - y), foam, 1],
    [(x, y, z) => M(sd.ell(abs(x), y, z, 0.082, 0.112, 0.008, 0.026, 0.047, 0.05), y - 0.135), K.dark | TAG.cloth, 1], // 귀 덮개(천)
    [(x, y, z) => strap(abs(x), y, z, [[0.092, 0.09, -0.008], [0.058, 0.044, -0.026], [0, 0.03, -0.05]], 0.0055), web, 1],
    [(x, y, z) => plate(x, y, z, 0.12, 0.008, 0.0105, max(rbox(x, y - 0.14, 0.092, 0.045, 0.032), -(hypot(x * 0.9, y - 0.086) - 0.022))), dark, 1], // 고글 테
    [(x, y, z) => M(abs(cap(x, y, z) - 0.003) - 0.0038, abs(y - 0.152 - 0.22 * max(0, z + 0.03)) - 0.0165, -z - 0.056), K.cuff | TAG.knit, 1], // 고글 끈
  ];
  return {
    parts,
    k: 0.006,
    lo: [-0.13, -0.06, -0.155],
    hi: [0.13, 0.312, 0.16],
    cell: 0.0058,
    paint(c, x, y, z) {
      const ax = abs(x);
      if (c === shell) {
        if (cap(x, y, z) < -0.0045 && y > 0.22) return foam;
        const w = y - 0.225 - 0.35 * z;
        if (ax > 0.052 && w > -0.012 && w < 0.012 - (z + 0.1) * 0.03) return shell2;
        if (z > 0.1 && ax < 0.02 && y > 0.2 && y < 0.24) return shell2;
      }
      if (c === dark && z < -0.045 && max(rbox(x, y - 0.142, 0.083, 0.036, 0.027), -(hypot(x * 0.9, y - 0.092) - 0.0225)) < 0) return lens;
      if (c === (K.cuff | TAG.knit) && abs(y - 0.152 - 0.22 * max(0, z + 0.03)) < 0.0035) return K.trim | TAG.knit;
      return c;
    },
  };
}
