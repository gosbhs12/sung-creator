# 개발 프롬프트: Gamdo Guides 정적 사이트 (lazyowen.com 레퍼런스)

## 0. 역할과 전제

너는 이 프로젝트의 시니어 프론트엔드 엔지니어다. 빈 폴더에서 시작한다. 아무것도 세팅되어 있지 않다.

목표: https://lazyowen.com 의 레이아웃, 정보 구조, 인터랙션 감각을 거의 그대로 재현하되, 컬러 시스템은 Gamdo(https://gamdo.my) 것으로 바꾼 **정적 사이트**를 만든다. 핵심 기능은 `/guides` 처럼 하루에 하나씩 자료(가이드)를 올리고, 각 가이드에 **PDF 다운로드**를 붙이는 것이다.

작업 원칙:
- 단계(Phase)별로 진행하고, 각 Phase 끝에서 결과를 요약 보고한 뒤 멈춘다. 내가 확인하면 다음 Phase로 간다.
- 추측으로 채우지 말고, 모르는 것은 `docs/open-questions.md` 에 적고 질문한다.
- 요청 범위 밖 기능(회원가입, 이메일 게이트, 결제, CMS 등)은 만들지 말고 `docs/backlog.md` 에 적기만 한다.
- 커밋은 Phase 단위로, Conventional Commits 형식으로.

---

## Phase 1. 레퍼런스 조사 (코드 작성 전)

lazyowen.com 을 네가 직접 전부 돌아본다. 홈, `/guides`, 개별 가이드 상세, 그 외 내비게이션과 푸터에서 닿는 모든 내부 페이지를 포함한다.

산출물: `docs/reference-audit.md`

1. **사이트맵**: 모든 내부 URL과 페이지 유형(홈 / 목록 / 상세 / 기타) 표.
2. **스크린샷**: 페이지 유형별 데스크톱(1440px)과 모바일(390px) 캡처를 `docs/reference/` 에 저장. 가능하면 Playwright로.
3. **디자인 토큰 추출**: 실제 CSS(computed style)에서 뽑는다. 눈대중 금지.
   - 폰트 패밀리, 웨이트, 사이즈 스케일, line-height, letter-spacing
   - 간격(spacing) 스케일, 컨테이너 max-width, 그리드 컬럼과 gutter
   - border-radius, border, shadow, 이미지 비율
   - 브레이크포인트
   - 원본 컬러 값 (Phase 2에서 Gamdo 컬러로 매핑하기 위한 역할 분류용: 배경 / 표면 / 텍스트 1·2·3 / 보더 / 액센트 / 링크 / hover 등)
4. **컴포넌트 인벤토리**: 헤더, 내비, 히어로, 가이드 카드, 태그/카테고리 칩, 필터, 다운로드 버튼, 뉴스레터 폼, 푸터 등. 각각 상태(hover, focus, active, empty)까지.
5. **가이드 데이터 구조 역추적**: 목록 카드와 상세 페이지에 어떤 필드가 노출되는지(제목, 요약, 날짜, 카테고리, 태그, 썸네일, 페이지 수, 다운로드 방식 등).
6. **다운로드 플로우**: PDF가 바로 다운로드되는지, 이메일 입력 게이트가 있는지, 외부 서비스(Gumroad 등)로 넘어가는지 기록. 게이트가 있어도 **MVP에서는 직접 다운로드로 구현**하고 게이트는 backlog로.
7. **모션/인터랙션**: 스크롤 애니메이션, 트랜지션 duration/easing, 다크모드 유무.

**저작권 가드레일**: 레이아웃, 구조, 간격, 타이포 스케일, 인터랙션 패턴은 재현해도 된다. lazyowen의 텍스트 카피, 로고, 일러스트, 사진, 폰트 파일(라이선스 확인 전), 가이드 내용은 **복사하지 않는다**. 플레이스홀더는 Gamdo 맥락의 자체 문구로 쓴다. 유료 폰트로 확인되면 대체 무료 폰트 후보를 제시한다.

Phase 1 끝: audit 요약 + 구현 시 애매한 지점 목록을 보고하고 멈춘다.

---

## Phase 2. Gamdo 컬러 시스템 매핑

1. https://gamdo.my 에서 실제 사용 중인 컬러를 추출한다(CSS 변수, computed style, 로고/OG 이미지).
2. 추출한 값을 시맨틱 토큰으로 정리한다. 원시값을 컴포넌트에 직접 쓰지 않는다.
   ```
   --color-bg, --color-surface, --color-surface-muted,
   --color-text, --color-text-muted, --color-text-subtle,
   --color-border, --color-accent, --color-accent-hover, --color-accent-contrast,
   --color-link, --color-focus-ring
   ```
