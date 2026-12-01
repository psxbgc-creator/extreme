// 헤드리스 크롬으로 실행해 캡처: node tools/shot.mjs "start&t=golden" 12 shots/a.png 1280 720 [steerAmp]
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [q = 'start', sec = '8', out = 'shots/a.png', w = '1280', h = '720', amp = '0'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: !!process.env.TOUCH, isMobile: !!process.env.TOUCH });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&' + q);
await p.waitForFunction(() => window.__mtb, null, { timeout: 60000 });
const res = await p.evaluate(([sec, amp]) => window.__mtb.sim(sec, (t) => { window.__mtb.I.steer = amp * Math.sin(t * 1.3); }), [+sec, +amp]);
await p.waitForTimeout(400);
if (process.env.CLEAN) await p.addStyleTag({ content: '#title,.hud,.btn,#over,#opts,#fx,#fx2{display:none!important}' }); await p.screenshot({ path: join(root, out) });
console.log(JSON.stringify(res), errs.filter((e) => !/AudioContext|ReadPixels/.test(e)).slice(0, 8).join('\n'));
await b.close();
