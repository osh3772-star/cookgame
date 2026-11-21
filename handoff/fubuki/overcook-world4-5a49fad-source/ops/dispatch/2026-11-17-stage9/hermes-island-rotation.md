# 구현: 버튼식 180도 회전 상태

기존 Hermes+OMH. 새 `src/visual/levels/IslandRotationState.ts`, `ops/dispatch/2026-11-17-stage9/hermes-island-rotation-result.md`(10줄 이내)만 소유. 코드 구현이며 검사/QA문서 작업이 아니다.

후부키 W21에서 한 섬의 장비가 180도 회전하고 고정 버튼은 움직이지 않는다는 시안을 받았다. 회전시간/자동복귀대기는 미측정이므로 모두 호출자가 전달한다. 원작 전체 맵 구현이라고 주장하지 않는다.
```ts
export interface IslandRotationSnapshot {
 readonly angleRadians:number; readonly phase:'idle'|'turning'|'waiting_return';
 readonly halfTurns:number; readonly progress:number;
}
export class IslandRotationState {
 constructor(turnSeconds:number, returnDelaySeconds:number|null);
 requestTurn():boolean;
 update(deltaSeconds:number):void;
 getSnapshot():IslandRotationSnapshot;
 reset():void;
}
```
- 유한 양수 turnSeconds 필수, returnDelay는 null(자동복귀없음) 또는 유한0이상. 잘못된 생성값Error. 초기angle0 idle halfTurns0 progress0.
- idle requestTurn만true. 0→PI 또는 PI→2PI로 한 방향 반회전. turning/waiting_return 중 요청false. update는 누적dt로 부드러운 smoothstep각도; 각 반회전 완료때 halfTurns+1. 최종angle는 0..2PI에 normalize(0 또는PI).
- returnDelay non-null이면 수동회전 완료 후 waiting_return으로 전달시간대기, 한 번 더 반회전해서 원위치 idle. 자동복귀 완료 후 추가복귀예약없음. null이면 처음반회전후idle, 다음버튼으로반회전.
- 큰dt가 회전끝/대기/복귀끝 여러경계를 넘으면 남는dt를 정확하게 소모한다. finite양수dt만반영. 회전중 progress는 해당반회전0..1, waiting_return/idle은1(초기/reset0).
- snapshot 새객체, reset모두초기. Three/DOM/타이머/RAF/이벤트/파일없음. 검증/테스트/타입체크/빌드 금지. worker_done 후 Astra통합.
