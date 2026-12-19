# Sung (개인 브랜딩 사이트)

> 사이트는 **영어**입니다. 운영 도구 메시지와 `docs/`는 한국어.

Sung의 개인 브랜딩 사이트(레퍼런스: lazyowen.com 구조). 홈(자기소개·SNS·지표), 매일 한 편 무료 가이드(+PDF), 연락처.
가이드는 첫 섹션(Quick Start)만 공개되고 나머지와 PDF는 이메일을 남기면 열린다.
이름·핸들·이메일·SNS·지표는 `src/site.config.ts`의 `PROFILE` 한 곳에서 채운다(비어 있으면 화면에서 숨김).

- 사이트: https://gosbhs12.github.io/sung-creator/
- 스택: Astro 7 (정적 출력) · TypeScript strict · MDX + Zod · CSS 토큰 · Playwright
- 이메일: Cloudflare Turnstile + Worker + D1, 메일 발송은 rerify (`docs/email-capture.md`)
- 디자인 시스템 v2: [`DESIGN.md`](DESIGN.md) (토큰·라이트/다크·규칙), 라이브 견본 `/styleguide/`, 에이전트 규칙 [`CLAUDE.md`](CLAUDE.md)

## 로컬 실행

Node 24(`.nvmrc`), pnpm 11.

```bash
pnpm install
pnpm dev          # http://localhost:4321
pnpm build        # validate → astro build → 미공개 PDF 제거 → dist/
pnpm preview
```

| 명령                                   | 하는 일                                                  |
| -------------------------------------- | -------------------------------------------------------- |
| `pnpm new:guide "제목" --slug my-slug` | 새 가이드 파일 만들기                                    |
| `pnpm validate`                        | 가이드·PDF 검사, PDF 용량·쪽수 자동 기록                 |
| `pnpm check`                           | 타입(astro check) · ESLint · Prettier · 디자인 규칙 검사 |
| `pnpm contrast`                        | WCAG 대비 검사, 라이트·다크 (`--write`로 리포트 생성)    |
| `pnpm test:unit`                       | 단위 테스트(공개일 KST, base 경로, 검증, 게이트, Worker) |
| `pnpm test:e2e`                        | 루트·하위 경로 두 빌드 스모크 + 게이트 + 모바일          |
| `VISUAL=1 pnpm test:e2e`               | 비주얼 스냅샷 포함(로컬 전용)                            |

## 콘텐츠 추가

`docs/publishing.md` 참고. 요약:

```bash
pnpm new:guide "릴스 커버 이미지 고르는 법" --slug reels-cover-image
# 본문 쓰기 → PDF 만들고 비공개 저장소(Workers KV)에 올리기
pnpm pdf reels-cover-image --upload
pnpm validate
git add -A && git commit -m "content: reels-cover-image" && git push
```

`publishDate`가 미래면 그날 00:05(KST)에 자동 공개된다(배포 워크플로의 매일 cron).

## 배포

`docs/deploy.md` 참고.

- **GitHub Pages(운영)**: `.github/workflows/deploy-gh-pages.yml` — main push, 매일 00:05 KST, 수동
- **Cloudflare Pages(대안)**: `.github/workflows/deploy-cloudflare.yml` — 수동
- **이메일 Worker**: `workers/subscribe/` — `.github/workflows/deploy-worker.yml` 또는 `npx wrangler@4 deploy`

저장소 Variables: `PUBLIC_SUBSCRIBE_ENDPOINT`, `PUBLIC_TURNSTILE_SITE_KEY`.

## 폴더 구조

```
src/
  content/guides/        YYYY-MM-DD-slug.mdx (가이드)
  content/schema.ts      frontmatter Zod 스키마 (도구·주제 목록)
  content.config.ts      Astro 컬렉션
  components/            Header, Footer, GuideRow, EmailForm, DownloadButton, …
  layouts/BaseLayout.astro
  pages/                 index, guides/index, guides/[slug], privacy, 404, rss.xml, robots.txt
  lib/                   paths(base), publish(KST), guides, pdf, subscribe-core, rehype-guide-sections
  scripts/subscribe.ts   폼 제출 + Turnstile (브라우저)
  styles/tokens.css      컬러·타이포·간격 토큰 (원시 색값은 여기만)
(PDF)                    저장소에 없음: .pdfs/에 렌더 → 비공개 Workers KV (pnpm pdf <slug> --upload)
public/og/default.png
scripts/                 new-guide, validate-content, postbuild, contrast-check, check-raw-colors, e2e-serve, …
workers/subscribe/       Cloudflare Worker (Turnstile 검증, D1 저장, rerify 웹훅, 구독자 전용 PDF /pdf/<slug>) + schema.sql
tests/unit/  tests/e2e/
docs/                    reference-audit, design-tokens, email-capture, deploy, publishing, lighthouse, visual-diff, …
```

## 문서

| 문서                                                                     | 내용                                          |
| ------------------------------------------------------------------------ | --------------------------------------------- |
| `docs/reference-audit.md`                                                | 레퍼런스 조사(측정값)                         |
| `docs/design-tokens.md`, `docs/contrast-report.md`, `docs/swatches.html` | Gamdo 컬러 매핑과 대비 검증                   |
| `docs/email-capture.md`                                                  | 이메일 게이트 구조, API 규격, Cloudflare 설정 |
| `docs/deploy.md`                                                         | 배포 옵션 비교, 커스텀 도메인, PDF 누적 용량  |
| `docs/publishing.md`                                                     | 매일 발행 절차(비개발자용)                    |
| `docs/lighthouse.md`, `docs/visual-diff/`                                | 품질 측정, 레퍼런스 비교                      |
| `docs/open-questions.md`, `docs/backlog.md`                              | 미정 사항, 범위 밖 항목                       |
