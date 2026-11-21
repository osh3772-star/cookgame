# 작업서 — 랜딩 페이지에 빠진 플레이 가능 코스 카드 추가

작성: 2026-11-21 / 배정: Omh (term_4cd2821b) via `/ulw-work`

## 배경

`index.html`의 `#courses` 안에는 코스 카드 17장(대표 1-6 포함)만 있다. 그런데 `src/visual/campaign/CampaignLevelCatalog.ts`는 launchPath를 가진 코스를 더 많이 알고 있고, 그 코스들은 실제로 kitchen34에서 실행된다(테스트로 확인됨). 플레이 가능한데 랜딩 페이지에서 보이지 않는 코스가 남아 있다.

이번 작업은 그 코스들을 기존 카드와 같은 모양으로 페이지에 추가하는 것이다. 새 코스를 만들거나 코드를 고치는 작업이 아니다.

## 먼저 확인할 것

1. `src/visual/campaign/CampaignLevelCatalog.ts`에서 `launchPath`가 `null`이 아닌 코스 항목을 전부 뽑아라. `storyEntry()`의 조건 분기와 `SURF_CAMPAIGN_LEVELS`, `HORDE_CAMPAIGN_LEVELS`, `STORY51_COURSE_ID`, `STORY52_COURSE_ID`를 모두 포함한다.
2. `index.html`의 `#courses` 안 카드에서 `course=` 값을 뽑아 1번 목록과 비교해 **페이지에 없는 코스**만 골라라.
3. 각 코스의 `implementation` 값을 함께 적어라(`available`/`candidate`).

## 추가할 카드

- 페이지에 없는 코스마다 카드 1장을 만든다.
- 카드 위치는 장 묶음 규칙을 따른다.
  - Story 3-x → `1장`/`2장`처럼 이미 있는 장 묶음 중 해당 월드 묶음. 3장 묶음은 `3장 · 성과 뱃길`이고 지금 3-1 하나뿐이다. 3-2~3-6을 그 묶음에 넣고 제목의 괄호 숫자를 실제 장수로 고친다.
  - Story 4-x → 새 묶음 `4장 · ...`을 만들고 그 안에 넣는다. 묶음 제목의 테마 이름은 소스의 코스 제목에서 공통점을 뽑아 정한다(예: 교통·뗏목·컨베이어·사원·초밥·광산).
  - Surf 3-4, Horde 1-1 → `추가 코스 · DLC` 묶음에 넣고 괄호 숫자를 고친다.
- 카드 마크업은 기존 카드와 **완전히 같은 구조**를 쓴다: `article.course-card` → `div.course-card-head`(`div.course-badges` + `h4` + `p.course-summary`) → `div.course-footer`(`span.course-meta` + `a.launch-link`).
- 카드 제목은 `h4`다(장 묶음 제목이 `h3`이므로). 대표 카드만 `h3`이다.
- 배지는 `candidate`면 기존 후보 카드와 같은 `badge badge-wood` + `제작 중 · 미리 플레이`, `available`이면 `badge badge-green` 계열을 쓴다.
- `href`는 카탈로그의 `launchPath`를 그대로 쓰되 앞의 `/`를 뺀 상대 경로로 쓴다(기존 카드와 같은 형식). `&`는 `&amp;`로 적는다.
- 링크 텍스트는 `<코스 제목> 미리 플레이` 형식.

## 하지 말 것

- 기존 카드 17장의 내용·순서·href를 바꾸지 않는다. 새 카드만 추가하고, 장 제목의 괄호 숫자만 갱신한다.
- `src/` 아래 파일은 하나도 수정하지 않는다. 이 작업은 `index.html` 한 파일이다.
- 카탈로그에 없는 코스를 상상해서 추가하지 않는다.
- 임시 스크립트를 저장소에 남기지 않는다. 작업 후 `scripts/`에 새 파일이 없는지 확인한다.

## 완료 조건

- 추가 전 카드 수와 추가 후 카드 수를 보고한다(예: 17 → 32).
- 새로 넣은 코스 ID 목록을 표로 보고한다.
- `#courses` 안 카드의 `course=` 값이 중복되지 않는지 확인한다.
- 태그 균형을 확인한다: `div`, `section`, `article`의 여는 수와 닫는 수가 같아야 한다.
- 장 묶음 제목의 괄호 숫자와 실제 카드 수가 전부 일치하는지 확인한다.
- 보고는 `구현 완료 / 검증 대기`로 시작한다. 브라우저 실행·`tsc`·`vitest`는 하지 않는다.
