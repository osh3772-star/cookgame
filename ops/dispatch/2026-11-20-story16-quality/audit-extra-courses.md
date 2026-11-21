# DLC · 자유 · 서프 · 호드 코스 작업대 대조표

본 문서는 `Kitchen34PlayController.ts`의 `Kitchen34CoursePresetId` 중 본편 스토리 1~5장에 속하지 않는 특별 코스 14종(자유 요리 5종, DLC 코스 7종, 서프 1종, 호드 1종)의 작업대 목록 상수, 런타임 배열 원소 수(고정/이동 구분 포함), stationId 중복 여부, workPoint 좌표 범위, 코스 바운드 상수 및 바운드 포함 여부를 실측 대조한 보고서입니다.

## 1. 코스별 작업대 대조표

| 코스 ID | 작업대 목록 상수(파일:줄) | 작업대 수 | stationId 중복 | workPoint 범위(x/z) | 코스 바운드 상수(파일:줄) | 범위 안 여부 |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: |
| course_sashimi_sushi_steam | KITCHEN34_ALL_INTERACTIVE_STATIONS (src/visual/kitchen/Kitchen34InteractiveScene.ts:810) | 26 | 없음 | x: [-3.40, 3.75] / z: [-3.00, 3.07] | KITCHEN34_BOUNDS (src/visual/kitchen/Kitchen34InteractiveScene.ts:867) | 범위 안 |
| course_salad_burger_fried | KITCHEN34_ALL_INTERACTIVE_STATIONS (src/visual/kitchen/Kitchen34InteractiveScene.ts:810) | 26 | 없음 | x: [-3.40, 3.75] / z: [-3.00, 3.07] | KITCHEN34_BOUNDS (src/visual/kitchen/Kitchen34InteractiveScene.ts:867) | 범위 안 |
| course_pasta_burrito_pizza | KITCHEN34_ALL_INTERACTIVE_STATIONS (src/visual/kitchen/Kitchen34InteractiveScene.ts:810) | 26 | 없음 | x: [-3.40, 3.75] / z: [-3.00, 3.07] | KITCHEN34_BOUNDS (src/visual/kitchen/Kitchen34InteractiveScene.ts:867) | 범위 안 |
| course_dumpling_pancake_cake | KITCHEN34_ALL_INTERACTIVE_STATIONS (src/visual/kitchen/Kitchen34InteractiveScene.ts:810) | 26 | 없음 | x: [-3.40, 3.75] / z: [-3.00, 3.07] | KITCHEN34_BOUNDS (src/visual/kitchen/Kitchen34InteractiveScene.ts:867) | 범위 안 |
| course_all_34_freeplay | KITCHEN34_ALL_INTERACTIVE_STATIONS (src/visual/kitchen/Kitchen34InteractiveScene.ts:810) | 26 | 없음 | x: [-3.40, 3.75] / z: [-3.00, 3.07] | KITCHEN34_BOUNDS (src/visual/kitchen/Kitchen34InteractiveScene.ts:867) | 범위 안 |
| course_dlc_blender_smoothie | KITCHEN34_ALL_INTERACTIVE_STATIONS (src/visual/kitchen/Kitchen34InteractiveScene.ts:810) | 26 | 없음 | x: [-3.40, 3.75] / z: [-3.00, 3.07] | KITCHEN34_BOUNDS (src/visual/kitchen/Kitchen34InteractiveScene.ts:867) | 범위 안 |
| course_dlc_grill_skewer | KITCHEN34_ALL_INTERACTIVE_STATIONS (src/visual/kitchen/Kitchen34InteractiveScene.ts:810) | 26 | 없음 | x: [-3.40, 3.75] / z: [-3.00, 3.07] | KITCHEN34_BOUNDS (src/visual/kitchen/Kitchen34InteractiveScene.ts:867) | 범위 안 |
| course_dlc_carnival_hotdog_drink | KITCHEN34_ALL_INTERACTIVE_STATIONS (src/visual/kitchen/Kitchen34InteractiveScene.ts:810) | 26 | 없음 | x: [-3.40, 3.75] / z: [-3.00, 3.07] | KITCHEN34_BOUNDS (src/visual/kitchen/Kitchen34InteractiveScene.ts:867) | 범위 안 |
| course_dlc_summer_float | KITCHEN34_ALL_INTERACTIVE_STATIONS (src/visual/kitchen/Kitchen34InteractiveScene.ts:810) | 26 | 없음 | x: [-3.40, 3.75] / z: [-3.00, 3.07] | KITCHEN34_BOUNDS (src/visual/kitchen/Kitchen34InteractiveScene.ts:867) | 범위 안 |
| course_dlc_campfire_smores | KITCHEN34_ALL_INTERACTIVE_STATIONS + KITCHEN34_CAMPFIRE_STATIONS (src/visual/kitchen/Kitchen34InteractiveScene.ts:810, 832) | 29 (기본/DLC 26 + 캠프파이어 3) | 없음 | x: [-3.40, 3.75] / z: [-3.00, 3.07] | KITCHEN34_BOUNDS (src/visual/kitchen/Kitchen34InteractiveScene.ts:867) | 범위 안 |
| course_dlc_rotating_pancakes | islandCourseStationsAt (src/visual/levels/RotatingIslandCourse.ts:109) | 11 (고정 7 + 회전 섬 4) | 없음 | x: [-3.40, 2.60] / z: [-1.35, 3.10] | 확인 불가 (전용 상수 없음, ROOM_HALF_X/ROOM_MAX_Z: src/visual/levels/RotatingIslandCourse.ts:25, 26 사용) | 범위 안 |
| course_dlc_kevin_shuttle | shuttleCourseInteractiveStationsAt (src/visual/levels/ShuttleKitchenCourse.ts:277) | 20 (고정 14 + 이동 셔틀 6) | 없음 | x: [-2.85, 2.52] / z: [-3.12, 3.12] | 확인 불가 (전용 상수 없음, ROOM_HALF_X/ROOM_MIN_Z/ROOM_MAX_Z: src/visual/levels/ShuttleKitchenCourse.ts:30-32 사용) | 범위 안 |
| course_surf_3_4_wave_beach | SURF34_ALL_STATIONS_HOME (src/visual/levels/SurfStory34WaveKitchen.ts:240) | 27 | 없음 | x: [-4.90, 4.90] / z: [-3.15, 3.15] | SURF34_ROOM_BOUNDS_DEV (src/visual/levels/SurfStory34WaveKitchen.ts:46) | 범위 안 |
| course_dlc_hangry_horde_1_1_soup | HANGRY_HORDE11_STATIONS (src/visual/levels/HangryHorde11KitchenCourse.ts:273) | 12 | 없음 | x: [-4.90, 3.75] / z: [-2.10, 3.15] | HANGRY_HORDE11_MOVEMENT_BOUNDS_DEV (src/visual/levels/HangryHorde11KitchenLayout.ts:165) | 범위 안 |

