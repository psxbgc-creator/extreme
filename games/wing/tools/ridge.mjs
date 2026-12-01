import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&auto');
await p.waitForFunction(() => window.__wing, null, { timeout: 90000 });
const res = await p.evaluate(() => { const M = window.__wing, G = M.G, D = 1 / 60, out = []; window.__freeze = true; M.start();
  for (const sec of [2, 7]) for (const back of [900, 300]) { M.goto(sec, back); const S0 = M.secAt(-G.z + back + 50); const row = { sec, back, H: S0 && S0.H, dn: S0 && Math.round(S0.dn), tr: [] };
    for (let i = 0; i < 60 * 30 && G.mode === 'run'; i++) { M.step(D); const S = M.secAt(-G.z); if (i % 45 === 0 && S && S.type === 1) row.tr.push([Math.round(-G.z - S.a), Math.round(G.v * 3.6), Math.round(G.agl), Math.round(G.x - 0)]); if (S && S.type !== 1 && S.n > sec) break; }
    row.end = G.mode + ' ' + (G.cause || ''); out.push(row); if (G.mode !== 'run') { document.body.classList.add('over'); M.restart(); } }
  return out; });
console.log(res.map((r) => JSON.stringify(r)).join('\n')); await b.close();
