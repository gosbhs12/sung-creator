# Gamdo Guides 정적 사이트 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** lazyowen.com의 레이아웃·정보 구조·인터랙션을 Gamdo 컬러로 재현한 정적 가이드 사이트를 만들고, 하루 1개 가이드 + PDF 다운로드를 발행해 실제 배포까지 간다.

**Architecture:** Astro 정적 출력(`dist/` 하나). 가이드는 MDX Content Collection + Zod 스키마이고, PDF는 `public/pdfs/{slug}.pdf`로 함께 배포된다. 공개 여부(`publishDate` ≤ 오늘 KST, `draft` 아님)는 순수 함수 하나가 판단하고 목록·상세·RSS·sitemap이 모두 그 함수를 거친다. 예약 발행은 매일 cron 재빌드로 처리한다.

**Tech Stack:** Astro(최신 안정판) · TypeScript strict · MDX · Zod · Tailwind + CSS 변수 토큰 · pnpm · Playwright · ESLint/Prettier · GitHub Actions

**Spec:** `docs/spec/gamdo-guides-dev-prompt.md` (원본: `~/Downloads/gamdo-guides-dev-prompt.md`, Task 0에서 저장소로 복사)

---

## 시작 전에 확정할 결정 3가지

스펙과 현재 저장소가 어긋나는 지점이다. 아래 추천안으로 계획을 썼고, 다르게 정하면 해당 Phase만 바뀐다.

| # | 결정 | 추천 | 이유 | 다르게 정하면 |
|---|---|---|---|---|
| D1 | 프레임워크 | **Astro로 교체** (현재 Next.js 16 스캐폴드 삭제) | 스펙이 Astro·Content Collections·`astro check`·`<Image>`를 명시한다. 현재 저장소는 create-next-app 초기 커밋 1개뿐이라 버릴 코드가 없다. 가이드 사이트는 JS가 거의 필요 없어 Lighthouse 90+ 달성이 쉽다 | Next.js `output: 'export'`로도 가능. Phase 3·4의 파일 경로와 콘텐츠 로딩 방식이 바뀐다 |
| D2 | 배포 타깃 | **Cloudflare Pages** (GitHub Actions에서 직접 업로드) | 커스텀 도메인을 루트 경로로 붙이기 쉽고 PR 프리뷰 배포가 된다. 파일당 25MiB 제한은 PDF 상한 15MB 안쪽 | GitHub Pages. 프로젝트 페이지면 `/repo-name/` 하위 경로가 된다. 양쪽 워크플로를 모두 만들므로 Phase 7만 바뀐다 |
| D3 | Phase 게이트 | **스펙대로 Phase마다 멈춤** | 스펙 "하지 말 것" 1번 | 한 번에 끝까지 진행하길 원하면 게이트를 보고만 하고 통과 |

배포에 필요한데 지금 없는 것: GitHub 원격 저장소(현재 remote 없음), 도메인(`guides.gamdo.my` 같은 서브도메인인지), Cloudflare 계정 토큰. Phase 7 전까지만 있으면 된다.

---

## Global Constraints

