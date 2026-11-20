# 다음 구현: Kevin 이동 발판 조리 코스

회전섬 완료 후 기존 Gemini 모델/CLI에서 진행. 가장 복잡한 통합은 원래 Opus 담당이지만 실제 한도 중단 중이므로 현재 독립 구현을 이어간다. 목표는 **실제로 이동 발판을 타고 재료 손질·믹싱·찜·배식하는 Kevin 개발 코스**다. W23 참고에 기반하되 원작 치수/이동 타이밍/정확한 조종 규칙은 미측정임을 유지한다.

독점 수정: `src/visual/kitchen/Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, `FubukiVerificationPanel.ts`, `kitchen-simulation.ts`, 새 `src/visual/levels/ShuttleKitchenCourse.ts`, `ShuttlePlatformVisual.ts`, 필요한 같은 levels 폴더의 새 도우미. 결과서 `ops/dispatch/2026-11-17-stage10/gemini-kevin-shuttle-result.md` 10줄 이내. **Story16PlayableApp.ts는 OpenCode 소유이므로 변경 금지**, 기존 잠금/원장/고정3파일 보호. 코드 검수·테스트·빌드·린트·타입체크·브라우저 QA 금지. commit/push Astra.

근거: `work/references/fubuki-6448ce9/surf-n-turf-kevin1-wave23/README.md`와 PNG. 원작 영상 프레임 계측은 미완료다. 위쪽 고정 주방에 찜기 2개/배식/접시 반납/밀가루, 아래쪽 고정 주방에 믹서 2개/폐기구/당근·소고기·생선. 가운데 발판에 왼쪽 싱크, 중앙 상반 방향 벨트 2개, 오른쪽 도마 2개. 이 위상은 보존한다. 고정 주방과 발판 사이 물 위를 걸을 수 없고, 접안 시에만 건널 수 있게 한다.

1. 프리셋 `course_dlc_kevin_shuttle`, 이름 `이동 발판 만두 · 개발 코스`. 기존 `base.dumpling.beef`, `base.dumpling.carrot`, `base.steam.fish` 및 해당 flour/carrot/beef/fish 재사용. 스키마/레시피 임의 위조 금지. 재료 손질→밀가루와 믹싱→찜기→접시→배식 전체 경로를 연결한다. 이미 회전섬에서 추가한 batch 붓기가 찜에도 필요하면 기존 의도에 맞게 확장한다.
2. `ShuttlePlatformState.ts`는 완성되어 있다. 개발 좌표는 현재 KITCHEN34 이동 외곽 안에 들어오도록 선택한다(예: 고정 북/남 발판 z=-3.5..-1.6 / 1.6..3.5, 중앙 4.4×2.4 발판 중심 z=-0.8..0.8). 모두 개발값임을 코드에 명시. 버튼/레버 Space로 반대쪽 목적지를 선택, 중복 입력/진행 상태 안내. 자동 왕복 타이머는 만들지 않는다.
3. 기존 IslandRiderTransport 재사용. 프레임 시작 pose로 발판 위 셰프 capture -> update -> 새 pose로 변환. 고정 발판 셰프는 움직이지 않는다. 장비·음식·용기·상호작용 workPoint·collider가 함께 이동한다. 게임 일시정지와 reset/코스 전환/dispose 정리 유지.
4. OMH가 `ConveyorLaneState.ts`를 작성 중이다. 위 작업서 `hermes-conveyor-lane.md`의 고정 API로 연결한다. 벨트의 빈 입구에 손의 재료/용기를 놓고 반대 끝으로 이동한 물건을 집도록 구현. 시뮬레이션 entity는 복제하지 않고 고유 슬롯의 위치를 옮기거나 명시적 원자 이동 API로 처리. 손/슬롯 동시 소유, 물품 손실 금지. 출구 정체 시 쌓임/정지는 개발 정책이며 원작 확정값으로 쓰지 않는다. 벨트 2개의 진행 방향은 반대다. belt 회색 표면만 그려놓고 구현 완료로 쓰지 않는다.
5. Scene은 기존 장비 라이브러리와 가벼운 임시 발판 geometry로 먼저 연결한다. Astra가 별도 Blender 모델을 `build/submissions/astra-kevin-platform/v1/`에 제작 중이니 원본/스크립트를 건드리거나 다시 모델링하지 않는다. 후보 GLB 준비를 기다리지 말고 조리 흐름을 진행한다. 고정 바닥/물 색으로 통행 구역을 구분한다.

앱 통합용 새 API(기존 회전섬 API는 보존):
```ts
isMovingPlatformCourseActive():boolean; // 회전섬 또는 새 셔틀
isCoursePositionWalkable(x:number,z:number):boolean; // 두 코스 공통, 일반 코스 true
consumePlatformRiderPoses():readonly {readonly actorId:string;readonly x:number;readonly z:number;readonly yaw:number}[];
getCourseSpawnPose(actorId:string):{readonly x:number;readonly z:number;readonly yaw:number}|null;
```
`getCourseObstacles()`는 각 동적 코스의 전체 current collider, 일반 코스 기존 동작. 기존 `consumeIslandRiderPoses()`도 새 공통 queue를 소비하는 호환 alias로 유지(동일 프레임 중복 적용 금지). getCourseSpawnPose는 발판의 안전한 접안 시작점으로 chef1/chef2를 나눠 제안하며 일반 코스는 null. 앱 코스 전환 연결은 OpenCode 후속 작업으로 맡긴다. API 변경 필요 시 Astra에게 즉시 알린다.

원작 Kevin 전체 완성/QA PASS를 주장하지 않는다. 새 timer/RAF/audio/패키지 금지. 구현 후 파일·API·미구현 사항만 짧게 worker_done.
