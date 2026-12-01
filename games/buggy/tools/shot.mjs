// 캡처: node tools/shot.mjs "s=450" 3 shots/a.png [steer식]   (s 지점에서 출발해 t초 뒤). 환경변수 TITLE=1 이면 첫 화면
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [q = '', sec = '3', out = 'shots/a.png', drv = 'follow'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: +(process.env.W || 1000), height: +(process.env.H || 600) } });
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/AudioContext|ReadPixels/.test(m.text())) errs.push(m.text()); });
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?' + q);
if (!process.env.TITLE || process.env.HIDE) await p.addStyleTag({ content: '#title{display:none}' + (process.env.CLEAN ? '.hud,.btn,#opts,#splat{display:none!important}' : '') });
await p.waitForFunction(() => window.__buggy, null, { timeout: 90000 });
const res = await p.evaluate(([sec, drv, title, boost, cam]) => { const M = window.__buggy, G = M.G; window.__freeze = true; if (!title) M.start(); const log = [];
  for (let t = 0; t < sec; t += 1 / 60) { if (drv === 'follow') { const s = -G.z, aim = Math.atan2(M.centerX(s + 14) - G.x, 14); let e = aim - G.yaw; M.input.steer = Math.max(-1, Math.min(1, e * 2.5)); } else M.input.steer = +drv; M.input.boost = !!boost; M.step(1 / 60); }
  if (cam) { const c = M.camera, o = cam.split(',').map(Number); c.position.set(G.x + o[0], G.y + o[1], G.z + o[2]); c.lookAt(G.x, G.y + 0.25, G.z); c.fov = 40; c.updateProjectionMatrix(); }
  M.kit.render();
  return { mode: G.mode, why: G.cause, s: Math.round(-G.z), v: Math.round(Math.hypot(G.vx, G.vz) * 3.6), y: +(G.y - M.ground(G.x, G.z)).toFixed(2), pitch: +G.pitch.toFixed(2), roll: +G.roll.toFixed(2), n: G.n, mud: +G.mud.toFixed(2), comp: G.comp.map((c) => +c.toFixed(2)) }; }, [+sec, drv, !!process.env.TITLE, !!process.env.BOOST, process.env.CAM || '']);
await p.waitForTimeout(500); await p.screenshot({ path: join(root, out) });
console.log(JSON.stringify(res), errs.slice(0, 6).join('\n')); await b.close();
