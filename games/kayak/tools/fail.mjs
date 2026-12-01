import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt');
await p.waitForFunction(() => window.__kayak, null, { timeout: 90000 });
const res = await p.evaluate(() => { const M = window.__kayak, G = M.G, D = 1 / 60, out = {}; window.__freeze = true; M.start();
  // 1) 폭포를 젓지 않고 넘기
  let T = M.goto(2, 20); for (let i = 0; i < 60 * 40 && G.mode === 'run'; i++) { G.burstCd = 9; G.burstT = 0; M.step(D); } out.plunge = { mode: G.mode, why: G.cause, at: Math.round(G.s - T.a), drop: G.bestDrop };
  // 2) 작은 턱은 젓지 않아도 통과
  T = M.goto(2, 20); for (let i = 0; i < 60 * 6; i++) { G.burstCd = 9; G.burstT = 0; M.step(D); } out.ledge = { mode: G.mode, at: Math.round(G.s - T.a) };
  // 3) 소용돌이 한가운데로 (젓지 않음)
  T = M.goto(3, 10); const P = M.pools()[0]; for (let i = 0; i < 60 * 40 && G.mode === 'run'; i++) { G.burstCd = 9; G.burstT = 0; if (G.s < P.s - 6) G.d += (P.d - G.d) * 0.1; M.step(D); } out.pool = { mode: G.mode, why: G.cause, at: Math.round(G.s - T.a) };
  // 4) 강가에 계속 붙기: 뒤집히지 않는다
  T = M.goto(0, 250); let minV = 99; for (let i = 0; i < 60 * 8; i++) { G.d = 99; M.step(D); minV = Math.min(minV, G.vs); } out.bank = { mode: G.mode, minV: +minV.toFixed(1), d: +G.d.toFixed(1) };
  return out; });
console.log(JSON.stringify(res), errs.join('\n')); await b.close();