## 2. 세부 검증 내역

1. **기본 주방 34 자유 코스 5종 (`course_sashimi_sushi_steam`, `course_salad_burger_fried`, `course_pasta_burrito_pizza`, `course_dumpling_pancake_cake`, `course_all_34_freeplay`)**
   - 작업대 정의: `Kitchen34InteractiveScene.ts:810`의 `KITCHEN34_ALL_INTERACTIVE_STATIONS` 공통 사용.
   - 구성: 기본 21개 작업대(`KITCHEN34_INTERACTIVE_STATIONS`) + DLC 기기 5개(`KITCHEN34_DLC_INTERACTIVE_STATIONS`: 소스기, 그릴, 믹서, 음료기 등) = 26개.
   - 코스 바운드: `KITCHEN34_BOUNDS` (`boundsMinXZ: [-3.9, -3.5]`, `boundsMaxXZ: [3.9, 3.5]`).
   - 검증 결과: 26개 작업대의 workPoint가 x ∈ [-3.40, 3.75], z ∈ [-3.00, 3.07]에 위치하여 바운드 내에 안전하게 정합함.

2. **표준 DLC 코스 4종 (`course_dlc_blender_smoothie`, `course_dlc_grill_skewer`, `course_dlc_carnival_hotdog_drink`, `course_dlc_summer_float`)**
   - 작업대 정의: 기본 자유 코스와 동일하게 `KITCHEN34_ALL_INTERACTIVE_STATIONS`(26개)를 공유하며, 프리셋의 `recipeIds` 및 `crateIngredients` 필터링으로 레시피를 특화.
   - 코스 바운드: `KITCHEN34_BOUNDS` (x: [-3.9, 3.9], z: [-3.5, 3.5]).
   - 검증 결과: 전 작업대가 바운드 내부에 정합하며 ID 중복 없음.

3. **DLC 모닥불 코스 (`course_dlc_campfire_smores`)**
   - 작업대 정의: `KITCHEN34_ALL_INTERACTIVE_STATIONS`(26개) + `KITCHEN34_CAMPFIRE_STATIONS`(3개: 모닥불 화구, 마시멜로 배낭 거치대, 장작 보급소) = 총 29개.
   - 코스 바운드: `KITCHEN34_BOUNDS` (x: [-3.9, 3.9], z: [-3.5, 3.5]).
   - 검증 결과: 추가된 3개 모닥불 스테이션을 포함한 29개 전수가 바운드 내부에 배치됨.

