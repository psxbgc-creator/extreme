// 넘어졌을 때 자전거·라이더가 땅 밑으로 내려가는지 잰다: 모든 꼭짓점의 (높이 - 그 자리 땅 높이) 최솟값
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&start&t=day&zoom=0.6');
await p.waitForFunction(() => window.__mtb, null, { timeout: 60000 });
const res = await p.evaluate(() => { const M = window.__mtb, out = [], D = 1 / 60;
  for (let run = 0; run < 6; run++) { let lo = 9, hit = false; M.I.steer = run % 2 ? 1 : -1;
    for (let i = 0; i < 2400 && !hit; i++) { M.step(D); hit = M.G.crash > 0; }
    if (!hit) { out.push('no crash'); continue; } M.I.steer = 0;
    while (M.G.crash > 0.05) { M.step(D); lo = Math.min(lo, M.depth()); }
    out.push(+lo.toFixed(3)); for (let i = 0; i < 90; i++) M.step(D); }
  return out; });
await p.evaluate(() => { const M = window.__mtb, D = 1 / 60; M.I.steer = 1; for (let i = 0; i < 2400 && !(M.G.crash > 0); i++) M.step(D); M.I.steer = 0; for (let i = 0; i < 55; i++) M.step(D); M.kit.render(); });
await p.waitForTimeout(300); await p.screenshot({ path: join(root, 'shots/crash.png') });
console.log(JSON.stringify(res), errs.join('\n')); await b.close();
