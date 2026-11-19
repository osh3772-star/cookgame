# Story 5-1 모듈 계약 (통합 담당 Claude Opus → Gemini · OpenCode)
브랜치: `osh3772-star/fubuki-story-integration-1119`, 기준 HEAD `23b8ed8`

- **목적**: `Story51KitchenLayout.ts`(Gemini)와 `Story51KitchenCourse.ts`(OpenCode)를 받아, 메뉴에서 플레이까지 이어지도록 연결하는 것입니다.
- **방식**: 기존 4-3~4-6 연결 방식(공용 코스 표 하나, `Kitchen34PlayController`의 `WORLD4_COURSE_SPECS`)을 그대로 따릅니다.
- **현재 상태**: 두 파일 모두 이 브랜치에 아직 없습니다 (작업 트리 확인). 따라서 통합 코드는 두 파일이 들어온 뒤에 연결합니다.
- **파일 소유**:
  - `src/visual/levels/Story51KitchenLayout.ts` → Gemini 단독
  - `src/visual/levels/Story51KitchenCourse.ts` → OpenCode 단독
  - 통합 담당은 두 파일을 수정하지 않습니다.
- **공통 근거 자료** (오케스트레이터 제공):
  - 2인 녹화 https://www.youtube.com/watch?v=FdyGVlYQI4o (배치와 주문은 이 영상을 우선합니다)
  - 솔로 보조 영상 https://www.youtube.com/watch?v=P12ga58PnIE
  - 실제로 확인한 시점(mm:ss)만 근거로 기록하고, 확인하지 못한 값은 모두 `_DEV`로 표시합니다.

## 1. `Story51KitchenLayout.ts` (Gemini) — 순수 데이터 모듈
- **import 제한**: THREE와 씬 코드를 import하지 않습니다. 타입 import만 허용합니다.
- **반드시 내보낼 이름** (4-6의 `Story46KitchenLayout.ts`와 같은 형태):

| 이름 | 형 / 값 | 비고 |
|---|---|---|
| `STORY51_COURSE_ID` | `'course_story_5_1_kitchen'` (고정) | 통합 쪽의 `Kitchen34CoursePresetId`와 메뉴 경로가 이 문자열을 사용합니다 |
| `STORY51_GRID_STEP_DEV` | `number` | 작업대 한 칸 |
| `STORY51_FLOOR_TOP_Y_DEV` | `number` | 보통 0 |
| `STORY51_RECIPE_IDS` | `readonly string[]` | **기존 base 레시피 카탈로그 ID만** 사용합니다 (예: `base.burger.basic`, `base.sushi.fish`). 새 레시피는 만들지 않습니다 |
| `STORY51_RECIPE_STATUS` | `string` | 어느 영상의 몇 분 몇 초에서 확인했는지, 무엇이 불확실한지 |
| `STORY51_CRATE_INGREDIENTS` | `readonly string[]` (6개) | 상자의 기본 재료 폴백 목록 |
| `STORY51_ROOM_BOUNDS_DEV` / `STORY51_MOVEMENT_BOUNDS_DEV` / `STORY51_THROW_BOUNDS_DEV` | `{ minX, maxX, minZ, maxZ }` | 이동 경계는 방 경계 안쪽, 던지기 경계는 이동 경계 안쪽이어야 합니다 |
| `STORY51_VIEW_BOUNDS_DEV` | `{ minX, maxX, minY, maxY, minZ, maxZ }` | 카메라 프레이밍 |
| `STORY51_FLOOR_RECTS_DEV` | `readonly { id, x, z, width, depth, ... }[]` | 걸을 수 있는 바닥 |
| `STORY51_SPAWN_POSES_DEV` / `getStory51SpawnPose(actorId)` | `{ x, z, yaw }` (`IslandPlanarPose`와 호환) | `chef_1`, `chef_2`, 그 밖의 셰프는 순환 배정 |
| `STORY51_OFF_FLOOR_HAZARD` | `'water' \| 'abyss'` | 바닥 밖으로 나갔을 때의 위험 종류 |
| `STORY51_DURATION_SECONDS_DEV` | `number` | 라운드 시간. 영상에서 확인한 값이면 출처를 함께 적습니다 |
| `STORY51_SOURCE_METADATA` | `{ videos: [...], checkedTimestamps: [...], unverified: [...] }` | |

