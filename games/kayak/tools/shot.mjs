// node tools/shot.mjs "<query>" <초> <out.png> [w] [h]   — 길잡이 조종으로 t초 달린 뒤 캡처. query에 title 이 있으면 제목 화면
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
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&auto&' + q);
await p.waitForFunction(() => window.__kayak, null, { timeout: 90000 });
const res = await p.evaluate(([sec, q]) => { const M = window.__kayak, G = M.G; window.__freeze = true;
  if (!/title/.test(q)) M.start(); for (let t = 0; t < sec; t += 1 / 60) { M.step(1 / 60); if (G.mode === 'dead' && !/dead/.test(q)) break; } M.kit.render();
  return { mode: G.mode, s: Math.round(G.s), d: +G.d.toFixed(1), v: +G.vs.toFixed(1), why: G.cause, sec: G.sec }; }, [+sec, q]);
await p.waitForTimeout(1500); if (process.env.CLEAN) await p.addStyleTag({ content: '#title,.hud,.btn,#over,#opts,#fx,#fx2{display:none!important}' }); await p.screenshot({ path: join(root, out) });
console.log(JSON.stringify(res), errs.slice(0, 8).join('\n')); await b.close();
