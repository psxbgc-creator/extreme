// 자동 주행 기록: node tools/trace.mjs 시작거리 초
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const VV = !!process.env.V;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [s0 = '40', sec = '20'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 400, height: 300 } });
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&s=' + s0);
await p.waitForFunction(() => window.__roof);
console.log(await p.evaluate(([sec, V]) => { const process = { env: { V } }; const M = window.__roof, G = M.G; window.__freeze = true; M.start(); const ev = []; let wasOn = true, held = 0;
  for (let t = 0; t < sec && G.mode === 'run'; t += 1 / 60) {
    const B = G.B;
    if (G.on) { const B = G.B; const L = M.local(B, G.x, G.z); let lane = 0, best = 1e9;
      for (let c = -(B.w - 1.1); c <= B.w - 1.1; c += 0.25) { let ok = true;
        for (const o of M.course.obstacles) { if (Math.abs(o.z - G.z) > 40 || o.top - B.h < 0.5) continue; const Lo = M.local(B, o.x, o.z); const ds = Lo.along - L.along;
          if (ds > -0.5 && ds < 20 && Math.abs(Lo.side - c) < o.r + 0.6) { ok = false; break; } }
        const cost = Math.abs(c - L.side) + Math.abs(c) * (B.len / 2 - L.along < 26 ? 3 : 0.15); if (ok && cost < best) { best = cost; lane = c; } }
      M.input.steer = Math.max(-1, Math.min(1, (lane - L.side) * 0.6 - (G.yaw - B.th) * 4));
      let duct = false; for (const o of M.course.obstacles) { if (Math.abs(o.z - G.z) > 12 || o.top - B.h >= 0.5) continue; const Lo = M.local(B, o.x, o.z); const ds = Lo.along - L.along; if (ds > 4 && ds < 7 && Math.abs(Lo.side - L.side) < o.r + 0.4) duct = true; }
      const ramp = B.ramp && Math.abs(L.side) < 1.2, toEnd = B.len / 2 - L.along;
      if (((ramp ? toEnd < 0.8 : B.gap > 0 && toEnd < 11) || duct) && !M.input.jump) { M.input.jump = true; held = ramp ? 0.3 : 0.12; ev.push(`jump s=${(-G.z).toFixed(0)} toEnd=${(B.len/2-L.along).toFixed(1)} gap=${B.gap.toFixed(1)} side=${L.side.toFixed(1)}`); } }
    if (!G.on) { const N = M.BUILDINGS[G.B.i + 1] || G.B; const Ln = M.local(N, G.x, G.z); M.input.steer = Math.max(-1, Math.min(1, -Ln.side * 0.5 - (G.yaw - N.th) * 3)); }
    if (M.input.jump) { held -= 1 / 60; if (held <= 0) M.input.jump = false; }
    M.step(1 / 60);
    if (process.env.V && G.on && Math.round(t * 60) % 6 === 0) { const L2 = M.local(G.B, G.x, G.z); ev.push(`  t=${t.toFixed(1)} B${G.B.i} along=${L2.along.toFixed(1)} side=${L2.side.toFixed(2)} steer=${M.input.steer.toFixed(2)} yaw-th=${(G.yaw - G.B.th).toFixed(2)}`); }
    if (G.on !== wasOn) { const R = M.roofAt(G.x, G.z); ev.push(`${G.on ? 'land' : 'air'} s=${(-G.z).toFixed(1)} y=${G.y.toFixed(2)} B=${G.B.i} roof=${R ? R.i : '-'} h=${R ? R.h.toFixed(1) : ''}`); wasOn = G.on; }
  }
  ev.push(`END ${G.mode} ${G.cause} s=${(-G.z).toFixed(0)} y=${G.y.toFixed(1)}`);
  { const B = G.B, L = M.local(B, G.x, G.z); ev.push(`B${B.i} w=${B.w.toFixed(1)} me side=${L.side.toFixed(2)} along=${L.along.toFixed(1)}`);
    for (const o of M.course.obstacles) { const Lo = M.local(B, o.x, o.z); if (Math.abs(Lo.along - L.along) < 30 && Math.abs(Lo.side) < B.w + 1) ev.push(`  ob side=${Lo.side.toFixed(2)} along=${Lo.along.toFixed(1)} r=${o.r.toFixed(2)} top=${(o.top - B.h).toFixed(1)}`); } } return ev.join('\n'); }, [+sec, VV]));
await b.close();
