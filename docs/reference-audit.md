# Reference audit: lazyowen.com

조사일 2026-12-14. 도구: Playwright 1.58 (Chromium), `scripts/audit/*.js`.
모든 수치는 `getComputedStyle` 측정값이며 원본은 `docs/reference/computed/`에 있다.

> 저작권: 레퍼런스 캡처(`docs/reference/*.png`)와 원본 사이트맵은 lazyowen의 카피·이미지를 포함하므로 **git에서 제외**(`.gitignore`)하고 로컬에만 둔다. 저장소에는 측정값과 구조 분석만 남긴다.

## 1. 사이트맵

크롤러는 내부 링크 200개에서 멈췄다(가이드 상세가 100개 이상).

| URL | 유형 | 비고 | Gamdo 구현 |
|---|---|---|---|
| `/` | 홈 | 히어로, 지표 스트립, 이메일 사전등록, 가이드 6개 그리드 | ✅ |
| `/guides` | 목록 | 빨간 히어로, 검색, 필터 칩(도구/주제), 2열 카드 | ✅ |
| `/guides/{slug}` | 상세 | 목차 사이드바, 첫 섹션 공개, 나머지 이메일 게이트, PDF | ✅ |
| `/guide-pdf/{slug}.pdf` | PDF | 직접 다운로드(게이트 없음, `application/pdf`) | ✅ `/pdfs/{slug}.pdf` |
| `/privacy`, `/privacy/{날짜}` | 기타 | 개인정보 처리방침 + 개정 이력 | ✅ 현재본만 (이메일 수집에 필요) |
| `/contact` | 기타 | 문의 폼(Web3Forms) | ⏸ backlog |
| `/media-kit`, `/media-kit.pdf` | 기타 | 광고 미디어킷 | ✗ lazyowen 사업 고유 |
| `/challenge`, `/class`, `/refund` | 기타 | 유료 챌린지·강의·환불 정책 | ✗ lazyowen 사업 고유 |
| (없음) | 404 | | ✅ |

## 2. 스크린샷

`docs/reference/{home,guides,detail,contact,privacy}-{desktop,mobile}.png` (1440px / 390px, 로컬 전용).
Gamdo 톤 참고용 `gamdo-home-desktop.png`도 함께 있다.

## 3. 디자인 토큰 (측정값)

### 타이포그래피
| 역할 | family | size / line-height | weight | letter-spacing |
|---|---|---|---|---|
| body | Paperlogy(display) | 16.5 / 28.05 (1.7) | 400 | – |
| h1 (홈·목록 히어로) | Paperlogy | 62 / 71.92 (1.16) | 900 | -1.55 (-0.025em) |
| h2 / 상세 h1 | Paperlogy | 44 / 54.56 (1.24) | 900 | -0.88 (-0.02em) |
| 게이트 제목 | Paperlogy | 36 / 42.48 | 900 | -0.72 |
| prose h2, 홈 카드 제목 | Paperlogy | 30 / 37.2~39.6 | 900 | -0.6 |
| 목록 카드 제목 | Paperlogy | 23 / 29.9 (1.3) | 900 | -0.345 |
| brand | Paperlogy | 19 | 900 | -0.19 |
| hero sub | | 17.5 / 29.75 | 400 | |
| prose p | | 17 / 31.45 (1.85) | 400 | |
| 버튼(대) | | 15.5 | 900 | 0.31 (0.02em) |
| 카드 설명 | | 14.5~15 / 1.6~1.65 | 400 | |
| nav 링크 | | 14.5 / 24.65 | 400 | |
| 칩 | | 14 | 700 (활성 900) | |
| eyebrow / kicker | | 13 | 900 | 2.08~2.6 (0.16~0.2em), uppercase |
| meta, micro | | 12.5 / 21.25 | 400 | |
| 태그 pill | | 11.5 / 17.25 | 900 | |
| 손글씨 노트 | Nanum Pen | 22 / 37.4 | 400 | |

폰트 라이선스: **Paperlogy**(SIL OFL, 무료 상업 이용), **Nanum Pen Script**(SIL OFL). 둘 다 무료라 대체 폰트는 필요 없다. 단, lazyowen의 폰트 파일은 복사하지 않고 공식 배포처(Paperlogy: jsDelivr `@noonnu`/원 배포, Nanum Pen: Google Fonts)에서 받는다. Gamdo 본문 폰트는 Pretendard라서 본문은 **Pretendard**, 제목은 **Paperlogy 900**으로 간다(Phase 2 참고).

