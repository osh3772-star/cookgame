# Stage 28 — Story 3-1 순수 공유 레이아웃 및 코스 데이터 구현 보고

- **상태**: `구현 완료 / 검증 대기`
- **Task ID**: `task_7105c16e5786`
- **Dispatch ID**: `ctx_2e3d15bf5d24`
- **대상 코스**: `course_story_3_1_castle_pizza` (`스토리 3-1 · 성 내부 피자 주방`)
- **레시피**: `base.pizza.cheese` (`pizza_dough`, `tomato`, `cheese` / `'plate'` 용기)

---

## 1. 생성 파일 (소유 범위 한정)

1. `src/visual/levels/Story31KitchenLayout.ts` (신규)
2. `src/visual/levels/Story31KitchenCourse.ts` (신규)
3. `ops/dispatch/2026-11-18-stage28/gemini-story31-course-data-result.md` (본 결과 보고서)

> **수정 제한 준수**: 씬(`Scene`), 컨트롤러(`Controller`), 엔진/시뮬레이션(`kitchen-core.ts`, `kitchen-simulation.ts`), 비주얼/UI, 기존 코스 데이터, 잠금 파일은 일체 수정하지 않았습니다.

---

## 2. 공유 레이아웃 Export (`src/visual/levels/Story31KitchenLayout.ts`)

| Export 이름 | 정의 / 좌표 및 높이 | 비고 |
| --- | --- | --- |
| `STORY31_COURSE_ID` | `'course_story_3_1_castle_pizza'` | 코스 식별자 |
| `STORY31_RECIPE_IDS` | `['base.pizza.cheese'] as const` | 치즈 피자 단일 레시피 |
| `STORY31_GRID_STEP_DEV` | `0.7` | 타일 그리드 간격 |
| `STORY31_STATION_MODEL_TARGET_XZ_DEV` | `0.7` | 스테이션 모델 XZ 기준 크기 |
| `Story31SurfaceId` | `'main' \| 'service'` | 층별 표면 ID 타입 |
| `STORY31_MAIN_FLOOR_DEV` | `{ x: 0, y: 0, z: 2.1, width: 11.2, depth: 4.2 }` | x `[-5.6, 5.6]`, z `[0.0, 4.2]`, `y = 0` |
| `STORY31_SERVICE_FLOOR_DEV` | `{ x: -2.45, y: 0.7, z: -2.8, width: 4.9, depth: 2.8 }` | x `[-4.9, 0.0]`, z `[-4.2, -1.4]`, `y = 0.7` |
| `STORY31_STAIRS_DEV` | `{ x: -0.7, z: -0.7, width: 1.4, depth: 1.4, minX: -1.4, maxX: 0, minZ: -1.4, maxZ: 0, southY: 0, northY: 0.7, slopePerUnitZ: -0.5 }` | 주방(`y=0`) ↔ 상부 서비스(`y=0.7`) 경사로 |
| `STORY31_MOVEMENT_BOUNDS_DEV` | `{ minX: -5.6, maxX: 5.6, minZ: -4.2, maxZ: 4.2 }` | 이동 경계(우측 객석 `x > 0, z < 0` 비보행 영역 제외) |
| `STORY31_VIEW_BOUNDS_DEV` | `{ minX: -6.8, maxX: 6.8, minY: -1.2, maxY: 3.4, minZ: -5.4, maxZ: 5.4 }` | 카메라/뷰 경계 |
| `STORY31_PLATE_RETURN_ID` | `'s31_plate_return'` | 접시 반환 ID 상수 |
| `STORY31_EXTINGUISHER_STAND_ID` | `'s31_extinguisher_stand'` | 소화기 거치 카운터 ID |
| `SERVICE_PAD_PENDING_DEV` | `{ id: 's31_service_pad_pending', status: 'pending_function_observation', surface: 'service', x: -2.45, y: 0.7, z: -1.75, width: 0.7, depth: 0.7 }` | 미확정 보라색 패드(별도 export, `return_station` 단정 금지) |
| `STORY31_SERVING_PROVISIONAL_DEV` | `{ id: 's31_serving_provisional', status: 'provisional_awaiting_serve_observation', surface: 'service', x: -0.35, y: 0.7, z: -2.8, width: 0.7, depth: 1.4, rotationY: -Math.PI / 2 }` | 잠정 동측 서빙 해치/클로슈(별도 export) |

