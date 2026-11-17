# 구현: 두 셰프 위치·선택 상태

기존 Hermes+OMH에서 TypeScript 코드만 작성한다. 새 `src/visual/kitchen/KitchenChefRoster.ts`, 10줄 이내 `ops/dispatch/2026-11-17-stage6/hermes-chef-roster-result.md` 두 파일 소유. 다른 파일 읽기/수정이나 CLI 재위임 불필요. 코드리뷰/테스트/타입체크/빌드/검증/QA문서 금지.

```ts
export interface ChefPoseSnapshot {
 readonly actorId: string;
 readonly position: readonly [number,number,number];
 readonly yaw: number;
}
export class KitchenChefRoster {
 constructor(initialPoses: readonly [ChefPoseSnapshot,ChefPoseSnapshot]);
 getActiveActorId(): string;
 getOtherActorId(): string;
 switchChef(): string;
 getPose(actorId: string): ChefPoseSnapshot | null;
 getAllPoses(): readonly ChefPoseSnapshot[];
 setPose(actorId: string, position: readonly [number,number,number], yaw: number): boolean;
 reset(): void;
}
```

- 초기 두 셰프 pose를 내부 복사한다. 첫 셰프가 활성. ID가 비었거나 서로 같으면 생성자에서 Error. 초기 좌표/yaw가 유한하지 않아도 Error.
- switchChef는 0/1 활성 인덱스만 바꾸고 새 활성 ID를 반환한다. 기존 두 pose는 그대로 유지한다.
- getOtherActorId는 비활성 셰프 ID. getPose는 모르는ID일때null. 모든 snapshot 반환은 위치 튜플까지 새 복사로 외부 변경이 내부에 반영되지 않게 한다.
- setPose는 존재하는ID+유한좌표/yaw일 때만 복사해서 갱신하고true. 나머지는 상태 변경 없이false. 다른 셰프의 pose나 활성선택은 바꾸지 않는다.
- reset은 생성자의 두 초기pose와 첫활성 상태로 복원한다. 생성자 입력 참조를 재사용하지 않는다.
- DOM/Three.js/타이머/파일I/O/이벤트/음식트리 없음. 실제 셰프 모델·소켓·소지품은 Claude가 이 모듈을 연결해 구현한다.

완료 후 간단한 결과와 worker_done. commit/push는 Astra.
