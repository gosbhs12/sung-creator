# Lighthouse

Lighthouse 13.8.0, **모바일**(기본 에뮬레이션: Moto G Power, 느린 4G), 배포된 사이트 `https://gosbhs12.github.io/sung-creator/`. 2026-12-14 측정.

| 페이지 | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| 홈 `/` | 100 | 100 | 96 | 100 | 1.2 s | 0 | 0 ms |
| 목록 `/guides/` | 100 | 100 | 96 | 100 | 0.9 s | 0 | 0 ms |
| 상세 `/guides/card-news-hook-titles/` | 100 | 100 | 96 | 100 | 0.9 s | 0 | 0 ms |

목표(성능·접근성·SEO 90 이상)를 모두 넘는다.

- Best Practices 96의 원인: `image-size-responsive` — 헤더 로고를 28px 한 가지로만 내보내 고해상도 화면에서 흐림. → `densities={[1, 2, 3]}`로 고침.

### 수정 후 재측정 (같은 날, 커밋 d34e8b2 배포본)

| 페이지 | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| 홈 | 100 | 100 | 100 | 100 | 1.1 s | 0 | 0 ms |
| 목록 | 100 | 100 | 100 | 100 | 1.1 s | 0 | 0 ms |
| 상세 | 100 | 100 | 100 | 100 | 0.9 s | 0 | 0 ms |
- JS: 페이지당 작은 모듈 몇 개(nav 토글, 필터, 게이트)뿐. Turnstile 스크립트는 폼이 화면 근처에 오거나 포커스될 때만 불러온다.
- 폰트: Paperlogy 900만 preload, Pretendard는 unicode-range 서브셋으로 쓰는 글자만 받는다.

## 재측정 방법

```bash
CHROME_PATH="<Chrome 경로>" npx lighthouse@13.8.0 https://gosbhs12.github.io/sung-creator/ \
  --only-categories=performance,accessibility,best-practices,seo --view
```