- 빌드 결과는 순수 정적 `dist/` 하나. 어댑터·서버 함수·Edge 기능·SSR·DB 금지.
- `site`와 `base`는 환경변수 `PUBLIC_SITE_URL`, `PUBLIC_BASE_PATH`로 받는다. 모든 내부 링크·이미지·PDF 경로는 base 헬퍼를 거친다.
- 컴포넌트에 컬러 원시값 금지. 시맨틱 토큰 12개만 쓴다: `--color-bg, --color-surface, --color-surface-muted, --color-text, --color-text-muted, --color-text-subtle, --color-border, --color-accent, --color-accent-hover, --color-accent-contrast, --color-link, --color-focus-ring`.
- lazyowen.com의 텍스트 카피·로고·일러스트·사진·폰트 파일·가이드 내용을 복사하지 않는다. 플레이스홀더는 Gamdo 맥락의 자체 문구.
- 범위 밖(회원가입, 이메일 게이트, 뉴스레터 실연동, 결제, 로그인, CMS, 분석 도구)은 구현하지 않고 `docs/backlog.md`에 기록만.
- 모르는 것은 추측하지 않고 `docs/open-questions.md`에 적는다. Gamdo 팔레트가 부족하면 임의로 만들지 않고 멈춘다.
- WCAG AA: 본문 4.5:1, 큰 텍스트/UI 3:1.
- Lighthouse 모바일 Performance·Accessibility·SEO 모두 90 이상.
- PDF 파일당 용량 상한 기본 15MB(설정 가능). `summary` 160자 이내.
- 커밋은 Phase 단위, Conventional Commits. 패키지 매니저 pnpm, Node LTS를 `.nvmrc`로 고정.
- 배포·cron 워크플로는 타깃 확정(Phase 7) 전까지 `workflow_dispatch`만.

## Review Focus

스펙이 암시하지만 놓치기 쉬운 입력·조건. 각 항목의 테스트는 표시한 Task에 들어 있다.

1. **하위 경로 배포** — `PUBLIC_BASE_PATH=/repo-name/`으로 빌드해도 링크·이미지·PDF·RSS·sitemap·canonical이 전부 맞아야 한다. → Task 3.2, 6.1
2. **KST 날짜 경계** — CI는 UTC로 돈다. `publishDate: 2026-12-15` 가이드는 12/15 00:00 KST(= 12/14 15:00 UTC)부터 공개돼야 하고 UTC 기준으로 하루 밀리면 안 된다. → Task 4.1
3. **한글 제목** — `pnpm new:guide "한글 제목"`은 ASCII slug를 만들 수 없다. 조용히 빈 slug를 만들지 않고 `--slug`를 요구해야 한다. 다운로드 파일명에 한글·공백이 들어가도 깨지지 않아야 한다. → Task 5.1, 4.4
4. **공개 가이드 0개 / 1개** — 예약분만 있거나 첫날에도 홈·목록·RSS가 깨지지 않고 빈 상태를 보여줘야 한다. → Task 4.3
5. **PDF 불일치** — 파일 누락, slug와 파일명 불일치, 15MB 초과, frontmatter `sizeKB`와 실제 용량 차이는 빌드를 실패시켜야 한다. 미래 날짜·draft 가이드의 PDF는 URL을 알아도 받을 수 없어야 한다(`dist/`에서 제외). → Task 4.2

---

## 파일 구조 (D1 = Astro 기준)

```
/
├─ astro.config.ts            site/base를 env에서 읽음, MDX·sitemap·Tailwind 통합
├─ src/
│  ├─ content.config.ts       guides 컬렉션 Zod 스키마 (스펙의 src/content/config.ts는
│  │                          구버전 경로. 설치된 Astro 문서로 확인 후 맞는 쪽 사용)
│  ├─ content/guides/         YYYY-MM-DD-slug.mdx
│  ├─ lib/
│  │  ├─ paths.ts             withBase(), absoluteUrl()
│  │  ├─ publish.ts           isPublished(), todayKST()
│  │  ├─ guides.ts            getPublishedGuides(), guideSlug()
│  │  └─ pdf.ts               pdfDownloadName(), formatFileSize()
│  ├─ components/             audit 인벤토리에 따라 확정 (Phase 4)
│  ├─ layouts/BaseLayout.astro
│  ├─ pages/                  index, guides/index, guides/[slug], rss.xml.ts, 404
│  └─ styles/tokens.css       시맨틱 토큰 + 타이포·간격 스케일
├─ public/pdfs/  public/og/
├─ scripts/
│  ├─ new-guide.ts            스캐폴딩
│  ├─ validate-content.ts     PDF·커버·slug·날짜 검증
│  ├─ contrast-check.ts       WCAG 대비 검증
│  └─ lib/                    두 스크립트가 공유하는 순수 함수
├─ tests/
│  ├─ unit/                   node:test (lib, scripts)
│  └─ e2e/                    Playwright 스모크 + 비주얼 스냅샷
├─ docs/                      reference-audit, design-tokens, deploy, publishing, ...
└─ .github/workflows/         ci, deploy-gh-pages, deploy-cloudflare, scheduled-rebuild
```

