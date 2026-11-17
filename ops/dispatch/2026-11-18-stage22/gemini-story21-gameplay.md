# 구현: Story 2-1 이동 뗏목·투척 튀김 주방

1-4 완료 보고를 수신했고 Astra가 main에 통합한다. 다음 소유: 새 `src/visual/levels/Story21KitchenCourse.ts`, 필요 시 새 `Story21RiverMotion.ts`, `src/visual/kitchen/Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, 필요한 `KitchenExtinguisherState.ts`, 결과서 `ops/dispatch/2026-11-18-stage22/gemini-story21-gameplay-result.md`(8줄 이하). 앱/카메라/MovementController/캠페인/라운드/공유 Story21KitchenLayout.ts/visual/asset/배경 파일 수정 금지. commit/push Astra.

`story21-reference-notes.md`, 지정된 원본 PNG, 이미 작성된 `Story21KitchenLayout.ts`를 읽고 실제 2-1을 연결한다. 기존 1-1~1-6과 개발 코스 보존, 검증 루프 금지.

## 배치

course `course_story_2_1_river_fry`, 표시 `스토리 2-1 · 강 위의 튀김 주방`, recipes base.fried.potato/chicken/combo. 움직이는 prep와 고정 기준 cook 두 뗏목. 공유 개발 치수·bounds 사용. getter getCourseMovementBounds/getCourseViewBounds/custom-layout/moving-platform/throw-floor/spawn/snapshot/reset/dispose에 연결한다.

prep 로컬: 8타일 상단 가로 줄의 x=-2.45,-1.75,-1.05,-.35,.35,1.05,1.75,2.45, z=-.7. 도마는 x±1.05. 양쪽 끝 x±2.45에서 z=0,.7까지 내려와 U자, 아래 면은 열림. cook 로컬: 아래 줄 z1.05, 왼쪽 corner -2.8, fryer -2.1, chicken -1.4, serving -.35(가로 2타일), return .7, potato1.4, fryer2.1, corner2.8. 왼쪽 x-2.8에 stand z-1.05, plate1 z-.35, plate2 z.35. 오른쪽 x2.8에 plate3 z-1.05, plate4 z-.35, trash z.35. 배식구는 실제 폭 1.4를 collider/model scale에 반영하고 나머지 타일 .7. stand/return ID는 공유 상수 사용. 재료상자 chicken/potato, 용기 fry_basket_1/2와 plate1..4 고유 ID.

위치/장비는 raft-local로 저장하고 scene anchor와 activeStationMap/world positions가 같은 부모 변환을 따르게 한다. prep 모든 작업대/도마가 뗏목과 함께 이동한다. cook center는 공유 (0,1.75), 움직이지 않는다. 소화기를 cook stand의 고유 도구로 연결한다. sink가 없는 관찰에 맞춰 requiresWashOnReturn:false 개발 정책 사용, 지연은 기존 DEV로 표시한다. continuous orders/round gates는 기존 공통 경로 사용.

## 이동·투척 연결

PeriodicAxisMotion 2개 또는 새 상태로 shared X/Z DEV 경로를 simulation dt에서 진행한다. READY/PAUSE/ENDED 정지, reset/코스 전환 초기화. 뗏목의 두 축 변위에 대해 해당 raft 위 두 셰프의 최신 local poses를 운반하고 consumePlatformRiderPoses로 앱에 전달한다. 상단/하단 셰프가 물 위로 걸어 건너지 못하도록 두 floor 영역으로 walkability를 구성한다. 고정 세계 경계에 움직이는 상단 chef가 잘려 나가지 않도록 course bounds 적용. 기존 1-5·셔틀 운반 로직을 재사용하되 Z-only 가정은 복사하지 않는다.

날아가는 개별 재료는 world 궤적을 유지하고 현재 움직이는 prep counter/board 또는 빈손 셰프에 도착하도록 한다. 바닥에 떨어진 WORLD 재료는 해당 raft-local 위치를 기록해 뗏목을 따라가고, 물에 떨어진 경우 기존 안전한 loss 경로 사용. 투척/잡기/내려놓기에서 소유 중복·ID 복제를 만들지 않는다. 실제 원작 투척 거리와 물 손실 타이밍은 DEV로 분리한다. 튀긴 음식/접시/용기의 투척 허용 여부를 원본 raw-only 안내와 맞추고, 기존 정책과 충돌이 있으면 좁은 실제 수정 또는 구체적 남은 동작을 보고한다.

## Visual 계약

OMH가 다음 파일을 맡게 된다(도착 전 계약으로 연결): `Story21RiverVisual.ts`.
`new Story21RiverVisual(initialPrepPose:{x:number;z:number}, options?:{glbUrl?:string|null})`
공개 `root`, `prepRaftGroup`, `cookRaftGroup`, `setPrepPose(pose:{x:number;z:number}):void`, `setFlowDistance(distance:number):void`, `getGlbLoadStatus()`, `getGlbLoadError()`, `dispose()`.
각 group은 deck-local 좌표와 바닥Y0, cookgroup은 공유 center로 이미 설정된다. scene에서 장비/anchor를 해당 group에 추가한다. Gemini는 visual파일을 만들거나 수정하지 않는다. Astra Blender shell의 asset URL `/assets/astra/story21-river-rafts-v1.glb`, roots S21_PrepRaft/S21_CookRaft. GLB 늦거나 실패해도 fallback으로 플레이를 이어간다. environment는 OMH RiverEnvironmentVisual이 제공한다.

Copilot이 `course_story_2_1_river_fry` 시작 전 투척 안내를 앱에 연결해 두었고 다음에 candidate 진입/140초 DEV 라운드를 추가한다. 앱을 수정하지 않는다.

코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 잠금/수락/오디오 보호. 구현 완료 / 검증 대기 및 worker_done.
