# 구현: 이동 발판의 물품 이송 벨트 상태

기존 Hermes/OMH. 새 `src/visual/levels/ConveyorLaneState.ts`와 `ops/dispatch/2026-11-17-stage10/hermes-conveyor-lane-result.md`(8줄 이하)만 수정. 기존 ShuttlePlatformState, controller, simulation, app 수정 금지. 다음 Kevin 개발 코스에서 쓰는 물품 ID/위치 상태이며 엔진 소유권을 직접 바꾸지 않는다.

```ts
export interface ConveyorLaneConfig {readonly length:number;readonly speed:number;readonly spacing:number;}
export interface ConveyorLaneEntry {readonly entityId:string;readonly progress:number;readonly atExit:boolean;}
export class ConveyorLaneState {
 constructor(config:ConveyorLaneConfig);
 enqueue(entityId:string):boolean;
 remove(entityId:string):boolean;
 update(deltaSeconds:number):void;
 peekExit():string|null;
 takeExit():string|null;
 getEntries():readonly ConveyorLaneEntry[];
 clear():void;
}
```

- length/speed/spacing은 유한 양수, spacing<=length. 생성 시 복사. progress는 0..1. 생성 값 오류는 Error.
- enqueue는 공백만 있는 id, 중복 id, 입구 공간 부족이면 false. 새로운 물품은 progress=0. 마지막 물품 progress >= spacing/length일 때만 추가 가능. 원본 ID는 변경하지 않는다.
- update는 finite 양수 dt만. 오래된 물품부터 `speed*dt/length` 이동하되 선두는 1을 넘지 않고 뒤 물품은 앞 물품 progress-spacing/length를 넘지 않는다. 역방향 이동 금지. 출구에서 막힌 물품은 자동으로 폐기하지 않고 정지한다.
- peekExit는 출구 도착한 선두 id, 없으면 null. takeExit는 같은 선두를 제거해서 반환. 중간 remove도 가능하며 다음 update 때 흐름 이어짐. 엔진에서 정상적으로 반출했을 때만 controller가 takeExit/remove를 호출한다.
- snapshot은 새 객체/배열. 타이머/RAF/DOM/Three/파일/난수 없음. 세계 좌표 및 방향은 caller가 progress를 적용한다. 원작 속도·수량 제한은 미측정이며 이 모듈에 하드코딩하지 않는다.

테스트·빌드·타입체크·린트·브라우저 QA·코드 리뷰 금지. 소스 구현만. commit/push Astra. worker_done은 구현 완료 / 검증 대기.
