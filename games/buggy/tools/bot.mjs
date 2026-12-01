// 자동 주행 시험: node tools/bot.mjs [횟수] [부스트=0|1] [목표속도 m/s]
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [runs = '2', boost = '0', cap = '99', q = '', save = '0', smart = '1'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } });
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?' + q);
await p.waitForFunction(() => window.__buggy, null, { timeout: 90000 });
const res = await p.evaluate(([runs, boost, cap, save, smart]) => { const M = window.__buggy, G = M.G, D = 1 / 60, out = []; window.__freeze = true;
  for (let r = 0; r < runs; r++) { M.start(); let lane = (r % 3 - 1) * 4, maxRoll = 0, maxPitch = 0, airs = 0, wasAir = false;
    for (let i = 0; i < 60 * 400 && G.mode === 'run'; i++) { const s = -G.z;
      // 앞의 큰 바위를 피해 가장 넓은 쪽으로
      let off = lane; for (const o of M.course.obstacles) { const ds = -o.z - s; if (ds < 4 || ds > 42) continue; const od = o.x - M.centerX(-o.z); if (Math.abs(od - off) < o.r + 2.4) off = od + (od > 0 ? -1 : 1) * (o.r + 2.8); }
      const sec = M.SECTIONS.find((k) => s + 30 >= k.a && s < k.b), w = sec && sec.type === 'ridge' ? 5 : sec && sec.type === 'shelf' ? 4 : 18; off = Math.max(-w, Math.min(w, off)); if (sec && sec.type === 'shelf') off -= 1.5 * sec.side;
      const L = 13, aim = Math.atan2(M.centerX(s + L) + off - G.x, L); let e = aim - G.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); M.input.steer = Math.max(-1, Math.min(1, e * 2.2));
      const sp = Math.hypot(G.vx, G.vz), lim = sec && (sec.type === 'ridge' || sec.type === 'shelf') ? 17 : sec && sec.type === 'rocks' ? cap : 99; M.input.brake = sp > lim; if (save && Math.abs(G.roll) > 0.45) M.input.steer = i % 40 < 3 ? 0 : Math.sign(G.roll); M.input.boost = (!!boost || (smart && ((s > 2196 - 78 && s < 2200) || (sec && sec.name === '깊은 진창' && G.mud > 0.5 && G.nitro > 0.3)))) && !M.input.brake;
      M.step(D); maxRoll = Math.max(maxRoll, Math.abs(G.roll)); maxPitch = Math.max(maxPitch, Math.abs(G.pitch)); if (G.air && !wasAir) airs++; wasAir = G.air; }
    const s = -G.z, sec = M.SECTIONS.find((k) => s >= k.a && s < k.b);
    out.push({ end: G.mode, why: G.cause, s: Math.round(s), at: sec ? sec.name + '+' + Math.round(s - sec.a) : '-', t: Math.round(G.time), vmax: Math.round(G.maxV * 3.6), d: +(G.x - M.centerX(s)).toFixed(1), maxRoll: +maxRoll.toFixed(2), maxPitch: +maxPitch.toFixed(2), airs, jumps: G.jumps, best: +G.bestAir.toFixed(1) }); }
  return out; }, [+runs, +boost, +cap, +save, +smart]);
for (const r of res) console.log(JSON.stringify(r)); console.log(errs.join('\n')); await b.close();
