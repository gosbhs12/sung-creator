/**
 * pnpm validate          검증 + PDF 용량·페이지 수 자동 기록
 * pnpm validate --check  검증만 (빌드·CI용, 파일을 고치지 않음)
 * MAX_PDF_MB=20 pnpm validate   PDF 용량 상한 변경 (기본 15MB)
 */
import { existsSync, readdirSync } from 'node:fs';
import { readGuideEntries, writePdfMeta, PDF_DIR } from './lib/frontmatter.ts';
import { validateGuides } from './lib/validate.ts';
import { guideSlug } from '../src/lib/text.ts';

const checkOnly = process.argv.includes('--check') || process.env.CI === 'true';
const maxPdfMB = Number(process.env.MAX_PDF_MB ?? 15);

let entries = readGuideEntries();
let result = await validateGuides(entries, { pdfDir: PDF_DIR, maxPdfMB });

if (!checkOnly && result.fixes.length) {
  for (const f of result.fixes) {
    writePdfMeta(f.file, f.sizeKB, f.pages);
    console.log(`✎ ${f.file}: pdf.sizeKB=${f.sizeKB}${f.pages ? `, pdf.pages=${f.pages}` : ''} 기록`);
  }
  entries = readGuideEntries();
  result = await validateGuides(entries, { pdfDir: PDF_DIR, maxPdfMB });
}

const used = new Set(entries.map((e) => guideSlug(e.id)));
for (const f of existsSync(PDF_DIR) ? readdirSync(PDF_DIR).filter((f) => f.endsWith('.pdf')) : []) {
  if (!used.has(f.replace(/\.pdf$/, ''))) result.warnings.push(`${PDF_DIR}/${f}: 연결된 가이드가 없습니다.`);
}

for (const w of result.warnings) console.warn(`⚠ ${w}`);
for (const e of result.errors) console.error(`✖ ${e}`);

if (result.errors.length) {
  console.error(`\n가이드 ${entries.length}개 중 오류 ${result.errors.length}건. 위 메시지를 고친 뒤 다시 실행하세요.`);
  process.exit(1);
}
console.log(
  `✔ 가이드 ${entries.length}개 검증 통과${result.warnings.length ? ` (경고 ${result.warnings.length}건)` : ''}`,
);
