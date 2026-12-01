// 스킬·충돌·착지 흐름 확인
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1100, height: 620 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?noadapt');
await p.waitForFunction(() => window.__wing, null, { timeout: 90000 });
const res = await p.evaluate(() => { const M = window.__wing, G = M.G, I = M.I, D = 1 / 60, o = {}; window.__freeze = true;
  const fly = (sec, fn) => { for (let t = 0; t < sec && G.mode === 'run'; t += D) { const [sx, py] = M.pilot(); I.sx = sx; I.py = py; if (fn) fn(t); M.step(D); } };
  // 제목 화면: 자동 비행이 되돌이하는가
  let mx = 0; for (let i = 0; i < 60 * 40; i++) { M.step(D); mx = Math.max(mx, -G.z); } o.title = { mode: G.mode, maxS: Math.round(mx) };
  M.start(); o.start = { mode: G.mode, s: Math.round(-G.z), agl: Math.round(G.agl) };
  fly(3);
  // 게이지 없이 스킬 → 거절
  G.gauge = 0; M.doBoost(); M.doFocus(); o.noGauge = { boost: G.boostT, focus: G.focusT };
  // 배럴 롤: 옆으로 얼마나 가는가
  const d0 = G.x - M.cx(-G.z), y0 = G.yaw; M.doRoll(1); for (let t = 0; t < 0.7; t += D) { I.sx = 0; I.py = 0; M.step(D); } o.roll = { shift: +(G.x - M.cx(-G.z) - d0).toFixed(1), spinDone: G.spin === 0, cd: +G.rollCd.toFixed(2) };
  fly(1.5);
  // 부스트
  G.gauge = 100; const v0 = G.v; M.doBoost(); let vb = 0; for (let t = 0; t < 1.7; t += D) { const [sx, py] = M.pilot(); I.sx = sx; I.py = py; M.step(D); vb = Math.max(vb, G.v); } o.boost = { before: Math.round(v0 * 3.6), peak: Math.round(vb * 3.6), gauge: Math.round(G.gauge) };
  fly(2);
  // 집중: 3.2초(실제 시간) 동안 게임 시간은 얼마나 가는가
  const t0 = G.time, s0 = -G.z; M.doFocus(); for (let t = 0; t < 3.2; t += D) { const [sx, py] = M.pilot(); I.sx = sx; I.py = py; M.step(D); } o.focus = { gameSec: +(G.time - t0).toFixed(2), dist: Math.round(-G.z - s0), gauge: Math.round(G.gauge), left: +G.focusT.toFixed(2) };
  // 너무 높이: 계속 당기면 어디까지 올라가나
  let top = 0; for (let t = 0; t < 12 && G.mode === 'run'; t += D) { I.sx = M.pilot()[0]; I.py = 1; M.step(D); top = Math.max(top, G.y - M.ground(G.x, G.z)); } o.ceiling = { maxAgl: Math.round(top), mode: G.mode, v: Math.round(G.v * 3.6) };
  // 손을 놓으면
  M.goto(0, 600); let tt = 0; for (; tt < 120 && G.mode === 'run'; tt += D) { I.sx = 0; I.py = 0; M.step(D); } o.handsOff = { mode: G.mode, why: G.cause, sec: +tt.toFixed(1), s: Math.round(-G.z) };
  for (let i = 0; i < 120; i++) M.step(D); o.over = document.body.classList.contains('over'); o.panel = document.getElementById('oT').textContent + ' / ' + document.getElementById('oSc').textContent;
  M.restart(); o.restart = { mode: G.mode, s: Math.round(-G.z), score: G.score };
  // 급강하로 땅에 박기
  for (let t = 0; t < 20 && G.mode === 'run'; t += D) { I.sx = 0; I.py = -1; M.step(D); } o.dive = { mode: G.mode, why: G.cause, v: Math.round(G.top * 3.6) };
  return o; });
console.log(JSON.stringify(res, null, 0).replace(/},"/g, '},\n"'), errs.join('\n')); await b.close();
