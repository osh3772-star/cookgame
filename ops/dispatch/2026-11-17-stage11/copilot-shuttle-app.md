# 구현: 앱에서 Kevin 셔틀 이동/스폰과 메뉴 연결

기존 Copilot CLI. 회전섬 앱 인계를 마쳤으니 이제 실제 구현을 확장한다. 독점 수정 `src/visual/story16/Story16PlayableApp.ts`, `public/prototype.html`, 결과서 `ops/dispatch/2026-11-17-stage11/copilot-shuttle-app-result.md`(8줄 이하). kitchen/levels 파일은 Gemini 소유이므로 수정 금지.

Gemini가 Kevin 셔틀 컨트롤러를 완성했다. 아래 API가 실제 소스에 존재하며 이를 앱에 연결한다.
```ts
getActiveCourseId():string;
isMovingPlatformCourseActive():boolean; // 회전섬 또는 Kevin
isCoursePositionWalkable(x:number,z:number):boolean;
consumePlatformRiderPoses():readonly {readonly actorId:string;readonly x:number;readonly z:number;readonly yaw:number}[];
getCourseSpawnPose(actorId:string):{readonly x:number;readonly z:number;readonly yaw:number}|null;
getCourseObstacles():readonly StaticBoxXZ[];
```

- 기존 회전섬 전용 이동 분기를 동적 발판 두 코스 공통으로 확장한다. 외곽 기준 기존 KITCHEN34_BOUNDS는 유지하되 일반 바닥 작업대 collider는 동적 코스에서 제외, current course collider+비활성 셰프는 계속 사용한다. walkable false 시 이동 전 pose 복원. 회전섬/셔틀 물 위 보행을 허용하지 않는다.
- controller.tick 직후 공통 consumePlatformRiderPoses로 두 셰프 transform/root/roster/controller pose를 한번 동기화한다. 이전 회전섬 기능은 유지하고 회전 전용 private helper 이름은 필요 범위만 공통화한다. 고정 주방 셰프는 움직이지 않음.
- 초기 query 진입, 패널 코스 선택, 재시작, 모드 전환에서 getCourseSpawnPose가 있으면 두 셰프를 해당 안전 위치로 초기 배치한다. 프레임마다 스폰 위치로 되돌리면 안 된다. 이동중인 셰프 손/요리 상태를 임의 초기화하지 말고 기존 reset 경로만 사용. 활성 transform 참조와 선택 마커도 동기화한다.
- pause 분기에서 tick/운반/이송 진행 금지, 기존1-6/스모어/키보드/셰프 전환 보존. 새 RAF/timer/audio 없음.
- public/prototype.html에 기존 추가 코스 스타일로 `이동 발판 만두` 카드, 개발 코스 표시, 링크 `/fixtures/web/story-1-6/?mode=kitchen34&course=course_dlc_kevin_shuttle&quality=low`를 추가한다. quality 토글 연동 유지. 1-6 주 진입/회전섬/기타 코스 유지. 원작 Kevin 1 전체 완성/QA PASS라는 문구 금지.

테스트/타입체크/빌드/린트/브라우저 QA/코드 검증 금지. 구현 완료 / 검증 대기. commit/push Astra. 완료 파일과 남은 사항만 worker_done.
