# Story 3-1~3-6 kitchen34 코스 회귀 테스트

## 배경
`story-1-courses.test.ts`(Story 1-1~1-5)와 `story-2-courses.test.ts`(Story 2-1~2-6)가 같은 구조로
코스를 덮었다. 캠페인 페이지는 Story 3-1~3-6도 `?mode=kitchen34&course=...`로 연결하므로 같은
방식으로 덮는다.

## 작업 범위 (수정 허용 파일)
- `src/visual/kitchen/__tests__/story-3-courses.test.ts` — 새 테스트 파일 (필수)
- `src/visual/kitchen/Kitchen34PlayController.ts` — 실제 결함이 확인된 경우에만 최소 수정
- 읽기 전용: `story-1-courses.test.ts`, `story-2-courses.test.ts`, `Kitchen34InteractiveScene.ts`,
  `src/visual/levels/Story3*`

그 외 파일은 수정하지 않는다. `.bak-*` 백업을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. Story 3-1~3-6에 해당하는 코스 ID를 `Kitchen34CoursePresetId`에서 소스로 확인해 쓴다(추정 금지).
2. `story-2-courses.test.ts`의 구조를 그대로 따른다. 검사 항목:
   - `selectCoursePreset` 예외 없음, `activeCourseId` 일치, 해당 코스만 활성
   - 작업대 1개 이상, `stationId` 중복 없음, `workPoint` 유한값이며 코스 바운드 안
   - `createKitchenCampaignRound`로 시작해 고정 0.25초 스텝으로 진행
   - 마지막 코스에서 첫 코스로 복귀해도 예외 없음
3. **타이머가 첫 서빙에서 시작하는 코스**(`startTimerOnFirstServe: true`)는 `story-2-courses.test.ts`가
   이미 처리한 방식(남은 시간이 줄지 않으면 PLAYING 유지로 단언)을 그대로 따른다. 3-1이 여기 해당한다.
4. 실패가 있으면 원인을 먼저 설명하고 최소 수정한다. 테스트를 약화시키지 않는다.
5. headless 환경에서 `document`가 없어도 통과해야 한다.

## 완료 조건
- `npx tsc --noEmit` 통과
- `npx vitest run src/visual/kitchen` 통과 (기존 세 파일 포함)
- 보고: 코스별 ID·작업대 수·바운드 결과, 첫 서빙 타이머 코스 처리 방식, 실패가 있었다면 원인과 수정

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
