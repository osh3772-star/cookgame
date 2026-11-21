# Story 1-6 스테이지 전환 경로 감사와 회귀 테스트

## 배경
Story 1-6은 열기구 → 폭풍 → 낙하 → 스시 식당 4개 스테이지를 거친다. 재시작 경로는
`story-1-6-restart.test.ts`로 덮였다. 남은 미검증 구간은 스테이지 전환이다:
`transitionStage()`가 라운드 상태(주문·점수·타이머·손·작업대)를 의도치 않게 지우거나 남기지 않는지
확인된 바가 없다.

## 작업 범위 (수정 허용 파일)
- `src/visual/story16/__tests__/story-1-6-stage-transition.test.ts` — 새 테스트 파일 (필수)
- `src/visual/story16/Story16StateEngine.ts` — 실제 결함이 확인된 경우에만 최소 수정
- 읽기 전용: `src/visual/story16/story-1-6-types.ts`, `story-1-6-config.ts`,
  `Story16StageSceneBuilder.ts`, `Story16PlayableApp.ts`, 기존 테스트 3개

그 외 파일은 수정하지 않는다. `.bak-*` 백업을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. 새 테스트에서 다음을 실제 API로 구동한다.
   - (a) `balloon`에서 시작 → `transitionStage('balloon_storm')` → `descent` →
     `sushi_restaurant_after_crash` 순서로 전환하며, 매 단계에서 `stage`가 기대값인지 확인
   - (b) 전환 중 점수와 타이머가 어떻게 되는지 **실제 동작을 기록**하고, 그것이 의도인지 판단한다.
     의도와 다르면 엔진을 고치고, 의도라면 테스트에 "왜 이 값이 유지/초기화되는지" 주석으로 남긴다.
   - (c) 전환 후 주문 큐가 비정상 상태(0건 고정, 중복 orderId)가 되지 않는지 확인
   - (d) 전환 후 `getSnapshot()`이 유효한 값만 담는지 확인
     (NaN/Infinity가 점수·타이머·주문 remaining에 없어야 함)
   - (e) 같은 스테이지로 다시 전환해도 상태가 깨지지 않는지(멱등성) 확인
   - (f) 전환 후 라운드를 끝까지 진행해 ENDED까지 도달하는지 확인
2. 위 단계 중 실패하는 것이 있으면 원인을 먼저 설명하고 최소 수정한다. 테스트를 약화시키지 않는다.
3. 시간 의존을 피한다. 기존 테스트의 고정 dt tick 방식을 따른다.

## 완료 조건
- `npx tsc --noEmit` 통과
- `npx vitest run src/visual/story16` 통과 (기존 18건 + 신규)
- 보고: (a)~(f) 각 단계 확인 값, 엔진 수정 여부와 이유, 전환 시 점수·타이머 정책에 대한 판단

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
