/**
 * Fails if a component/page/layout contains a raw colour literal.
 * Colours must come from src/styles/tokens.css (spec: 컴포넌트에 컬러 원시값 하드코딩 금지).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIRS = ['src/components', 'src/pages', 'src/layouts', 'src/styles'];
const ALLOW = new Set(['src/styles/tokens.css']);
const RAW = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\b(?:white|black)\b(?=\s*[;,)])/g;

const files: string[] = [];
const walk = (d: string) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(astro|css|ts)$/.test(f)) files.push(p);
  }
};
DIRS.forEach(walk);

const hits: string[] = [];
for (const f of files) {
  if (ALLOW.has(f)) continue;
  readFileSync(f, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      // href="#gate" / anchors and ids are not colours
      const cleaned = line.replace(/(href|id|for|aria-\w+)=["'{][^"'}]*["'}]/g, '').replace(/`#\$\{[^}]+\}`/g, '');
      for (const m of cleaned.matchAll(RAW)) hits.push(`${f}:${i + 1}: ${m[0]}  →  ${line.trim()}`);
    });
}
if (hits.length) {
  console.error(`Raw colour values outside tokens.css:\n${hits.join('\n')}`);
  process.exit(1);
}
console.log(`✔ no raw colours in ${files.length} files`);
