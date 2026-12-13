# 매일 가이드 올리기

가이드 1개 + PDF 1개를 올리는 순서. 처음 한 번만 준비하고, 이후 매일 5분이면 된다.

> 사이트는 영어다. 제목·요약·본문·PDF를 영어로 쓴다. 영어 제목이면 `--slug` 없이도 주소가 자동으로 만들어진다.

## 처음 한 번만

1. 컴퓨터에 Node.js 24와 pnpm을 설치한다.
2. 저장소를 받는다: `git clone https://github.com/gosbhs12/sung-creator.git`
3. 폴더로 들어가 준비한다: `cd sung-creator` → `pnpm install`

## 매일 하는 일

### 1. 새 가이드 파일 만들기

```
pnpm new:guide "릴스 커버 이미지 고르는 법" --slug reels-cover-image
```

- 따옴표 안은 가이드 제목.
- `--slug`는 주소에 들어갈 영문 이름. 영문 소문자·숫자·하이픈(-)만 쓴다. 제목이 한글뿐이면 꼭 넣어야 한다.
- 공개일은 자동으로 정해진다: 이미 예약된 마지막 가이드의 다음 날(예약이 없으면 오늘). 날짜를 정하려면 `--date 2026-12-20`을 붙인다.
- 화면에 다음에 할 일이 출력된다.

### 2. PDF 넣기

PDF 파일 이름을 slug와 똑같이 바꿔서 `public/pdfs/` 폴더에 넣는다.
예) `public/pdfs/reels-cover-image.pdf`

### 3. 본문 쓰기

`src/content/guides/` 폴더에 생긴 `.mdx` 파일을 연다.

맨 위 `---` 사이(머리말)에서 바꿀 것:

| 항목 | 쓰는 법 |
|---|---|
| `summary` | 목록 카드와 검색 결과에 보이는 요약. 160자 이내 |
| `inside` | 상세 페이지 맨 위 "이 가이드로 할 수 있는 것" 한 문장 |
| `tools` | `gamdo`, `instagram`, `tiktok`, `chatgpt`, `claude`, `canva` 중에서 |
| `topics` | `card-news`(Carousels), `short-form`, `scheduling`, `planning`, `copywriting`, `growth` 중에서 |
| `freeSections` | 이메일 없이 보이는 앞쪽 섹션 수. 보통 1(Quick Start만) |
| `draft` | `true`로 두면 날짜가 와도 공개하지 않는다 |

`pdf.sizeKB`, `pdf.pages`는 건드리지 않는다(4번에서 자동으로 채워진다).

본문 쓰는 법:
- `## 제목` 한 줄이 목차의 한 칸이자 한 섹션이다.
- **첫 번째 `##` 섹션이 Quick Start**다. 누구나 볼 수 있으니 5분 안에 따라 할 수 있는 핵심을 쓴다.
- 두 번째 `##`부터는 이메일을 입력해야 열린다.
- 굵게: `**글자**`, 목록: 줄 앞에 `- `, 번호 목록: `1. `, 표: `| 칸 | 칸 |`, 프롬프트 상자: 줄 위아래에 ```` ``` ````

### 4. 검사하기

```
pnpm validate
```

- `✔ 가이드 N개 검증 통과`가 나오면 끝.
- PDF 용량과 쪽수가 머리말에 자동으로 기록된다.
- `✖`로 시작하는 줄이 나오면 그 내용대로 고친 뒤 다시 실행한다. 자주 나오는 것:

| 메시지 | 고치는 법 |
|---|---|
| PDF 파일이 없습니다 | `public/pdfs/{slug}.pdf` 이름과 위치 확인 |
| summary는 160자 이내 | 요약을 줄인다 |
| topics … Invalid option | 위 표의 영문 값 중에서 고른다 |
| PDF가 ○MB로 상한 15MB를 넘습니다 | PDF를 압축한다 |
| slug가 … 와 중복됩니다 | 다른 slug로 파일 이름을 바꾼다 |

`⚠`로 시작하는 줄은 경고라서 올려도 된다(예: 같은 날 가이드가 2개).

### 5. 미리 보기 (선택)

```
pnpm dev
```

브라우저에서 http://localhost:4321/guides/{slug}/ 를 연다. 공개일이 미래인 가이드는 미리 보기에도 나오지 않는다. 확인하려면 `PUBLISH_NOW=2026-12-31T00:00:00Z pnpm dev`처럼 날짜를 앞당겨 실행한다. 끄려면 `Ctrl + C`.

### 6. 올리기

```
git add -A
git commit -m "content: reels-cover-image"
git push
```

- `main`에 올라가면 몇 분 뒤 사이트에 반영된다(GitHub → Actions 탭에서 진행 상황 확인).
- 공개일이 미래면 그날 **00:05(한국 시간)**에 자동으로 공개된다. 여러 개를 미리 써서 올려 두면 하루에 하나씩 열린다.

## 확인

- 사이트: https://gosbhs12.github.io/sung-creator/guides/
- 오늘 공개될 가이드가 안 보이면: Actions 탭 → "Deploy to GitHub Pages" → 오늘 00:05 실행이 성공했는지 본다. 실패했으면 "Run workflow"로 다시 실행한다.

## 고치거나 내리기

- 내용 수정: 파일을 고치고 4·6번을 반복한다. 고친 날을 알리고 싶으면 머리말에 `updatedDate: 2026-12-20`을 추가한다.
- 잠시 내리기: `draft: true`로 바꾸고 올린다.
- 완전히 지우기: `.mdx` 파일과 PDF를 함께 지우고 올린다.
