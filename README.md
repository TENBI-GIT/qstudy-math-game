# Q스터디 · 정답을 잡아라!

Q스터디 수학 교습소의 30초 숫자 잡기 웹 게임입니다.

## 링크

| 구분 | 주소 |
| --- | --- |
| 게임 (운영) | https://qstudy-math-game.vercel.app/ |
| 소스 코드 | https://github.com/TENBI-GIT/qstudy-math-game |
| 링크 미리보기 이미지 | https://qstudy-math-game.vercel.app/assets/og-image.png |
| 게임 기록 (구글 시트) | Q스터디 게임 기록 (소유자 구글 드라이브, 비공개) |
| 상담 예약 | 미정 (정해지면 `site-config.js`의 `consultationUrl`에 입력) |

`main` 브랜치에 푸시하면 Vercel이 자동으로 운영 주소에 배포합니다.

## 게임 방법

1. 초등·중등·고등 과정과 학년을 고릅니다.
2. 30초 동안 떨어지는 숫자 중 문제의 정답을 잡습니다. 막대를 좌우로 움직이거나 숫자를 직접 누르며, 데스크톱에서는 방향키도 쓸 수 있습니다.
3. 정답 하나당 100점이며, 오답이나 놓친 숫자는 감점하지 않습니다.
4. 결과 화면에서 다시 도전하거나 친구에게 공유하고, 수학 상담 안내를 볼 수 있습니다.

## 작업 내용

- 과정·학년별 문제가 나오는 30초 숫자 잡기 게임 (`index.html`, `game.js`, `styles.css`)
- 제공받은 캐릭터 시트(`assets/qstudy-characters.png`)를 잘라 쓰는 캐릭터 스프라이트
- 카카오톡·SNS 등에 링크를 붙였을 때 보이는 미리보기 (Open Graph·Twitter 카드, `assets/og-image.png`)
- Vercel 배포 및 공유 주소 설정
- 한글 글꼴(Noto Sans KR)과 숫자 글꼴(Space Grotesk)을 Google Fonts에서 불러와, 글꼴이 없는 기기나 Vercel 미리보기에서도 한글이 깨지지 않게 표시
- 게임 기록을 구글 시트에 저장: 한 판마다 시작 시각, 익명 방문자 ID, 판 ID, 과정, 학년, 점수, 맞힌 개수, 상담 안내 보기·친구에게 공유 여부(O/X), 기기(모바일/PC)를 한 줄로 남깁니다. 이름·연락처 같은 개인정보는 받지 않습니다.
- 모바일 화면(폭 599px 이하)에서 글·이미지·버튼 가운데 정렬. 화면 배치는 600px, 1024px 기준으로 바뀝니다.

## 파일 구성

| 파일 | 내용 |
| --- | --- |
| `index.html` | 화면 구성, 링크 미리보기 정보 |
| `styles.css` | 디자인과 반응형 레이아웃 |
| `game.js` | 게임 진행, 점수, 공유, 상담 버튼 |
| `site-config.js` | 상담 예약 주소와 공유 주소 설정 |
| `apps-script/Code.gs` | 구글 시트에 붙인 기록 저장 스크립트 (사이트에는 배포되지 않음) |
| `favicon.svg` | 브라우저 탭 아이콘 |
| `assets/qstudy-characters.png` | 원본 캐릭터 시트 |
| `assets/og-image.png` | 링크 미리보기 이미지 (1200×630) |

## 설정 (`site-config.js`)

- `consultationUrl`: 상담 예약 HTTPS 주소. 아직 미정이라 비워 두었습니다. 비어 있으면 상담 화면에 "온라인 상담 예약은 준비 중입니다."가 표시되고, 주소를 넣으면 "상담 신청하기" 버튼이 나타납니다.
- `trackingUrl`: 구글 시트 기록용 Apps Script 웹 앱 주소. 비우면 기록을 보내지 않습니다.
- `publicGameUrl`: 공유할 게임 주소. 현재 `https://qstudy-math-game.vercel.app/`로 설정되어 있습니다.

방문자 ID는 브라우저의 `qstudy.visitor.v1` 항목에 저장되므로, 같은 사람도 다른 기기나 브라우저로 접속하면 다른 방문자로 집계됩니다.

`apps-script/Code.gs`를 고치면 Apps Script 편집기에 붙여넣은 뒤 **배포 → 배포 관리 → 수정(연필) → 버전: 새 버전**으로 다시 배포해야 반영됩니다. 이렇게 하면 웹 앱 주소는 바뀌지 않습니다.

## 로컬 실행

설치 없이 `index.html`을 브라우저에서 열면 됩니다.
