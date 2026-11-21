# 작업서 — 랜딩 페이지 코스 카드 ↔ 실제 프리셋 일치 감사 (읽기 전용)

작성: 2026-11-21 / 배정 대상: Gemini B (term_4abdbd39)

## 작업 범위

- 새 파일 1개만 만든다: `ops/dispatch/2026-11-21-landing-audit/landing-cards-audit.md`
- 읽기만 한다. **코드·HTML·GLB·설정 파일을 수정하지 않는다.**

## 절대 규칙

- 문서는 **한국어로만** 쓴다. 일본어·중국어를 섞지 않는다.
- 파일은 **한 번에 완성해서 쓴다.** 같은 내용을 뒤에 다시 붙이지 않는다. 저장 후 다시 읽어 중복 문단이 0인지 확인한다.
- 마크다운 표의 열 수를 행마다 맞춘다.
- 확인하지 않은 값을 추정하지 않는다. 확인 불가면 `확인 불가`와 이유를 적는다.
- `git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.
- `.bak-*` 백업을 만들지 않는다. 임시 스크립트를 저장소에 남기지 않는다.

## 확인할 것

1. `index.html`의 `<section id="courses">` 안에 있는 카드 17장(대표 1-6 포함)을 순서대로 나열하고, 각 카드의 `href`에서 `course=` 값을 뽑아 적는다.
2. 각 값이 `src/visual/kitchen/Kitchen34CoursePlayController`가 아니라 `src/visual/kitchen/Kitchen34PlayController.ts`의 `Kitchen34CoursePresetId`(또는 프리셋 정의 파일)에 실제로 존재하는지 대조한다. 존재 위치를 `파일:줄`로 적는다.
3. `src/visual/campaign/CampaignLevelCatalog.ts`가 같은 코스를 어떤 `implementation`(`available`/`candidate`/`planned`)으로 표시하는지 나란히 적는다.
4. 랜딩 페이지에 **없는** launchPath 보유 코스 목록을 적는다(카탈로그에는 launchPath가 있는데 `index.html`에 카드가 없는 것). 각 항목에 카탈로그의 implementation 값을 함께 적는다.
5. 장 묶음 제목의 개수 표기(`1장 · 사시미와 스시 (5)` 등)가 실제 카드 수와 맞는지 확인한다.

## 표 형식

| # | 카드 제목 | course= 값 | 프리셋 정의 위치 | 카탈로그 implementation | 일치 |
|---|---|---|---|---|---|

없는 코스 표:

| course= 값 | 카탈로그 제목 | implementation | launchPath 존재 |
|---|---|---|---|

## 보고

`구현 완료 / 검증 대기`로 시작하고, 위 두 표와 함께 "랜딩 페이지에 없는 코스 N건"을 한 줄로 요약한다.