---

## Phase 0. 준비

### Task 0: 스펙 반입과 결정 기록

**Files:** Create `docs/spec/gamdo-guides-dev-prompt.md`, `docs/open-questions.md`, `docs/backlog.md`

- [ ] 스펙 원본을 `docs/spec/`로 복사한다.
- [ ] `docs/open-questions.md`에 D1~D3과 "원격 저장소 / 도메인 / Cloudflare 토큰" 미정 항목을 적는다.
- [ ] `docs/backlog.md`에 스펙의 범위 밖 항목(이메일 게이트, 뉴스레터 연동, 결제, 로그인, CMS, 분석 도구, PDF 외부 스토리지)을 적는다.
- [ ] Commit: `docs: add spec, open questions, backlog`

---

## Phase 1. 레퍼런스 조사 (코드 작성 없음)

### Task 1.1: 크롤링과 캡처

**Files:** Create `scripts/audit/crawl.ts`, `docs/reference/*.png`, `docs/reference/computed/*.json`

- [ ] Playwright를 임시 devDependency로 설치한다.
- [ ] `crawl.ts`: 홈에서 시작해 같은 origin의 내부 링크를 모두 따라가며 URL 목록을 만든다(쿼리 제거, 최대 200개에서 중단하고 보고).
- [ ] 페이지 유형별 대표 URL을 1440px·390px에서 전체 페이지 캡처한다. 파일명 `{type}-{viewport}.png`.
- [ ] 같은 페이지에서 `getComputedStyle`로 값을 뽑아 JSON에 저장한다: 폰트 패밀리·웨이트·사이즈·line-height·letter-spacing, margin·padding·gap, max-width, grid 컬럼, radius·border·shadow, 이미지 비율, 컬러. 스타일시트의 `@media` 조건에서 브레이크포인트를 수집한다.
- [ ] hover·focus 상태는 `page.hover()` / `page.focus()` 후 같은 속성을 다시 수집한다. transition duration·easing, `prefers-color-scheme` 대응 유무도 기록한다.
- [ ] 다운로드 플로우: 다운로드 버튼을 실제로 눌러 직접 다운로드 / 이메일 게이트 / 외부 서비스 중 무엇인지 네트워크 요청으로 확인한다.
- 검증: 캡처 파일이 `페이지 유형 수 × 2`개, JSON에 빈 값 없음.

### Task 1.2: `docs/reference-audit.md` 작성

- [ ] 스펙 Phase 1의 7개 항목을 그대로 절 제목으로 쓴다: 사이트맵 표 / 스크린샷 / 디자인 토큰 / 컴포넌트 인벤토리(상태 포함) / 가이드 데이터 구조 / 다운로드 플로우 / 모션·인터랙션.
- [ ] 컬러는 값이 아니라 **역할**(배경·표면·텍스트 1·2·3·보더·액센트·링크·hover)로 분류한다.
- [ ] 폰트 라이선스를 확인하고, 유료면 무료 대체 후보 2개를 적는다.
- [ ] 구현 시 애매한 지점을 `docs/open-questions.md`에 추가한다.
- [ ] Commit: `docs: add lazyowen reference audit`

**게이트 1:** audit 요약 + 애매한 지점 목록을 보고하고 멈춘다. 이 audit가 Phase 4의 컴포넌트 목록, `category` enum, 브레이크포인트를 확정한다.

---

## Phase 2. Gamdo 컬러 시스템

### Task 2.1: 추출과 매핑

**Files:** Create `docs/design-tokens.md`, `docs/swatches.html`, `scripts/contrast-check.ts`, `tests/unit/contrast.test.ts`

