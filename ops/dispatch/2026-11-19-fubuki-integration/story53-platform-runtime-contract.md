# Story 5-3 2D 승강 플랫폼 런타임·어댑터 계약 (→ 배치 Gemini · 주문/코스 OpenCode · 통합 Opus · 후부키)

- 작업 트리: `C:/Users/eric5/orca/workspaces/오버쿡/fubuki-story-integration-1119` (미커밋, **구현 완료 / 검증 대기**)
- 본 워커 소유 신규 파일:
  - `src/visual/levels/Story53PlatformRuntime.ts` (순수 TS, THREE/타이머 없음)
  - `src/visual/levels/Story53PlatformSceneAdapter.ts` (Three.js 씬 어댑터, 기존 에셋만 사용)
  - 이 계약 문서: `ops/dispatch/2026-11-19-fubuki-integration/story53-platform-runtime-contract.md`
- 공유 파일·레이아웃·코스 파일은 수정하지 않았습니다. (`Story53KitchenLayout.ts`는 이미 브랜치에 들어온 상태를 읽기 전용으로 확인해 맞추었습니다.)

---

## 1. 원작 2인 영상 기반 5-3 고유 이동 기믹·장비 식별 (관찰 vs `_DEV`)

### A. 1차 자료에서 직접 확인된 사실 (`STORY53_PLATFORM_OBSERVATIONS`)
- **근거 자료**: `overcooked.greeny.dev/overcooked-2/story/5-3/2p`, `greeny_5_3.png`, 2인 플레이 캡처(`zyVjvG-oepA`, `mF4XvOM7pXo`, `Rrw0jXmYDkQ`, `bCfw48aJAnw`, `PkoeE5jsre8`, `cKqNLkAyUb4`, `XfgcyPK-GXo`, `sru9BWpllBI`), 4인 시작 정지화면(`2a90VXdQwXg @ 03:59`).
- **2축 이동 승강 플랫폼**: 중앙 3x2 작업대 섬을 둘러싼 6x5 나무 바닥 플랫폼 한 대가 15x9 광산 구덩이 위를 **남/북(Z)·서/동(X) 2D 평면 이동**하며 17x11 외곽 작업대 링의 사방(북 싱크대·도마·접시, 서 재료 상자 5종, 남 냄비 3·프라이팬 3·접시, 동 쓰레기통·2칸 배식구·반환대·소화기)에 접안한다.
- **고유 조종 장비 — 중앙 섬 남중앙 조이스틱 (`s53_platform_joystick`, `I1,1`)**:
  - 시작 시점(`2a90VXdQwXg @ 03:59`)에는 조이스틱 위에 `(X)` 대기 프롬프트가 표시된다.
  - 조종 중(`mF4XvOM7pXo @ 02:45, 02:26`)에는 셰프가 남측 복도에서 조이스틱을 잡고 있으며 `<^v>` 4방향 프롬프트가 표시된다.
- **초록 모서리 조종 표시등**: 조종 중에는 플랫폼 네 모서리 금속판 표시등이 초록빛으로 켜지고, 유휴 시 어둡다.
- **외곽 고정 바닥 없음**: 17x11 외곽 작업대 바깥·안쪽 모두 고정 걸을 바닥이 없으며, 모든 셰프는 플랫폼 복도 위에서 시작해 플랫폼에 탑승한 채 이동한다.

### B. 미확인 `_DEV` 항목 (`STORY53_PLATFORM_RUNTIME_DEV`)
- `0.7m/cell` 미터 축척, 2D 이동 속도 `2.1 u/s`, 가속·감속·벽 충돌 탄성 미관측 (`_DEV`).
- 조이스틱 잡기/놓기 입력 방식(상호작용 토글 vs 홀드 vs 근접): `5-1`과 동일한 토글 방식 + 이탈 시 자동 해제를 `_DEV` 기본값으로 구현 (`controlReach: 0.65`).
- 조이스틱 칸(`I1,1`) 위에 물건을 내려놓을 수 있는지 여부 미확인 (`counter` 겸용 가능).
- 플랫폼 외곽 테두리 밖 구덩이(`abyss`)로 걸어서 추락할 수 있는지 여부 미확인 (`allowAbyssStepIn: false`로 보행 차단, 투척 재료만 `sampleFloor`가 `'abyss'` 반환).
- `2a90VXdQwXg @ 03:59` 정중앙 시작 vs `greeny_5_3.png` 소폭 서쪽 치우침 차이: `initialOffset: (0, 0)` 기본값(옵션 오버라이드 가능).

