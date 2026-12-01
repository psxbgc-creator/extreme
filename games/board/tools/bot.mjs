// 끝까지 자동 주행: node tools/bot.mjs [kind] [tuck: auto|0|1]  → 어디서 끝났는지, 구간별 통과 시각
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BOT } from './botfn.mjs';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [kind = 'board', tuck = 'auto', mode = 'bot'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 400, height: 300 } });
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?kind=' + kind);
await p.waitForFunction(() => window.__board, null, { timeout: 90000 });
await p.addScriptTag({ content: BOT });
const res = await p.evaluate(([tuck, mode]) => { const M = window.__board, G = M.G; window.__freeze = true; M.start();
  const opt = tuck === 'auto' ? {} : { tuck: tuck === '1' }; if (mode === 'hands') M.input.auto = () => ({ steer: 0, jump: false, tuck: false }); else M.input.auto = window.__bot(M, mode === 'spin' ? 2 : 0, opt);
  const marks = [], airs = []; let i = 0, wasAir = false, a0 = 0, r0 = 0, rt = 0, minM = {}, vmin = 99, vmax = 0;
  for (let t = 0; t < 400 && G.mode === 'run'; t += 1 / 60) { M.step(1 / 60); rt += 1 / 60;
    while (i < M.SECTIONS.length && G.s >= M.SECTIONS[i].a) { marks.push(M.SECTIONS[i].name + ' ' + G.time.toFixed(1) + 's v=' + Math.round(G.v * 3.6)); i++; }
    if (G.air && !wasAir) { a0 = G.time; r0 = rt; } if (!G.air && wasAir && G.time - a0 > 0.5) airs.push((G.time - a0).toFixed(2) + 's@' + Math.round(G.s) + ' imp=' + G.lastImpact.toFixed(1) + ' real=' + (rt - r0).toFixed(1)); wasAir = G.air;
    for (const sl of M.course.slides) if (sl.T >= 0 && G.s < sl.k.b - 20) minM[sl.k.a] = Math.max(minM[sl.k.a] || 0, +G.danger.toFixed(2)); }
  return { mode: G.mode, cause: G.cause, s: Math.round(G.s), time: +G.time.toFixed(1), score: Math.round(G.score), near: G.near, tricks: G.tricks, maxV: Math.round(G.maxV * 3.6), marks, airs, danger: minM }; }, [tuck, mode]);
console.log(JSON.stringify(res, null, 1), errs.join('\n')); await b.close();
