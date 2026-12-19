# 이메일 게이트와 저장

가이드는 첫 섹션(Quick Start)만 공개되고, 나머지 섹션과 PDF는 이메일을 등록해야 열린다.
사이트는 GitHub Pages(정적)라서 비밀키를 둘 수 없으므로, **검증·저장은 작은 백엔드**가 맡는다.

```
브라우저(GitHub Pages)                 Cloudflare Worker (workers/subscribe)          rerify
──────────────────────                 ─────────────────────────────────────          ──────
이메일 형식 검사 + 필수 동의
Turnstile 위젯 → token
POST {email, 동의, slug, token} ──▶   1. Origin 허용 목록 확인
                                       2. 이메일 형식·필수 동의 재검사
                                       3. Turnstile siteverify (secret, token, IP)
                                          + hostname 허용 목록 확인
                                       4. D1 저장 (subscribers upsert, signup_events)
                       ◀── {ok:true}   5. waitUntil → POST 웹훅 ─────────────────────▶ 환영 메일/새 가이드 메일 발송
잠금 해제(localStorage)
```

## 왜 이렇게 했나 (조사 결과, 2026-12-14)

| 필요 | Cloudflare 기능 | 메모 |
|---|---|---|
| 봇 차단 | **Turnstile** | 무료, 무제한. 위젯당 hostname 10개. 토큰은 5분 유효·1회용. **서버 검증 필수**라 정적 사이트 단독으로는 불가 |
| 서버 검증·API | **Workers** | 무료 플랜 하루 10만 요청 |
| 이메일 저장 | **D1** (SQLite) | 무료 플랜 하루 쓰기 10만 행, DB 500MB |
| 메일 발송 | Email Sending | 무료 플랜은 **계정에 인증된 주소로만** 발송 가능, 임의 수신자는 Workers Paid($5/월). → 발송은 **rerify**가 맡는다 |

## 요청·응답 규격 (rerify가 직접 받아도 같은 규격)

`POST {PUBLIC_SUBSCRIBE_ENDPOINT}` · `Content-Type: text/plain;charset=utf-8` (CORS preflight 없이 보내려고 text/plain, 본문은 JSON)

```json
{
  "email": "reader@example.com",
  "source": "guide",               // "home" | "guide"
  "slug": "card-news-hook-titles", // source=guide일 때
  "page": "/guides/card-news-hook-titles/",
  "privacyConsent": true,          // 필수, false면 거절
  "marketingConsent": false,       // 선택(광고성 정보)
  "consentVersion": "2026-12-14",
  "submittedAt": "2026-12-14T00:00:00.000Z",
  "turnstileToken": "0.xxxx"
}
```

응답 `application/json`. 페이지는 `{"ok": true}`일 때만 잠금을 푼다.

| 상태 | body | 화면 문구 |
|---|---|---|
| 200 | `{"ok":true}` | 등록됐어요! |
| 400 | `{"ok":false,"error":"invalid_email"}` | 이메일 주소를 다시 확인해 주세요 |
| 400 | `{"ok":false,"error":"consent_required"}` | 필수 동의 안내 |
| 403 | `{"ok":false,"error":"turnstile_failed"}` | 보안 확인을 다시 눌러 주세요 |
| 403 | `{"ok":false,"error":"origin_not_allowed"}` | 일반 오류 |
| 413/400/502 | `too_large` / `bad_request` / `turnstile_unavailable` | 일반 오류 |

### rerify 웹훅 (Worker → rerify)

`POST {RERIFY_WEBHOOK_URL}` · `Authorization: Bearer {RERIFY_WEBHOOK_SECRET}` · JSON

```json
{
  "event": "subscriber.created",   // 처음 등록 | "subscriber.returned" (이미 있던 주소)
  "email": "reader@example.com",
  "source": "guide",
  "slug": "card-news-hook-titles",
  "marketingConsent": false,
  "subscribedAt": "2026-12-14T00:00:00.000Z"
}
```

rerify는 `subscriber.created`에 환영 메일, 이후 새 가이드 공개 메일을 보낸다. 광고성 메일은 `marketingConsent: true`인 주소에만 보내고 제목에 `(광고)`를 붙인다(정보통신망법). 웹훅 실패는 가입을 막지 않는다(로그만 남김).

## 설정 순서 (한 번만, 약 15분)

필요한 것: Cloudflare 계정(무료), `npx` 사용 가능한 Node.

1. **Turnstile 위젯 만들기** — Cloudflare 대시보드 → Turnstile → Add widget
   - Widget mode: **Managed**
   - Hostnames: `gosbhs12.github.io`, `localhost` (커스텀 도메인을 붙이면 추가)
   - 발급되는 **Site key**(공개)와 **Secret key**(비밀)를 적어 둔다.
2. **D1 데이터베이스와 PDF 저장소(Workers KV)**
   ```bash
   npx wrangler@4 login
   npx wrangler@4 d1 create sung-guides             # 출력된 database_id를 workers/subscribe/wrangler.jsonc에 넣기
   npx wrangler@4 d1 execute sung-guides --remote --file=workers/subscribe/schema.sql
   npx wrangler@4 kv namespace create PDFS          # 출력된 id를 wrangler.jsonc의 kv_namespaces에 넣기
   ```
