import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withBase, absoluteUrl } from '../../src/lib/paths.ts';
import { todayKST, isPublished } from '../../src/lib/publish.ts';
import { pdfDownloadName, formatFileSize } from '../../src/lib/pdf.ts';
import { guideSlug, readingMinutes } from '../../src/lib/text.ts';

// ---- paths ----
test('withBase with root base', () => {
  assert.equal(withBase('/guides/', '/'), '/guides/');
  assert.equal(withBase('/', '/'), '/');
});
test('withBase with sub-path base, slash-insensitive', () => {
  assert.equal(withBase('/guides/', '/repo/'), '/repo/guides/');
  assert.equal(withBase('guides/', '/repo'), '/repo/guides/');
  assert.equal(withBase('/pdfs/a.pdf', '/repo/'), '/repo/pdfs/a.pdf');
  assert.equal(withBase('/', '/repo/'), '/repo/');
});
test('withBase keeps hash and leaves absolute URLs alone', () => {
  assert.equal(withBase('/#subscribe', '/repo/'), '/repo/#subscribe');
  assert.equal(withBase('https://gamdo.my', '/repo/'), 'https://gamdo.my');
  assert.equal(withBase('mailto:a@b.c', '/repo/'), 'mailto:a@b.c');
});
test('absoluteUrl joins site + base + path', () => {
  assert.equal(absoluteUrl('/guides/a/', 'https://x.dev', '/repo/'), 'https://x.dev/repo/guides/a/');
  assert.equal(absoluteUrl('/', 'https://x.dev/', '/'), 'https://x.dev/');
});

// ---- publish (KST) ----
const d = (s: string) => new Date(s);
const guide = (date: string, draft = false) => ({ publishDate: d(`${date}T00:00:00Z`), draft });
test('todayKST rolls over at 15:00 UTC', () => {
  assert.equal(todayKST(d('2026-12-14T14:59:59Z')), '2026-12-14');
  assert.equal(todayKST(d('2026-12-14T15:00:00Z')), '2026-12-15');
});
test('isPublished follows the KST calendar day', () => {
  assert.equal(isPublished(guide('2026-12-15'), d('2026-12-14T14:59:59Z')), false);
  assert.equal(isPublished(guide('2026-12-15'), d('2026-12-14T15:00:00Z')), true);
  assert.equal(isPublished(guide('2026-12-15'), d('2026-12-16T00:00:00Z')), true);
});
test('drafts are never published', () => {
  assert.equal(isPublished(guide('2020-01-01', true), d('2026-12-16T00:00:00Z')), false);
});

// ---- pdf ----
test('pdfDownloadName keeps Korean, strips filesystem-unsafe characters', () => {
  assert.equal(pdfDownloadName('온보딩 체크리스트', 'onboarding'), '감도가이드_온보딩-체크리스트.pdf');
  assert.equal(pdfDownloadName('A/B: 테스트?', 'ab'), '감도가이드_AB-테스트.pdf');
  assert.equal(pdfDownloadName('???', 'x'), '감도가이드_x.pdf');
});
test('formatFileSize', () => {
  assert.equal(formatFileSize(812), '812 KB');
  assert.equal(formatFileSize(2458), '2.4 MB');
  assert.equal(formatFileSize(1024), '1.0 MB');
});

// ---- text ----
test('guideSlug strips the date prefix and extension', () => {
  assert.equal(guideSlug('2026-12-15-my-slug'), 'my-slug');
  assert.equal(guideSlug('2026-12-15-my-slug.mdx'), 'my-slug');
  assert.equal(guideSlug('no-date'), 'no-date');
});
test('readingMinutes: ~500 Korean chars per minute, min 1', () => {
  assert.equal(readingMinutes(''), 1);
  assert.equal(readingMinutes('가'.repeat(1500)), 3);
});
