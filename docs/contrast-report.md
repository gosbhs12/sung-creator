# Contrast report

`pnpm contrast --write`로 생성. 기준: 본문 4.5:1, 큰 텍스트·UI 3:1.

| 전경 | 배경 | 용도 | 대비 | 기준 | 결과 |
|---|---|---|---|---|---|
| `text` #2e1c10 | `bg` #faf5ea | 본문 | 14.97 | 4.5 | PASS |
| `text` #2e1c10 | `surface` #fffdf8 | 카드 본문 | 16.02 | 4.5 | PASS |
| `text` #2e1c10 | `surface-muted` #f2ebdc | 밴드·강조 카드 본문 | 13.72 | 4.5 | PASS |
| `text-muted` #6e6357 | `bg` #faf5ea | 보조 문단 | 5.39 | 4.5 | PASS |
| `text-muted` #6e6357 | `surface` #fffdf8 | 카드 설명 | 5.76 | 4.5 | PASS |
| `text-muted` #6e6357 | `surface-muted` #f2ebdc | 강조 카드 설명 | 4.93 | 4.5 | PASS |
| `text-subtle` #74695c | `bg` #faf5ea | 메타·고지 | 4.93 | 4.5 | PASS |
| `text-subtle` #74695c | `surface` #fffdf8 | 카드 메타 | 5.27 | 4.5 | PASS |
| `text-subtle` #74695c | `surface-muted` #f2ebdc | 게이트 고지 | 4.52 | 4.5 | PASS |
| `accent` #b40023 | `bg` #faf5ea | eyebrow·링크 텍스트 | 6.51 | 4.5 | PASS |
| `accent` #b40023 | `surface` #fffdf8 | 카드 링크 | 6.97 | 4.5 | PASS |
| `accent` #b40023 | `surface-muted` #f2ebdc | 밴드 위 강조 | 5.97 | 4.5 | PASS |
| `accent` #b40023 | `accent-tint` #fbedef | 주제 태그 | 6.23 | 4.5 | PASS |
| `link` #b40023 | `bg` #faf5ea | 본문 링크 | 6.51 | 4.5 | PASS |
| `accent-contrast` #fffdf8 | `accent` #b40023 | 버튼·빨간 밴드 텍스트 | 6.97 | 4.5 | PASS |
| `accent-contrast` #fffdf8 | `accent-hover` #97001c | 버튼 hover | 8.86 | 4.5 | PASS |
| `inverse-text` #fffdf8 | `inverse` #2e1c10 | 푸터 텍스트 | 16.02 | 4.5 | PASS |
| `inverse-muted` #a39787 | `inverse` #2e1c10 | 푸터 고지 | 5.69 | 4.5 | PASS |
| `success` #047857 | `surface` #fffdf8 | 폼 성공 메시지 | 5.39 | 4.5 | PASS |
| `focus-ring` #bc2340 | `bg` #faf5ea | 포커스 링 | 5.59 | 3 | PASS |
| `focus-ring` #bc2340 | `surface` #fffdf8 | 포커스 링(카드) | 5.98 | 3 | PASS |
| `border-strong` #7a6f61 | `surface` #fffdf8 | 체크박스·검색창 경계 | 4.83 | 3 | PASS |
| `text` #2e1c10 | `surface` #fffdf8 | 입력창 2px 경계 | 16.02 | 3 | PASS |
| `accent-contrast` #fffdf8 | `accent` #b40023 | 빨간 밴드 위 입력 경계 | 6.97 | 3 | PASS |
