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
  assert.equal(withBase('https://example.com', '/repo/'), 'https://example.com');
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

test('INCLUDE_DRAFTS=1 (test builds only) treats drafts like published guides', () => {
  const prev = process.env.INCLUDE_DRAFTS;
  process.env.INCLUDE_DRAFTS = '1';
  try {
    assert.equal(isPublished(guide('2020-01-01', true), d('2026-12-16T00:00:00Z')), true);
    assert.equal(isPublished(guide('2027-01-01', true), d('2026-12-16T00:00:00Z')), false); // dates still apply
  } finally {
    if (prev === undefined) delete process.env.INCLUDE_DRAFTS;
    else process.env.INCLUDE_DRAFTS = prev;
  }
});

// ---- pdf ----
test('pdfDownloadName strips filesystem-unsafe characters and keeps it readable', () => {
  assert.equal(pdfDownloadName('Onboarding checklist', 'onboarding'), 'Sung_Onboarding-checklist.pdf');
  assert.equal(pdfDownloadName('A/B: Test?', 'ab'), 'Sung_AB-Test.pdf');
  assert.equal(pdfDownloadName('???', 'x'), 'Sung_x.pdf');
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
test('readingMinutes: ~220 English words per minute, min 1', () => {
  assert.equal(readingMinutes(''), 1);
  assert.equal(readingMinutes('word '.repeat(660)), 3);
  assert.equal(readingMinutes('word '.repeat(100)), 1);
});

/* ---------- subscriber-only PDF links ---------- */
import { pdfState, pdfUrl } from '../../src/lib/pdf.ts';

test('pdfState: no Worker → unavailable; Worker without pass → needs-email; with pass → ready', () => {
  assert.equal(pdfState('', 'pass'), 'unavailable');
  assert.equal(pdfState('https://w.example/', null), 'needs-email');
  assert.equal(pdfState('https://w.example/', 'pass'), 'ready');
});

test('pdfUrl builds the Worker download link with or without a trailing slash', () => {
  assert.equal(
    pdfUrl('https://w.example/', 'find-skills', 'a.b.c', true),
    'https://w.example/pdf/find-skills?t=a.b.c&dl=1',
  );
  assert.equal(pdfUrl('https://w.example', 'find-skills', 'a.b.c', false), 'https://w.example/pdf/find-skills?t=a.b.c');
});