**Interfaces — Produces:**
- `contrastRatio(fg: string, bg: string): number` (hex 입력, WCAG 2.x 상대 휘도 공식)
- `docs/design-tokens.md`의 토큰 표 → Task 3.1이 `tokens.css`로 옮긴다

- [ ] gamdo.my에서 CSS 변수, 주요 요소의 computed style, 로고·OG 이미지의 색을 추출한다.
- [ ] 테스트 먼저: `contrastRatio('#000000', '#ffffff') === 21`, `contrastRatio('#777777', '#ffffff')`가 4.47~4.49, 같은 색끼리는 1. 실패 확인 후 구현.
- [ ] 추출값을 12개 시맨틱 토큰에 배정하고, lazyowen 역할 ↔ 토큰 1:1 매핑 표를 쓴다.
- [ ] `contrast-check.ts`가 실제 사용 조합(text/bg, text-muted/bg, text-subtle/surface, accent-contrast/accent, link/bg, border/bg, focus-ring/bg)을 검사해 표로 출력한다. 미달 조합은 조정안(명도만 이동한 값)을 함께 낸다.
- [ ] `docs/swatches.html`: 토큰별 스와치와 대비 수치 한 장.
- [ ] Commit: `docs: add Gamdo design tokens and contrast report`

**중단 조건:** 12개 토큰을 채울 만큼 색이 안 나오면 임의로 만들지 않고 멈춰서 브랜드 컬러 값을 요청한다.

**게이트 2:** 토큰 표 + 대비 결과 + swatches를 보고하고 멈춘다.

---

## Phase 3. 프로젝트 셋업

### Task 3.1: Astro 골격으로 교체

**Files:** Delete `app/`, `next.config.ts`, `next-env.d.ts`, `eslint.config.mjs`(재작성), Next 의존성 · Create `astro.config.ts`, `src/styles/tokens.css`, `src/layouts/BaseLayout.astro`, `src/pages/index.astro`, `.nvmrc`, `.prettierrc`, `eslint.config.mjs`, `tsconfig.json`

- [ ] Next.js 스캐폴드 파일과 의존성을 제거한다. `AGENTS.md`의 Next.js 블록도 지운다(`next dev`를 더 돌리지 않으므로 다시 생기지 않는다).
- [ ] 설치된 Astro 버전의 공식 문서로 Content Collections 설정 파일 위치, Tailwind 통합 방식, `<Image>` API를 확인하고 그대로 따른다.
- [ ] `output: 'static'`, TypeScript strict, MDX·sitemap 통합.
- [ ] `tokens.css`에 Phase 2 토큰과 Phase 1의 타이포·간격·radius 스케일을 넣고 Tailwind theme에 연결한다. Tailwind가 레퍼런스 재현에 방해되면 순수 CSS로 가고 이유를 보고한다.
- [ ] package.json scripts: `dev`, `build`(= `validate` 후 `astro build`), `check`(= `astro check` + eslint + prettier --check), `validate`, `new:guide`, `test:unit`, `test:e2e`.
- 검증: `pnpm dev` 기동, `pnpm build`로 `dist/index.html` 생성, `pnpm check` 통과.

### Task 3.2: base 경로 헬퍼

**Files:** Create `src/lib/paths.ts`, `tests/unit/paths.test.ts`

**Interfaces — Produces:**
- `withBase(path: string, base?: string): string` — 사이트 내부 경로에 base를 붙인다
- `absoluteUrl(path: string, site?: string, base?: string): string` — canonical·OG·RSS용

- [ ] 테스트 먼저:
  - `withBase('/guides/', '/')` → `/guides/`
  - `withBase('/guides/', '/repo/')` → `/repo/guides/`
  - `withBase('guides/', '/repo')` → `/repo/guides/` (슬래시 유무와 무관)
  - `withBase('/pdfs/a.pdf', '/repo/')` → `/repo/pdfs/a.pdf`
  - `absoluteUrl('/guides/a/', 'https://x.dev', '/repo/')` → `https://x.dev/repo/guides/a/`
