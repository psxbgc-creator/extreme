import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt&start');
await p.waitForFunction(() => window.__mtb, null, { timeout: 60000 });
const res = await p.evaluate(() => { const M = window.__mtb, G = M.G, I = M.I, D = 1 / 60, cl = (x, a, b) => Math.min(b, Math.max(a, x)), out = [];
  // 통나무 위에서 방향이 조금 틀어진 채 손을 놓으면: 평평한 데를 벗어난 뒤 물에 빠지기까지 몇 초인가. 그리고 벗어난 지 0.25초 뒤에 되돌리면 사는가
  for (const drift of [0.04, 0.08, 0.15]) for (const save of [false, true]) { const T = M.goto(3, 45); let tOff = -1, t = 0, saved = false;
    for (let i = 0; i < 3600 && G.mode === 'run' && -G.z < T.b; i++, t += D) { const s = -G.z, S = M.secAt(s); I.steer = 0;
      if (S && s > S.wa - 8 && s < S.wb + 3) { const g = M.logGuide(S, G.x, G.z); const on = s > S.wa + 6;
        if (!on) I.steer = cl(-g.off * 1.2 - (G.yaw - g.yaw) * 3, -1, 1);
        else if (tOff < 0) { I.steer = cl((drift - (G.yaw - g.yaw)) * 3, -1, 1); if (Math.abs(g.off) > T.logs[0].hw) tOff = t; }
        else if (save && t - tOff > 0.25) { I.steer = cl(-g.off * 1.2 - (G.yaw - g.yaw) * 3, -1, 1); saved = true; } }
      else if (S) I.steer = cl(-(G.x - M.cx(s)) * 0.25 - (G.yaw - Math.atan(M.dcx(s))) * 2.5, -1, 1);
      M.step(D); if (G.mode !== 'run' && tOff >= 0 && !out.t) out.t = t; }
    out.push({ drift, save, end: G.mode === 'run' ? 'ok' : G.cause, grace: G.mode === 'run' ? null : +(t - tOff).toFixed(2), hw: T.logs[0].hw.toFixed(2), hw1: T.logs[0].hw1.toFixed(2) }); }
  return out; });
console.log(JSON.stringify(res, null, 1)); await b.close();
