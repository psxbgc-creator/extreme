import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&auto'); await p.waitForFunction(() => window.__wing, null, { timeout: 90000 });
const res = await p.evaluate(() => { const M = window.__wing, G = M.G, D = 1 / 60, out = []; window.__freeze = true; M.start();
  for (let k = 0; k < 8; k++) { const T = M.goto(6, 80); let i = 0; for (; i < 60 * 40 && G.mode === 'run' && -G.z < T.a + 870; i++) M.step(D);
    out.push({ end: G.mode, why: G.cause, at: Math.round(-G.z - T.a), rows: T.rows.length, spires: T.rows.reduce((n, r) => n + r.sp.length, 0), sc: Math.round(G.score) }); if (G.mode !== 'run') { document.body.classList.add('over'); M.restart(); } }
  for (let k = 0; k < 3; k++) { const T = M.goto(1, 80); let i = 0; for (; i < 60 * 40 && G.mode === 'run' && -G.z < T.a + 870; i++) M.step(D); out.push({ lap1: G.mode, why: G.cause, at: Math.round(-G.z - T.a), spires: T.rows.reduce((n, r) => n + r.sp.length, 0), sc: Math.round(G.score) }); if (G.mode !== 'run') { document.body.classList.add('over'); M.restart(); } }
  return out; });
console.log(res.map((r) => JSON.stringify(r)).join('\n'), errs.join(';')); await b.close();
