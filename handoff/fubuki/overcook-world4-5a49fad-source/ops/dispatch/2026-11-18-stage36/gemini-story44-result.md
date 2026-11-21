# Story 4-4 레이아웃 및 코스 데이터 구현 결과 (구현 완료 / 검증 대기)

- **상태**: **구현 완료 / 검증 대기** (`AGENTS.md` 및 지침에 따라 테스트·타입 검사(`tsc`)·린트·빌드·브라우저 QA·커밋 미실행)
- **코스 ID / 제목**: `course_story_4_4_temple_fry` / `스토리 4-4 · 늪지 사원 튀김 주방`
- **생성 파일**:
  - `src/visual/levels/Story44KitchenLayout.ts`
  - `src/visual/levels/Story44KitchenCourse.ts`
  - `ops/dispatch/2026-11-18-stage36/gemini-story44-result.md`
  - (공유 컨트롤러/런타임 파일 수정 없음)
- **참조 자료**: `work/references/base-story-4-4-7x23p4Ua1ZA/SOURCE.md` (`https://youtu.be/7x23p4Ua1ZA`, `https://overcooked.greeny.dev/overcooked-2/story/4-4/2p`), `preview-1.jpg`, `preview-2.jpg`, `preview-3.jpg`

## 1. 스틸 프레임 직접 관찰 근거 (`preview-1.jpg` ~ `preview-3.jpg`)
- **`preview-1.jpg` (`預備?`, 점수 `0`, 남은 시간 `03:30` = `210`초)**:
  - 중앙 녹색 늪지 강을 사이에 두고 좌측(`leftKitchen`)·우측(`rightKitchen`) 2개의 고정 주방 구역과 이를 가로지르는 상·하 2개의 고정 목재/대나무 다리(`northBridge`, `southBridge`) 확인.
  - 각 주방 중앙 바닥에 단독 도마 1개씩(`s44_left_board`, `s44_right_board`) 고정 배치 확인.
  - 좌측 주방 상단 벽면에 2칸 너비 파란 싱크대·건조대(`s44_left_sink`) 확인.
  - 좌측 외벽 이동 2칸 작업대 묶음(`leftBank`: 남쪽 위치, 깨끗한 흰 접시 1개 `plate_1`)과 우측 외벽 이동 2칸 작업대 묶음(`rightBank`: 북쪽 위치, 깨끗한 흰 접시 2개 `plate_2`, `plate_3`) 확인.
- **`preview-2.jpg` (남은 시간 `01:27` = `87`초, 점수 `728`, 콤보 `x4`)**:
  - 좌상단 주문 카드 2장 확인: `base.fried.chicken`(닭고기), `base.fried.combo`(닭고기 + 감자).
  - 좌측 도마에서 감자 손질 진행(초록 진행 바) 확인 및 우측 상단 주황 조리기(`fryerTwo`)에서 조리 진행 바 및 튀김 버블 확인.
  - 외벽 2칸 작업대 묶음이 `preview-1.jpg` 대비 반대 위치로 이동 확인(`leftBank` 북쪽 이동, `rightBank` 남쪽 이동).
- **`preview-3.jpg` (`4-4` 결과 화면)**:
  - 2인 플레이어 별 기준 점수 `[220, 280, 380, 800]` 확인.

## 2. 추론 / `_DEV` 가정 및 미관찰·누락 항목
1. **캡처 시점 및 실측 수치 누락 (`SOURCE.md`)**: 3장 스틸의 정확한 유튜브 재생 시각 및 게임 내 타일 실측 수치는 미확인. 모든 그리드 간격(`0.7`), 섬 크기(`4.2 × 7.0`), 다리 위치/폭(`2.8 × 1.4`), 경계(`STORY44_MOVEMENT_BOUNDS_DEV`, `STORY44_THROW_BOUNDS_DEV`, `STORY44_VIEW_BOUNDS_DEV`), 작업 높이(`workY`), 스폰 오프셋(`STORY44_SPAWN_POSES_DEV`)은 authored `_DEV` 값.
2. **후보 레시피 미확인 (`STORY44_CANDIDATE_FRIED_RECIPE_IDS`)**: `preview-2.jpg`에서 `base.fried.chicken`, `base.fried.combo`만 직접 관찰됨. 감자(`potato`) 재료 등장에 따라 `base.fried.potato`를 후보 레시피로 포함했으나 전체 영상 주문 로그 대조 필요.
3. **480x360 해상도 압축에 따른 외곽 스테이션 세부 식별 한계 (`STORY44_CRATE_INGREDIENT_STATUS`)**:
   - 좌측 상단/하단·우측 상단 주황 프레임 유닛 중 어느 위치가 정확한 `chicken`/`potato` 상자 및 `fryerOne`인지, 좌상·우상 구석 어두운 칸(`northWestTrash`, `northEastTrash`)의 정확한 쓰레기통 여부, 우측 하단 2칸 회색 유닛(`servingHatch`)과 인접 원형 패드(`dirtyPlateReturn`) 역할은 플레이 가능한 구성 기준 추론(`_DEV`) 배치이며 원작 클로즈업 확인 필요.
