# Stage 29 — Story 3-2 세 섬 포털 버거 주방 순수 데이터 보고

- **상태**: `구현 완료 / 검증 대기`
- **Task ID**: `task_5bc94f2786c9`
- **Dispatch ID**: `ctx_3152e4097aad`
- **대상 코스**: `course_story_3_2_castle_portal_burger` (`스토리 3-2 · 성 내부 포털 버거 주방`)
- **레시피**: `base.burger.basic`, `base.burger.cheese`, `base.burger.cheese_lettuce` (토마토 없음)

---

## 1. 생성 파일 (단독 소유 범위 한정)

1. `src/visual/levels/Story32KitchenLayout.ts`
2. `src/visual/levels/Story32KitchenCourse.ts`
3. `ops/dispatch/2026-11-18-stage29/gemini-story32-course-data-result.md`

> `3-1` 파일, 씬, 컨트롤러, 비주얼, 엔진, 기존 맵, 보호/잠금 파일은 수정하지 않았습니다.

---

## 2. 공유 레이아웃 Export 및 최종 조정값 (`Story32KitchenLayout.ts`)

| Export | 최종값 (`_DEV`, 원작 실측 아님) | 비고 |
| --- | --- | --- |
| `STORY32_COURSE_ID` | `'course_story_3_2_castle_portal_burger'` | 코스 ID |
| `STORY32_RECIPE_IDS` | `['base.burger.basic', 'base.burger.cheese', 'base.burger.cheese_lettuce']` | 04/10 주문 카드 기준 3종 |
| `STORY32_GRID_STEP_DEV` / `STORY32_STATION_MODEL_TARGET_XZ_DEV` / `STORY32_CHASM_GAP_X_DEV` | `0.7` / `0.7` / `1.4` | 타일·모델·틈 간격 |
| `STORY32_LEFT_ISLAND_DEV` | `x: -5.6, y: 0, z: -0.7, width: 2.8, depth: 4.2` (`x [-7.0, -4.2], z [-2.8, 1.4]`) | 4×6 타일 고정 돌섬 |
| `STORY32_CENTER_ISLAND_DEV` | `x: 0, y: 0, z: -0.35, width: 5.6, depth: 4.9` (`x [-2.8, 2.8], z [-2.8, 2.1]`) | 초안 `5.6×5.6 (0,0)`을 `02/04/08/10` 비례에 맞춰 조정: 북측 `z=-2.8`을 좌우 섬과 정렬, 남측 Beef/Cheese 열만 `+0.7` 돌출(`8×7` 타일) |
| `STORY32_RIGHT_ISLAND_DEV` | `x: 5.6, y: 0, z: -0.7, width: 2.8, depth: 4.2` (`x [4.2, 7.0], z [-2.8, 1.4]`) | 4×6 타일 고정 돌섬 |
| `STORY32_ISLANDS_DEV` | `{ left, center, right }` | 3섬 맵 |
| `STORY32_LEFT_BRIDGE_DEV` | `x: -3.5, y: 0, z: 0, width: 1.4, depth: 1.4` (`x [-4.2, -2.8], z [-0.7, 0.7]`, `stoneCount: 4`) | 좌↔중앙 4디딤판 전체 범위(고정 shape만) |
| `STORY32_RIGHT_BRIDGE_DEV` | `x: 3.5, y: 0, z: 0, width: 1.4, depth: 1.4` (`x [2.8, 4.2], z [-0.7, 0.7]`, `stoneCount: 4`) | 중앙↔우 4디딤판 전체 범위(고정 shape만) |
| `STORY32_PORTALS_DEV` | `left`: `center (-5.25, 0, -2.55)`, `triggerBounds x[-5.6,-4.9] z[-2.8,-2.3]`, `exitPose (-5.25, 0, -1.75, yaw: 0)` / `right`: `center (5.25, 0, -2.55)`, `triggerBounds x[4.9,5.6] z[-2.8,-2.3]`, `exitPose (5.25, 0, -1.75, yaw: 0)` | 북쪽 벽 포털 trigger + 남향 착지(상호작용 station 아님) |
| `STORY32_MOVEMENT_BOUNDS_DEV` | `{ minX: -7.0, maxX: 7.0, minZ: -2.8, maxZ: 2.1 }` | 보행 경계(외부 식당·그림·책 제외) |
| `STORY32_VIEW_BOUNDS_DEV` | `{ minX: -8.2, maxX: 8.2, minY: -1.6, maxY: 3.4, minZ: -4.2, maxZ: 3.4 }` | 뷰 경계 |
| ID 상수 | `STORY32_PLATE_RETURN_ID = 's32_plate_return'`, `STORY32_SERVING_STATION_ID = 's32_serving'`, `STORY32_EXTINGUISHER_STAND_ID = 's32_extinguisher_stand'` | 설비 ID |

