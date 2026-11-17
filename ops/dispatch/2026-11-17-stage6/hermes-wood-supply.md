# 실제 구현: 장작 소지·손질·소모 모듈

사용자가 문서/검증 작업을 중단하고 구현을 하라고 지시했다. 기존 Hermes+OMH에서 /ulw-work 성격의 다음 **TypeScript 코드**를 작성한다. 다른 CLI에 재위임하지 않는다. 코드 리뷰/검증/테스트/빌드/타입체크/해시조사 금지.

소유 파일은 새 `src/visual/kitchen/KitchenWoodSupply.ts`와 10줄 이내 `ops/dispatch/2026-11-17-stage6/hermes-wood-supply-result.md` 두 개뿐이다. 기존 코드는 읽거나 수정할 필요 없다. 아래 API를 그대로 구현한다.

```ts
export type WoodCarryItem = 'wood_log' | 'chopped_wood' | null;
export interface WoodSupplySnapshot {
  readonly heldItem: WoodCarryItem;
  readonly chopProgress: number;
  readonly chopRequired: number;
}
export class KitchenWoodSupply {
  constructor(chopRequired?: number);
  pickLog(): boolean;
  chop(): boolean;
  consumeChoppedWood(): boolean;
  returnToSupply(): boolean;
  getSnapshot(): WoodSupplySnapshot;
  reset(): void;
}
```

구현 규칙:
1. 생성 직후 heldItem=null, chopProgress=0. chopRequired 기본3은 개발용 작업 횟수다. 생성 인수가 유한한 양수이면 올림해서 쓰고 나머지는3으로 둔다.
2. pickLog: 빈손일 때만 wood_log로 바꾸고 진행0, true. 이미 들고 있으면 아무 상태도 바꾸지 않고 false.
3. chop: wood_log일 때만 진행을1 증가, chopRequired에 도달하면 chopped_wood로 변경하고 진행을상한값으로 유지, true. 다른상태는 변경 없이false.
4. consumeChoppedWood: chopped_wood일 때만 빈손/진행0으로 바꾸고true. 나머지는 변경 없이false. 실제 모닥불 연료 투입 수락 후에만 호출하는 것은 Claude 컨트롤러 책임이다.
5. returnToSupply: wood_log나 chopped_wood를 들고 있으면 빈손/진행0으로 바꾸고true. 빈손은false.
6. getSnapshot은 현재 값이 담긴 **새 객체**를 반환한다. 내부 상태 객체를 그대로 내보내지 않는다.
7. reset은 빈손/진행0으로 되돌리고 chopRequired 설정은 유지한다.

음식/레시피 트리, DOM, Three.js, 전역 변수, 이벤트, 타이머, 파일 입출력, 외부 패키지를 추가하지 않는다. 단일 셰프의 유틸리티 소지 상태만 관리한다. 실제 게임 연결은 Claude가 동시에 구현한다. 필요 이상의 추상화나 자기 검증 코드를 만들지 않는다.

완료 후 변경 파일과 API만 짧게 적고 worker_done을 보낸다. 테스트·검증·문서 반복 없이 구현 완료/검증 대기로 보고한다. commit/push는 Astra 담당.
