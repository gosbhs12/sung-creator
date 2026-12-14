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
summary: "One or two sentences shown on cards and in search results (max 160 characters)"
lead: "Opening box. First sentence = the reader's problem (shown bold). The rest = what this guide gives them."
inside: "What the reader will be able to do, in one sentence for the summary box"
publishDate: ${date}
tools: [instagram]      # instagram, tiktok, youtube, chatgpt, claude, canva
topics: [card-news]     # card-news, short-form, scheduling, planning, copywriting, growth
freeSections: 1         # 이메일 없이 볼 수 있는 앞쪽 섹션 수 (Quick Start = 1)
starter:                # ⚡ 시작 프롬프트 (없으면 이 블록을 지운다)
  title: "what the prompt gets you, in a few words"
  intro: "One line on where to paste it."
  tool: chatgpt         # chatgpt, claude, prompt
  prompt: |
    Role: ...
    Input: <the part the reader replaces>
    Task: ...
links:                  # Quick Start 아래 링크 카드 (최대 4개, 없으면 지운다)
  - title: "Official site"
    url: "https://example.com"
pdf:
  file: /pdfs/${slug}.pdf
  sizeKB: 0             # pnpm validate 가 자동으로 채웁니다
draft: false
---

## Quick Start

Everyone can read this section without an email. Keep it to what someone can do in five minutes.

\`\`\`chatgpt
A short prompt the reader can paste right away. <placeholders> get highlighted.
\`\`\`

## STEP 1. First step title: 3 min

From here on, readers need to enter their email. Write each step as "STEP n. Title: N min".

## STEP 2. Second step title: 5 min

...

## Extra section (cheat sheet, library, resources)
`,
);

console.log(`✔ 만들었습니다: ${file}

다음 순서:
  1. PDF 만들기:    본문을 다 쓴 뒤 pnpm pdf ${slug} --upload  (${PDF_DIR}/ 에 저장 + 비공개 저장소(Workers KV)에 업로드)
  2. 본문 쓰기:     ${file}
  3. 검증하기:      pnpm validate
  4. 미리 보기:     pnpm dev  →  http://localhost:4321/guides/${slug}/
  5. 올리기:        git add -A && git commit -m "content: ${slug}" && git push

공개일: ${date} 00:00 (한국 시간)`);
