# World 4 (Story 4-3, 4-4, 4-5, 4-6) 공용 씬 통합 결과 (구현 완료 / 검증 대기)

- **상태**: **구현 완료 / 검증 대기** (`AGENTS.md` 및 지침에 따라 테스트·타입 검사(`tsc`)·린트·빌드·브라우저 QA·온라인 조회·커밋 미실행)
- **소유 및 수정/생성 파일**:
  - 수정: `src/visual/kitchen/Kitchen34InteractiveScene.ts` (디스크 상의 Copilot 미완료 부분 편집에서 이어서 완료, 누락된 `DLC_REQUIRED_STATION_IDS` 선언 헤더 복구 및 기존 감사 완료 씬·코옵 변경 전부 유지)
  - 생성: `ops/dispatch/2026-11-18-stage36/gemini-world4-scene-result.md`
  - (신규 Three.js 절차적 모델·텍스처·이미지·Blender 에셋 제작 없음, `Kitchen34PlayController.ts` 및 다른 공용 파일 미수정)

## 1. Astra / Opus 연동용 `Kitchen34InteractiveScene` 활성화·런타임 상태 계약
`surf34-playable-integration` 워크트리(`src/visual/kitchen/Kitchen34PlayController.ts`의 `World4ScenePort`)와 일치하는 공용 메서드를 `Kitchen34InteractiveScene`에 구현 및 통지 완료(`msg_cd6e8f67e2fe`):

- **Story 4-3 (`course_story_4_3_conveyor_burger`)**:
  - `setStory43CourseActive(active: boolean): void`
  - `setStory43BeltTravel(travel: Readonly<Record<string, number>>): void` (전달된 벨트 진행량을 `story43BeltTravel` 및 `story43CourseGroup.userData.beltTravel`에 보관)
  - `getStory43BeltTravel(): Readonly<Record<string, number>>`
- **Story 4-4 (`course_story_4_4_temple_fry`)**:
  - `setStory44CourseActive(active: boolean): void`
  - `setStory44BankOffsets(offsetsZ: Readonly<Record<Story44SlidingBankId, number>>): void` (`leftBank`/`rightBank` 그룹의 Z 오프셋 실시간 반영 및 `updateMatrixWorld(true)` 수행)
- **Story 4-5 (`course_story_4_5_sushi_kitchen`)**:
  - `setStory45CourseActive(active: boolean): void`
  - `setStory45AtmosphereTime(simulationSeconds: number): void`
  - `getStory45EnvironmentLoadStatus(): Story45EnvLoadStatus | null`
- **Story 4-6 (`course_story_4_6_mine_burger`)**:
  - `setStory46CourseActive(active: boolean): void`
  - `setStory46AtmosphereTime(simulationSeconds: number): void`

## 2. 기존 에셋·레벨 모듈·공용 스테이션 홀더 연결 요약
모든 코스(`4-3`~`4-6`)에서 `mountCourseStationHolder` / `mountStaticCourseStations` 공용 홀더를 통해 기존 GLB 장비(`this.library`)·재료 상자 배지(`crateBadgeMaterials`)·엔티티 슬롯(`stationAnchors`)·선택 링(`stationObjects`)과 연결했으며, `rebuildStations()`, `syncCourseGroupVisibility()`, `dispose()` 훅을 모두 반영했습니다.

- **Story 4-3**:
  - `STORY43_STATIONS` (`26`개 스테이션)를 `this.story43CourseGroup`에 `STORY43_STATION_MODEL_TARGET_XZ_DEV` 기준으로 마운트하고, `STORY43_DOUBLE_SPAN_MODELS_DEV`(`s43_serving`, `s43_sink`)의 2칸 폭 스케일을 적용했습니다.
  - `STORY43_EXTINGUISHER_STAND_XZ_DEV`에 `mountCourseExtinguisher(...)`를 마운트하고 `isExtinguisherCourseActive()`에 `story43CourseActive`를 포함했습니다.
  - 전용 바닥/벨트 비주얼 모듈이 아직 없으므로 `syncCourseGroupVisibility()`에서 공용 `floorGroup`을 유지합니다.
- **Story 4-4**:
  - `STORY44_FIXED_STATIONS_DEV`(`16`개 고정 스테이션, `STORY44_DOUBLE_SPAN_MODELS_DEV`의 `s44_left_sink` / `s44_right_serving_hatch` 포함)를 `this.story44CourseGroup`에 마운트했습니다.
  - 외벽 반대 위상 이동 작업대 4개(`STORY44_MOVING_STATIONS_HOME_DEV`)를 `story44LeftBankGroup`(`leftBank`: `s44_left_bank_counter_1..2`)과 `story44RightBankGroup`(`rightBank`: `s44_right_bank_counter_1..2`)에 분리 마운트하여 `setStory44BankOffsets` 호출 시 작업대 홀더·초기 접시/적재 아이템 앵커·선택 링이 함께 Z축으로 이동합니다.
  - 전용 바닥/늪지 강/다리/트랙 비주얼 모듈이 없으므로 `syncCourseGroupVisibility()`에서 공용 `floorGroup`을 유지합니다.