3. **Worker 배포**
   ```bash
   cd workers/subscribe
   npx wrangler@4 secret put TURNSTILE_SECRET        # 1번의 Secret key
   npx wrangler@4 secret put DOWNLOAD_SECRET         # PDF 링크 서명용, 아무 긴 랜덤 문자열 (예: openssl rand -base64 48)
   npx wrangler@4 secret put RERIFY_WEBHOOK_SECRET   # rerify와 합의한 값 (없으면 건너뜀)
   # wrangler.jsonc의 RERIFY_WEBHOOK_URL에 rerify 엔드포인트 입력 (없으면 비워 두면 저장만 함)
   npx wrangler@4 deploy                             # → https://sung-guides.<계정>.workers.dev
   ```
4. **PDF 올리기** (저장소 루트에서)
   ```bash
   pnpm pdf --all --upload                           # 모든 가이드 PDF + index.json을 KV에 업로드
   ```
   이후에는 가이드를 새로 쓰거나 고칠 때마다 `pnpm pdf <slug> --upload`.
5. **사이트에 연결** — GitHub 저장소 Settings → Secrets and variables → Actions → **Variables**
   - `PUBLIC_SUBSCRIBE_ENDPOINT` = 3번의 Worker URL
   - `PUBLIC_TURNSTILE_SITE_KEY` = 1번의 Site key
   - Actions에서 배포 워크플로를 다시 실행하면 적용된다.
6. **확인**
   - 사이트에서 이메일 등록 → `npx wrangler@4 d1 execute sung-guides --remote --command "SELECT * FROM subscribers"`
   - 등록 후 가이드 맨 아래 **Download PDF**가 열리는지, 같은 링크에서 `?t=…`를 지우면 가이드의 이메일 입력창으로 돌아가는지

## PDF는 이메일을 남긴 사람만 받는다

PDF는 사이트에도 저장소에도 없다. 비공개 Workers KV(`PDFS`)에 있고 Worker가 내려준다.

전부 Cloudflare 무료 플랜이고 결제 수단이 필요 없다: Workers(하루 10만 요청), D1, KV(1GB, 하루 10만 읽기, 파일당 최대 25MiB; 다운로드 1번 = 읽기 2번), Turnstile. 무료 한도를 넘으면 요금이 붙지 않고 그날은 요청이 실패한다(UTC 0시 초기화). R2는 무료 구간이 있어도 결제 수단 등록이 필요해서 쓰지 않았다.

1. 이메일 등록이 성공하면 Worker가 **서명된 다운로드 패스**를 돌려준다(`downloadToken`). 이메일 대신 이메일 해시 일부와 만료 시각(400일)만 들어 있고, `DOWNLOAD_SECRET`으로 서명한다.
2. 사이트는 패스를 브라우저에 저장하고(`sung.guides.pdfToken`) PDF 버튼 주소를 `GET {Worker}/pdf/<slug>?t=<패스>`로 채운다.
3. Worker는 서명·만료를 확인하고, `index.json`으로 공개일이 지났는지 확인한 뒤 KV에서 PDF를 보낸다. 패스가 없거나 틀리면 그 가이드의 이메일 입력창(`#gate`)으로 돌려보낸다.

화면 상태: 잠김 → 이메일 입력 후 **Download PDF**. 예전에 패스 없이 잠금만 풀린 브라우저에는 "Enter your email once more to get the PDF"와 입력창이 다시 보인다. Worker가 연결되지 않은 빌드(로컬, 설정 전 배포)에서는 "The printable PDF is coming soon."

패스를 다른 사람에게 넘기면 그 사람도 받을 수 있다(링크 공유). 막으려면 `DOWNLOAD_SECRET`을 바꾸면 기존 패스가 모두 무효가 되고, 구독자는 이메일을 한 번 더 입력하면 된다.

### 로컬 개발

`.env`에 `PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA`(Cloudflare 테스트 키, 항상 통과)를 넣으면 위젯을 볼 수 있다. Worker는 `npx wrangler@4 dev`, 테스트 시크릿은 `1x0000000000000000000000000000000AA`.

두 변수가 비어 있으면 위젯 없이 **브라우저 안에서만** 잠금이 풀리고 저장은 되지 않는다(콘솔 경고). 운영 배포에서는 반드시 채운다.

## 모인 이메일 보기

- **관리 페이지**: https://sung-guides.gosbhs12.workers.dev/admin (브라우저 로그인 창: 아이디는 아무거나, 비밀번호는 `ADMIN_PASSWORD`)
  - 표: 이메일, 가입 시각(UTC), 처음 가입한 가이드, 마케팅 동의, 가입 횟수, 수신 거부. 같은 화면에서 CSV 다운로드.
  - 비밀번호 설정/변경: `cd workers/subscribe && npx wrangler@4 secret put ADMIN_PASSWORD` (설정 전에는 페이지가 꺼져 있음, 503)
- **Cloudflare 대시보드**: Storage & databases → D1 → `sung-guides` → `subscribers` 표

## 내보내기

```bash
npx wrangler@4 d1 execute sung-guides --remote --json \
  --command "SELECT email, marketing_consent, created_at FROM subscribers WHERE unsubscribed_at IS NULL"
```

## 한계

- 잠긴 섹션은 HTML 안에 있고 CSS로 숨긴다. 소스 보기로는 읽을 수 있다(레퍼런스는 서버에서 아예 빼서 보낸다). 진짜로 가리려면 본문을 Worker에서 내려줘야 한다 → `docs/backlog.md`.
- PDF는 서명된 패스로만 받을 수 있다(위). 2026-12-14 이전 커밋에는 `public/pdfs/`의 옛 PDF가 저장소 기록에 남아 있다(기록을 다시 쓰지 않는 한 GitHub에서 볼 수 있음).
