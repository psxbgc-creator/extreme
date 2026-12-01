// 자동 주행(시험용): 앞의 나무·바위를 피해 갈 줄을 고르고, 도약대 끝에서 뛰고, 산사태에서는 반대쪽으로 붙어 웅크린다
export const BOT = `window.__bot = (M, spin, opt) => (G) => { opt = opt || {};
  const cx = M.centerX, obs = M.course.obstacles; let side = 0, J = null;
  for (const sl of M.course.slides) if (G.s > sl.k.a - 70 && G.s < sl.k.b) side = sl.k.side;
  for (const k of M.SECTIONS) if (k.type === 'jump' && G.s > k.a && G.s < k.lip + 20) J = k;
  const me = G.x - cx(G.s); let best = 0, bc = 1e9; const gate = M.course.gates.find((g) => g.s > G.s + 2 && g.s < G.s + 90);
  for (let d = -60; d <= 60; d += 3) {
    let c = Math.abs(d - me) * 0.1 + Math.abs(d + side * (opt.into ? -20 : 58)) * (side ? 0.35 : 0.02) + (J ? Math.abs(d) * 0.3 : 0) + (gate && !opt.nogate ? Math.abs(d - gate.d) * 0.6 : 0);
    for (const o of obs) { const ds = -o.z - G.s; if (ds < 0 || ds > 60) continue; const od = o.x - cx(-o.z), dAt = me + (d - me) * Math.min(1, ds / 22), gap = Math.abs(od - dAt); if (gap < o.r + 2.8) c += (75 - ds) * (o.r + 2.8 - gap); }
    if (c < bc) { bc = c; best = d; } }
  const look = 13, want = Math.atan2(cx(G.s + look) + best - G.x, look);
  let steer = Math.max(-1, Math.min(1, want / 0.6)), jump = false, tuck = opt.tuck === undefined ? !!side : opt.tuck;
  if (J && J.lip - G.s > 0 && J.lip - G.s < 5 && !opt.nojump && !window.__nojump) jump = true;
  if (G.air) steer = G.bullet && G.spin < spin * Math.PI - 0.2 ? 1 : 0;
  return { steer, jump, tuck }; };`;