---

## 3. 코스 데이터 Export (`src/visual/levels/Story31KitchenCourse.ts`)

`Story31KitchenLayout.ts`의 모든 export를 re-export하며 아래 순수 코스 데이터를 제공합니다.

- **상수 / 메타데이터**:
  - `STORY31_COURSE_TITLE_KO`: `'스토리 3-1 · 성 내부 피자 주방'`
  - `STORY31_CRATE_INGREDIENTS`
  - `STORY31_EXTINGUISHER_STAND_XZ_DEV`, `STORY31_EXTINGUISHER_STAND_WORLD_POSE_DEV`
  - `STORY31_REQUIRES_WASH_ON_RETURN` (`true`), `STORY31_WASH_DURATION_TICKS_DEV` (`2`), `STORY31_RETURN_DELAY_TICKS_DEV` (`4`), `STORY31_ROUND_DURATION_SECONDS_DEV` (`210` / 03:30)
  - `STORY31_DOUBLE_SPAN_STATION_HALF_XZ_DEV`, `STORY31_DOUBLE_SPAN_MODELS_DEV`
  - `STORY31_COURSE_METADATA`: `requiresWashOnReturn: true`, `washDurationTicksDev: 2`, `returnDelayTicksDev: 4`, `roundDurationSecondsDev: 210`, `confirmedPlateCount: 3`, `confirmedOvenCount: 2`, `plateReturnStatus: 'pending_purple_pad_observation'`, `servingStatus: 'provisional_vertical_hatch_awaiting_observation'`
- **확정 스테이션 (`STORY31_STATIONS`, 총 37개 = `main` 31개 + `service` 6개)**:
  - **Main 층 (`y = 0`, 31개)**:
    - 북서 상단 바 (`z = 0.35`): `s31_main_nw_corner` (`-5.25`), `s31_plate_1` (`-4.55`, `plate_1`), `s31_crate_tomato` (`-3.85`, `'tomato'`), `s31_plate_2` (`-3.15`, `plate_2`), `s31_left_top_corner` (`-2.45`)
    - 중앙 세로 칸막이 도마열 (`x = -2.45`, 남측 통로 `z = 3.15` 개방): `s31_board_1` (`z = 1.05`), `s31_board_2` (`1.75`), `s31_board_3` (`2.45`)
    - 북동 상단 바 (`z = 0.35`, 계단 `x in [-1.4, 0.0]` 우측): `s31_oven_1` (`x = 0.35`, `workPoint y = 0.82`), `s31_oven_2` (`1.05`, `workPoint y = 0.82`), `s31_main_north_1`~`s31_main_north_5` (`1.75`~`4.55`), `s31_crate_cheese` (`5.25`, `'cheese'`)
    - 하단 열 (`z = 3.85`): `s31_main_sw_corner` (`x = -5.25`), `s31_main_bot_1` (`-4.55`), `s31_plate_3` (`-3.85`, `plate_3`), `s31_extinguisher_stand` (`-3.15`), `s31_main_bot_2`~`s31_main_bot_4` (`-2.45`~`-1.05`), `s31_sink` (`x = 0`, 2타일 폭 `[-0.7, 0.7]`, `STORY31_DOUBLE_SPAN_STATION_HALF_XZ_DEV`), `s31_main_bot_5`~`s31_main_bot_10` (`1.05`~`4.55`), `s31_crate_dough` (`5.25`, `'pizza_dough'`)
  - **Service 층 (`y = 0.7`, `workPoint y = y + localWorkY`, 6개)**:
    - 북측 열 (`z = -3.85`): `s31_service_north_1` (`x = -4.55`), `s31_service_north_2` (`-3.85`), `s31_trash` (`-3.15`, `trash_bin`)
    - 남측 열 (`z = -1.75`, 계단 상단 랜딩 `x in [-1.4, 0]` 개방): `s31_service_south_1`~`s31_service_south_3` (`x = -4.55, -3.85, -3.15`)