3. lazyowen의 컬러 "역할"을 위 토큰에 1:1 매핑한 표를 `docs/design-tokens.md` 에 작성.
4. WCAG AA 대비(본문 4.5:1, 큰 텍스트/UI 3:1)를 스크립트로 검증하고, 실패하는 조합은 조정안을 제시한다.
5. gamdo.my 에서 충분한 팔레트가 안 나오면 멈추고 나에게 브랜드 컬러 값을 요청한다. 임의로 만들지 않는다.

Phase 2 끝: 토큰 표 + 대비 검증 결과 + 컬러 스와치 HTML 한 장(`docs/swatches.html`)을 보고하고 멈춘다.

---

## Phase 3. 프로젝트 셋업

### 스택 (특별한 이유 없으면 이대로)
- **Astro** (정적 출력, `output: 'static'`), TypeScript strict
- 콘텐츠: Astro **Content Collections** + MDX, frontmatter는 **Zod 스키마**로 검증
- 스타일: CSS 변수 기반 토큰 + Tailwind (토큰을 Tailwind theme에 연결). Tailwind가 레퍼런스 재현에 방해되면 순수 CSS로 가도 되지만 이유를 보고할 것
- 패키지 매니저: pnpm, Node LTS, `.nvmrc` 고정
- 품질: ESLint, Prettier, `astro check`
- 테스트: Playwright (스모크 + 비주얼 스냅샷)

### 폴더 구조
```
/
├─ src/
│  ├─ content/
│  │  ├─ config.ts            # Zod 스키마
│  │  └─ guides/
│  │     └─ 2026-12-15-slug.mdx
│  ├─ components/
│  ├─ layouts/
│  ├─ pages/
│  │  ├─ index.astro
│  │  ├─ guides/index.astro
│  │  ├─ guides/[slug].astro
│  │  ├─ rss.xml.ts
│  │  └─ 404.astro
│  └─ styles/tokens.css
├─ public/
│  ├─ pdfs/                   # {slug}.pdf
│  └─ og/
├─ scripts/
│  ├─ new-guide.ts            # 새 가이드 스캐폴딩
│  └─ validate-content.ts     # PDF 존재/용량/스키마 검증
├─ docs/
└─ .github/workflows/
```

### 배포 타깃 미정 대응
배포는 **GitHub Pages 또는 Cloudflare Pages** 중 나중에 정한다. 그래서:
- 빌드 결과는 순수 정적 `dist/` 하나로 끝나야 한다. 어댑터, 서버 함수, Edge 기능 사용 금지.
- `site` 와 `base` 를 환경변수(`PUBLIC_SITE_URL`, `PUBLIC_BASE_PATH`)로 받는다. GitHub Pages 프로젝트 페이지(`/repo-name/` 하위 경로)에서도 링크, 이미지, PDF 경로가 깨지지 않아야 한다. 모든 내부 링크는 base 헬퍼를 통해 만든다.
- 워크플로 두 개를 미리 만들어 두되 **둘 다 비활성(수동 트리거만)** 상태로 둔다: `deploy-gh-pages.yml`, `deploy-cloudflare.yml`.
- `docs/deploy.md` 에 두 옵션의 설정 절차, 커스텀 도메인 연결, 장단점을 정리한다.

Phase 3 끝: `pnpm dev`, `pnpm build`, `pnpm check` 가 통과하는 빈 골격 + 토큰 적용된 기본 레이아웃을 보고하고 멈춘다.

---

## Phase 4. 페이지와 컴포넌트 구현

Phase 1 audit 기준으로 홈, 가이드 목록, 가이드 상세, 404, (audit에서 확인된) 기타 페이지를 구현한다.

### 가이드 콘텐츠 스키마 (초안, audit 결과에 맞춰 조정하고 변경점 보고)
```ts
{
  title: string,
  slug: string,                 // 파일명에서 자동 도출 가능
  summary: string,              // 카드/메타 설명, 160자 이내
  publishDate: Date,            // 공개일. 미래 날짜면 빌드에서 제외
  updatedDate?: Date,
  category: enum([...]),        // audit 결과로 확정
  tags: string[],
  cover: image(),               // 카드/OG용
  pdf: {
    file: string,               // /pdfs/{slug}.pdf
    sizeKB: number,             // 스크립트가 자동 기록
    pages?: number
  },
  draft: boolean = false
}
```

