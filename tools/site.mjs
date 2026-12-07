// 올릴 묶음 만들기: site/ 에 게임 고르기 화면과 게임들을 모은다.   node tools/site.mjs
// 그다음 site/ 안의 내용을 zip 으로 묶어 정적 호스팅(Cloudflare Pages 등)에 올린다.
import { mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(root, 'site');
const games = ['bike', 'wing', 'kayak', 'board', 'buggy', 'roof']; // 게임 고르기 화면(hub/index.html)에 걸린 게임들

for (const g of games) {
  mkdirSync(join(site, g), { recursive: true });
  copyFileSync(join(root, 'games', g, 'dist/index.html'), join(site, g, 'index.html'));
}
for (const f of ['index.html', '_headers', 'robots.txt', 'icon.svg', 'icon-32.png', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest']) copyFileSync(join(root, 'hub', f), join(site, f));
console.log('site/ 준비됨:', ['(게임 고르기)', ...games].join(', '));
