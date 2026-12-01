// 길의 뼈대와 잡음: 여러 파일이 같이 쓴다. s = 내려온 거리(= -z)
export const hash = (x, y) => {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
export function vnoise(x, y) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  let fx = x - ix,
    fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy),
    b = hash(ix + 1, iy),
    c = hash(ix, iy + 1),
    d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(x, y, o = 4) {
  let s = 0,
    a = 0.5;
  for (let i = 0; i < o; i++) {
    s += a * vnoise(x, y);
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
    a *= 0.5;
  }
  return s;
}
export const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
// 길 가운데의 x, 그 기울기와 휨
export const cx = (s) =>
  34 * Math.sin(s * 0.0061 + 0.6) +
  15 * Math.sin(s * 0.0173 + 2.1) +
  5 * Math.sin(s * 0.041);
export const dcx = (s) =>
  34 * 0.0061 * Math.cos(s * 0.0061 + 0.6) +
  15 * 0.0173 * Math.cos(s * 0.0173 + 2.1) +
  5 * 0.041 * Math.cos(s * 0.041);
export const ddcx = (s) =>
  -34 * 0.0061 ** 2 * Math.sin(s * 0.0061 + 0.6) -
  15 * 0.0173 ** 2 * Math.sin(s * 0.0173 + 2.1) -
  5 * 0.041 ** 2 * Math.sin(s * 0.041);
// 길 가운데의 높이와 그 기울기(내리막이라 음수)
export const base = (s) =>
  -(
    0.175 * s -
    (0.07 / 0.009) * Math.cos(s * 0.009 + 1) -
    (0.04 / 0.031) * Math.cos(s * 0.031)
  );
export const dbase = (s) =>
  -(0.175 + 0.07 * Math.sin(s * 0.009 + 1) + 0.04 * Math.sin(s * 0.031));
