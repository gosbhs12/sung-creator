/**
 * pnpm lint:design: advisory design hints over src/ (never blocks a build or CI).
 * The hints keep a re-theme cheap: if colours, radii, fonts and layers come from tokens,
 * one edit in tokens.css restyles the whole site. Rules: scripts/lib/design-rules.ts.
 *   pnpm lint:design            print hints, exit 0
 *   pnpm lint:design --strict   exit 1 when there are hints (opt-in)
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { checkSource, type Violation } from './lib/design-rules.ts';

const files: string[] = [];
const walk = (d: string) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(astro|css|ts|mdx?)$/.test(f)) files.push(p);
  }
};
walk('src');

const hints: Violation[] = files.flatMap((f) => checkSource(f, readFileSync(f, 'utf8')));

if (!hints.length) {
  console.log(`✔ no design hints (${files.length} files)`);
} else {
  for (const v of hints) console.warn(`• [${v.rule}] ${v.file}:${v.line}  ${v.text}`);
  console.warn(`\n${hints.length} design hint(s). Advisory only; see DESIGN.md "Design hints".`);
  if (process.argv.includes('--strict')) process.exit(1);
}
