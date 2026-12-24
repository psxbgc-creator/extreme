// 게임 하나를 HTML 한 파일로 묶는다.   node tools/build.mjs bike   (이름을 안 주면 games/ 안의 전부)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const names = process.argv.slice(2);
const games = names.length ? names : readdirSync(join(root, 'games')).filter((g) => existsSync(join(root, 'games', g, 'src/main.js')));

for (const g of games) {
  const dir = join(root, 'games', g);
  const out = await build({
    entryPoints: [join(dir, 'src/main.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    write: false,
    target: 'es2020',
    legalComments: 'none',
  });
  const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script'); // 코드 안의 </script 가 HTML 을 끊지 않게
  const ui = readFileSync(join(root, 'engine/ui.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '');
  const html = readFileSync(join(dir, 'template.html'), 'utf8').replace('</head>', () => `<style>${ui}</style>\n</head>`).replace('/*__CODE__*/', () => js);
  mkdirSync(join(dir, 'dist'), { recursive: true });
  writeFileSync(join(dir, 'dist/index.html'), html);
  console.log(g.padEnd(8), 'dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
}
