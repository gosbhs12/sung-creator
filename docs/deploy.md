# 배포

**현재 운영**: GitHub Pages — https://gosbhs12.github.io/sung-creator/ (저장소 `gosbhs12/sung-creator`)
빌드 결과는 순수 정적 `dist/` 하나다. 어댑터·서버 함수 없음. 이메일 저장만 별도 Cloudflare Worker(`docs/email-capture.md`).

## 환경 변수

| 변수 | 용도 | GitHub Pages에서 |
|---|---|---|
| `PUBLIC_SITE_URL` | canonical·OG·RSS 절대 URL의 origin | 워크플로가 `configure-pages` 출력으로 자동 설정 |
| `PUBLIC_BASE_PATH` | 하위 경로(`/sung-creator/`) | 자동 설정 (저장소 이름을 바꾸거나 커스텀 도메인을 붙여도 따라감) |
| `PUBLIC_SUBSCRIBE_ENDPOINT` | 이메일 Worker URL | 저장소 **Variables**에 입력 |
| `PUBLIC_TURNSTILE_SITE_KEY` | Turnstile 사이트 키(공개값) | 저장소 **Variables**에 입력 |
| `PUBLISH_NOW` | 공개 판단 기준 시각 덮어쓰기(테스트용) | 쓰지 않음 |
| `MAX_PDF_MB` | PDF 용량 상한(기본 15) | 필요 시 |

모든 내부 링크·이미지·PDF는 `src/lib/paths.ts`의 `withBase()`를 거치고, ESLint가 `href="/..."` 직접 쓰기를 막는다. e2e는 루트(`/`)와 하위 경로(`/sung-creator/`) 두 빌드에서 같은 테스트를 돌린다.

## A. GitHub Pages (선택됨)

`.github/workflows/deploy-gh-pages.yml`

- 트리거: `main` push, **매일 00:05 KST**(`cron: '5 15 * * *'`, 예약 가이드 공개), 수동 실행
- 저장소 설정(완료): Settings → Pages → Source = **GitHub Actions**
- `github-pages` 환경의 배포 허용 브랜치: `main`, `feat/gamdo-guides`(머지 전 미리 배포용. 머지 후 워크플로의 브랜치 목록에서 지우고 환경 설정에서도 삭제)
- **주의**: `schedule`은 기본 브랜치(main)의 워크플로만 실행한다. 매일 자동 공개는 이 브랜치가 main에 머지된 뒤부터 동작한다.

### 커스텀 도메인 연결

1. DNS: 서브도메인이면 `CNAME guides.example.com → gosbhs12.github.io`
2. Settings → Pages → Custom domain 입력 → "Enforce HTTPS" 체크
3. 워크플로는 `configure-pages`가 도메인·경로를 알려 주므로 수정할 필요 없음(`PUBLIC_BASE_PATH`가 `/`가 된다)
4. Worker `ALLOWED_ORIGINS`, Turnstile 위젯 hostname에 새 도메인 추가

### 저장소 이름 변경

Settings → General → Repository name. 주소가 `https://gosbhs12.github.io/<새이름>/`으로 바뀌고 빌드는 자동으로 따라간다. Worker/Turnstile 쪽 origin은 바뀌지 않는다(`gosbhs12.github.io` 그대로).

## B. Cloudflare Pages (대안, 수동)

`.github/workflows/deploy-cloudflare.yml` — `workflow_dispatch`만.

1. Cloudflare 대시보드 → Workers & Pages → Create → Pages → "Direct Upload"로 프로젝트 `sung-creator` 생성
2. 저장소 Secrets: `CLOUDFLARE_API_TOKEN`(Pages 편집 권한), `CLOUDFLARE_ACCOUNT_ID` / Variables: `CLOUDFLARE_SITE_URL`
3. Actions → "Deploy to Cloudflare Pages (manual)" 실행
4. 매일 자동 공개를 하려면 이 워크플로에 `schedule`을 추가

## 비교

| 기준 | GitHub Pages | Cloudflare Pages |
|---|---|---|
| 비용 | 무료(공개 저장소) | 무료 |
| 커스텀 도메인 | 가능, 루트·서브도메인 모두 | 가능 |
| 하위 경로 | 프로젝트 페이지는 `/저장소명/` (base 처리 완료) | 항상 루트 |
| 파일 용량 | 사이트 전체 **1GB** 권장 한도, 파일당 100MB(git) | 파일당 25MiB, 파일 20,000개 |
| 대역폭 | 월 100GB 소프트 한도 | 사실상 무제한 |
| PR 미리보기 | 없음 | 브랜치·PR마다 미리보기 URL |
| 이메일 Worker와 같은 계정 | 아님 | 같은 Cloudflare 계정에서 관리 |
| 필요한 비밀값 | 없음 | API 토큰, 계정 ID |

## PDF 누적 용량 (리스크)

- 샘플 PDF 평균 **186KB**(텍스트 위주 2쪽). 실제 디자인 PDF는 이미지가 들어가 1~5MB가 흔하다.
- 하루 1개 기준 1년 누적: 200KB → 약 **70MB**, 2MB → 약 **730MB**, 5MB → 약 **1.8GB**.
- GitHub Pages 사이트 1GB 한도와 git 저장소 비대화(클론·CI 시간 증가)를 생각하면, **평균 1MB를 넘기 시작하면 PDF를 Cloudflare R2로 분리**하는 게 맞다. R2는 저장 10GB/월 무료, 송신 비용 없음.
  - 그때는 `pdf.file`을 R2 공개 URL로 바꾸고 `validate`의 존재 검사를 HTTP HEAD로 바꾸면 된다(`docs/backlog.md`).
- **2026-12-14부터 PDF는 비공개 Workers KV(`PDFS`)에 있다**(구독자 전용, 무료·카드 불필요, `docs/email-capture.md`). 사이트와 저장소에는 PDF가 없어서 위 용량 문제도 함께 사라졌다. `MAX_PDF_MB`(기본 15)는 로컬 `.pdfs/` 검사에 그대로 쓰인다.