- **움직이는 지형**: 5-1에 움직이는 지형·벨트·포털 같은 기믹이 있으면 레이아웃에는 **관찰 데이터만** 남깁니다 (`STORY51_MOVING_SURFACES_DEV` 등, 상태 문자열 포함). 런타임 연결은 별도 계약으로 다룹니다. 이번 통합에서는 고정 주방으로 연결합니다.

## 2. `Story51KitchenCourse.ts` (OpenCode) — 플레이 데이터
- **re-export**: `export * from './Story51KitchenLayout';` (4-6과 같습니다)
- **반드시 내보낼 이름**:

| 이름 | 형 |
|---|---|
| `STORY51_COURSE_TITLE_KO` | `string` (예: `'스토리 5-1 · …'`) |
| `STORY51_STATIONS_DEV` | `readonly Kitchen34StationPlacement[]` (`../kitchen/Kitchen34InteractiveScene`) |
| `STORY51_COLLISION_BOXES_DEV` | `readonly StaticBoxXZ[]` (`../movement/MovementController`) — 작업대와 벽 |
| `isStory51CourseWalkable(x, z)` | `boolean` — 셰프 발 중심이 바닥 위에 있는지 |
| `getStory51CourseSpawnPose(actorId)` | `IslandPlanarPose` 호환 |
| `STORY51_DOUBLE_SPAN_STATION_HALF_XZ_DEV` | `Record<string, [halfX, halfZ]>` (선택, 두 칸짜리 작업대가 없으면 `{}`) |
| `STORY51_COURSE_READINESS` | `{ readonly status: 'playable_dev' \| 'layout_only'; readonly missing: readonly string[] }` |

- **작업대 규칙**
  - `equipmentKey`는 기존 장비만 사용합니다: `crate`, `counter`, `chopping_board`, `hob`, `pan_hob`, `deep_fryer`, `oven`, `stand_mixer`, `steamer`, `serving`, `return`, `sink`. 새 모델은 만들지 않습니다.
  - `simKind`는 `kitchen-simulation.ts`의 `StationKind`를 따릅니다.
  - 상자에는 `defaultCrateIngredientId`를 지정하고, 시작 접시·냄비에는 `initialContainer`를 지정합니다.
  - `stationId`는 `s51_` 접두사를 붙이고 코스 안에서 고유해야 합니다.
- **`playable_dev` 최소 조건** (하나라도 빠지면 `layout_only`로 두고 `missing`에 적습니다)
  1. `STORY51_RECIPE_IDS`의 모든 레시피를 완성할 수 있어야 합니다. 필요한 재료 상자, 손질·조리 작업대, 접시, 서빙대가 모두 있어야 합니다.
  2. 접시가 돌아오는 경로가 있어야 합니다. 반환대가 있고, 더러운 접시가 돌아오는 코스라면 싱크대도 있어야 합니다.
  3. 시작 위치 두 곳이 모두 걸을 수 있는 바닥 위에 있고, 충돌 상자 밖에 있어야 합니다.
  4. 모든 작업대의 `workPoint`에 셰프가 걸어서 닿을 수 있어야 합니다.

## 3. 통합 쪽에서 할 일 (Claude, 두 파일이 들어온 뒤)
- **`Kitchen34PlayController.ts`**
  - `Kitchen34CoursePresetId`에 `'course_story_5_1_kitchen'`을 추가합니다.
  - `KITCHEN34_COURSE_PRESETS`에 프리셋을 추가합니다.
  - 공용 코스 표(`World4CourseKey`, `WORLD4_COURSE_SPECS`)에 `story51` 항목을 추가합니다.
  - 장면 포트에 `setStory51CourseActive`를 추가합니다.
- **`Kitchen34InteractiveScene.ts`**
  - `story51CourseGroup`, `setStory51CourseActive`, build/teardown을 추가합니다.
  - 작업대는 `mountStaticCourseStations`로 공용 장비를 그대로 씁니다. 전용 3D는 만들지 않습니다.
  - 배타적 레이아웃 조건과 바닥 표시 조건에도 5-1을 반영합니다.
- **`KitchenCampaignRound.ts`**: 5-1의 라운드 시간을 연결합니다.
- **`CampaignLevelCatalog.ts`**
  - 5-1의 제목과 실행 경로(`?mode=kitchen34&course=course_story_5_1_kitchen&quality=low`)를 등록합니다.
  - **메뉴 공개 조건**: `STORY51_COURSE_READINESS.status === 'playable_dev'`일 때만 `candidate`(실행 가능)로 엽니다. `layout_only`이면 `planned` 상태를 유지하고 실행 경로는 `null`로 둡니다. 자리만 잡힌 맵은 공개하지 않습니다.

