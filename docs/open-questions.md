# Open questions

질문마다 **현재 가정**을 적고 그 가정으로 진행한다. 답이 오면 이 파일을 갱신한다.

## 결정됨 (2026-12-14)
- **개인 브랜딩 사이트**(레퍼런스와 같은 구조): 주인공 `Sung`, Gamdo 언급 전부 제거(색 팔레트만 유지), 새 페이지는 연락처(Contact, 폼 없이 메일)
- 채워야 할 값: `src/site.config.ts` `PROFILE`의 handle, email, socials, stats(실제 수치만), legal. 비어 있으면 화면에서 숨김
- 프레임워크: Astro (Next.js 스캐폴드 교체)
- 배포: GitHub Pages, 저장소 `gosbhs12/sung-creator` (public, 이름 변경 가능 → base 경로는 저장소 이름에서 자동 계산)
- Phase 게이트 없이 연속 진행
- 이메일 게이트 + 이메일 저장: **범위 포함** (스펙은 backlog였으나 사용자 요청으로 변경). 첫 섹션(Quick Start)만 공개
- 봇 차단은 Cloudflare Turnstile, 메일 발송은 rerify
- **사이트 언어: 영어** (2026-12-14 요청). 화면·가이드·PDF·처리방침은 영어, 운영 도구(`new:guide`, `validate`)와 `docs/`는 한국어. 한국어판은 git 기록(커밋 6459c43 이전)에 있어 `/ko/`로 되살릴 수 있음

## 열린 질문

| # | 질문 | 현재 가정 |
|---|---|---|
| Q1 | 이메일 저장·발송 | 결정(2026-12-14): Cloudflare Turnstile + Worker + D1 저장, 메일 발송은 rerify 웹훅. **필요**: Cloudflare 계정에서 Turnstile 위젯·Worker 배포, rerify 웹훅 URL/시크릿 (`docs/email-capture.md`). 엔드포인트가 비어 있으면 브라우저 안에서만 해제(저장 안 됨) |
| Q2 | 사이트 이름 | Sung (개인 브랜드, 워드마크 `Sung.`) |
| Q3 | 커스텀 도메인 | 없음 → `https://gosbhs12.github.io/sung-creator/` |
| Q4 | 개인정보 처리방침의 사업자 정보(상호, 대표, 주소, 사업자번호) | 비워 두고 `[확인 필요]` 표시. 법적 문서라 임의로 채우지 않음 |
| Q5 | 가이드 분류(도구·주제) 목록 | Tools: Instagram, TikTok, YouTube, ChatGPT, Claude, Canva (Gamdo 제거) / 이전: Instagram, TikTok, ChatGPT, Claude, Canva / Topics: Carousels, Short-form video, Scheduling, Planning, Copywriting, Growth (frontmatter 키는 그대로: `card-news` 등) |
| Q6 | 홈 지표 스트립 숫자 | `PROFILE.stats`에 실제 팔로워·조회수를 넣으면 그 값을, 없으면 가이드 수 등 계산 가능한 값만 표시 |
| Q7 | lazyowen의 홈 영상 카드 마퀴 | 영상 에셋이 없으므로 카드뉴스 미리보기 카드(CSS로 그린 목업)로 대체 |
| Q8 | 문의 페이지 | 이번 범위 제외. 푸터에 메일 링크만 (주소 미정 → 비표시) |
| Q10 | rerify 웹훅 규격 | `docs/email-capture.md`의 JSON으로 가정. rerify 쪽이 다른 규격이면 Worker의 웹훅 부분만 바꾸면 됨 |
| Q9 | 샘플 가이드 내용 | Gamdo 맥락 자체 문구로 3개 작성. 실제 콘텐츠로 교체 필요 |
