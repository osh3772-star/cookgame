# 구현: 배낭 재료 공급 상태

기존 Hermes+OMH에서 실제 TypeScript 구현을 계속한다. 다음 Campfire 배낭 공급 기능을 위한 단일 모듈이다. 소유는 새 `src/visual/kitchen/KitchenBackpackSupply.ts`와 10줄 이내 `ops/dispatch/2026-11-17-stage6/hermes-backpack-supply-result.md`뿐이다. 다른 코드 읽기/수정·다른 CLI 재위임은 필요 없다.

```ts
export interface BackpackSupplySnapshot {
  readonly ownerActorId: string;
  readonly ingredientId: string;
  readonly stock: number | null;
  readonly capacity: number | null;
}
export class KitchenBackpackSupply {
  constructor(ownerActorId: string, ingredientId: string, capacity?: number | null);
  takeFor(requesterActorId: string): string | null;
  setOwner(ownerActorId: string): void;
  refill(): void;
  reset(): void;
  getSnapshot(): BackpackSupplySnapshot;
}
```

1. capacity 생략/null은 무한 공급이며 stock도 null. 유한한 숫자는 0 이상 정수로 내림(음수0), NaN/Infinity는0. 유한 공급은 초기 stock=capacity.
2. takeFor: requester가 빈 문자열이거나 현재 ownerActorId와 같으면 null(자기 배낭에서 꺼내지 않음). stock=0이면 null. 그 외 ingredientId를 반환하고 유한 stock만1 감소한다. stock=null은 계속null이다.
3. setOwner는 소유자만 바꾼다. 재고를 보충하지 않는다.
4. refill은 stock을capacity로 되돌린다. reset은 생성자의 원래 ownerActorId와 초기stock으로 복원한다. ingredientId는 생성 후 고정.
5. getSnapshot은 새 객체를 반환한다. 외부 코드가 반환 객체를 바꿔도 내부 상태가 바뀌면 안 된다.
6. DOM/Three.js/파일I/O/이벤트/타이머/전역변수/음식트리/외부패키지 없음. 접근거리와 플레이어 빈손, 실제 음식 생성은 나중에 연결하는 컨트롤러 책임이다.

새 측정값·원작 재고수로 포장하지 않는다. 기능 코드만 만들고 테스트·타입체크·빌드·코드리뷰·검증·QA문서 작성하지 않는다. 완료 시 두 파일 경로와 짧은 API 보고 후 worker_done. commit/push는 Astra.