---

## 3. 코스 데이터 Export 요약 (`Story32KitchenCourse.ts`)

`Story32KitchenLayout.ts` 전체 re-export 포함:

- `STORY32_COURSE_TITLE_KO`: `'스토리 3-2 · 성 내부 포털 버거 주방'`
- `STORY32_CRATE_INGREDIENTS`: `['burger_bun', 'lettuce', 'beef', 'cheese']` (좌측 `lettuce`/`burger_bun`, 중앙 `beef`/`cheese` — 토마토·싱크 없음)
- `STORY32_STATIONS` (총 32개 고정 월드 스테이션) & `STORY32_COLLISION_BOXES` (`0.7` 기본 + `s32_serving` `0.7×1.4`):
  - 좌측 섬(5개, `x = -6.65`, N→S): `s32_board_1` → `s32_crate_lettuce` → `s32_board_2` → `s32_crate_bun` → `s32_board_3`
  - 중앙 섬(22개): 북쪽 행(`z = -2.45`, 초기 접시 `plate_1..4` 유일 부여), 좌측 팬 2(`pan_1..2` at `x = -2.45, z = -1.05 / 1.05`), 우측 팬 2(`pan_3..4` at `x = 2.45, z = -1.05 / 1.05`, 다리 통로 `z [-0.7, 0.7]` 개방), 남쪽 행(`z = 1.75`, `s32_crate_beef`/`s32_crate_cheese` 및 빈 작업대)
  - 우측 섬(5개, `x = 6.65`, N→S): `s32_plate_return`(`return_station`) → `s32_extinguisher_stand`(DEV 붉은 물체 slot) → `s32_serving`(`serving_station`, `0.7×1.4`) → `s32_right_counter` → `s32_trash`(`trash_bin`)
- 섬별 ID 목록: `STORY32_LEFT_ISLAND_STATION_IDS`, `STORY32_CENTER_ISLAND_STATION_IDS`, `STORY32_RIGHT_ISLAND_STATION_IDS`, `STORY32_ISLAND_STATION_IDS_BY_ISLAND`, `STORY32_STATION_ISLAND_BY_ID`
- 스폰: `STORY32_SPAWN_POSES_DEV`(중앙 섬 4슬롯 `indices 0..3`), `getStory32SpawnForIndex(index)`(0-based 4슬롯 `Story25..31` 규칙), `getStory32CourseSpawnPose(actorId)`
- 메타데이터(`STORY32_COURSE_METADATA`): `roundDurationSecondsDev: 240`(READY 04:00, `timerStartRule: 'unconfirmed'`), `extSlotDev` (`status: 'unconfirmed_red_prop'`, `note: 'DEV fire-extinguisher placement, original red object function unconfirmed'`)

---

## 4. 미확정 반환 / 세척 규칙 (`plateReturnMode: 'pending-observation'`)

- **싱크 미추가**: Astra 확인 이미지(`02/04/08/09/10`)에서 싱크가 확인되지 않았으므로 싱크 station을 생성하지 않았습니다.
- **세척 조건 분리**: `STORY32_PLATE_RETURN_MODE = 'pending-observation'`, `STORY32_COURSE_METADATA.plateReturnMode = 'pending-observation'`, `requiresWashStatus = 'pending_observation_no_sink_in_astra_frames'`로 분리해 `requiresWash`를 확정하지 않았습니다(`s32_plate_return` 및 `s32_serving` 실제 station만 배치; wash 조건은 후속 관찰 후 반영).
- **검증 미실행**: `AGENTS.md` 및 지침에 따라 `tsc`, 테스트, 린트, 빌드, 브라우저 QA는 실행하지 않았습니다.