### 간격과 레이아웃
- 컨테이너: `max-width: 1080px`, 좌우 padding 20px → 콘텐츠 폭 1040px
- 섹션 padding: 92px 0 (홈 `section`, `flood`)
- nav 높이 65px(1px 하단 보더 포함), 하단 고정 바 59px (`body { padding: 65px 0 59px }`)
- 히어로: 2열 grid, 좌측 536px
- 홈 가이드 그리드: 2열, 셀 520×329, 셀 padding 48px, 1px 보더를 공유하는 테이블형
- 목록 카드: 2열 `512px 512px`, gap 16px, padding 26px 28px, radius 20px, 내부 grid `1fr 44px`(화살표)
- 상세: grid `268px 704px 268px`, gap 32px, max-width 1344px (좌측 목차, 가운데 본문, 우측 여백)
- 게이트 카드 padding 32px 30px 28px, 이메일 폼 행 높이 54px

### 모양
| 요소 | radius | border | shadow |
|---|---|---|---|
| 버튼 | 3px | – (line 버튼은 `inset 0 0 0 2px`) | – |
| 입력 | 3px | 2px solid ink | – |
| 칩·태그·검색 | 999px | 1px | – |
| 목록 카드 | 20px | 1px accent@14% | hover에서 lift |
| 게이트·대기자 카드 | 14px | 1px line | 대기자 카드 `0 24px 60px rgba(0,0,0,.18)` |
| 상세 "담긴 것" 박스 | 18px | 1px accent@16% | – |
| 링크 버튼 | 14px | 1px line | `0 1px 2px ink@4%` |
| kicker 스티커 | 3px | – | `4px 4px 0 accent-deep` (오프셋 그림자) |

### 브레이크포인트
`520, 640, 720, 840, 960, 1024, 1100, 1200px`. 주요 전환:
- **840px**: nav 링크 → 햄버거, 히어로·대기자 섹션 2열 → 1열, 상세 목차 사이드바 → 본문 상단 박스 안으로
- **720px**: 목록 카드 2열 → 1열
- **640px**: 지표 스트립 4열 → 1열(세로 리스트)
- **1100/1200px**: 상세 3열 grid(우측 여백 컬럼) 활성

### 원본 컬러와 역할
| 역할 | 변수 | 값 |
|---|---|---|
| 배경 | `--cream` | `#fffae7` |
| 표면(밴드, 강조 카드) | `--band` | `#f6eed2` |
| 표면(흰 카드, 입력) | `--card` | `#fff` |
| 텍스트 1 | `--ink` | `#2f2d2d` |
| 텍스트 2 | `--sub` | `#2f2d2d` @ 72% |
| 보더 | `--line` | `#2f2d2d` @ 16% |
| 액센트 | `--red` | `#d02e2e` |
| 액센트 hover/deep | `--red-deep` | `#b32323` |
| 액센트 위 텍스트 | `--cream` | `#fffae7` |
| 다크 밴드(푸터, 고정 바) | `--footer` | `#21110e` |
| 보조(하이라이트) | `--honey` | `#e0a951` |

## 4. 컴포넌트 인벤토리

| 컴포넌트 | 구성 | 상태 |
|---|---|---|
| Header(nav) | 브랜드, 링크 3개(활성: 하단 빨간 밑줄), 아이콘 링크, CTA 버튼 | 반투명 배경(93%), sticky. hover 색 전환 0.16s. ≤840 햄버거 + 시트(`nav-sheet-in`) |
| Button | red(채움), line(2px inset 테두리), cream(빨간 배경 위) | hover: lift(transform) + 배경 deep, 0.15s. focus-visible 링 |
| Eyebrow / Kicker | 대문자 레터스페이싱 라벨 / 기울어진 스티커 + 오프셋 그림자 | – |
| Hero(홈) | 좌측 문구 + CTA 3개 + 소셜 pill, 우측 영상 카드 마퀴 | 마퀴는 `reelscroll` 무한 스크롤, reduced-motion에서 정지 |
| Stat strip | 4칸 숫자(빨간 단위) + 라벨 | – |
| Waitlist(flood) | 빨간 배경 2열: 좌측 문구, 우측 크림 카드 폼(이메일 + 동의 체크박스 3개) | 오류 메시지 `role=status`, 제출 중 `aria-disabled` |
| Home guide grid | 2열 테이블형 셀: 제목, 설명, "가이드 보기 →" | hover: 배경/색 전환 0.18s |
| Library bar | pill 검색, 그룹별 필터 칩(도구/주제, 개수 표시), 결과 수 | 칩 활성=빨강 채움. 결과 0 → 빈 상태 |
| Guide row(목록 카드) | 태그(도구=테두리, 주제=빨간 틴트), 제목, 설명 3줄 말줄임, meta, 원형 화살표 | 배경이 band/white 교차. hover: lift + 보더 진하게 0.16s |
| Promo band(상세 상단) | 빨간 띠: kicker, 제목, CTA | – |
| TOC | 번호 + 라벨 + 자물쇠 아이콘, 힌트 | 활성 섹션 하이라이트, 잠김 표시 |
| Inside box | "이 자료에 담긴 것" 요약 | – |
| Link button | 아이콘 + 제목/URL + ↗ (외부 링크) | hover lift |
| Email gate | 앞 섹션 페이드아웃 + 카드: eyebrow, 제목, 이유, 이메일+버튼, 사회적 증거, 고지 | `guide-gate-nudge` 애니메이션, 해제 후 숨김 |
| PDF 다운로드 | "PDF" 소형 링크 + "PDF 내려받기" 버튼 | `download="{브랜드}_{제목}.pdf"` |
| Footer | 진한 배경: 이메일, 링크, 사업자 정보 dl, 저작권 | – |
| Sticky bar | 하단 고정 59px 다크 바: 아이콘 + CTA | – |

