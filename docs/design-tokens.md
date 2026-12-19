# Design tokens

> **Superseded.** The current design guide (where the look lives and how to change it): [`DESIGN.md`](../DESIGN.md). This page records the v1 mapping from the reference site and the brand palette extraction, which v2 still builds on.

소스: `src/styles/tokens.css`. 컴포넌트는 `var(--color-*)`만 쓰고 원시 색값을 쓰지 않는다(ESLint/grep 검사, `docs/visual-diff/README.md` 체크리스트).

## 추출 출처

gamdo.my `:root` CSS 변수(2026-12-14 computed). 원본은 `docs/reference/computed/gamdo-globals.json`.
`--primary-50…700`, `--surface-0…300`, `--text-100…900`, `--border-default/strong`가 모두 정의돼 있어 팔레트가 충분했다.

## lazyowen 역할 → Gamdo 토큰

| lazyowen 역할 | lazyowen 값 | 토큰 | Gamdo 원본 변수 | 값 |
|---|---|---|---|---|
| 배경 | `--cream #fffae7` | `--color-bg` | `--surface-50` | `#faf5ea` |
| 흰 카드·입력 | `--card #fff` | `--color-surface` | `--surface-0` | `#fffdf8` |
| 밴드·강조 카드 | `--band #f6eed2` | `--color-surface-muted` | `--surface-100` | `#f2ebdc` |
| 텍스트 1 | `--ink #2f2d2d` | `--color-text` | `--text-900` | `#2e1c10` |
| 텍스트 2 | `--sub` (ink 72%) | `--color-text-muted` | `--text-600` | `#6e6357` |
| 텍스트 3 (meta) | ink 72%, 12.5px | `--color-text-subtle` | `--text-500` | `#74695c` |
| 보더 | `--line` (ink 16%) | `--color-border` | `--border-default` | `#e7ddc8` |
| 액센트 | `--red #d02e2e` | `--color-accent` | `--primary-600` | `#b40023` |
| 액센트 hover | `--red-deep #b32323` | `--color-accent-hover` | `--primary-700` | `#97001c` |
| 액센트 위 텍스트 | cream | `--color-accent-contrast` | `--surface-0` | `#fffdf8` |
| 링크 | red | `--color-link` | `--primary-600` | `#b40023` |
| 포커스 링 | – | `--color-focus-ring` | `--primary-500` | `#bc2340` |

### 확장 토큰 (12개로 표현 안 되는 역할)

| 역할 | 토큰 | Gamdo 원본 | 값 |
|---|---|---|---|
| 3:1이 필요한 UI 경계(체크박스, 검색창) | `--color-border-strong` | `--text-400` | `#7a6f61` |
| 주제 태그 배경 | `--color-accent-tint` | `--primary-50` | `#fbedef` |
| 다크 밴드(푸터, 하단 고정 바) ← `--footer #21110e` | `--color-inverse` | `--text-900` | `#2e1c10` |
| 다크 밴드 텍스트 | `--color-inverse-text` | `--surface-0` | `#fffdf8` |
| 다크 밴드 고지 | `--color-inverse-muted` | `--text-300` | `#a39787` |
| 폼 성공 메시지 | `--color-success` | `--success-700` | `#047857` |

반투명 값(nav 배경 93%, 라인 16%, 칩 7%, 하이라이트 22%)은 `color-mix()`로 토큰에서 파생한다. 새 원시값을 만들지 않는다.

## 대비 검증

`pnpm contrast` (CI에서도 실행). 결과 전체: `docs/contrast-report.md`, 시각 확인: `docs/swatches.html`.

- 24개 사용 조합 모두 WCAG AA 통과.
- **조정 1건**: `--color-border-strong`을 처음엔 `--text-300 #a39787`로 잡았으나 surface 위 2.82:1로 UI 기준(3:1) 미달 → `--text-400 #7a6f61`(4.83:1)로 변경.
- 장식용 `--color-border #e7ddc8`은 1.24:1이라 정보 전달 경계에 쓰지 않는다. 입력창은 2px `--color-text` 경계(16:1).
- Gamdo의 `--text-400`은 surface-muted 위 4.14:1이라 본문 텍스트에 쓰지 않는다.

## 타이포·간격·모양

lazyowen 측정값을 그대로 옮겼다(`docs/reference-audit.md` §3). 840px 미만 값은 390px 실측.

| 토큰 | ≥840px | <840px |
|---|---|---|
| `--text-hero` | 62 | 36 |
| `--text-h2` | 44 | 28 |
| `--text-h3` | 36 | 26 |
| `--text-h4` | 30 | 23 |
| `--text-h5` | 23 | 17.5 |

폰트: 제목 **Paperlogy 900/700**(OFL, 눈누 CDN에서 받아 `src/assets/fonts/`에 자체 호스팅), 본문 **Pretendard**(gamdo.my 본문 폰트, OFL, npm `pretendard` dynamic subset), 손글씨 **Caveat**(OFL, fontsource — 영어 사이트로 바꾸며 Nanum Pen Script에서 교체). lazyowen 폰트 파일은 쓰지 않는다.
