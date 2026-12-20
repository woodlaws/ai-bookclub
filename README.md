# 임헌수의 AI 독서클럽 — 다페이지 홈페이지

정적 HTML 사이트입니다. (2026-12-07 클럽 게시판 기능은 제거했고, `/community` 이하 옛 주소는 홈(`/`)으로 이동합니다.)

## 페이지 구조

| URL | 파일 | 내용 |
|---|---|---|
| `/` | `index.html` | 홈 (메인 랜딩) |
| `/about` | `about/index.html` | 클럽 소개 |
| `/books` | `books/index.html` | 선정 도서 (2026년 9월 현재 · 10월 도서 공개) |
| `/books/leverage` | `books/leverage/index.html` | 2026년 10월 선정 도서 『레버리지』 |
| `/books/trend-korea-2027` | `books/trend-korea-2027/index.html` | 2026년 10월 선정 도서 『트렌드 코리아 2027』 |
| `/program` | `program/index.html` | 프로그램 |
| `/ai` | `ai/index.html` | AI 활용 |
| `/benefits` | `benefits/index.html` | 멤버 혜택 |
| `/writing-school` | `writing-school/index.html` | 비즈니스 책쓰기 스쿨 |
| `/season` | `season/index.html` | 제철행복 · 2027 4시즌제, 독서힐링여행(1회 구례의 봄 워크숍 2027.3.15~16 확정), 2026 가을 홍천 워케이션 기록(#hongcheon) |
| `/join` | `join/index.html` | 내부 가입 신청서 및 가입 안내 |

폴더형 `index.html` 구조라 Vercel에서 별도 rewrite 없이 clean URL이 그대로 동작합니다. 구 `.dc.html` 주소는 `vercel.json`의 301 리다이렉트로 처리됩니다.

공통 자산(`support.js`, `uploads/`, 파비콘)은 루트에 있으며, 하위 페이지는 `../` 상대경로로 참조합니다.

## GitHub 업로드

1. ZIP 압축 해제
2. GitHub 새 저장소 생성
3. 파일 전체 업로드 후 Commit

## Vercel 배포 설정

- Framework Preset: **Other**
- Root Directory: `./`
- Install Command: (비워둠)
- Build Command: (비워둠)
- Output Directory: (비워둠)
- Environment Variables: 가입 신청용 값만 사용 (`docs/JOIN_APPLICATION_SETUP.md` 참고)

## 배포 후 확인할 주소

`/` `/about` `/books` `/books/leverage` `/books/trend-korea-2027` `/program` `/ai` `/benefits` `/writing-school` `/season` `/join` (`/workation` → `/season#hongcheon` 영구 이동)
`/og-image.png` `/favicon.png` `/apple-touch-icon.png` `/robots.txt` `/sitemap.xml` `/llms.txt`

## 카카오톡 공유 미리보기

`/og-image.png`가 직접 열리는지 확인 후, 카카오 디버거에서 캐시 초기화:
https://developers.kakao.com/tool/debugger/sharing
(`도메인`, `도메인/`, `도메인/?v=2` 각각 초기화)

## 추후 수정 항목

- **대표 도메인** — `canonical`, `og:url`, 사이트맵, robots는 `https://aibookclub.kr` 기준
- **책쓰기스쿨 지원 폼** — `writing-school/index.html`의 `/join` 링크를 전용 신청 폼 URL로 교체
- **선정 도서 갱신** — `books/index.html`의 `#current-books` 섹션과 월별 아카이브 수정
- 가입 신청 폼: `/join#application` (연결 설정: `docs/JOIN_APPLICATION_SETUP.md`)
