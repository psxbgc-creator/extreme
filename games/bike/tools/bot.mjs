// 구간마다 "사람이 할 법한 조작"을 하는 봇으로 통과되는지 확인한다(판마다 배치가 달라지므로 여러 판).
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [from = '0', to = '9', runs = '4', mode = 'bot'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&start');
await p.waitForFunction(() => window.__mtb, null, { timeout: 60000 });
const res = await p.evaluate(([from, to, runs, mode]) => {
  const M = window.__mtb, G = M.G, I = M.I, D = 1 / 60, out = [], cl = (x, a, b) => Math.min(b, Math.max(a, x));
  const ctrl = () => { const s = -G.z, S = M.secAt(s), d = G.x - M.cx(s), th = Math.atan(M.dcx(s)); I.steer = 0; I.jump = false; I.brake = false; if (mode === 'idle') return; I.steer = cl(-d * 0.25 - (G.yaw - th) * 2.5, -1, 1); if (!S) return;
    if (S.type === 0) { if (G.v > 34) I.brake = true; }
    else if (S.type === 2) { let tgt = 0, best = 1e9; for (const k of S.rocks) { const ds = k.s - s; if (ds > -3.4 && ds < best && Math.abs(k.d) < 2.4) { best = ds; tgt = -Math.sign(k.d) * 2.3; } } I.steer = cl((tgt - d) * 0.35 - (G.yaw - th) * 3.6, -1, 1); if (G.v > 21) I.brake = true; }
    else if (S.type === 3 && s > S.wa - 8 && s < S.wb + 3) { const g = M.logGuide(S, G.x, G.z); I.steer = cl(-g.off * 1.2 - (G.yaw - g.yaw) * 3, -1, 1); }
    else if (S.type === 4 && G.ground) { const pl = [{ s: S.wa - 3, hl: 3 }, ...S.stones, { s: S.wb + 30, hl: 30 }];
      for (let i = 0; i < pl.length - 1; i++) { const q = pl[i], nx = pl[i + 1], rel = s - q.s; if (Math.abs(rel) > q.hl) continue; const sp = nx.s - q.s, lo = Math.max(-q.hl, sp - nx.hl - 10.41), hi = Math.min(q.hl, sp + nx.hl - 10.41); if (rel > lo + (hi - lo) * 0.45) I.jump = true; } } };
  for (let n = from; n <= to; n += (mode === 'five' ? 5 : 1)) { const r = []; for (let k = 0; k < runs; k++) { const T = M.goto(n, 45); let vmax = 0, i = 0;
      for (; i < 60 * 60 && G.mode === 'run' && -G.z < T.b + 4; i++) /* */ { ctrl(); M.step(D); vmax = Math.max(vmax, G.v); }
      r.push(G.mode === 'run' ? 'ok' : G.cause + '@' + (-G.z - T.a).toFixed(0)); if (k === 0) r.push('v' + (vmax * 3.6).toFixed(0)); }
    out.push('n' + n + ' type' + (n % 5) + ': ' + r.join(' ')); }
  return out; }, [+from, +to, +runs, mode]);
console.log(res.join('\n'), errs.join('\n')); await b.close();