---

## 2. 배치 담당 (다른 Gemini — `Story53KitchenLayout.ts`) 계약

`Story53PlatformRuntime.ts`와 `Story53PlatformSceneAdapter.ts`가 `src/visual/levels/Story53KitchenLayout.ts`에서 직접 import하는 심볼 목록입니다. **아래 이름과 반환 형태를 유지해 주세요** (현재 작업 트리 기준 모두 존재 확인 완료):

| 구분 | 필수 export | 런타임/어댑터 사용처 |
|---|---|---|
| 식별자 | `STORY53_PLATFORM_ID`, `STORY53_PLATFORM_JOYSTICK_STATION_ID` | `platformPose()`, 조이스틱 타일 판정 |
| 이동 범위 | `STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV`, `STORY53_PLATFORM_DOCKED_OFFSETS_DEV`, `story53ClampPlatformOffset` | 2D 클램프 (`[-3.15..3.15]`, `[-1.4..1.4]`), 접안 상태 판정 |
| 크기/높이 | `STORY53_PLATFORM_LOCAL_OVERALL_BOUNDS_DEV`, `STORY53_PLATFORM_DECK_TOP_Y_DEV` | 어댑터 셸 스케일 맞춤(4.2x3.5), `riderInset` 계산 |
| 조종 정책 | `STORY53_PLATFORM_CONTROL_POLICY_DEV.moveSpeedUnitsPerSecDev` | 기본 2D 이동 속도 (`2.1`) |
| 섬 슬롯 | `STORY53_PLATFORM_ISLAND_SLOTS_DEV` | 조이스틱 기본 `localWorkPointsXZ` 및 폴백 로컬 작업대 |
| 바닥/충돌 | `story53PlatformIslandRectAt`, `isStory53PointWalkable`, `isStory53PointInAbyssHazard` | 3x2 중앙 섬 동적 충돌 박스, 보행·구덩이 판정 |
| 스폰 | `getStory53SpawnPose` | 현재 플랫폼 오프셋 기준 셰프 스폰 |
| 타입 | `Story53PlatformOffsetDev`, `Story53PlatformIslandSlotDev` | 스냅샷/옵션 타입 |

---

## 3. 주문·코스 담당 (OpenCode — `Story53KitchenCourse.ts` / `Story53KitchenRules.ts`) 계약

`5-1`의 `Story51KitchenCourse.ts` 구조를 그대로 2D 플랫폼으로 확장해 아래와 같이 내보내 주세요.

### A. `Story53KitchenCourse.ts` 필수 export

