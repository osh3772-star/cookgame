# 장작 소지·손질·소모 모듈 구현 결과

배정 기준 커밋 `ad2fb3c`. 새 `src/visual/kitchen/KitchenWoodSupply.ts`만 추가. 테스트·검증 없음. 기존 코드 미변경.

- KitchenWoodSupply: chopping, return to supply, snapshot, reset—all single chef hand/carry state, no DOM/Three.js/global/timer/open.
- 종료: `getSnapshot()` / `reset()`.

검수는 후부키가 담당. `구현 완료 / 검증 대기`.
