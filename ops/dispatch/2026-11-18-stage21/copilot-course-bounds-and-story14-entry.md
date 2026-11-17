# 구현: 맵별 이동·화면 범위와 Story 1-4 진입

패드 pause 완료분은 main c1dd1e1에 반영했다. 소유: `src/visual/movement/MovementController.ts`, `src/visual/camera/KitchenCameraRig.ts`, `src/visual/story16/Story16PlayableApp.ts`, `src/visual/campaign/CampaignLevelCatalog.ts`, `KitchenCampaignRound.ts`, `public/prototype.html`, 결과서 `ops/dispatch/2026-11-18-stage21/copilot-course-bounds-and-story14-entry-result.md`(7줄 이하). controller/scene/맵/벨트 state/visual/HUD 수정 금지. commit/push Astra.

1-4는 고정 섬 2개와 바닥 벨트가 있는 넓은 맵이다. 공유 `Story14KitchenLayout.ts`는 이미 존재한다. Gemini가 controller에 아래 API를 추가하므로 파일을 기다리거나 수정하지 말고 optional port로 앱을 연결한다.
- `getCourseMovementBounds(): {minX:number;maxX:number;minZ:number;maxZ:number}|null`
- `getCourseViewBounds(): {minX:number;maxX:number;minY:number;maxY:number;minZ:number;maxZ:number}|null`
1-4만 새 범위를 반환하며 나머지는 null로 기존 범위를 유지한다.

## 이동과 카메라

- MovementController에 `setBoundsOverride(bounds:{minX:number;maxX:number;minZ:number;maxZ:number}|null)` 추가. 유한하며 min<max일 때 복사하여 사용, null/무효는 기존 config 범위로 복원. resolveCollisions의 substep clamp가 override를 사용한다. 기존 step 인수와 기본 동작은 보존한다.
- 앱에서 kitchen movement를 생성·재생성하거나 코스를 선택/재시작할 때 controller 범위를 적용한다. 다른 코스와 원래 1-6으로 돌아오면 override를 비운다. 활성/비활성 셰프의 범위 처리 모두 같은 출처를 사용하고 -3.9/3.9 하드코딩이 1-4를 잘라내지 않게 연결 지점을 수정한다.
- CameraRig에 `setWorldBounds(bounds:{minX:number;maxX:number;minY:number;maxY:number;minZ:number;maxZ:number}|null)` 추가. 유효한 범위 복사, null은 원래 -5.45..5.45/-0.2..1.65/-4.45..4.45 복원. 변경 시 기존 resize 경로를 호출하여 가로/세로/전체 화면 프레임 계산을 재사용한다. 새로운 camera/RAF 없음. 앱이 코스 선택/재시작/원래1-6 복귀에서 적용한다.
- Gemini가 바닥 벨트로 두 셰프를 밀고 기존 `consumePlatformRiderPoses()`로 포즈를 보낸다. 1-4는 isMovingPlatformCourseActive=false이므로, **포즈 소비 부분만** 모든 custom layout에서도 처리되도록 넓힌다. 이동 섬 전용 분기까지 강제로 켜지 않는다. 일반 1-1/1-2/1-3에서는 배열이 비어 있으므로 기존대로다. 이동 뒤 active/inactive transforms·visuals·controller pose 동기화를 기존 경로에 맞춘다.

## 진입

`course_story_1_4_sushi_conveyors`를 story-1-4 candidate로 연결하고 기존 스타일의 미리 플레이 카드 추가. 라운드 210초 development(영상 READY03:30 관찰, 트리거/난이도 규칙 미검증). 별점 null/completed false 정책을 유지하고 기존 공통 시작·종료·재시작·저장 사용. 기존 1-1/1-2/1-3/1-5/원래1-6 보존.

코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 잠금/수락 파일 보호. 구현 완료 / 검증 대기 및 worker_done.
