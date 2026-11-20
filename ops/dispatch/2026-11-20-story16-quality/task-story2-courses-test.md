# Story 2-1~2-6 kitchen34 코스 회귀 테스트

## 배경
`src/visual/kitchen/__tests__/story-1-courses.test.ts`가 Story 1-1~1-5 코스를 덮었다. 캠페인
페이지는 Story 2-1~2-6도 `?mode=kitchen34&course=...`로 연결하므로 같은 방식으로 덮는다.

## 작업 범위 (수정 허용 파일)
- `src/visual/kitchen/__tests__/story-2-courses.test.ts` — 새 테스트 파일 (필수)
- `src/visual/kitchen/Kitchen34PlayController.ts` — 실제 결함이 확인된 경우에만 최소 수정
- 읽기 전용: `story-1-courses.test.ts`, `Kitchen34InteractiveScene.ts`, `src/visual/levels/Story2*`

그 외 파일은 수정하지 않는다. `.bak-*` 백업을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. `Kitchen34CoursePresetId`에서 Story 2-1~2-6에 해당하는 코스 ID를 소스에서 확인해 그대로 쓴다
   (추정 금지). 2-1~2-6이 아닌 코스는 넣지 않는다.
2. `story-1-courses.test.ts`의 구조를 그대로 따르되 새 파일로 독립시킨다. 검사 항목:
   - `selectCoursePreset(id)`가 예외 없이 끝나고 `activeCourseId`가 일치한다.
   - 해당 코스 스냅샷만 활성이고 다른 코스는 비활성이다.
   - 작업대가 1개 이상, `stationId` 중복 없음, `workPoint`가 유한값이며 코스 바운드 안이다.
     바운드는 각 레벨의 기존 상수를 쓴다.
   - `createKitchenCampaignRound(courseId)`로 시작해 고정 0.25초 스텝으로 ENDED까지 간다.
   - 마지막 코스에서 첫 코스로 되돌아와도 예외가 없다.
3. 실패가 있으면 원인을 먼저 설명하고 최소 수정한다. 테스트를 약화시키지 않는다.
4. headless 환경에서 `document`가 없어도 통과해야 한다.

## 완료 조건
- `npx tsc --noEmit` 통과
- `npx vitest run src/visual/kitchen` 통과 (기존 두 파일 포함)
- 보고: 코스별 ID·작업대 수·바운드 검사 결과, 실패가 있었다면 원인과 수정 내용

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