- [ ] 실패 확인 → 구현 → 통과 확인.
- [ ] ESLint 규칙으로 `.astro` 파일의 `href="/`·`src="/` 리터럴을 금지한다(헬퍼 우회 방지).

### Task 3.3: 워크플로와 배포 문서

**Files:** Create `.github/workflows/ci.yml`, `deploy-gh-pages.yml`, `deploy-cloudflare.yml`, `docs/deploy.md`

- [ ] `ci.yml`: push·PR에서 `pnpm check`, `pnpm test:unit`, `pnpm build`.
- [ ] 배포 워크플로 둘 다 `on: workflow_dispatch`만. GH Pages는 `PUBLIC_BASE_PATH`를 저장소 이름에서 계산, Cloudflare는 `/`.
- [ ] `docs/deploy.md`: 두 옵션의 설정 절차, 커스텀 도메인 연결, 비교표(커스텀 도메인 / 하위 경로 / 파일 용량 제한 / 프리뷰 배포 / 필요한 시크릿).
- [ ] Commit: `chore: replace scaffold with Astro static setup`

**게이트 3:** `dev`·`build`·`check` 통과 결과와 토큰이 적용된 기본 레이아웃을 보고하고 멈춘다.

---

## Phase 4. 페이지와 컴포넌트

### Task 4.1: 공개 판단 로직

**Files:** Create `src/lib/publish.ts`, `tests/unit/publish.test.ts`

**Interfaces — Produces:**
- `todayKST(now?: Date): string` — `YYYY-MM-DD`
- `isPublished(g: { publishDate: Date; draft: boolean }, now?: Date): boolean`

- [ ] 테스트 먼저 (`publishDate`는 frontmatter `2026-12-15` → UTC 자정 Date):
  - now `2026-12-14T14:59:59Z` → false (KST로 아직 12/14)
  - now `2026-12-14T15:00:00Z` → true (KST 12/15 00:00)
  - now `2026-12-16T00:00:00Z` → true
  - `draft: true`면 날짜와 무관하게 false
  - `todayKST(new Date('2026-12-14T15:00:00Z'))` → `'2026-12-15'`
- [ ] 실패 확인 → 구현 → 통과 확인. 시스템 타임존에 의존하지 않도록 UTC+9 고정 계산.

### Task 4.2: 스키마, 콘텐츠 검증, PDF 헬퍼

**Files:** Create `src/content.config.ts`, `src/lib/guides.ts`, `src/lib/pdf.ts`, `scripts/validate-content.ts`, `scripts/lib/validate.ts`, `tests/unit/validate.test.ts`, `tests/unit/pdf.test.ts`, 샘플 가이드 3개 + 샘플 PDF·커버

**Interfaces — Produces:**
- 스키마: 스펙 Phase 4 초안 그대로. `category` enum은 audit 결과로 확정하고 변경점을 보고한다. `summary`는 `max(160)`, `pdf.file`은 `/pdfs/{slug}.pdf` 형식.
- `guideSlug(id: string): string` — `2026-12-15-my-slug` → `my-slug`
- `getPublishedGuides(now?: Date): Promise<Guide[]>` — `isPublished` 통과분만, `publishDate` 내림차순
- `pdfDownloadName(title: string, slug: string): string` — 사람이 읽을 파일명. 파일시스템 금지 문자(`/ \ : * ? " < > |`) 제거, 공백은 `-`, 결과가 비면 slug 사용, 항상 `.pdf`로 끝남
- `formatFileSize(kb: number): string` — 1024KB 미만 `812 KB`, 이상 `2.4 MB`
- `validateGuides(guides, opts: { pdfDir: string; maxPdfMB: number }): { errors: string[]; warnings: string[] }`

