# 구현: 시간에 따라 계속 들어오는 주문

1-1 환경 연결 완료 보고 수신. 다음 소유 파일: 새 `src/visual/kitchen/KitchenOrderArrivalState.ts`, 결과서 `ops/dispatch/2026-11-17-stage19/hermes-order-arrivals-result.md` 5줄 이하. controller/scene/simulation/앱은 Gemini 소유라 수정 금지. 완료 API를 Gemini가 연결한다. commit/push Astra.

현재 controller는 초기 주문과 성공 배식 직후에만 addOrder를 호출하므로 전부 만료되면 후속 주문이 없는 상태다. 독립 상태 모듈을 작성해 다음 연결 작업에서 지속 주문으로 바꾼다. 벽시계/타이머/브라우저 의존 없이 dt로만 진행.

공개 계약:
```
export interface KitchenOrderArrivalConfig { readonly initialCount:number; readonly maxPending:number; readonly intervalSeconds:number }
export const KITCHEN_ORDER_ARRIVAL_CONFIG_DEV: KitchenOrderArrivalConfig // initialCount2, maxPending4, intervalSeconds8; 원작 측정값 아님
export class KitchenOrderArrivalState {
 constructor(recipeIds:readonly string[], config?:KitchenOrderArrivalConfig)
 seed(): readonly string[]
 advance(dtSeconds:number,pendingCount:number): readonly string[]
 reset():void
}
```

- 입력 recipeIds는 복사, 비어 있거나 빈 ID/비유한 또는 비양수 config는 명시적 오류. initialCount는0 허용하되 정수이며 maxPending이하. maxPending은양의정수. 숫자 클램프로 조용히 고치지 않는다.
- seed는 현재 reset 이후 최초 호출 한 번만 초기 주문을 반환하고 재호출은[]; 두 초기 주문을 레시피 목록 순서대로 순환 선택한다. 레시피1종이면 같은 레시피2개를 반환해도 된다. 각 orderId는 caller 생성.
- advance는 seed 이후만 작동. finite dt>0일 때 시간누적. pendingCount가 cap이면 interval까지만누적하고 발행 안함. cap 아래이고 interval 도달하면 **프레임당 최대1개** 반환, elapsed에서 interval 차감하되 큰dt로 후속폭주하지 않게잔여를interval미만으로 제한. 레시피는 결정적 round-robin, 인덱스는 실제발행 때만증가. 잘못된 pendingCount는 안전하게 발행거절(음수/NaN/비정수).
- pause dt0/음수/NaN/Infinity는상태변경없음. reset은recipeindex/elapsed/seeded 초기화. 새course는새인스턴스. 동일배식이벤트가두번와도 advance와seed만으로발행하므로컨트롤러중복보충없이사용가능.

개발 정책임을 주석에 명시하며 원작 스폰간격/난이도/랜덤 가중치를 확정하지 않는다. 새 패키지/테스트/타입체크/린트/빌드/검증/브라우저 QA 금지. 구현 완료 / 검증 대기 + 이번 Task worker_done.
