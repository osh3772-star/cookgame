# 배낭 재료 공급 상태 구현 결과

기준 커밋 `ff997f4`. 새 `src/visual/kitchen/KitchenBackpackSupply.ts`만 추가. 테스트·검증 없음.

- capacity: null→무한(stock null), NaN/Infinity/음수→0, 유한→Math.floor, 초기 stock=capacity.
- takeFor: 자기 배낭·빈 requester·stock 0→null. 유한 stock 만 1 감소.
- setOwner/refill/reset은 소유자·재고·초기 상태만 변경. ingredientId 고정.
- getSnapshot은 새 객체 반환. DOM/Three.js/전역/이벤트/타이머 없음.

검수는 후부키가 담당. `구현 완료 / 검증 대기`.
