// 자세 확인: node tools/pose.mjs board|ski out.png  → 여러 각도·상태의 사람만 크게 찍어 한 장으로
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [kind = 'board', out = 'shots/pose.png'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 520, height: 520 } });
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
await p.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?s=900&kind=' + kind);
await p.waitForFunction(() => window.__board, null, { timeout: 90000 });
await p.addStyleTag({ content: '.hud,.btn,#opts,#title,#over,.bars{display:none!important}' });
let views = [['뒤', 0, { steer: 0 }], ['앞옆', 2.4, { steer: 0 }], ['옆', 1.57, { steer: 0 }], ['오른쪽 턴', 0.5, { steer: 1 }], ['왼쪽 턴', -0.5, { steer: -1 }], ['웅크림', 2.2, { tuck: 1 }], ['공중', 2.0, { air: true, airT: 1 }], ['공중 뒤', 0.4, { air: true, airT: 1 }]];
if (process.env.SPIN) { views.length = 0; const st = JSON.parse(process.env.SPIN); for (let i = 0; i < 8; i++) views.push(['', (i / 8) * 6.283, st]); }
await p.evaluate((f) => { window.__fov = f; }, +(process.env.FOV || 30));
const shots = [];
for (const [name, ang, st] of views) {
  await p.evaluate(([ang, st]) => { const M = window.__board, G = M.G; window.__freeze = true; const R = M.rider(); 
    const s0 = { steer: 0, tuck: 0, air: false, airT: 0, land: 0, speed: 1, t: 1, stumble: 0, ...st };
    for (let i = 0; i < 60; i++) R.update(1 / 30, s0);
    R.root.position.set(G.x, G.y + (st.air ? 1.5 : 0), -G.s); R.root.rotation.set(0, 0, 0); R.tilt.rotation.set(0, 0, st.air ? 0 : -(st.steer || 0) * 0.5);
    const c = M.camera; c.fov = window.__fov || 30; c.updateProjectionMatrix(); const d = 5.2, y = G.y + (st.air ? 1.5 : 0);
    c.position.set(G.x - Math.sin(ang) * d, y + 1.6, -G.s + Math.cos(ang) * d); c.lookAt(G.x, y + (window.__fov < 19 ? 0.55 : window.__fov < 25 ? 1.35 : 0.95), -G.s); M.kit.render(); }, [ang, st]);
  await p.waitForTimeout(250); shots.push(await p.screenshot());
}
const fs = await import('node:fs'); shots.forEach((s, i) => fs.writeFileSync(join(root, 'shots/_p' + i + '.png'), s));
console.log(errs.join('\n') || 'ok'); await b.close();
