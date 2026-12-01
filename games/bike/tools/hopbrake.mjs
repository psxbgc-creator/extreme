// 징검돌에 브레이크를 잡은 채 들어가도 건너지는지
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } });
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt' + (process.env.Q ? '&' + process.env.Q : '')); await p.waitForFunction(() => window.__mtb, null, { timeout: 60000 });
const res = await p.evaluate(() => { const M = window.__mtb, G = M.G, I = M.I, D = 1 / 60, cl = (x, a, b) => Math.min(b, Math.max(a, x)), out = []; window.__freeze = true; M.start();
  for (const [n, mode] of [[4, 'hold'], [4, 'entry'], [4, 'lazy'], [4, 'off'], [9, 'hold'], [9, 'lazy'], [9, 'none'], [14, 'hold'], [14, 'lazy'], [14, 'none'], [14, 'none'], [14, 'none']]) { const S = M.goto(n, 80); let minV = 99, i = 0;
    for (; i < 60 * 40 && G.mode === 'run' && -G.z < S.wb + 20; i++) { const s = -G.z, d = G.x - M.cx(s), th = Math.atan(M.dcx(s)); let tg = 0; if (mode !== 'lazy' && s > S.wa - 30) for (const st of S.stones) if (st.s + st.hl * 0.5 > s) { tg = st.d; break; } I.steer = mode === 'off' && s > S.wa - 40 ? 0 : cl(-(d - tg) * 0.3 - (G.yaw - th) * 2.5, -1, 1); I.jump = false;
      I.brake = mode === 'hold' ? s > S.wa - 56 : mode === 'entry' ? (s > S.wa - 64 && s < S.wa - 6) : false;
      if (G.ground) { const pl = [{ s: S.wa - 3, hl: 3 }, ...S.stones, { s: S.wb + 30, hl: 30 }]; for (let k = 0; k < pl.length - 1; k++) { const q = pl[k], nx = pl[k + 1], rel = s - q.s; if (Math.abs(rel) > q.hl) continue; const sp = nx.s - q.s, lo = Math.max(-q.hl, sp - nx.hl - 10.41), hi = Math.min(q.hl, sp + nx.hl - 10.41); if (rel > lo + (hi - lo) * 0.45) I.jump = true; } }
      M.step(D); if (s > S.wa - 5 && s < S.wb) minV = Math.min(minV, G.v); }
    out.push({ n, mode, end: G.mode, cause: G.cause, past: Math.round(-G.z - S.wb), minV: +minV.toFixed(1) }); }
  return out; });
console.log(res.map((r) => JSON.stringify(r)).join('\n')); await b.close();
