# 주문 만료 시 실패 효과음 1회

작업 범위: `src/visual/story16/Story16StateEngine.ts`, `src/visual/story16/__tests__/`에 새 테스트 1개.
`src/visual/audio/KitchenAudioBus.ts`, HUD, 앱, config 수정 금지.

## 배경

Story 1-6은 집기·썰기·배식·배식 거부·라운드 종료에 소리가 붙어 있다(`4260807`). 그런데 **주문이 만료될 때는 무음**이라, 화면 중앙 배너와 막대 색이 바뀌는 것만으로 실패를 알아차려야 한다.

`KitchenAudioCue`에 이미 `'reject'` 큐가 있고, 엔진에는 `emitCue()`가 있다.

## 요구 사항

1. `tick()`의 주문 만료 블록에서 `expiredNow > 0`일 때 `this.emitCue('reject')`를 **한 번만** 호출한다.
   - 같은 tick에서 티켓 2장이 동시에 만료돼도 소리는 1회다.
   - 만료가 없으면 호출하지 않는다.
2. 큐 이름을 새로 만들지 마라. `KitchenAudioBus`를 수정하지 마라. 기존 `'reject'` 큐를 재사용한다.
3. `emitCue`의 기존 호출 지점(집기·배식 등)은 그대로 둔다.

## 회귀 테스트

새 파일 `src/visual/story16/__tests__/story-1-6-expiry-cue.test.ts`. 기존 테스트 파일은 수정하지 않는다. 엔진 공개 API(`setCueListener`)만 쓰고 DOM·실시간·난수를 쓰지 마라.

1. 수명 10초·벌점 0 규칙에서 티켓 2장을 동시에 만료시킨다 → 수집한 큐 배열에 `'reject'`가 **정확히 1개**.
2. 만료가 일어나지 않는 구간(수명의 절반만 tick)에서는 `'reject'`가 0개.
3. 만료 후 다시 tick을 더 흘려도 `'reject'`가 추가로 생기지 않는다(티켓당 1회 규칙과 일치).

## 하지 말 것

- 벌점·수명·스폰 규칙 변경 금지
- HUD 배너 문구·시간 변경 금지
- 기존 테스트 단언 약화 금지
- 커밋·푸시 금지

## 보고

`구현 완료 / 검증 대기`로 보고한다. 바꾼 줄, 테스트 이름과 단언을 적어라. 검증을 실행하지 않았다면 없다고 적어라.
