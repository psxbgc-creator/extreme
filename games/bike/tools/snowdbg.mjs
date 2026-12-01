import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
for (const q of ['wx=1']) { const p = await b.newPage({ viewport: { width: 480, height: 270 } });
  await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&' + q); await p.waitForFunction(() => window.__mtb, null, { timeout: 60000 });
  const res = await p.evaluate(() => { const M = window.__mtb, G = M.G, I = M.I, D = 1 / 60, cl = (x, a, b) => Math.min(b, Math.max(a, x)), out = []; window.__freeze = true; M.start();
    for (const n of [2, 2, 2, 7, 7, 7, 12, 12, 12, 0, 5, 10, 11, 13]) { const S = M.goto(n, 60); let i = 0, mx = 0, tr = [];
      for (; i < 60 * 60 && G.mode === 'run' && -G.z < S.b + 10; i++) { const s = -G.z, d = G.x - M.cx(s), th = Math.atan(M.dcx(s)); I.steer = cl(-d * 0.25 - (G.yaw - th) * 2.5, -1, 1); I.jump = false; I.brake = false;
        if (S.type === 0 && G.v > 34) I.brake = true;
        if (S.type === 2) { let tgt = 0, best = 1e9; for (const k of S.rocks) { const ds = k.s - s; if (ds > -3.4 && ds < best && Math.abs(k.d) < 2.4) { best = ds; tgt = -Math.sign(k.d) * 2.3; } } I.steer = cl((tgt - d) * 0.35 - (G.yaw - th) * 3.6, -1, 1); if (G.v > 21) I.brake = true; }
        if (S.type === 3 && s > S.wa - 8 && s < S.wb + 3) { const g = M.logGuide(S, G.x, G.z); I.steer = cl(-g.off * 1.2 - (G.yaw - g.yaw) * 3, -1, 1); }
        M.step(D); mx = Math.max(mx, Math.abs(G.skid || 0)); if (i % 30 === 0 && tr.length < 14 && s > S.a + 20) tr.push([Math.round(s - S.a), +d.toFixed(1), +(G.v).toFixed(0), +(G.skid || 0).toFixed(2)]); }
      out.push({ n, type: S.type, end: G.mode, cause: G.cause, at: Math.round(-G.z - S.a), len: Math.round(S.b - S.a), maxSkid: +mx.toFixed(2), tr: G.mode === 'run' ? undefined : tr.slice(-6) }); }
    return out; });
  console.log(q, '\n' + res.map((r) => JSON.stringify(r)).join('\n')); await p.close(); }
await b.close();
