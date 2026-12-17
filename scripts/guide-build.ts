/**
 * Build guide pages from data.
 *
 *   pnpm guide:build              every guides/*.yaml → src/content/guides/<date>-<slug>.mdx
 *   pnpm guide:build <slug> ...   only these
 *   pnpm guide:check              fail if a generated page is out of date with its YAML (CI)
 *
 * Edit the YAML, never the generated .mdx (it starts with a "generated" note). The PDF size and page
 * count written by `pnpm pdf` are kept across rebuilds.
 */
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse, stringify } from 'yaml';
import prettier from 'prettier';
import { guideDataSchema, renderBody, frontmatterOf } from './lib/guide-data.ts';
import { guideFields } from '../src/content/schema.ts';

const DATA_DIR = 'guides';
const OUT_DIR = 'src/content/guides';
const args = process.argv.slice(2);
const check = args.includes('--check');
const wanted = args.filter((a) => !a.startsWith('--'));

const sources = readdirSync(DATA_DIR)
  .filter((f) => f.endsWith('.yaml') && !f.startsWith('_'))
  .map((f) => f.replace(/\.yaml$/, ''))
  .filter((slug) => !wanted.length || wanted.includes(slug));
const missing = wanted.filter((s) => !sources.includes(s));
if (missing.length) {
  console.error(`No guides/${missing[0]}.yaml`);
  process.exit(1);
}

const existingFor = (slug: string) =>
  readdirSync(OUT_DIR).filter((f) => f.endsWith(`-${slug}.mdx`) && /^\d{4}-\d{2}-\d{2}-/.test(f));
const header = (slug: string) =>
  `{/* Generated from guides/${slug}.yaml by \`pnpm guide:build\`. Edit the YAML, not this file. */}`;

let problems = 0;
for (const slug of sources) {
  const raw = parse(readFileSync(join(DATA_DIR, `${slug}.yaml`), 'utf8'));
  const parsed = guideDataSchema.safeParse(raw);
  if (!parsed.success) {
    problems++;
    for (const i of parsed.error.issues)
      console.error(`✖ guides/${slug}.yaml: ${i.path.join('.') || '(root)'}: ${i.message}`);
    continue;
  }
  const d = parsed.data;

  // keep the PDF numbers that `pnpm pdf` recorded in the current page
  const current = existingFor(slug);
  let pdf: { sizeKB: number; pages?: number } | undefined;
  if (current[0]) {
    const fm = /^---\n([\s\S]*?)\n---/.exec(readFileSync(join(OUT_DIR, current[0]), 'utf8'));
    const p = fm ? (parse(fm[1])?.pdf as { sizeKB?: number; pages?: number } | undefined) : undefined;
    if (p?.sizeKB) pdf = { sizeKB: p.sizeKB, pages: p.pages };
  }

  const front = frontmatterOf(d, slug, pdf);
  const fmCheck = guideFields.safeParse(front);
  if (!fmCheck.success) {
    problems++;
    for (const i of fmCheck.error.issues) console.error(`✖ guides/${slug}.yaml: ${i.path.join('.')}: ${i.message}`);
    continue;
  }

  const yaml = stringify(front, { lineWidth: 0, defaultStringType: 'QUOTE_SINGLE', defaultKeyType: 'PLAIN' });
  const file = join(OUT_DIR, `${front.publishDate}-${slug}.mdx`);
  const text = await prettier.format(`---\n${yaml}---\n\n${header(slug)}\n\n${renderBody(d)}`, {
    ...(await prettier.resolveConfig(file)),
    filepath: file,
  });

  if (check) {
    const now = existsSync(file) ? readFileSync(file, 'utf8') : '';
    if (now !== text) {
      problems++;
      console.error(`✖ ${file} is out of date with guides/${slug}.yaml. Run: pnpm guide:build ${slug}`);
    }
    continue;
  }
  for (const old of current) if (join(OUT_DIR, old) !== file) unlinkSync(join(OUT_DIR, old)); // date changed
  writeFileSync(file, text);
  console.log(`✔ ${file}  (${d.steps.length} steps${d.draft ? ', draft' : ''})`);
}

if (problems) process.exit(1);
if (check) console.log(`✔ ${sources.length} generated guide page(s) match their data`);
