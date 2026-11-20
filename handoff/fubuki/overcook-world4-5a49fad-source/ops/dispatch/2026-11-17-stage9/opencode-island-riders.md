# 설계·구현: 회전 발판 위 셰프 좌표 운반

현재 OpenCode CLI/모델. 새 `src/visual/levels/IslandRiderTransport.ts`와 `ops/dispatch/2026-11-17-stage9/opencode-island-riders-result.md`(10줄 이내)만 소유한다. 오디오 작업은 완료됐으며 다음 실제 맵 기믹 구현이다.

회전섬 위 셰프가 발판이 도는 동안 같은 로컬 위치·방향 관계를 유지하게 하는 독립 좌표 모듈을 설계·구현한다. Gemini는 시각 씬, Hermes는 회전 시간 상태를 별도 소유한다. 플랫폼과 셰프 실제 이동 연결은 Opus가 후속 담당한다.
```ts
export interface IslandPlanarPose { readonly x:number; readonly z:number; readonly yaw:number; }
export interface IslandRiderPose extends IslandPlanarPose { readonly actorId:string; }
export class IslandRiderTransport {
 setRider(actorId:string, worldPose:IslandPlanarPose, platformPose:IslandPlanarPose):boolean;
 removeRider(actorId:string):boolean;
 getWorldPoses(platformPose:IslandPlanarPose):readonly IslandRiderPose[];
 clear():void;
}
export function isInsideIslandDisk(x:number,z:number,centerX:number,centerZ:number,radius:number,inset?:number):boolean;
```
- setRider는 actor의 현재 world pose를 platform의 local pose로 계산·복사해 Map 저장/갱신. 빈ID/비유한pose 거부false(상태그대로). 유효하면true. 플랫폼이 움직이기 전 이동입력이 반영된 world pose를 다시capture하는 용도이며 스스로 입력/소속판정을 하지 않는다.
- getWorldPoses는 저장local을 주어진 platform의 world pose로 변환해서 새 배열/객체로 반환. 원본입력과참조공유금지. 잘못된platform pose는빈배열 반환, 저장상태유지.
- 회전은 Three.js 양의 Y축 규약과 맞춘다: world dx=localX*cos(a)+localZ*sin(a), world dz=-localX*sin(a)+localZ*cos(a). 역변환은 역회전. yaw는 localYaw=actorYaw-platformYaw, 복원은더하기 후 -PI..PI 정규화. 메타데이터/geometry/Three라이브러리 의존없음.
- isInsideIslandDisk는 finite입력/양수radius/finite inset>=0일때 (radius-inset)>=0 및 제곱거리<=제곱반지름으로 판정. invalid false. 중심점과 경계 포함. 디스크밖 actor는 호출자가 removeRider한다.
- 셰프 외 물건도 ID로 사용할 수 있으나 물건복제/소유권/충돌판정은 이 모듈 역할이 아니다. 타이머/RAF/DOM/파일/전역상태/새패키지없음.
- 실제계정한도95%근처면짧게인계하되 context%와혼동금지. 테스트/타입체크/빌드/검증/코드검토금지. 구현 완료 / 검증 대기로 API와설계판단만10줄내보고하고 worker_done. commit/push Astra.
