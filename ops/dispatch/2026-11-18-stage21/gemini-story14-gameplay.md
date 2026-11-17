# 구현: Story 1-4 고정 섬과 바닥 컨베이어

1-3 완료분은 main c1dd1e1에 반영했다. 이어서 실제 1-4 플레이를 구현한다. 소유: 새 `src/visual/levels/Story14KitchenCourse.ts`, 새 `src/visual/levels/FloorConveyorMotion.ts`, `src/visual/kitchen/Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, 필요한 `KitchenExtinguisherState.ts`, 결과서 `ops/dispatch/2026-11-18-stage21/gemini-story14-gameplay-result.md`(8줄 이하). 앱/MovementController/camera/캠페인/라운드/HUD/Story14KitchenLayout.ts/Story14KitchenVisual.ts 수정 금지. commit/push Astra.

## 공유 계약

`story14-reference-notes.md`와 `src/visual/levels/Story14KitchenLayout.ts`를 입력으로 사용한다. 공유 상수 파일은 이미 작성되어 있다. course `course_story_1_4_sushi_conveyors`, 표시 `스토리 1-4 · 컨베이어 초밥 주방`, 생선 초밥·오이 초밥. 모든 치수/벨트 속도/방향은 DEV. OMH가 배경을 만들고 Copilot이 앱 이동 범위와 진입을 연결한다. 서로 파일을 수정하지 않는다.

- controller 공개 `getCourseMovementBounds(): {minX:number;maxX:number;minZ:number;maxZ:number}|null` 추가. 1-4에서는 STORY14_MOVEMENT_BOUNDS_DEV, 나머지 null(기존값 보존).
- controller 공개 `getCourseViewBounds(): {minX:number;maxX:number;minY:number;maxY:number;minZ:number;maxZ:number}|null` 추가. 1-4에서는 STORY14_VIEW_BOUNDS_DEV, 나머지 null.
- OMH visual 계약: `new Story14KitchenVisual(options?:{includeFallbackExtinguisher?:boolean})`, `root`, `getEnvironmentLoadStatus()`, `setBeltTravel(travel:Readonly<Record<string,number>>):void`, `dispose()`. travel은 각 벨트가 흐른 부호 있는 거리(units), wall clock 금지. 파일 도착 전에 이 계약으로 연결한다.

## 배치 및 상호작용

Story13 패턴으로 preset/registry/reset/activeStationMap/crates/장비 mount/snapshot/spawn/walkable/obstacles/투척 바닥/소화기/전환/dispose를 연결한다. 고정 고리 2개, 한 변 4타일(공유 offsets), 내부 바위 장식은 진입 불가, 안쪽 세로 면에 접시 각각 2개. 도마 2개, 냄비/화구 3개, 생선/오이/김/쌀, sink+return+serve+trash. requiresWashOnReturn:true, 지속 주문 스케줄러 재사용. 소화기 단일 도구를 1-4 stand로 확장한다. 각 코스 전환 시 소화기/벨트 누적을 초기화한다.

상단 묶음 좌표 제안: 생선(-.66,-3.3)/오이(-.66,-2.64), 화분(0,-3.3)/소화기(0,-2.64), 빈 작업대(.66,-3.3)/도마(.66,-2.64). 좌측 상자 x-4.42 김 z-3.3/쌀 z-2.64, 우상 도마 x4.42 z-3.3. 나머지 외곽 설비는 원본 관찰 배치를 보존하면서 x±4.42 또는 하단 z3.72에 배치하되 셰프 반지름 .3과 접근 통로가 유지되도록 개발 좌표를 결정한다. 두 셰프 상단 좌우에 서로 다른 빈 공간으로 spawn. 모델 크기 .66 맞춤, 고유 plate1..4/pot1..3 유지.

## 바닥 컨베이어

기존 ConveyorLaneState는 음식 대기열이므로 바닥 벨트와 혼동하지 않는다. 새 FloorConveyorMotion은 공유 벨트 사각형/velocity를 받아 simulation dt로 이동량과 시각 travel을 산출한다. 벨트는 고정된 바닥 영역이다. 추가 RAF/Date.now/타이머 없음.

- 활성·비활성 두 셰프 모두 벨트 위에서 입력 없이 밀린다. player movement와 별개로 controller가 가진 최신 chef poses를 기준으로 한 프레임 한 번 적용한다. 기존 consumePlatformRiderPoses() 반환 경로를 재사용하여 앱이 두 셰프의 최종 위치를 받게 한다. **이 맵은 isCustomLayoutCourseActive true, isMovingPlatformCourseActive false**; Copilot이 포즈 소비 게이트를 모든 custom layout으로 확장한다.
- 이동은 .12 이하 substep, 레벨의 실제 장애물/방 경계/다른 셰프 몸체를 고려해 벽을 뚫거나 끝에서 순간이동하지 않게 한다. 셰프 yaw는 강제로 돌리지 않는다. READY/PAUSED/ENDED의 dt0은 정지한다. 손에 든 음식과 소화기는 셰프 socket을 따라간다.
- 바닥에 떨어진 개별 재료의 벨트 운반도 기존 floor item ownership 위치 경로에 연결한다. WORLD 소유/고유 ID 보존, 비행 중 재료와 고정 counter 위 재료에는 적용하지 않는다. collider 충돌 시 정지/미끄럼, 벨트 끝에서는 바닥에 유지하며 삭제/복제하지 않는다. API 제약이 있으면 구체적인 남은 동작을 결과에 적되 셰프 벨트부터 실제 연결한다.
- 실제 시뮬레이션 시간으로 누적한 belt travel을 scene visual로 전달한다. pause/종료에서는 멈추고 retry/course reset에서는 0이다. 방향·속도·재료 운반은 검증 전 DEV 정책으로 snapshot에 표시한다.

코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 잠금/수락 파일과 오디오 보호. 구현 완료 / 검증 대기, 정확한 수정 파일과 후부키 확인 항목을 worker_done으로 보고한다.
