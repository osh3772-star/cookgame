# Story 1-1~1-6 kitchen34 코스 회귀 테스트

## 배경
캠페인 페이지는 Story 1-1~1-6을 `?mode=kitchen34&course=...`로 연결한다. 각 코스가 실제로
선택되고, 작업대가 붙고, 라운드가 시작·종료되는지 확인하는 테스트가 없다. 지금 있는
`kitchen-spec.test.ts`는 한 코스만 부분적으로 다룬다.

## 작업 범위 (수정 허용 파일)
- `src/visual/kitchen/__tests__/story-1-courses.test.ts` — 새 테스트 파일 (필수)
- `src/visual/kitchen/Kitchen34PlayController.ts` — 실제 결함이 확인된 경우에만 최소 수정
- 읽기 전용: `src/visual/kitchen/Kitchen34InteractiveScene.ts`, `src/visual/levels/Story1*`,
  `index.html`

그 외 파일은 수정하지 않는다. `.bak-*` 백업을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. 다음 6개 코스 ID를 순서대로 테스트한다.
   `course_story_1_1_sashimi`, `course_story_1_2_sushi`, `course_story_1_3_sushi_wash`,
   `course_story_1_4_sushi_conveyors`, `course_story_1_5_pasta`, `course_story_1_6_...`
   (1-6의 실제 ID는 `Kitchen34PlayController.ts`에서 확인해 그 값을 쓴다. 추정하지 않는다.)
2. 각 코스에서 확인할 것:
   - `selectCoursePreset(id)`가 예외 없이 끝난다.
   - 코스의 작업대 수가 1개 이상이고, 스테이션 ID가 중복되지 않는다.
   - 작업대마다 `workPoint`가 방 안(코스 바운드)에 들어온다. 바운드 값은 기존 상수를 쓴다.
   - 라운드를 시작해 시계를 끝까지 진행하면 종료 상태에 도달한다.
     기존 테스트가 쓰는 시간 진행 방식을 그대로 따른다.
   - 종료 후 다른 코스로 전환해도 예외가 없다(코스 간 전환 누수 확인).
3. 실패하는 항목이 있으면 원인을 먼저 설명하고 최소 수정한다. 테스트를 약화시키지 않는다.
4. headless 환경에서 `document`가 없어도 통과해야 한다. 캔버스가 필요한 경로는 이미 가드가 있으니
   새 가드를 만들지 말고, 실패하면 그 파일을 수정 대상으로 보고한다.

## 완료 조건
- `npx tsc --noEmit` 통과
- `npx vitest run src/visual/kitchen` 통과 (기존 kitchen-spec 포함)
- 보고: 코스별 작업대 수·스테이션 ID 목록, 바운드 검사 결과, 실패가 있었다면 원인과 수정 내용

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