- **층별 매핑 / 충돌 / 스폰**:
  - `STORY31_MAIN_SURFACE_STATION_IDS`, `STORY31_SERVICE_SURFACE_STATION_IDS`, `STORY31_STATION_SURFACE_BY_ID`
  - `STORY31_COLLISION_BOXES` (확정 스테이션 기반), `STORY31_UNCONFIRMED_SERVICE_COLLIDERS_DEV` (미확정/잠정 서비스 항목 별도 보관)
  - `Story31SpawnPose`, `STORY31_SPAWN_POSES_DEV`, `getStory31SpawnForIndex(index)`, `getStory31CourseSpawnPose(actorId)`:
    - `0`: `{ x: -4.2, y: 0, z: 2.1, yaw: 0 }`
    - `1`: `{ x: 3.5, y: 0, z: 2.1, yaw: 0 }`
    - `2`: `{ x: 0.7, y: 0, z: 2.1, yaw: 0 }`
    - `3`: `{ x: -2.45, y: 0.7, z: -2.8, yaw: 0 }`

---

## 4. 미확정 / 잠정 항목 (Unconfirmed Service Items)

다음 두 항목은 원작 `initial-notes.md` 단계에서 기능이 최종 관측되기 전이므로 **확정 스테이션 배열(`STORY31_STATIONS`)에 포함하지 않고** 별도 상수로 분리했습니다:

1. **`SERVICE_PAD_PENDING_DEV`** (`id: 's31_service_pad_pending'`, `status: 'pending_function_observation'`)
   - 좌표/높이: `surface: 'service'`, `x: -2.45, y: 0.7, z: -1.75`, `width: 0.7, depth: 0.7`
   - 보류 사유: 보라색 패드가 실제 `plate_return`(접시 반환 위치)인지 다른 서비스 장치인지 플레이 관측 확인 필요 (`return_station` 단정 금지).
2. **`STORY31_SERVING_PROVISIONAL_DEV`** (`id: 's31_serving_provisional'`, `status: 'provisional_awaiting_serve_observation'`)
   - 좌표/높이: `surface: 'service'`, `x: -0.35, y: 0.7, z: -2.8`, `width: 0.7, depth: 1.4`, `rotationY: -Math.PI / 2`
   - 보류 사유: 상부 서비스 영역 동측 클로슈/해치 영역이 실제 서빙 카운터로 동작하는지 관측 확인 전까지 잠정 취급.

---

## 5. 검증 정책 준수 및 후부키 QA 인계 항목

- **검증 미실행 안내**: `AGENTS.md` 운영 지침에 따라 타입 검사(`tsc`), 단위 테스트, 린트, 빌드, 브라우저 QA는 **직접 실행하지 않았습니다**.
- **후부키(Fubuki) / 후속 통합 QA 확인 권장 항목**:
  1. Stage 28 후속 OMH/Claude 통합 시 `Story31KitchenLayout.ts` / `Story31KitchenCourse.ts` import 및 타입 정합성(`tsc`/빌드) 검증.
  2. `SERVICE_PAD_PENDING_DEV`(`(-2.45, 0.7, -1.75)`)의 실제 원작 기능(보라색 패드 = 접시 반환 여부) 및 `STORY31_SERVING_PROVISIONAL_DEV`(`(-0.35, 0.7, -2.8)`)의 실제 서빙 처리 위치 관측 확정.
  3. 주방(`y=0`) ↔ 계단(`z in [-1.4, 0]`, `southY: 0`, `northY: 0.7`, `slopePerUnitZ: -0.5`) ↔ 서비스 층(`y=0.7`) 간 보행 높이 보간 및 셰프 스폰(`0..3`) 충돌 없음 검증.
  4. 토마토/치즈/피자 도우 크레이트 3종, 도마 3개, 오븐 2개(`k34_oven`), 접시 3개(`plate_1..3`), 싱크(`s31_sink`, 2타일), 소화기(`s31_extinguisher_stand`), 휴지통(`s31_trash`) 상호작용 및 타이머 `210`초(`03:30`) 정합성 검증.