4. **DLC 회전 섬 팬케이크 코스 (`course_dlc_rotating_pancakes`)**
   - 작업대 정의: `RotatingIslandCourse.ts:109`의 `islandCourseStationsAt(angle)`.
   - 구성: 회전 섬 스테이션 4개(팬 화구 2 + 접시대 2) + 북/남 고정 부두 스테이션 7개(상자 3, 배식대, 반납대, 싱크대, 쓰레기통) = 총 11개.
   - 코스 바운드: 별도의 export 바운드 상수는 없으나(`확인 불가`), 소스 내부의 `ROOM_HALF_X = 3.9`, `ROOM_MAX_Z = 3.5`(L25, 26) 및 표준 `KITCHEN34_BOUNDS`를 공유.
   - 검증 결과: 회전 각도 0~2π 전 구간에서 작업대가 x ∈ [-3.40, 2.60], z ∈ [-2.00, 3.10] 범위에 위치하여 바운드 내부에 정합함.

5. **DLC 케빈 셔틀 발판 코스 (`course_dlc_kevin_shuttle`)**
   - 작업대 정의: `ShuttleKitchenCourse.ts:277`의 `shuttleCourseInteractiveStationsAt(shuttleZ)`.
   - 구성: 고정 부두 작업대 14개(북측 8 + 남측 6) + 이동 셔틀 발판 작업대 6개(믹서, 팬 화구, 접시 등) = 총 20개.
   - 코스 바운드: 별도의 export 바운드 상수는 없으나(`확인 불가`), 소스 내부의 `ROOM_HALF_X = 3.9`, `ROOM_MIN_Z = -3.5`, `ROOM_MAX_Z = 3.5`(L30~32)를 사용.
   - 검증 결과: 셔틀 발판이 Z축 왕복(-0.7~0.7)하는 전 구간에서 모든 작업대가 바운드 내부에 안전하게 수용됨.

6. **서프 파도 해변 코스 (`course_surf_3_4_wave_beach`)**
   - 작업대 정의: `SurfStory34WaveKitchen.ts:240`의 `SURF34_ALL_STATIONS_HOME` (파도 페이즈별 동적 전환 `surf34StationsForPhase`).
   - 구성: 그릴 3개, 스무디 믹서 2개, 튀김기, 배식대, 반납대, 상자 5개 등 총 27개 작업대.
   - 코스 바운드: `SURF34_ROOM_BOUNDS_DEV` (`src/visual/levels/SurfStory34WaveKitchen.ts:46`, x: [-5.25, 5.25], z: [-3.5, 3.5]).
   - 검증 결과: 27개 전 작업대가 룸 바운드 내부에 정합함. `CampaignLevelCatalog.ts`에 정상 등록된 플레이 가능 코스임.

7. **호드 굶주린 무리 코스 (`course_dlc_hangry_horde_1_1_soup`)**
   - 작업대 정의: `HangryHorde11KitchenCourse.ts:273`의 `HANGRY_HORDE11_STATIONS`.
   - 구성: 대형 수프 솥 화구 2개, 도마 3개, 상자 4개, 배식대 등 총 12개 작업대.
   - 코스 바운드: `HANGRY_HORDE11_MOVEMENT_BOUNDS_DEV` (`src/visual/levels/HangryHorde11KitchenLayout.ts:165`, x: [-6.0, 6.0], z: [-3.2, 3.2]).
   - 검증 결과: 12개 작업대 전수가 바운드 내부에 위치함. `CampaignLevelCatalog.ts`에 정상 등록된 플레이 가능 코스임.

## 3. 요약

- **조사한 코스 수**: **14개 코스** (자유 요리 5종, 표준 DLC 4종, 모닥불 DLC 1종, 회전 섬 DLC 1종, 셔틀 DLC 1종, 서프 1종, 호드 1종)
- **총 작업대 수**: **333개** (런타임 생성 기준: 26개 × 9코스 + 29개 + 11개 + 20개 + 27개 + 12개)
- **중복 건수**: **0건** (14개 코스 전수 stationId 중복 없음)
- **바운드 이탈 건수**: **0건** (모든 코스의 작업대가 해당 이동/룸 바운드 내부에 정확히 안착)
- **코드 정의가 없는 코스 수**: **0개** (14개 코스 전원 소스 코드 내에 TypeScript 인터랙티브 스테이션 배열 완비, launchPath 정상 지원)