## 5. 가이드 데이터 구조 (노출 필드)

- 목록 카드: 도구 태그(1), 주제 태그(1), 제목, 요약(3줄), 읽는 시간, STEP 수(선택)
- 상세: 제목, 태그(도구·주제 여러 개), 읽는 시간, 섹션 수, 공개일, "이 자료에 담긴 것" 요약, 섹션별 h2(목차), 외부 링크 버튼, PDF
- 썸네일 이미지는 **목록·홈 어디에도 없다**(텍스트 카드). OG 이미지도 메타에 없다.
- 필터 축 2개: **도구**(Claude Code, ChatGPT…), **주제**(자동화, 프롬프트…). 개수 표시.

→ 스펙 스키마 변경점: `category` 단일 enum 대신 `tools: enum[]` + `topics: enum[]`. `cover`는 선택(OG용)으로 낮추고 없으면 사이트 기본 OG를 쓴다. `readingMinutes`는 본문 길이로 자동 계산.

## 6. 다운로드와 이메일 플로우

1. 상세 진입: 첫 섹션만 보이고, 이후는 서버에서 HTML에 넣지 않는다. 마지막 문단은 페이드아웃 처리된다.
2. 게이트 폼: `POST /api/subscribe` (`email`, `form=guide`, `slug`), 허니팟 `lz_extra`, Cloudflare Turnstile.
3. 성공 시 쿠키 `lz_guides_unlocked=1`(또는 localStorage)이 남고 `/guides-unlock.json`에서 전 섹션을 가져온다. 이후 **사이트 전체 가이드가 열린 상태**로 유지된다.
4. PDF: `/guide-pdf/{slug}.pdf` 정적 파일. URL 자체는 게이트가 없다.
5. 홈 사전등록 폼은 필수 동의(개인정보 수집·이용) + 필수 동의(광고성 정보 수신) + 전체 동의 체크박스를 둔다. 상세 게이트는 체크박스 없이 고지 문구만 둔다.

**Gamdo 구현(사용자 요청 2026-12-14: "이메일 입력 후 저장 필요")**
- 정적 호스팅이라 서버 API가 없다 → **Cloudflare Worker**(Turnstile 서버 검증 + D1 저장 + rerify 웹훅)로 보낸다(`PUBLIC_SUBSCRIBE_ENDPOINT`). 레퍼런스도 Turnstile + 허니팟을 쓴다. 설정은 `docs/email-capture.md`.
- 게이트는 클라이언트 측: 잠긴 섹션은 HTML에 있되 해제 전엔 숨긴다. 소스를 보면 내용이 보인다는 한계는 문서에 명시한다.
- 해제 상태는 localStorage에 저장해 사이트 전체에 적용한다.
- PDF 버튼은 해제 후 노출한다(URL 자체는 공개).
- 동의: 개인정보 수집·이용(필수) 체크박스 + 광고성 정보 수신(선택) 체크박스. 동의 여부와 동의 문구 버전을 함께 저장한다.

## 7. 모션과 인터랙션

- 기본 duration: 0.14~0.18s(색·보더), 버튼 0.15s(transform, shadow, bg)
- 등장: `.rv` → `.rv.in`, `opacity`·`transform` 0.55s `cubic-bezier(0.16, 1, 0.3, 1)` (스크롤 진입)
- keyframes: `nav-sheet-in`, `lib-panel-in`, `figzoom-in`, `guide-gate-nudge`, `reelscroll`
- `prefers-reduced-motion: reduce` 대응 있음, `forced-colors`, `scripting: none` 대응 있음
- 다크 모드 없음(`theme-color: #fffae7` 고정)
- 하이라이트 밑줄 `.u`: 글자 아래 반투명 액센트 띠(`--u-band-h: .28em`)
