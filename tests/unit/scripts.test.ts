import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { slugify } from '../../scripts/lib/slug.ts';
import { validateGuides, type GuideEntry } from '../../scripts/lib/validate.ts';

// ---- slugify ----
test('slugify ASCII titles', () => {
  assert.equal(slugify('Hello, World!'), 'hello-world');
  assert.equal(slugify('  A  B '), 'a-b');
  assert.equal(slugify('2026 리포트 v2'), '2026-v2');
});
test('slugify returns empty string for titles with no ASCII letters/digits', () => {
  assert.equal(slugify('온보딩 가이드'), '');
});

// ---- validateGuides ----
let dir: string;
let pdfDir: string;
let pdfKB: number;

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'gg-validate-'));
  pdfDir = join(dir, 'pdfs');
  mkdirSync(pdfDir);
  const doc = await PDFDocument.create();
  doc.addPage();
  doc.addPage();
  const bytes = await doc.save();
  for (const s of ['alpha', 'beta', 'big']) writeFileSync(join(pdfDir, `${s}.pdf`), bytes);
  pdfKB = Math.round(bytes.length / 1024);
  // 'big' gets padded past a tiny limit in its own test via maxPdfMB
});
after(() => rmSync(dir, { recursive: true, force: true }));

const entry = (id: string, over: Record<string, unknown> = {}): GuideEntry => {
  const slug = id.replace(/^\d{4}-\d{2}-\d{2}-/, '');
  return {
    id,
    file: `${id}.mdx`,
    data: {
      title: '제목',
      summary: '요약',
      publishDate: id.slice(0, 10),
      tools: ['instagram'],
      topics: ['card-news'],
      pdf: { file: `/pdfs/${slug}.pdf`, sizeKB: pdfKB, pages: 2 },
      ...over,
    },
  };
};
const run = (entries: GuideEntry[], maxPdfMB = 15) => validateGuides(entries, { pdfDir, maxPdfMB });

test('valid input has no errors or warnings', async () => {
  const r = await run([entry('2026-12-15-alpha'), entry('2026-12-16-beta')]);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.warnings, []);
});
test('missing local PDF is a warning (PDFs live in the private bucket)', async () => {
  const r = await run([entry('2026-12-15-gamma')]);
  assert.deepEqual(r.errors, []);
  assert.ok(
    r.warnings.some((w) => w.includes('pnpm pdf gamma --upload')),
    r.warnings.join('\n'),
  );
});
test('no local PDF folder (CI): PDF checks are skipped', async () => {
  const r = await validateGuides([entry('2026-12-15-gamma')], { pdfDir: join(pdfDir, 'nope'), maxPdfMB: 15 });
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.warnings, []);
});
test('pdf.file name must match slug', async () => {
  const r = await run([entry('2026-12-15-alpha', { pdf: { file: '/pdfs/beta.pdf', sizeKB: pdfKB } })]);
  assert.ok(
    r.errors.some((e) => e.includes('slug')),
    r.errors.join('\n'),
  );
});
test('PDF over the size limit is an error', async () => {
  const r = await run([entry('2026-12-15-big')], 0.0001);
  assert.ok(
    r.errors.some((e) => e.includes('MB')),
    r.errors.join('\n'),
  );
});
test('sizeKB mismatch is an error and reported as fixable', async () => {
  const r = await run([entry('2026-12-15-alpha', { pdf: { file: '/pdfs/alpha.pdf', sizeKB: pdfKB + 50 } })]);
  assert.ok(
    r.errors.some((e) => e.includes('sizeKB')),
    r.errors.join('\n'),
  );
  assert.equal(r.fixes[0]?.sizeKB, pdfKB);
  assert.equal(r.fixes[0]?.pages, 2);
});
test('duplicate slug is an error', async () => {
  const r = await run([entry('2026-12-15-alpha'), entry('2026-12-16-alpha')]);
  assert.ok(
    r.errors.some((e) => e.includes('중복')),
    r.errors.join('\n'),
  );
});
test('two guides on the same date is a warning only', async () => {
  const r = await run([entry('2026-12-15-alpha'), entry('2026-12-15-beta')]);
  assert.deepEqual(r.errors, []);
  assert.ok(
    r.warnings.some((w) => w.includes('같은 날')),
    r.warnings.join('\n'),
  );
});
test('schema violations are errors (summary over 160 chars, unknown topic)', async () => {
  const r = await run([entry('2026-12-15-alpha', { summary: '가'.repeat(161), topics: ['nope'] })]);
  assert.ok(
    r.errors.some((e) => e.includes('summary')),
    r.errors.join('\n'),
  );
  assert.ok(
    r.errors.some((e) => e.includes('topics')),
    r.errors.join('\n'),
  );
});
test('file name must be YYYY-MM-DD-slug', async () => {
  const r = await run([entry('alpha')]);
  assert.ok(
    r.errors.some((e) => e.includes('YYYY-MM-DD')),
    r.errors.join('\n'),
  );
});
test('file date differing from publishDate is a warning', async () => {
  const r = await run([entry('2026-12-15-alpha', { publishDate: '2026-12-20' })]);
  assert.deepEqual(r.errors, []);
  assert.ok(
    r.warnings.some((w) => w.includes('publishDate')),
    r.warnings.join('\n'),
  );
});
