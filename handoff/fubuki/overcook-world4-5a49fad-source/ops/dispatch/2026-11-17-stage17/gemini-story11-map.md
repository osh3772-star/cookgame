# 구현: 본편 1-1 사시미 주방

투척 결과는 main 8ea39f6에 통합했다. 다음 실제 맵을 이어서 구현한다. 독점 파일: 새 `src/visual/levels/Story11KitchenCourse.ts`, `Story11KitchenVisual.ts`, 기존 `src/visual/kitchen/Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, 필요한 맵별 접시 정책 연결에 한해 `kitchen-simulation.ts`. 결과서 `ops/dispatch/2026-11-17-stage17/gemini-story11-map-result.md` 8줄 이하. 앱/입력/캠페인/라운드는 Copilot 소유이므로 수정 금지. 기존 1-6 및 잠금/수락 파일 보호. commit/push Astra.

입력 `ops/dispatch/2026-11-17-stage17/story11-reference-notes.md`와 그 00:14 이미지. 확인된 배치로 실제 플레이 가능한 코스를 만든다. 고정 ID `course_story_1_1_sashimi`, 이름 `스토리 1-1 · 사시미 주방`, recipeIds `base.sashimi.fish`, `base.sashimi.shrimp`만. 좌 생선/우 새우 crate assignment는 명시하고 기존 6원소 tuple 순환 때문에 재료가 바뀌지 않게 한다.

- 새 배치 모듈에 station 배열/정적 collider/스폰/보행 bounds를 하나의 출처로 둔다. 기존 전역 x ±3.9,z ±3.5 범위에 맞추며 모든 치수는 `_DEV`. 중앙 **2칸짜리 섬 2개**와 4개 초기 접시, 열린 가운데 통로, 아래 좌우 도마 각 2개. 좌상 쓰레기통, 왼쪽 생선, 오른쪽 배식/접시 위치/새우. 상단 중앙 출입문, 아래 중앙 넓은 열린 바닥. 원본에 없는 싱크/화구/긴 중앙벽을 만들지 않는다. 보행 통로는 셰프 지름보다 넓게 둔다.
- 기존 장비/음식 모델과 recipe 흐름을 재사용해 집기→도마 썰기→접시 담기→배식을 연결. 접시는 중앙 4개로 시작한다. 싱크가 없는 이 맵만 사용한 접시가 오른쪽 접시 위치에 **깨끗하게 반환**되도록 맵별 개발 정책을 연결한다. 기존 모든 맵의 dirty/세척 정책은 보존. 무한 새 접시 생성이나 기존 접시 ID 복제 금지. 반환 칸 점유 시 기존 티켓 큐에 유지하고 빈 뒤 도착. 반환 지연은 개발값, 원작 관찰 사실로 쓰지 않는다.
- `KITCHEN34_COURSE_PRESETS`, reset/selectCourse/station map/scene equipment mounting/spawn/obstacles/walkable 등 공통 API에 연결. 정적인 맵이어도 앱이 기본 개발주방 장애물 대신 이 코스 collider/spawn을 사용해야 한다. isMovingPlatformCourseActive라는 기존 이름을 단순히 따라 정적 맵 이동을 활성화하지 말고, 필요한 경우 `isCustomLayoutCourseActive()` 같은 일반 API를 추가하고 Copilot에 정확한 연결 방법을 보고한다. 통로/장비 collider/throw 착지/바닥 회수 모두 같은 bounds/좌표를 사용한다.
- Three 자체 geometry로 목재 카운터/타일바닥/외곽 식당 테두리를 구성. 화면 하단 전경은 낮게 두고 플레이 공간을 가리지 않는다. 기존 1-5/회전섬/셔틀과 전환 시 이전 floor/decor/equipment 정리, reset/dispose 및 공유 asset 자원 보호. 새 패키지/RAF/timer/audio 없음.

모든 픽셀은 참고만, 복사 배포 금지. 원작 수치 미확인으로 멈추지 말고 개발값을 명시해 구현. 테스트/타입체크/린트/빌드/브라우저 QA/리뷰 루프 금지. 구현 완료 / 검증 대기 및 worker_done. 후부키 검수 항목은 결과서에 짧게 남긴다.
