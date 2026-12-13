/**
 * pnpm new:guide "제목" [--slug my-slug] [--date YYYY-MM-DD]
 *
 * 새 가이드 파일을 만들고, PDF를 어디에 넣을지 알려 준다.
 * 제목이 한글뿐이면 영문 slug를 만들 수 없으므로 --slug를 꼭 지정해야 한다.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { slugify } from './lib/slug.ts';
import { readGuideEntries, GUIDES_DIR, PDF_DIR } from './lib/frontmatter.ts';
import { SLUG_RE } from '../src/content/schema.ts';
import { todayKST } from '../src/lib/publish.ts';
import { guideSlug } from '../src/lib/text.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { slug: { type: 'string' }, date: { type: 'string' } },
});

const fail = (msg: string): never => {
  console.error(`✖ ${msg}`);
  process.exit(1);
};

const title = positionals.join(' ').trim();
if (!title) fail('제목을 넣어 주세요. 예) pnpm new:guide "릴스 첫 3초 만드는 법" --slug reels-first-3s');

const slug = values.slug ?? slugify(title);
if (!slug)
  fail(
    `제목에 영문이 없어 주소(slug)를 만들 수 없습니다. --slug 로 지정하세요.\n  예) pnpm new:guide "${title}" --slug card-news-basics`,
  );
if (!SLUG_RE.test(slug)) fail(`slug "${slug}"는 영문 소문자·숫자·하이픈만 쓸 수 있습니다.`);

const entries = readGuideEntries();
const taken = entries.find((e) => guideSlug(e.id) === slug);
if (taken) fail(`slug "${slug}"는 이미 ${taken.file}에서 쓰고 있습니다.`);

const nextDay = (ymd: string) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const today = todayKST();
const lastScheduled = entries
  .map((e) => e.id.slice(0, 10))
  .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
  .sort()
  .at(-1);
const date = values.date ?? (lastScheduled && lastScheduled >= today ? nextDay(lastScheduled) : today);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))
  fail(`--date "${date}"는 YYYY-MM-DD 형식이어야 합니다.`);

const file = join(GUIDES_DIR, `${date}-${slug}.mdx`);
if (existsSync(file)) fail(`${file}이 이미 있습니다.`);

const yamlString = (s: string) => JSON.stringify(s);
writeFileSync(
  file,
  `---
title: ${yamlString(title)}
summary: "카드와 검색 결과에 보이는 한두 문장 요약 (160자 이내)"
inside: "이 가이드로 할 수 있는 것 — 상세 페이지 맨 위 박스에 들어갈 한 문장"
publishDate: ${date}
tools: [gamdo]          # gamdo, instagram, tiktok, chatgpt, claude, canva
topics: [card-news]     # card-news, short-form, scheduling, planning, copywriting, growth
freeSections: 1         # 이메일 없이 볼 수 있는 앞쪽 섹션 수
pdf:
  file: /pdfs/${slug}.pdf
  sizeKB: 0             # pnpm validate 가 자동으로 채웁니다
draft: false
---

## Quick Start

이메일 없이 누구나 보는 첫 섹션입니다. 5분 안에 따라 할 수 있는 핵심만 쓰세요. \`## 제목\` 하나가 목차의 한 칸이 됩니다.

## 두 번째 단계

두 번째 섹션부터는 이메일을 입력해야 열립니다.
`,
);

console.log(`✔ 만들었습니다: ${file}

다음 순서:
  1. PDF 넣기:      ${PDF_DIR}/${slug}.pdf
  2. 본문 쓰기:     ${file}
  3. 검증하기:      pnpm validate
  4. 미리 보기:     pnpm dev  →  http://localhost:4321/guides/${slug}/
  5. 올리기:        git add -A && git commit -m "content: ${slug}" && git push

공개일: ${date} 00:00 (한국 시간)`);
