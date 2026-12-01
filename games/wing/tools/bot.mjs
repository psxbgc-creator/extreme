// 길잡이 조종으로 처음부터 착지까지 여러 판(판마다 배치가 다름). 어디서 왜 끝났는지와 점수를 본다.
// node tools/bot.mjs [판수] [캡처할 시각(초) 목록, 쉼표] 
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [runs = '4', q = ''] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/AudioContext/.test(m.text())) errs.push(m.text()); });
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&auto&' + q);
await p.waitForFunction(() => window.__wing, null, { timeout: 90000 });
const res = await p.evaluate((runs) => { const M = window.__wing, G = M.G, D = 1 / 60, out = []; window.__freeze = true;
  for (let k = 0; k < runs; k++) { if (k === 0) M.start(); else { document.body.classList.add('over'); M.restart(); }
    let i = 0, minC = 99, maxAgl = 0, vmax = 0, vmin = 99; for (; i < 60 * 400 && (G.mode === 'run' || G.mode === 'chute'); i++) { M.step(D); if (G.mode === 'run') { minC = Math.min(minC, G.c); maxAgl = Math.max(maxAgl, G.agl); vmax = Math.max(vmax, G.v); vmin = Math.min(vmin, G.v); } }
    const s = -G.z, S = M.secAt(s); for (let j = 0; j < 200; j++) M.step(D);
    out.push({ end: G.mode, why: G.cause, km: +(s / 1000).toFixed(2), sec: G.sec, at: S ? 'type' + S.type + '+' + (s - S.a).toFixed(0) : '-', t: +G.time.toFixed(0), score: Math.round(G.score), bonus: Math.round(G.bonus), grazes: G.grazes, v: Math.round(vmin * 3.6) + '~' + Math.round(vmax * 3.6), maxAgl: Math.round(maxAgl), over: document.body.classList.contains('over') }); }
  return out; }, +runs);
console.log(res.map((r) => JSON.stringify(r)).join('\n'), errs.slice(0, 6).join('\n')); await b.close();