4. **외벽 이동 작업대 동작 미관찰 (`STORY44_SLIDING_BANKS_DEV`)**: `03:30`과 `01:27`의 양끝 정지 포즈만 확인되어, 실제 왕복 주기, 정지 대기 시간(`holdSecondsDev = 12`), 이동 속도(`travelSecondsDev = 4`), 벽면 통과/접시 적재 중 충돌·차단 규칙은 미관찰 `_DEV`.
5. **소화기 및 소모/시간 규칙 미확인 (`STORY44_EXTINGUISHER_STATUS`, `STORY44_WASHING_POLICY`)**: `preview-1.jpg` 우측 상단 구석에 붉은 세로 소품이 일부 보이나 소화기 상호작용 장치 여부는 미확인(미배치). 초기 접시 스택 수량(`>1`), 세척/접시 반환/손질/튀김 소요 시간(`washDurationTicksDev = 2`, `returnDelayTicksDev = 4`), 강 낙하·리스폰 규칙, 1P/3P/4P 별 기준 점수는 스틸 3장에서 관찰 불가.

## 3. 내보내기(Exports) 요약
- `Story44KitchenLayout.ts`: `STORY44_COURSE_ID`, `STORY44_RECIPE_IDS`, `STORY44_OBSERVED_ORDER_RECIPE_IDS`, `STORY44_CANDIDATE_FRIED_RECIPE_IDS`, `STORY44_INITIAL_ORDER_RECIPE_IDS`, `STORY44_CRATE_INGREDIENTS`, `STORY44_FLOOR_RECTS_DEV`, `STORY44_BRIDGE_RECTS_DEV`, `STORY44_RIVER_HAZARD_ZONES_DEV`, `STORY44_STATION_IDS`, `STORY44_SLIDING_BANKS_DEV`, `STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV`, `STORY44_SLIDING_BANK_SHIFTED_OFFSETS_DEV`, `STORY44_STAR_THRESHOLDS_2P_OBSERVED`, `STORY44_SOURCE_METADATA`, `story44FloorRectAt`, `isStory44PointWalkable`.
- `Story44KitchenCourse.ts`: `STORY44_COURSE_TITLE_KO`, `STORY44_TIMER_POLICY`, `STORY44_WASHING_POLICY`, `STORY44_DOUBLE_SPAN_MODELS_DEV`, `STORY44_STATIONS_DEV`, `STORY44_FIXED_STATIONS_DEV`, `STORY44_MOVING_STATIONS_HOME_DEV`, `STORY44_COLLISION_BOXES_DEV`, `STORY44_FIXED_COLLISION_BOXES_DEV`, `STORY44_MOVING_COLLISION_BOXES_HOME_DEV`, `STORY44_SPAWN_POSES_DEV`, `STORY44_COURSE_METADATA`, `story44StationsAt`, `story44CollidersAt`, `getStory44SpawnForIndex`, `getStory44CourseSpawnPose`.

## 4. 후부키(Fubuki) 검수 요청 사항
- `tsc --noEmit` 및 프로젝트 정적/유닛 검사를 통한 `Story44KitchenLayout.ts`, `Story44KitchenCourse.ts` 타입 무결성·충돌 박스 비중복·`isStory44PointWalkable` 확인
- 전체 원작 영상/참고 자료와 대조하여 외곽 상자·튀김기·배식구·쓰레기통·소화기 위치 및 `base.fried.potato` 주문 등장·외벽 이동 작업대 주기 확인