- **Story 4-5**:
  - 기존 `Story45KitchenVisual`을 `new Story45KitchenVisual({ showFallbackStations: false, stationLibrary: null })`로 마운트하여 중복 메쉬 없이 환경(`RST_FloorPatch`, 네온 간판, 화로, 대나무 화분, 식당 배경)을 표시하고, `this.floorGroup`을 숨깁니다.
  - 16개 실제 공용 스테이션 홀더는 `mountStaticCourseStations(this.story45CourseGroup, STORY45_STATIONS_DEV, STORY45_GRID_STEP_DEV)`로 연결하고, `setStory45AtmosphereTime`으로 화로/네온 애니메이션을 동기화합니다.
- **Story 4-6**:
  - 기존 `Story46MineKitchenVisual`을 마운트하여 서/동 광산 바닥, 중앙 수로, 관측된 고정 돌다리 2개, 광산 램프를 표시하고, `this.floorGroup`을 숨깁니다.
  - 17개 실제 공용 스테이션 홀더는 `mountStaticCourseStations(this.story46CourseGroup, STORY46_STATIONS_DEV, STORY46_GRID_STEP_DEV)`로 연결하고, `setStory46AtmosphereTime`으로 램프·고정 다리 배치를 동기화합니다.

## 3. Fubuki(후부키) 후속 에셋·비주얼 작업용 미지원 비주얼 및 부족 참조 정리
1. **Story 4-3 (미지원 전용 환경 비주얼 / Blender 교체 대상)**:
   - 현재 전용 `*Visual.ts` 및 Blender 환경 GLB가 없어 시계 방향 순환 컨베이어 바닥 링(`s43_belt_north/east/south/west`), 중앙 틈(`s43_central_chasm`), 북/남 컨베이어 다리, 좌/우 주방 분할 바닥을 그리지 못하며 공용 `floorGroup` 폴백만 표시됩니다 (`setStory43BeltTravel`은 값 수신/저장까지만 연결).
   - 원작 참고 근거(`work/references/base-story-4-3-FiAP8AeMKrg/`, `STORY43_RETURN_STATUS`, `STORY43_ROUTE_STATUS`): 컨베이어 벨트 방향·속도·타일 수, 초록 쓰레기통/붉은 소화기/보라 접시 반환대 외형·역할 세부 검증 필요.
2. **Story 4-4 (미지원 전용 환경 비주얼 / Blender 교체 대상)**:
   - 현재 전용 `*Visual.ts` 및 Blender 환경 GLB가 없어 중앙 녹색 늪지 강(`STORY44_RIVER_HAZARD_ZONES_DEV`), 북/남 대나무 다리(`northBridge`, `southBridge`), 좌/우 사원 섬 바닥, 외벽 2칸 작업대 슬라이드 레일·아치 벽면이 미구현 상태이며 공용 `floorGroup` 폴백만 표시됩니다 (`setStory44BankOffsets`에 의한 4개 이동 작업대 홀더 이동은 동작).
   - 부족 참조(`work/references/base-story-4-4-7x23p4Ua1ZA/`): 480x360 정지 화상 3장 외 전체 영상 미확인으로 좌/우 상단·하단 주황 스테이션의 정확한 상자/튀김기 구별, 우측 하단 배식구·반환대 모델, 우상단 붉은 소품의 소화기 여부, 외벽 이동 주기·트랙 구조 추가 근거 필요.
3. **Story 4-5 (`Story45KitchenVisual` 및 스테이션 후보 검증)**:
   - 환경 GLB(`RestaurantEnvironmentAsset`) 로드 실패 시 절차적 폴백이 동작하지만 Blender 교체 에셋 연결은 Fubuki 소관입니다.
   - 부족 참조(`STORY45_SOURCE_METADATA`): 저해상도 3장 기준 `shrimp` 상자, 우측 회색 설비(`sink`/`dirtyPlateReturn`), 좌/우 열 조리대(`hotStation`)의 정확한 원작 장비 기종 및 바닥 6개 발광 구역/중앙 패드의 기믹 여부 확인 필요.
4. **Story 4-6 (`Story46MineKitchenVisual` 및 다리·스테이션 후보 검증)**:
   - 두 중앙 다리(`northCrossing`, `southCrossing`)의 이동 여부/경로가 스틸 3장에서 증명되지 않아 현재 고정 위치(`observedPoseDev`)로만 유지됩니다.
   - 부족 참조(`STORY46_SOURCE_METADATA`): 버거 상자(`bun`/`beef`/`cheese`/`lettuce`/`tomato`) 5종 매핑, 서측 미확정 설비(`sink`/`return`/`trash`), 광산 전용 Blender 환경/다리 에셋 근거 필요.

## 4. 후부키(Fubuki) QA 검수 항목
- `tsc --noEmit` 및 `Kitchen34InteractiveScene.ts` 통합 빌드/렌더링 확인(`DLC_REQUIRED_STATION_IDS` 선언 복구 포함).
- `course_story_4_3_conveyor_burger`, `course_story_4_4_temple_fry`, `course_story_4_5_sushi_kitchen`, `course_story_4_6_mine_burger` 각각 활성화/비활성화·재빌드(`rebuildStations()`)·`dispose()` 전환 시 스테이션 홀더·선택 링·엔티티·소화기 누수/잔류 없음 확인.
- Story 4-4 `setStory44BankOffsets` 호출 시 좌/우 이동 작업대 홀더, 거치 접시/재료, `selectionRing`의 실시간 Z축 동반 이동 확인.
