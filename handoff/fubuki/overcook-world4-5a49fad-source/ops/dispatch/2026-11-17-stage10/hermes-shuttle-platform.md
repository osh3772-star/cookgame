# 구현: Kevin 1 왕복 이동 발판 상태

기존 Hermes + OMH CLI에서 다음 실제 게임 기믹을 구현한다. 회전섬 컨트롤러/앱은 Gemini/OpenCode가 소유하므로 건드리지 않는다. 독점 수정은 새 `src/visual/levels/ShuttlePlatformState.ts`와 `ops/dispatch/2026-11-17-stage10/hermes-shuttle-platform-result.md`(10줄 이내).

후부키 자료: `work/references/fubuki-6448ce9/surf-n-turf-kevin1-wave23/README.md`, 같은 폴더의 `surf-kevin1-moving-platform.png`. 상·하 고정 주방 사이를 이동하는 중앙 발판의 공통 상태 기능이다. 원작 속도/치수/조종 방식은 아직 미측정이다. 자동 이동 주기나 가짜 원작 상수는 넣지 않는다. 아래 API로 호출자 제어를 지원한다.

```ts
export interface ShuttlePlatformConfig {
 readonly from: {readonly x:number;readonly z:number};
 readonly to: {readonly x:number;readonly z:number};
 readonly speed:number; // world units/second, caller-supplied
 readonly initialProgress?:number; // default 0, clamp 0..1
}
export interface ShuttlePlatformSnapshot {
 readonly x:number;readonly z:number;readonly progress:number;
 readonly targetProgress:number;readonly moving:boolean;
 readonly dock:'from'|'to'|null;
}
export class ShuttlePlatformState {
 constructor(config:ShuttlePlatformConfig);
 setTarget(progress:number):void;
 toggleDestination():void;
 stop():void;
 update(deltaSeconds:number):void;
 getSnapshot():ShuttlePlatformSnapshot;
 reset():void;
}
```

- config 복사 보관. 유한 좌표, 서로 다른 두 endpoint, 유한 양수 speed 필수. 잘못된 생성값 Error. initialProgress 유한수만 허용하고 clamp. 기본 target은 initialProgress라 정지 상태로 시작.
- setTarget 유한수만 0..1 clamp(잘못된 값 무시). 이동 도중 반대 target 가능. toggleDestination은 현재 target이 0.5 이상이면 0, 아니면 1. stop은 현 위치에서 정지하고 target을 progress로.
- update는 finite 양수 dt만 적용. 실제 거리 기준 일정 속도로 이동, 목표를 넘지 않는다. 큰 dt에도 끝점 정확하게 정지. 새 타이머/RAF/DOM/Three 의존성 없음.
- dock은 위치가 실제 0 또는 1에 도착했을 때만 해당값, 중간은 null. snapshot은 새 객체. reset은 전달된 초기 progress로 돌아가며 정지.
- 기존 IslandRiderTransport는 평행이동도 지원하므로 복제/변경하지 않는다. 결과에 향후 controller가 이전 pose로 rider capture -> 상태 update -> 새 pose로 rider transform 순서로 연결함을 한 줄 적는다.

테스트/타입체크/빌드/린트/코드 검수/브라우저 QA 금지. 소스 읽기와 구현만. 기존 수락 잠금·원장 보호. commit/push는 Astra. worker_done으로 구현 완료 / 검증 대기 보고.