- [ ] 테스트 먼저 (`validate.test.ts`, 임시 디렉터리 fixture):
  - PDF 파일 없음 → error
  - `pdf.file` 파일명 ≠ slug → error
  - PDF가 `maxPdfMB` 초과 → error (상한은 `MAX_PDF_MB` env, 기본 15)
  - frontmatter `sizeKB`가 실제 용량과 1KB 넘게 다름 → error
  - 중복 slug → error
  - 같은 `publishDate` 2건 → warning (error 아님)
  - 커버 이미지 없음 → error
  - 정상 입력 → errors·warnings 모두 빈 배열
- [ ] 테스트 먼저 (`pdf.test.ts`): `pdfDownloadName('온보딩 체크리스트', 'onboarding')` → `온보딩-체크리스트.pdf` · `pdfDownloadName('A/B: 테스트?', 'ab')` → `AB-테스트.pdf` · `pdfDownloadName('???', 'x')` → `x.pdf` · `formatFileSize(812)` → `812 KB` · `formatFileSize(2458)` → `2.4 MB`
- [ ] 구현. `validate-content.ts`는 error가 하나라도 있으면 exit 1.
- [ ] 미공개 가이드의 PDF가 `dist/pdfs/`에 남지 않도록 빌드 후 단계에서 제거한다. 테스트: 미래 날짜 fixture로 빌드 후 해당 PDF가 `dist/`에 없음.
- [ ] 샘플 가이드 3개(공개 2, 미래 날짜 1)를 Gamdo 맥락 자체 문구로 작성한다.

### Task 4.3: 레이아웃과 페이지

**Files:** `src/components/*`(audit 인벤토리 기준. 예상: Header, Footer, Hero, GuideCard, CategoryChip, GuideFilter, DownloadButton, NewsletterForm, Analytics), `src/pages/index.astro`, `guides/index.astro`, `guides/[slug].astro`, `404.astro`, audit에서 확인된 기타 페이지

- [ ] 간격·타이포·그리드·radius는 `docs/reference/computed/*.json` 값을 그대로 쓴다. 눈대중 금지.
- [ ] 브레이크포인트는 audit 값 그대로.
- [ ] 각 컴포넌트는 audit에 기록된 상태(hover, focus, active, empty)를 모두 구현한다.
- [ ] 빈 상태: 공개 가이드가 0개면 홈·목록에 빈 상태 문구를 보여주고 빌드가 실패하지 않는다. 테스트: 샘플을 모두 미래 날짜로 둔 fixture 빌드가 성공하고 목록에 빈 상태 요소가 있다.
- [ ] `NewsletterForm`은 레퍼런스에 있으면 모양만 만들고 제출은 비활성 + backlog 기록. `Analytics`는 빈 컴포넌트 자리만.
- [ ] 접근성: 랜드마크, 제목 계층, skip link, focus ring(`--color-focus-ring`), 이미지 alt, `prefers-reduced-motion`에서 모션 제거.
- [ ] 이미지는 Astro `<Image>`로.

### Task 4.4: PDF 다운로드 UI

**Files:** `src/components/DownloadButton.astro`

- [ ] `<a href={withBase(pdf.file)} download={pdfDownloadName(title, slug)}>` 직접 다운로드.
- [ ] 버튼 옆에 `formatFileSize(sizeKB)`와 페이지 수(있으면) 표시.
- [ ] 새 탭 미리보기 링크(`target="_blank" rel="noopener"`)를 함께 둔다. 레퍼런스와 다르면 보고.
- [ ] 목록 카드의 다운로드 버튼은 레퍼런스에 있을 때만.

### Task 4.5: SEO

**Files:** `src/components/Seo.astro`, `src/pages/rss.xml.ts`, `public/robots.txt`(또는 동적 생성)

- [ ] 페이지별 title·description·canonical·OG·Twitter 메타. 모든 절대 URL은 `absoluteUrl()`.
- [ ] 가이드별 OG 이미지는 cover 기반.
- [ ] `sitemap.xml`·RSS는 `getPublishedGuides()`만 포함. `robots.txt`의 sitemap 경로도 base 반영.
- [ ] 가이드 상세에 JSON-LD `Article`(headline, datePublished, dateModified, image, description).