## 4. 요청
- **이름이 다를 때**: 위 이름을 그대로 쓸 수 없다면 해당 워커가 오케스트레이터를 통해 통합 담당에게 알려 주세요.
- **완료 보고**: 내보내기 목록과 `STORY51_COURSE_READINESS` 값을 함께 보고해 주세요.

## 5. 추가 (뗏목 런타임 연결) — 2026-11-19
Gemini의 `Story51KitchenLayout.ts`가 브랜치에 들어와 있어, 뗏목 런타임과 씬 어댑터를 이 레이아웃 기준으로 구현했습니다.
- 런타임: `src/visual/levels/Story51RaftRuntime.ts`
- 씬 어댑터: `src/visual/levels/Story51RaftSceneAdapter.ts`
- 두 파일 모두 통합 담당 소유입니다.

**코스 식별자**: 오케스트레이터 결정에 따라 `course_story_5_1_kitchen`으로 통일합니다. 중앙 등록에서는 레이아웃의 `STORY51_COURSE_ID` 상수를 직접 import해서 사용합니다.

### 레이아웃(Gemini)에서 런타임이 사용하는 export (이름과 형태를 유지해 주세요)
- **이동 범위**
  - `STORY51_RAFT_TRAVEL_BOUNDS_X_DEV` (`minOffsetX`, `maxOffsetX`, `initialOffsetX`, `fixedZ`)
  - `story51ClampRaftOffsetX`
- **조이스틱·속도**
  - `STORY51_RAFT_CONTROL_POLICY_DEV.horizontalSpeedUnitsPerSecDev`
  - `STORY51_RAFT_JOYSTICK_STATION_ID`
- **바닥 판정**
  - `story51RaftFloorRectsAt`
  - `story51RaftSpineRectAt`
  - `isStory51PointOnFixedBank`
  - `isStory51PointOnRaftDeck`
  - `isStory51PointInCanalHazard`
- **표시**
  - `STORY51_RAFT_LOCAL_OVERALL_BOUNDS_DEV`
  - `STORY51_RAFT_DECK_TOP_Y_DEV`
  - `STORY51_RAFT_ID`

### 코스(OpenCode)에 추가로 필요한 export
| 이름 | 형 | 비고 |
|---|---|---|
| `STORY51_RAFT_STATIONS_LOCAL_DEV` | `readonly Kitchen34StationPlacement[]` | 뗏목 위 작업대 7칸(레이아웃 `STORY51_RAFT_SPINE_SLOTS_DEV`)을 **뗏목 오프셋 0 기준**으로 둡니다. X는 뗏목 로컬, Z는 월드 기준입니다. 런타임이 현재 오프셋만큼 X를 평행 이동합니다 |
| `STORY51_FIXED_STATIONS_DEV` | `readonly Kitchen34StationPlacement[]` | 좌·우 강둑의 고정 작업대 |
| `STORY51_STATIONS_DEV` | 위 두 목록을 초기 오프셋(오른쪽 정박)에서 합친 것 | 시뮬레이션 등록용 |
| `STORY51_COLLISION_BOXES_DEV` | 고정 작업대와 벽만 포함 | 뗏목 작업대 줄의 충돌은 런타임 `colliders()`가 처리합니다 |

- **조이스틱 칸(`s51_raft_joystick`)**: `equipmentKey: 'counter'`, `simKind: 'counter'`로 두면 됩니다. 조종 판정은 런타임이 `stationId`로 따로 처리합니다. 이 칸에 물건을 놓을 수 있는지는 원작에서 확인되지 않았습니다(DEV).
- **작업 지점**: `workPoint`에는 레이아웃 `localWorkPointsXZ` 중 하나를 사용합니다(서쪽 또는 동쪽 데크 쪽). 조이스틱의 두 작업 지점은 런타임 기본값과 같은 행 4, X ±0.875입니다.
- **걷기·시작 위치**: 걷기 판정과 시작 위치는 레이아웃 함수(`isStory51PointWalkable`, `getStory51SpawnPose`)를 그대로 다시 내보내도 됩니다. 실제 이동 판정은 런타임 `isMovementAllowed`가 현재 오프셋으로 계산합니다.
