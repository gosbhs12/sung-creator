/**
 * Runs after `astro build`. Public/ is copied verbatim, so PDFs of guides that are
 * not yet public (future publishDate or draft) would be downloadable by URL.
 * Remove them from dist/ so scheduled guides stay private until their day.
 */
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { readGuideEntries } from './lib/frontmatter.ts';
import { guideFields } from '../src/content/schema.ts';
import { isPublished, buildNow, todayKST } from '../src/lib/publish.ts';
import { guideSlug } from '../src/lib/text.ts';

const now = buildNow();
const outDir = process.env.OUT_DIR || 'dist';
const removed: string[] = [];
for (const e of readGuideEntries()) {
  const parsed = guideFields.safeParse(e.data);
  if (!parsed.success) continue;
  if (isPublished(parsed.data, now)) continue;
  const pdf = join(outDir, 'pdfs', `${guideSlug(e.id)}.pdf`);
  if (existsSync(pdf)) {
    rmSync(pdf);
    removed.push(pdf);
  }
}
console.log(
  `postbuild: KST ${todayKST(now)} 기준 미공개 PDF ${removed.length}개 제외${removed.length ? `: ${removed.join(', ')}` : ''}`,
);