### Task 4.6: 비주얼 비교와 유사도 점검

**Files:** `docs/visual-diff/*.png`, `docs/visual-diff/README.md`

- [ ] 같은 뷰포트(1440·390)에서 레퍼런스와 구현을 나란히 붙인 이미지를 만든다.
- [ ] 차이를 "의도된 차이(컬러, 카피, 에셋)"와 "의도하지 않은 차이"로 나눠 적고, 뒤쪽은 고치거나 사유를 남긴다.
- [ ] 체크리스트: 원본 카피 없음 / 원본 로고·이미지 없음 / 원본 폰트 파일 없음 / 원본 가이드 내용 없음. `dist/`를 원본 고유 문구로 grep해 0건임을 확인한다.
- [ ] 컬러 원시값 점검: `src/components`, `src/pages`, `src/layouts`에서 hex·rgb·hsl 리터럴 grep 0건.
- [ ] Commit: `feat: implement pages, guide schema, and PDF download`

**게이트 4:** 비주얼 비교 + 차이 목록 + 체크리스트 결과를 보고하고 멈춘다.

---

## Phase 5. 하루 1개 발행 워크플로

### Task 5.1: `new:guide` 스캐폴딩

**Files:** Create `scripts/new-guide.ts`, `scripts/lib/slug.ts`, `tests/unit/slug.test.ts`

**Interfaces — Produces:**
- `slugify(title: string): string` — 소문자 ASCII·숫자·`-`만. 만들 수 없으면 빈 문자열
- CLI: `pnpm new:guide "제목" [--slug my-slug] [--date YYYY-MM-DD]`

- [ ] 테스트 먼저: `slugify('Hello, World!')` → `hello-world` · `slugify('  A  B ')` → `a-b` · `slugify('온보딩 가이드')` → `''` · `slugify('2026 리포트 v2')` → `2026-v2`
- [ ] 동작: slug가 비면 "제목에 영문이 없습니다. `--slug`로 지정하세요"를 출력하고 exit 1(파일을 만들지 않는다). 같은 slug가 이미 있으면 exit 1. `--date` 기본값은 이미 예약된 마지막 `publishDate`의 다음 날(없으면 `todayKST()`).
- [ ] `src/content/guides/{date}-{slug}.mdx`를 frontmatter 템플릿과 함께 만들고, PDF를 넣을 경로(`public/pdfs/{slug}.pdf`)와 커버 경로를 출력한다.
- [ ] `pnpm validate`가 PDF 실제 용량을 읽어 `sizeKB`가 비어 있으면 채워 쓴다(`--fix`).

### Task 5.2: 예약 발행 cron과 운영 문서

**Files:** Create `.github/workflows/scheduled-rebuild.yml`, `docs/publishing.md`

- [ ] cron 워크플로: 매일 00:05 KST(= `5 15 * * *` UTC)에 배포 워크플로를 호출한다. 시각은 파일 상단 한 줄로 바꿀 수 있게 주석을 단다. Phase 7 전까지 `schedule`은 주석 처리하고 `workflow_dispatch`만.
- [ ] `docs/publishing.md`: 비개발자 기준 단계별 절차(스크린샷 없이). `new:guide` → PDF·커버 넣기 → 본문 작성 → `validate` → 커밋·푸시 → 공개 시점 확인. 자주 나는 오류 메시지와 해결법 포함.
- [ ] 리허설: 문서만 보고 가이드 1개를 추가해 5분 안에 끝나는지 재고 결과를 문서에 적는다.
- [ ] Commit: `feat: add guide scaffolding and scheduled publishing`

**게이트 5:** 발행 절차 리허설 결과를 보고하고 멈춘다.

---

## Phase 6. 검증과 마무리

### Task 6.1: Playwright 스모크

