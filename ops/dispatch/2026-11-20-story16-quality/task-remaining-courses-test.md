# 나머지 코스 회귀 테스트 (자유 코스·DLC·5-1/5-2)

## 배경
Story 1~4장 코스가 모두 `story-{1,2,3,4}-courses.test.ts`로 덮였다. 캠페인 페이지와 코스 선택
패널에는 아직 테스트가 없는 코스가 남아 있다: 기본 자유 코스, DLC 코스, Story 5-1/5-2.

## 작업 범위 (수정 허용 파일)
- `src/visual/kitchen/__tests__/remaining-courses.test.ts` — 새 테스트 파일 (필수)
- `src/visual/kitchen/Kitchen34PlayController.ts` — 실제 결함이 확인된 경우에만 최소 수정
- 읽기 전용: 기존 `story-*-courses.test.ts`, `Kitchen34InteractiveScene.ts`, `src/visual/levels/*`

그 외 파일은 수정하지 않는다. `.bak-*` 백업을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. `Kitchen34CoursePresetId`에서 **아직 테스트가 없는 코스 전부**를 소스로 확인해 목록을 만든다.
   이미 `story-1/2/3/4-courses.test.ts`가 덮은 코스는 제외한다. 목록과 제외 근거를 보고에 적는다.
2. 각 코스에 대해 기존 파일들과 같은 검사를 한다.
   - `selectCoursePreset` 예외 없음, `activeCourseId` 일치
   - 작업대 1개 이상, `stationId` 중복 없음, `workPoint` 유한값
   - `createKitchenCampaignRound`로 라운드 시작 (반환값이 null인 코스는 "라운드 없음"으로 표시하고
     그 사실을 단언한 뒤 넘어간다)
   - 마지막 코스에서 첫 코스로 복귀해도 예외 없음
3. 작업대 목록을 스냅샷에서 얻을 수 없는 코스는 컨트롤러가 실제로 쓰는 출처를 소스에서 찾아
   그대로 쓴다. 찾지 못하면 바운드·작업대 검사를 건너뛰고 "확인 불가"로 표시한 뒤 이유를 적는다.
   추정값을 만들지 않는다.
4. 테스트 1개가 2초를 넘지 않게 코스 수를 조절한다. 전체 파일 실행이 10초를 넘으면 코스를 나눠
   `describe` 두 개로 분리한다.
5. headless 환경에서 `document`가 없어도 통과해야 한다.

## 완료 조건
- `npx tsc --noEmit` 통과
- `npx vitest run src/visual/kitchen` 통과 (기존 다섯 파일 포함)
- 보고: 테스트한 코스 목록과 수, 제외한 코스와 이유, "확인 불가" 항목, 실행 시간

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
