/**
 * pnpm new:guide "제목" [--slug my-slug] [--date YYYY-MM-DD]
 *
 * 새 가이드 데이터(guides/<slug>.yaml, 초안)를 템플릿에서 만들고 페이지를 생성한다.
 * 제목이 한글뿐이면 영문 slug를 만들 수 없으므로 --slug를 꼭 지정해야 한다.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { slugify } from './lib/slug.ts';
import { readGuideEntries, PDF_DIR } from './lib/frontmatter.ts';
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

const dataFile = join('guides', `${slug}.yaml`);
if (existsSync(dataFile)) fail(`${dataFile}이 이미 있습니다.`);

// guides are data: copy the template, fill in title / date, then build the page from it
const yamlString = (v: string) => `'${v.replace(/'/g, "''")}'`;
const template = readFileSync(join('guides', '_template.yaml'), 'utf8')
  .replace(/^title: .*$/m, `title: ${yamlString(title)}`)
  .replace(/^publishDate: .*$/m, `publishDate: '${date}'`);
writeFileSync(dataFile, template);
execSync(`pnpm exec tsx scripts/guide-build.ts ${slug}`, { stdio: 'inherit' });

console.log(`✔ 만들었습니다: ${dataFile} (draft)

다음 순서:
  1. 내용 채우기:   ${dataFile}  (형식: guides/README.md)
  2. 페이지 만들기: pnpm guide:build ${slug}
  3. 미리 보기:     draft: false 로 바꾸고 pnpm dev  →  http://localhost:4321/guides/${slug}/
  4. PDF 만들기:    pnpm pdf ${slug} --upload  (${PDF_DIR}/ 에 저장 + 비공개 저장소(Workers KV)에 업로드)
  5. 올리기:        git add -A && git commit -m "content: ${slug}" && git push

공개일: ${date} 00:00 (한국 시간)`);
