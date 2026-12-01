// 길잡이 조종으로 여러 판. node tools/bot.mjs [판수] [query]
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [runs = '4', q = 'auto'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/AudioContext/.test(m.text())) errs.push(m.text()); });
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&' + q);
await p.waitForFunction(() => window.__kayak, null, { timeout: 90000 });
const res = await p.evaluate((runs) => { const M = window.__kayak, G = M.G, D = 1 / 60, out = []; window.__freeze = true;
  for (let k = 0; k < runs; k++) { if (k === 0) M.start(); else { document.body.classList.add('over'); M.restart(); }
    let i = 0, vmax = 0; for (; i < 60 * 700 && G.mode === 'run'; i++) { M.step(D); vmax = Math.max(vmax, G.vs); }
    const s = G.s, S = M.sections().find((x) => s >= x.a && s < x.b); for (let j = 0; j < 240; j++) M.step(D);
    out.push({ end: G.mode, why: G.cause, m: Math.round(s), sec: G.sec, at: S ? 'type' + S.type + '+' + (s - S.a).toFixed(0) : '-', t: +G.time.toFixed(0), drop: G.bestDrop, grazes: G.grazes, vmax: +(vmax * 3.6).toFixed(0), over: document.body.classList.contains('over'), panel: document.getElementById('oT').textContent + '/' + document.getElementById('oSc').textContent }); }
  return out; }, +runs);
console.log(res.map((r) => JSON.stringify(r)).join('\n'), errs.slice(0, 6).join('\n')); await b.close();