**Files:** Create `playwright.config.ts`, `tests/e2e/smoke.spec.ts`

- [ ] `dist/`를 정적 서버로 띄워 테스트한다. 프로젝트 2개: base `/`, base `/sub-path/`(해당 base로 다시 빌드).
- [ ] 모든 페이지 200(sitemap에서 URL 수집). 페이지 안 모든 내부 링크 200. 모든 PDF 링크가 `content-type: application/pdf`로 200. RSS·sitemap의 URL이 base를 포함. 없는 경로는 404 페이지.
- [ ] 미래 날짜 가이드의 상세 URL과 PDF URL은 404.

### Task 6.2: 비주얼 스냅샷, Lighthouse, README

**Files:** Create `tests/e2e/visual.spec.ts`, `docs/lighthouse.md`, `README.md`(재작성)

- [ ] 스냅샷: 홈·목록·상세 × 데스크톱(1440)·모바일(390) 6장. 날짜 등 변하는 영역은 고정 fixture로.
- [ ] Lighthouse 모바일을 홈·목록·상세에 돌려 결과를 `docs/lighthouse.md`에 기록한다. 90 미만 항목은 고친 뒤 다시 측정한다.
- [ ] `README.md`: 로컬 실행, 콘텐츠 추가, 배포 두 옵션, 폴더 구조.
- [ ] PDF 누적 추정: 샘플 평균 용량 × 365를 계산해 `docs/deploy.md`에 적고, 크면 R2 분리안을 backlog에 제안한다.
- [ ] `ci.yml`에 e2e 스모크를 추가한다.
- [ ] Commit: `test: add smoke and visual tests, lighthouse report, README`

**게이트 6:** 테스트·Lighthouse 결과를 보고하고 멈춘다.

---

## Phase 7. 배포 (스펙에 없는 단계. "배포까지 간다"는 요청을 위해 추가)

D2 확정과 아래 3가지가 필요하다: GitHub 원격 저장소, 도메인, (Cloudflare면) `CLOUDFLARE_API_TOKEN`·`CLOUDFLARE_ACCOUNT_ID`.

### Task 7: 실제 배포와 예약 발행 켜기

- [ ] 원격 저장소를 만들고 push한다(공개 여부는 사용자 결정).
- [ ] 선택한 타깃의 워크플로에 `push: branches: [main]` 트리거를 켜고, 저장소 변수에 `PUBLIC_SITE_URL`·`PUBLIC_BASE_PATH`를 넣는다. 선택하지 않은 쪽 워크플로는 수동 트리거 상태로 둔다.
- [ ] 첫 배포 후 Task 6.1 스모크를 실제 URL에 돌린다(`BASE_URL` env).
- [ ] 커스텀 도메인을 연결하고 HTTPS·canonical·sitemap의 도메인을 확인한다.
- [ ] `scheduled-rebuild.yml`의 `schedule`을 켠다. 다음 날 예약 가이드가 자동 공개됐는지 확인한다.
- [ ] 실제 URL에서 PDF 1개를 내려받아 파일명·용량을 확인한다.
- [ ] Commit: `ci: enable production deploy and scheduled rebuild`

---

## 스펙 대비 조정 사항

- `src/content/config.ts` → Astro 버전에 따라 `src/content.config.ts`일 수 있다. Task 3.1에서 설치된 문서로 확인한다.
- `src/lib/`, `tests/`, `scripts/lib/` 폴더를 추가했다(스펙 폴더 구조에 없음). 공개 판단·경로·검증 로직을 단위 테스트하기 위해서다.
- 단위 테스트 러너로 `node:test`를 추가했다. 스펙은 Playwright만 명시했지만 날짜 경계와 검증 규칙은 브라우저 없이 확인하는 편이 빠르다.
- Phase 0과 Phase 7을 추가했다.
- 미공개 가이드의 PDF를 `dist/`에서 제외한다. 스펙에는 없지만 예약 발행의 의미를 지키려면 필요하다.
