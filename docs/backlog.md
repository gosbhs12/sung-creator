# Backlog

범위 밖이라 이번에 만들지 않은 것.

- **서버 측 게이트**: 지금은 잠긴 섹션이 HTML에 있고 CSS로만 숨긴다. 진짜로 가리려면 Cloudflare Worker 등에서 해제 토큰을 검증하고 본문을 내려줘야 한다.
- **PDF URL 보호**: PDF는 정적 파일이라 URL을 알면 받을 수 있다. 서명 URL은 서버가 필요하다.
- **요청 빈도 제한**: Turnstile + 허니팟으로 막고 있음. 필요하면 Worker에 Rate Limiting 바인딩 추가.
- **이메일 발송**: rerify 쪽 구현(환영 메일, 새 가이드 알림, 수신 거부 링크 → D1 `unsubscribed_at`). 더블 옵트인 여부 결정
- **문의 폼**(`/contact`)
- **분석 도구**: `src/components/Analytics.astro` 자리만 있음
- **PDF 외부 스토리지(R2 등)**: 누적 용량 추정은 `docs/deploy.md`
- 결제, 로그인, CMS
- 개인정보 처리방침 개정 이력 페이지
- 다크 모드(레퍼런스에도 없음)
