import { readFileSync, statSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { guideFields, ENTRY_ID_RE } from '../../src/content/schema.ts';

export type GuideEntry = {
  /** file name without extension, e.g. 2026-12-15-my-slug */
  id: string;
  /** path shown in messages */
  file: string;
  /** raw frontmatter object */
  data: Record<string, unknown>;
};

export type Fix = { file: string; sizeKB: number; pages?: number };

export type ValidationResult = { errors: string[]; warnings: string[]; fixes: Fix[] };

export async function pdfPageCount(path: string): Promise<number | undefined> {
  try {
    const doc = await PDFDocument.load(readFileSync(path), { ignoreEncryption: true, updateMetadata: false });
    return doc.getPageCount();
  } catch {
    return undefined;
  }
}

export async function validateGuides(
  entries: GuideEntry[],
  opts: { pdfDir: string; maxPdfMB: number },
): Promise<ValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fixes: Fix[] = [];
  const slugs = new Map<string, string>();
  const dates = new Map<string, string[]>();

  for (const e of entries) {
    const where = e.file;
    const m = ENTRY_ID_RE.exec(e.id);
    if (!m) {
      errors.push(`${where}: 파일 이름은 YYYY-MM-DD-slug.mdx 형식이어야 합니다 (slug는 영문 소문자·숫자·하이픈).`);
      continue;
    }
    const [, fileDate, slug] = m;

    const prev = slugs.get(slug);
    if (prev) errors.push(`${where}: slug "${slug}"가 ${prev}와 중복됩니다.`);
    else slugs.set(slug, where);

    const parsed = guideFields.safeParse(e.data);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(`${where}: ${issue.path.join('.') || '(frontmatter)'} — ${issue.message}`);
      }
      continue;
    }
    const g = parsed.data;

    const pubDate = g.publishDate.toISOString().slice(0, 10);
    if (pubDate !== fileDate) {
      warnings.push(
        `${where}: 파일 이름 날짜(${fileDate})와 publishDate(${pubDate})가 다릅니다. 공개는 publishDate 기준입니다.`,
      );
    }
    if (!g.draft) dates.set(pubDate, [...(dates.get(pubDate) ?? []), where]);

    const pdfName = basename(g.pdf.file, '.pdf');
    if (pdfName !== slug) {
      errors.push(
        `${where}: pdf.file(${g.pdf.file})의 이름이 slug "${slug}"와 다릅니다. /pdfs/${slug}.pdf 로 맞추세요.`,
      );
      continue;
    }

    // PDFs live in a private bucket, not in the repo. Check them only where they were rendered
    // (the author's machine has .pdfs/); CI has no folder and skips this part.
    if (!existsSync(opts.pdfDir)) continue;
    const pdfPath = join(opts.pdfDir, `${slug}.pdf`);
    if (!existsSync(pdfPath)) {
      warnings.push(`${where}: 로컬 PDF가 없습니다 → \`pnpm pdf ${slug} --upload\` 로 만들고 올리세요.`);
      continue;
    }
    const bytes = statSync(pdfPath).size;
    const mb = bytes / 1024 / 1024;
    if (mb > opts.maxPdfMB) {
      errors.push(`${where}: PDF가 ${mb.toFixed(1)}MB로 상한 ${opts.maxPdfMB}MB를 넘습니다.`);
    }
    const actualKB = Math.round(bytes / 1024);
    const pages = await pdfPageCount(pdfPath);
    if (pages === undefined)
      warnings.push(`${where}: PDF 페이지 수를 읽지 못했습니다(손상되었거나 암호화된 파일일 수 있음).`);
    const sizeOff = Math.abs(g.pdf.sizeKB - actualKB) > 1;
    const pagesOff = pages !== undefined && g.pdf.pages !== pages;
    if (sizeOff)
      errors.push(
        `${where}: pdf.sizeKB(${g.pdf.sizeKB})가 실제 용량(${actualKB})과 다릅니다. \`pnpm validate\`로 자동 기록하세요.`,
      );
    else if (pagesOff)
      warnings.push(
        `${where}: pdf.pages(${g.pdf.pages ?? '없음'})가 실제(${pages})와 다릅니다. \`pnpm validate\`로 자동 기록됩니다.`,
      );
    if (sizeOff || pagesOff) fixes.push({ file: e.file, sizeKB: actualKB, pages });
  }

  for (const [date, files] of dates) {
    if (files.length > 1)
      warnings.push(`같은 날(${date})에 공개되는 가이드가 ${files.length}개입니다: ${files.join(', ')}`);
  }

  return { errors, warnings, fixes };
}
