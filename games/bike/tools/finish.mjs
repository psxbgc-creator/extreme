// 완주 시험: (1) 처음부터 끝까지 봇으로 한 판 (2) 결승 뒤 멈춤·결과 판·다시 시작. 마지막에 마을 캡처
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [runs = '2', shotOnly = '0'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1100, height: 620 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt' + (process.env.Q ? '&' + process.env.Q : ''));
await p.waitForFunction(() => window.__mtb, null, { timeout: 60000 });
const res = await p.evaluate(([runs, shotOnly]) => {
  const M = window.__mtb, G = M.G, I = M.I, D = 1 / 60, cl = (x, a, b) => Math.min(b, Math.max(a, x)), out = [];
  const ctrl = () => { const s = -G.z, S = M.secAt(s), d = G.x - M.cx(s), th = Math.atan(M.dcx(s)); I.steer = cl(-d * 0.25 - (G.yaw - th) * 2.5, -1, 1); I.jump = false; I.brake = /wx=1/.test(location.search) && G.v > 24; if (!S) return;
    if (S.type === 0) { if (G.v > (/wx=1/.test(location.search) ? 22 : 34)) I.brake = true; }
    else if (S.type === 2) { let tgt = 0, best = 1e9; for (const k of S.rocks) { const ds = k.s - s; if (ds > -3.4 && ds < best && Math.abs(k.d) < 2.4) { best = ds; tgt = -Math.sign(k.d) * 2.3; } } I.steer = cl((tgt - d) * 0.35 - (G.yaw - th) * 3.6, -1, 1); if (G.v > 21) I.brake = true; }
    else if (S.type === 3 && s > S.wa - 8 && s < S.wb + 3) { const g = M.logGuide(S, G.x, G.z); I.steer = cl(-g.off * 1.2 - (G.yaw - g.yaw) * 3, -1, 1); }
    else if (S.type === 4 && G.ground) { const pl = [{ s: S.wa - 3, hl: 3 }, ...S.stones, { s: S.wb + 30, hl: 30 }];
      for (let i = 0; i < pl.length - 1; i++) { const q = pl[i], nx = pl[i + 1], rel = s - q.s; if (Math.abs(rel) > q.hl) continue; const sp = nx.s - q.s, lo = Math.max(-q.hl, sp - nx.hl - 10.41), hi = Math.min(q.hl, sp + nx.hl - 10.41); if (rel > lo + (hi - lo) * 0.45) I.jump = true; } } };
  if (+runs > 0) for (let k = 0; k < runs; k++) { M.start(); if (k) { G.mode = 'dead'; G.deadT = 9; M.restart(); }
    let i = 0; for (; i < 60 * 1500 && G.mode === 'run'; i++) { ctrl(); M.step(D); }
    const r = { end: G.mode, cause: G.cause, km: +((-G.z - 30) / 1000).toFixed(2), sec: G.sec, time: +G.time.toFixed(0), night: +M.kit.night().toFixed(2) };
    if (G.mode === 'finish') { for (let j = 0; j < 60 * 7; j++) M.step(D); r.stopV = +G.v.toFixed(2); r.over = document.body.classList.contains('over'); r.title = document.getElementById('oT').textContent; r.tm = document.getElementById('oTm').textContent; r.best = document.getElementById('oB').textContent;
      M.restart(); r.after = G.mode + '@' + (-G.z).toFixed(0) + ' over=' + document.body.classList.contains('over'); }
    out.push(r); document.body.classList.add('run'); }
  // 캡처용: 마을 앞에 두고 결승 통과 → 멈춘 뒤 정해진 시각(endT)까지
  try { localStorage.removeItem('ridge-dh'); } catch (e) {}
  const T = M.goto(15, 60); const stopAt = +shotOnly < 0 ? T.gate + +shotOnly : 1e9; for (let i = 0; i < 60 * 30 && -G.z < stopAt && !(G.mode === 'finish' && G.endT >= +shotOnly); i++) { I.steer = cl(-(G.x - M.cx(-G.z)) * 0.25 - (G.yaw - Math.atan(M.dcx(-G.z))) * 2.5, -1, 1); M.step(D); }
  G.endT = Math.min(G.endT, 4); window.__freeze = true;
  out.push({ shot: G.mode, endT: +G.endT.toFixed(1), v: +G.v.toFixed(2), night: +M.kit.night().toFixed(2) }); M.kit.render();
  return out; }, [+runs, shotOnly]);
if (process.env.CLEAN) await p.addStyleTag({ content: '#title,.hud,.btn,#over,#opts{display:none!important}' }); await p.waitForTimeout(50); await p.screenshot({ path: join(root, 'shots/fin.png') });
console.log(JSON.stringify(res, null, 0), errs.join('\n')); await b.close();
