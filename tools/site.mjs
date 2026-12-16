// 올릴 묶음 만들기: site/ 에 게임 고르기 화면과 게임들을 모은다.   node tools/site.mjs
// 그다음 site/ 안의 내용을 zip 으로 묶어 정적 호스팅(Cloudflare Pages 등)에 올린다.
import { mkdirSync, copyFileSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(root, 'site');
const all = ['bike', 'wing', 'kayak', 'board', 'buggy', 'roof']; // 게임 고르기 화면(hub/index.html)에 걸린 게임들
// 잠시 내릴 게임: node tools/site.mjs --skip roof,buggy  → 그 게임 폴더와 고르기 화면의 카드를 빼고 묶는다
const skipArg = process.argv.indexOf('--skip');
const skip = skipArg > 0 ? process.argv[skipArg + 1].split(',') : [];
const games = all.filter((g) => !skip.includes(g));
rmSync(site, { recursive: true, force: true });

for (const g of games) {
  mkdirSync(join(site, g), { recursive: true });
  copyFileSync(join(root, 'games', g, 'dist/index.html'), join(site, g, 'index.html'));
}
for (const f of ['index.html', '_headers', 'robots.txt', 'icon.svg', 'icon-32.png', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest']) copyFileSync(join(root, 'hub', f), join(site, f));
if (skip.length) {
  let hub = readFileSync(join(site, 'index.html'), 'utf8');
  for (const g of skip) hub = hub.replace(new RegExp('<a class="card" href="' + g + '/"[\\s\\S]*?</a>'), '');
  writeFileSync(join(site, 'index.html'), hub);
}
console.log('site/ 준비됨:', ['(게임 고르기)', ...games].join(', '));