| 이름 | 형 / 규격 | 비고 |
|---|---|---|
| `export * from './Story53KitchenLayout';` | re-export | 레이아웃 상수/함수를 컨트롤러에 일괄 전달 |
| `STORY53_FIXED_STATIONS_DEV` | `readonly Kitchen34StationPlacement[]` | 외곽 17x11 링 고정 작업대 (`STORY53_FIXED_STATION_SLOTS_DEV` 변환) |
| `STORY53_PLATFORM_STATIONS_LOCAL_DEV` | `readonly Kitchen34StationPlacement[]` | 중앙 3x2 섬 작업대 6칸 (`STORY53_PLATFORM_ISLAND_SLOTS_DEV` 변환, **플랫폼 오프셋 (0, 0) 로컬 좌표**) |
| `STORY53_STATIONS_DEV` | `readonly Kitchen34StationPlacement[]` | `STORY53_FIXED_STATIONS_DEV` + `STORY53_PLATFORM_STATIONS_LOCAL_DEV`(초기 오프셋 기준) 합집합 |
| `STORY53_COLLISION_BOXES_DEV` | `readonly StaticBoxXZ[]` | **외곽 고정 작업대와 방 외벽 충돌만 포함** (중앙 3x2 섬 충돌은 `Story53PlatformRuntime.colliders()`가 매 틱 공급) |
| `isStory53CourseWalkable(x, z)` | `boolean` | `STORY53_MOVEMENT_BOUNDS_DEV` + `isStory53PointWalkable(x, z)` |
| `getStory53CourseSpawnPose(actorId)` | `IslandPlanarPose` | `getStory53SpawnPose(actorId)` |
| `STORY53_DOUBLE_SPAN_STATION_HALF_XZ_DEV` | `Record<string, readonly [number, number]>` | 북측 싱크대(`3..4,0`), 동측 배식구(`16,5..6`) 2칸 폭 지원 |
| `STORY53_COURSE_READINESS` | `{ status: 'playable_dev' \| 'layout_only'; missing: readonly string[] }` | `CampaignLevelCatalog` 공개 기준 |

### B. 조이스틱·섬 작업대 세부 규약
- **조이스틱 작업대(`s53_platform_joystick`)**:
  - `stationId`: 레이아웃 `STORY53_PLATFORM_JOYSTICK_STATION_ID` (`'s53_platform_joystick'`) 그대로 사용.
  - `simKind: 'counter'`, `equipmentKey: 'counter'`로 배치해 주세요 (조종 판정은 런타임이 `stationId`로 처리).
  - `position`: `[0, 0, 0.35]` (플랫폼 로컬), `workPoint`: `[0, 0.8, 1.225]` (남쪽 복도 쪽).
- **참고**: 런타임은 `options.platformStationsLocal`이 비어 있을 때 `STORY53_DEFAULT_PLATFORM_STATIONS_LOCAL_DEV`를 폴백으로 내장하고 있으나, 코스 모듈에서 `STORY53_PLATFORM_STATIONS_LOCAL_DEV`를 명시적으로 내려주는 것이 정석 계약입니다 (`Story51KitchenCourse.ts` 패턴 동일).
- **주문/레시피**: `Story53KitchenLayout.ts`의 `STORY53_RECIPE_IDS` (`base.burrito.chicken`, `base.burrito.mushroom`, `base.burrito.beef`) 및 `STORY53_CRATE_INGREDIENTS` (`tortilla`, `mushroom`, `chicken`, `beef`, `rice`) 기준으로 냄비(쌀)·팬(고기/버섯)·도마(고기/버섯 손질) 조리·접시 합치기·배식 규칙이 외곽 작업대(`Story53KitchenCourse.ts`)와 맞물리면 됩니다.

---

## 4. 통합 담당 (Claude Opus) 연결 API 요약

### `Story53PlatformRuntime` (`src/visual/levels/Story53PlatformRuntime.ts`)
- 생성: `new Story53PlatformRuntime({ platformStationsLocal: STORY53_PLATFORM_STATIONS_LOCAL_DEV })`
- **상호작용 (`tryStory53PlatformControl`)**:
  - `runtime.isSteering(actorId)` → 재상호작용 시 `runtime.release(actorId)`.
  - 빈손이고 `target?.stationId === runtime.joystickStationId`이면 `runtime.toggleControl(actorId, pose)`.
- **이동 입력 (`resolveCourseMovementForActor`)**:
  - `runtime.isSteering(actorId)`이면 셰프를 제자리에 두고 `(desiredX - currentX, desiredZ - currentZ)` 정규화 벡터를 `runtime.setSteerInput(actorId, dirX, dirZ)`로 전달 (`Story51`의 X단축 조종을 2D `(X, Z)`로 확장한 구조).
