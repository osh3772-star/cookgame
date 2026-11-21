# 스테이지 전환 시 이전 스테이지 작업대 상태 정리

작업 범위: `src/visual/story16/Story16StateEngine.ts`, `src/visual/story16/__tests__/`에 새 테스트 1개.
HUD·일시정지·결과 화면·`story-1-6-config.ts`·`Story16PlayableApp.ts`는 수정하지 않는다.

## 결함

`Story16StateEngine.transitionToStage()`(현재 635행 부근)는 `this.stage`만 바꾸고 `stationStates` 맵을 그대로 둔다.

- 스테이지별 작업대 ID는 접두사로 구분된다: 폭풍·하강은 `balloon_*`, 착지 후 식당은 `restaurant_*`(`story-1-6-config.ts`의 `BALLOON_STATIONS` / `RESTAURANT_STATIONS`).
- 그래서 폭풍 단계에서 접시를 작업대에 올려둔 채 식당 단계로 넘어가면, 그 접시의 상태가 `stationStates`에 남는다.
- `refreshOrderLifecycles()`는 **모든** `stationStates` 값을 훑어 접시를 모은다(1424행 부근). 화면에 없는 이전 스테이지 접시까지 세므로, 새 스테이지의 주문이 실제로는 없는 접시 때문에 `ready`(서빙 가능)로 표시될 수 있다.
- `getSnapshot().stations`는 현재 레이아웃만 매핑하므로 화면에는 드러나지 않는다. 즉 **보이지 않는 유령 접시**가 주문 상태 판정에만 영향을 준다.

## 수정

`transitionToStage()`에서 스테이지를 바꾼 직후, 새 레이아웃에 존재하지 않는 `stationId`의 상태를 `stationStates`에서 제거한다.

- 새 레이아웃은 `getStageLayout(nextStage).stations`의 `stationId` 집합으로 판단한다.
- 새 레이아웃에 같은 `stationId`가 남아 있으면 그 상태(올려둔 물건·조리 상태)는 **유지**한다. 폭풍 → 하강은 같은 `balloon_*` 레이아웃이므로 아무것도 지워지지 않아야 한다.
- 사라진 작업대 위에 있던 물건은 그대로 사라진다(스테이지에 없는 작업대이므로 정상). 이 손실을 주석으로 명시하라.
- 요리 중이던 냄비 상태도 함께 사라진다. 같은 이유다.
- **손에 든 물건(`heldItems`)은 건드리지 않는다.** 스테이지가 바뀌어도 셰프가 들고 있던 접시·재료는 유지된다.
- `transitionToStage`의 기존 동작(주문 큐 보존·초밥 카드 주입·`lastActionMessage`)은 바꾸지 않는다.

## 회귀 테스트

새 파일 `src/visual/story16/__tests__/story-1-6-stage-station-prune.test.ts`. 기존 테스트 파일은 수정하지 않는다. 엔진 공개 API만 쓰고 DOM·실시간·난수를 쓰지 마라.

1. 폭풍 단계에서 `balloon_*` 작업대 하나에 접시를 올린다(공개 API로 가능한 경로를 찾아 쓸 것. 불가능하면 `getSnapshot()`으로 상태를 확인할 수 있는 다른 방법을 쓰고, 그 이유를 보고에 적어라).
2. `transitionToStage('sushi_restaurant_after_crash')` 후 스냅샷의 `stations`에 `balloon_*`가 없고 `restaurant_*`만 있는지 확인.
3. 그 접시 때문에 식당 단계 주문이 `ready`로 바뀌지 않는지 확인. 접시가 없어진 상태에서 주문 라이프사이클이 `waiting`이어야 한다.
4. 폭풍 → 하강 전환에서는 작업대 상태가 유지되는지 확인(같은 `balloon_*` ID).
5. 전환 전에 셰프가 접시를 들고 있었다면 전환 후에도 `getHeldItem()`이 그대로인지 확인.

## 하지 말 것

- `stationStates`를 통째로 비우는 방식 금지(폭풍 → 하강에서 상태가 사라진다).
- 기존 테스트 단언 약화 금지
- 커밋·푸시 금지

## 보고

`구현 완료 / 검증 대기`로 보고한다. 바꾼 함수, 제거 조건, 테스트 이름과 각 단언이 무엇을 증명하는지 적어라. 검증을 실행하지 않았다면 없다고 적어라.
