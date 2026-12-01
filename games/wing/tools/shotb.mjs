// 캡처: node tools/shot.mjs "sec=3&back=200" 2.5 shots/a.png 1100 620  (구간 n 앞에서 자동 비행으로 t초 뒤)
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [q = '', sec = '3', out = 'shots/a.png', w = '1100', h = '620'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: !!process.env.TOUCH, isMobile: !!process.env.TOUCH });
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/AudioContext|ReadPixels/.test(m.text())) errs.push(m.text()); });
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&' + q);
await p.waitForFunction(() => window.__wing, null, { timeout: 90000 });
const res = await p.evaluate(([sec, q]) => { const M = window.__wing, G = M.G; window.__freeze = true; const title = /title/.test(q);
  M.start(); for (let t = 0; t < sec; t += 1 / 60) M.step(1 / 60); if (/bst/.test(q)) { G.gauge = 100; G.boostT = 1.7; for (let t = 0; t < 1.0; t += 1 / 60) M.step(1 / 60); } M.kit.render();
  return { mode: G.mode, s: Math.round(-G.z), v: Math.round(G.v * 3.6), agl: Math.round(G.agl), c: +G.c.toFixed(1), score: Math.round(G.score), why: G.cause }; }, [+sec, q]);
await p.waitForTimeout(900); if (process.env.CLEAN) await p.addStyleTag({ content: '#title,.hud,.btn,#over,#opts,#fx,#fx2{display:none!important}' }); await p.screenshot({ path: join(root, out) });
console.log(JSON.stringify(res), errs.slice(0, 8).join('\n')); await b.close();