- **매 틱 (`advanceWorld4Course`)**:
  - `const step = runtime.step(dtSec, chefs)` 호출 후 pilot의 `setSteerInput(pilotId, 0, 0)` 초기화.
  - `step.moved` 시 `step.stationUpserts`를 `activeStationMap`/`activeStationWorkCoords`에 반영하고 `step.riderPoses`로 탑승 셰프 위치 갱신.
  - `port.setStory53PlatformSnapshot?.(step.snapshot)` 전달.
- **질의 위임**:
  - `activeStations()`: `[...STORY53_FIXED_STATIONS_DEV, ...runtime.activeStations()]`
  - `colliders()`: `[...STORY53_COLLISION_BOXES_DEV, ...runtime.colliders()]`
  - `isWalkable`: `runtime.isMovementAllowed(x, z)`
  - `sampleFlightFloor` / `resolveFlightPlatformPose`: `runtime.sampleFloor(x, z)` / `runtime.platformPose(platformId)`

### `Story53PlatformSceneAdapter` (`src/visual/levels/Story53PlatformSceneAdapter.ts`)
- 생성/마운트: `const adapter = new Story53PlatformSceneAdapter(); adapter.mount(this.story53CourseGroup);`
- 작업대 마운트:
  - 외곽 고정 작업대 → `this.story53CourseGroup`
  - 중앙 섬 작업대 (`STORY53_PLATFORM_STATIONS_LOCAL_DEV`) → `adapter.stationRoot` (로컬 좌표 그대로 붙이므로 `applySnapshot(snapshot)`만으로 6개 작업대와 위 물건이 함께 이동)
- 해제: `unmountStaticCourseStations(adapter.stationRoot, STORY53_PLATFORM_STATIONS_LOCAL_DEV)` 후 `adapter.dispose()`.

---

## 5. 후부키(Fubuki) 모델링·검수 인계 항목 (`STORY53_FUBUKI_ASSET_HANDOFF_ITEMS`)

신규 3D 메시나 절차적 도형은 생성하지 않았으며, 현재 씬 어댑터는 `story35-bamboo-rafts-v1.glb`(`S35_PrepRaft`)를 4.2x3.5 크기에 맞춘 임시 대체 바닥으로 사용합니다.

| ID | 대상 위치 | 요청 에셋 | 현재 폴백 |
|---|---|---|---|
| `mine_elevator_wooden_platform_deck` | 중앙 6x5 이동 플랫폼 (`4.2m x 3.5m`) | 나무 판자 승강 플랫폼 + 모서리 쇠 브래킷 + 4모서리 현수 밧줄/체인 + 조종 시 점등되는 초록 코너 라이트 4개 | `S35_PrepRaft` 균등 스케일 대체, `platformGroup.userData.story53ControlActive` 플래그 기록 |
| `platform_joystick_console_prop` | 중앙 섬 남중앙 `I1,1` (`s53_platform_joystick`) | 4방향(`<^v>`) 광산 리프트 조이스틱 콘솔 프롭 | 공용 `counter` 작업대 모델 |
| `mine_chasm_perimeter_environment` | 17x11 구덩이·외곽 (`STORY53_NON_PLAYABLE_DECOR_ANCHORS_DEV`) | 광산 구덩이 암벽/레일·광차(서·남), 동굴 북벽 랜턴, 동측 지하 식사석 | 미표시 (절차적 환경 메시 생성 금지 준수) |

### QA 대기 항목 (`검증 대기`)
1. 중앙 플랫폼에서 남중앙 조이스틱 잡기/놓기 및 W/A/S/D(또는 스틱) 2D X/Z 동시 조향 확인
2. 조종 중인 셰프가 플랫폼을 벗어나 걷지 않고, 탑승 중인 다른 셰프 및 중앙 섬 작업대/접시가 함께 이동하는지 확인
3. 사방(북/남/서/동) 외곽 작업대 접안 시 모든 역(`crate`, `sink`, `chopping_board`, `hob`, `pan_hob`, `serving`, `return`, `trash`, `extinguisher`) 접근 및 상호작용 가능 여부 확인
4. 플랫폼 바깥 구덩이(`abyss`)로의 보행 차단 및 던진 재료의 `sampleFloor` 판정 확인
