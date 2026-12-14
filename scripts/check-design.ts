/**
 * pnpm check runs this. Enforces DESIGN.md "Rules the build enforces" over src/.
 * Rules live in scripts/lib/design-rules.ts (unit-tested).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { checkSource, checkTokens, type Violation } from './lib/design-rules.ts';

const files: string[] = [];
const walk = (d: string) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(astro|css|ts|mdx?)$/.test(f)) files.push(p);
  }
};
walk('src');

const violations: Violation[] = [
  ...files.flatMap((f) => checkSource(f, readFileSync(f, 'utf8'))),
  ...checkTokens(readFileSync('src/styles/tokens.css', 'utf8')),
];

if (violations.length) {
  for (const v of violations) console.error(`✖ [${v.rule}] ${v.file}:${v.line}  ${v.text}`);
  console.error(`\n${violations.length} design rule violation(s). See DESIGN.md "Rules the build enforces".`);
  process.exit(1);
}
console.log(`✔ design rules pass (${files.length} files)`);