### PDF 다운로드 요구사항
- 상세 페이지와 목록 카드(레퍼런스에 있다면)에 다운로드 버튼.
- `<a href download="{의미있는-파일명}.pdf">` 로 직접 다운로드. 파일 용량과 페이지 수를 버튼 근처에 표시.
- 새 탭 미리보기 링크도 함께 제공(레퍼런스와 다르면 보고).
- 빌드 시 `validate-content.ts` 가 검사: frontmatter의 PDF 파일 존재, 파일당 용량 상한(기본 15MB, 설정 가능), slug와 파일명 일치. 실패하면 빌드 실패.

### 공통 요구사항
- 반응형: audit의 브레이크포인트 그대로.
- 접근성: 키보드 내비, focus ring, 시맨틱 마크업, 이미지 alt, `prefers-reduced-motion` 대응.
- SEO: 페이지별 title/description, canonical, OG/Twitter 메타, 가이드별 OG 이미지(cover 기반), `sitemap.xml`, `robots.txt`, RSS, 가이드 상세에 JSON-LD(`Article`).
- 성능: Lighthouse 모바일 Performance, Accessibility, SEO 모두 90 이상. 이미지는 Astro `<Image>` 로 최적화.
- 분석 도구는 넣지 않는다. 자리만 컴포넌트로 비워 두고 backlog에 기록.

Phase 4 끝: 레퍼런스 대비 비주얼 비교(같은 뷰포트 스크린샷 나란히)를 `docs/visual-diff/` 에 남기고, 차이 목록과 의도된 차이(컬러, 카피)를 구분해 보고한다.

---

## Phase 5. 하루 1개 발행 워크플로

운영자는 비개발자도 될 수 있다. 하루에 가이드 1개 + PDF 1개를 올리는 과정이 5분 안에 끝나야 한다.

1. `pnpm new:guide "제목"` 실행 시:
   - `src/content/guides/YYYY-MM-DD-slug.mdx` 를 frontmatter 템플릿과 함께 생성
   - PDF 넣을 경로와 커버 이미지 경로를 안내 출력
2. `pnpm validate` 로 콘텐츠 검증(스키마, PDF, 커버, 중복 slug, 같은 날짜 중복 경고).
3. **예약 발행**: `publishDate` 가 미래인 가이드는 빌드에서 제외. 여러 개를 미리 써 두고, 매일 정해진 시각(KST 기준, 설정 가능)에 GitHub Actions cron이 재빌드/재배포하면 자동으로 하나씩 공개되게 한다. 이 cron 워크플로도 배포 타깃 확정 전까지 비활성.
4. `docs/publishing.md` 에 운영 절차를 스크린샷 없이 텍스트로 단계별 정리.

---

## Phase 6. 검증과 마무리

- Playwright 스모크: 모든 페이지 200, 내부 링크 깨짐 없음, 모든 PDF 링크가 실제 파일로 응답, `base` 경로를 준 빌드에서도 동일하게 통과.
- 비주얼 스냅샷 테스트(홈, 목록, 상세 × 데스크톱/모바일).
- Lighthouse 결과를 `docs/lighthouse.md` 에 기록.
- `README.md`: 로컬 실행, 콘텐츠 추가, 배포 두 옵션, 폴더 구조.

---

## 리스크와 판단 포인트 (진행 중 나에게 보고할 것)

- **PDF 누적과 저장소 크기**: 하루 1개면 1년에 365개다. PDF를 git에 계속 넣으면 저장소가 무거워지고, 호스팅별 파일 용량 제한(Cloudflare Pages는 파일당 약 25MiB, GitHub는 파일당 100MB 및 저장소 권장 용량 제한)이 걸린다. 평균 PDF 용량을 보고, 1년 누적 추정치가 크면 PDF만 외부 스토리지(Cloudflare R2 등)로 분리하는 안을 backlog에 제안한다. MVP는 `public/pdfs/` 유지.
- **배포 타깃 결정 기준**: 커스텀 도메인, 하위 경로 여부, PDF 용량, 프리뷰 배포 필요성 관점에서 GitHub Pages와 Cloudflare Pages 비교를 `docs/deploy.md` 에 정리해 내가 결정할 수 있게 한다.
- **레퍼런스와의 유사도**: 구조 재현은 하되 원본 카피, 에셋, 브랜드 요소가 섞여 들어가지 않았는지 Phase 4 끝에 체크리스트로 확인한다.

## 하지 말 것

- Phase 확인 없이 다음 단계로 넘어가기
- SSR, 서버리스 함수, DB 도입
- 이메일 게이트, 뉴스레터 실제 연동, 결제, 로그인, CMS (모두 backlog)
- lazyowen.com 의 텍스트, 이미지, 로고, 가이드 내용 복사
- 컴포넌트에 컬러 원시값 하드코딩
