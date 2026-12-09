// 캡처: node tools/shot.mjs "s=40" 초 shots/a.png   TITLE=1 제목 화면, CLEAN=1 글자 숨김, NOJUMP=1 점프 안 함, LOC=en-US
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [q = '', sec = '3', out = 'shots/a.png'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: +(process.env.W || 1000), height: +(process.env.H || 600) }, locale: process.env.LOC || 'ko-KR' });
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/AudioContext|ReadPixels|ERR_FILE/.test(m.text())) errs.push(m.text()); });
if (process.env.LOOK) await p.addInitScript(() => localStorage.setItem('cloud-ride-look', 'deep'));
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&' + (process.env.HUB ? 'hub&' : '') + q);
if (!process.env.TITLE || process.env.HIDE) await p.addStyleTag({ content: '#title{display:none}' + (process.env.CLEAN ? '.hud,.btn,#opts{display:none!important}' : '') });
await p.waitForFunction(() => window.__roof, null, { timeout: 90000 });
const res = await p.evaluate(([sec, title, nojump, at, close, shotN]) => { const M = window.__roof, G = M.G; window.__freeze = true; if (!title) M.start(); M.cam.nShot = shotN;
  let held = 0; const log = [];
  for (let t = 0; t < sec; t += 1 / 60) {
    if (!title && G.mode === 'run') {
      if (G.on) { const B = G.B; const L = M.local(B, G.x, G.z); let lane = 0, best = 1e9;
      for (let c = -(B.w - 1.1); c <= B.w - 1.1; c += 0.25) { let ok = true;
        for (const o of M.course.obstacles) { if (Math.abs(o.z - G.z) > 40 || o.top - B.h < 0.5) continue; const Lo = M.local(B, o.x, o.z); const ds = Lo.along - L.along;
          if (ds > -0.5 && ds < 20 && Math.abs(Lo.side - c) < o.r + 0.6) { ok = false; break; } }
        const cost = Math.abs(c - L.side) + Math.abs(c) * (B.len / 2 - L.along < 26 ? 3 : 0.15); if (ok && cost < best) { best = cost; lane = c; } }
      M.input.steer = Math.max(-1, Math.min(1, (lane - L.side) * 0.6 - (G.yaw - B.th) * 4));
        const toEnd = B.len / 2 - L.along;
        let duct = false; for (const o of M.course.obstacles) { if (Math.abs(o.z - G.z) > 12 || o.top - B.h >= 0.5) continue; const Lo = M.local(B, o.x, o.z); const ds = Lo.along - L.along; if (ds > 4 && ds < 7 && Math.abs(Lo.side - L.side) < o.r + 0.4) duct = true; }
        const ramp = B.ramp && Math.abs(L.side) < 1.2;
        const go = ramp ? (at > 50 ? false : toEnd < 0.8) : (B.gap > 0 && toEnd < at) || duct;
        if (!nojump && go && !M.input.jump) { M.input.jump = true; held = ramp ? 0.3 : 0.12; log.push(Math.round(toEnd * 10) / 10); }
      } else { const N = M.BUILDINGS[G.B.i + 1] || G.B; const Ln = M.local(N, G.x, G.z); M.input.steer = Math.max(-1, Math.min(1, -Ln.side * 0.5 - (G.yaw - N.th) * 3)); }
      if (M.input.jump) { held -= 1 / 60; if (held <= 0 && !G.on) M.input.jump = false; }
      if (G.on && held <= 0) M.input.jump = false;
    }
    M.step(1 / 60); if (G.mode === 'run') { const c = M.camera.position, R = M.roofAt(c.x, c.z, 0.3); if (R && c.y < R.h + 0.3) window.__inside = (window.__inside || 0) + 1; } }
  if (close) { const c = M.camera, a = close; c.position.set(G.x + Math.sin(a) * 2.4, G.y + 1.3, G.z + Math.cos(a) * 2.4); c.lookAt(G.x, G.y + 1.0, G.z); c.fov = 40; c.updateProjectionMatrix(); }
  M.kit.render();
  return { mode: G.mode, why: G.cause, s: Math.round(-G.z), v: Math.round(G.v * 3.6), y: +G.y.toFixed(1), on: G.on, n: M.BUILDINGS.length, crossed: G.crossed, inside: window.__inside || 0 }; }, [+sec, !!process.env.TITLE, !!process.env.NOJUMP, +(process.env.AT || 11), +(process.env.CLOSE || 0), +(process.env.SHOT || 0)]);
await p.waitForTimeout(+(process.env.SETTLE || 400)); await p.screenshot({ path: join(root, out) });
console.log(JSON.stringify(res), errs.slice(0, 6).join('\n')); await b.close();
