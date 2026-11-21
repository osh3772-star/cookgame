# Story 1-1 ~ 1-6 코스 작업대 대조표

본 문서는 Story 1-1부터 Story 1-6까지의 코스 프리셋 ID, 소스 코드 내 작업대(스테이션) 목록 상수, 생성자 함수, 실제 작업대 원소 수(고정/이동 구분 포함), stationId 중복 여부, workPoint 좌표 범위, 코스 바운드 상수 및 바운드 포함 여부를 실측 대조한 보고서입니다.

## 1. 코스별 작업대 대조표

| 코스 ID | 작업대 목록 상수(파일:줄) | 작업대 수 | stationId 중복 | workPoint 범위(x/z) | 코스 바운드 상수(파일:줄) | 범위 안 여부 |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: |
| course_story_1_1_sashimi | STORY11_INTERACTIVE_STATIONS (src/visual/levels/Story11KitchenCourse.ts:85) | 28 (story11Station 생성) | 없음 | x: [-3.400, 3.400] / z: [-2.720, 2.720] | STORY11_ROOM_BOUNDS_DEV (src/visual/levels/Story11KitchenCourse.ts:14) | 범위 안 |
| course_story_1_2_sushi | STORY12_INTERACTIVE_STATIONS (src/visual/levels/Story12KitchenCourse.ts:72) | 22 (story12Station 생성) | 없음 | x: [-3.060, 3.060] / z: [-2.720, 2.720] | STORY12_ROOM_BOUNDS_DEV (src/visual/levels/Story12KitchenCourse.ts:15) | 범위 안 |
| course_story_1_3_sushi_wash | STORY13_INTERACTIVE_STATIONS (src/visual/levels/Story13KitchenCourse.ts:37) | 36 (station 생성) | 없음 | x: [-3.780, 3.150] / z: [-2.520, 1.890] | STORY13_ROOM_BOUNDS_DEV (src/visual/levels/Story13KitchenCourse.ts:8) | 범위 안 |
| course_story_1_4_sushi_conveyors | STORY14_INTERACTIVE_STATIONS (src/visual/levels/Story14KitchenCourse.ts:139) | 40 (story14Station 생성 + buildRingStations 확장) | 없음 | x: [-4.420, 4.420] / z: [-3.300, 3.720] | STORY14_ROOM_BOUNDS_DEV (src/visual/levels/Story14KitchenLayout.ts:4) | 범위 안 |
| course_story_1_5_pasta | story15CourseInteractiveStationsAt (src/visual/levels/Story15KitchenCourse.ts:289) | 20 (고정 9 + 이동 11) | 없음 | x: [-3.450, 3.500] / z: [-3.040, 3.040] | STORY15_MAIN_DECK_BOUNDS (src/visual/levels/Story15KitchenCourse.ts:15) | 범위 안 |
| OC2_STANDALONE_STORY_1_6 | BALLOON_STATIONS / RESTAURANT_STATIONS (src/visual/story16/story-1-6-config.ts:97, 243) | 28 (열기구 12 + 식당 16) | 없음 | x: [-2.600, 3.400] / z: [-3.300, 2.700] | boundsMinXZ / boundsMaxXZ (src/visual/story16/story-1-6-config.ts:534, 558) | 범위 안 |

## 2. 세부 검증 내역

1. **Story 1-1 (`course_story_1_1_sashimi`)**
   - 코스 ID: `course_story_1_1_sashimi` (`Kitchen34PlayController.ts:775`, `STORY11_COURSE_ID`)
   - 작업대 목록 상수: `STORY11_INTERACTIVE_STATIONS` (`src/visual/levels/Story11KitchenCourse.ts:85`)
   - 작업대 생성자: `story11Station(` (L38)
   - 작업대 수: 28개 (북측 8 + 남측 8 + 서측 6 + 동측 6)
   - workPoint 범위: x ∈ [-3.400, 3.400], z ∈ [-2.720, 2.720]
   - 코스 바운드: `STORY11_ROOM_BOUNDS_DEV` (`src/visual/levels/Story11KitchenCourse.ts:14`, halfX: 3.9, halfZ: 3.5 → x: [-3.9, 3.9], z: [-3.5, 3.5])
   - 검증 결과: 28개 작업대 전수가 바운드 내부(최소 여유 0.50m)에 정합하며 ID 중복 없음.

2. **Story 1-2 (`course_story_1_2_sushi`)**
   - 코스 ID: `course_story_1_2_sushi` (`Kitchen34PlayController.ts:776`, `STORY12_COURSE_ID`)
   - 작업대 목록 상수: `STORY12_INTERACTIVE_STATIONS` (`src/visual/levels/Story12KitchenCourse.ts:72`)
   - 작업대 생성자: `story12Station(` (L39)
   - 작업대 수: 22개 (상단 10 + 중앙 아일랜드 3 + 하단 9)
   - workPoint 범위: x ∈ [-3.060, 3.060], z ∈ [-2.720, 2.720]
   - 코스 바운드: `STORY12_ROOM_BOUNDS_DEV` (`src/visual/levels/Story12KitchenCourse.ts:15`, halfX: 3.9, halfZ: 3.5 → x: [-3.9, 3.9], z: [-3.5, 3.5])
   - 검증 결과: 모든 작업대가 바운드 내부에 정합하며 ID 중복 없음.

3. **Story 1-3 (`course_story_1_3_sushi_wash`)**
   - 코스 ID: `course_story_1_3_sushi_wash` (`Kitchen34PlayController.ts:777`, `STORY13_COURSE_ID`)
   - 작업대 목록 상수: `STORY13_INTERACTIVE_STATIONS` (`src/visual/levels/Story13KitchenCourse.ts:37`)
   - 작업대 생성자: `station(` (L20)
   - 작업대 수: 36개 (북측 12 + 서측 4 + 중앙 분리대 8 + 동측 4 + 남측 8)
   - workPoint 범위: x ∈ [-3.780, 3.150], z ∈ [-2.520, 1.890]
   - 코스 바운드: `STORY13_ROOM_BOUNDS_DEV` (`src/visual/levels/Story13KitchenCourse.ts:8`, halfX: 3.9, halfZ: 3.5 → x: [-3.9, 3.9], z: [-3.5, 3.5])
   - 검증 결과: 모든 작업대가 바운드 내부에 정합하며 ID 중복 없음.

4. **Story 1-4 (`course_story_1_4_sushi_conveyors`)**
   - 코스 ID: `course_story_1_4_sushi_conveyors` (`Kitchen34PlayController.ts:778`, `STORY14_COURSE_ID`)
   - 작업대 목록 상수: `STORY14_INTERACTIVE_STATIONS` (`src/visual/levels/Story14KitchenCourse.ts:139`)
   - 작업대 생성자: `story14Station(` (L40) 및 링 확장 `buildRingStations(` (L74) — 좌우 컨베이어 링 2개가 각각 12개씩 생성된다.
   - 작업대 수: 40개 (개별 선언 `story14Station` 16개 + 좌우 링 `buildRingStations` 2 × 12개 = 24개)
   - workPoint 범위: x ∈ [-4.420, 4.420], z ∈ [-3.300, 3.720]
   - 코스 바운드: `STORY14_ROOM_BOUNDS_DEV` (`src/visual/levels/Story14KitchenLayout.ts:4`, halfX: 4.8, halfZ: 4.2 → x: [-4.8, 4.8], z: [-4.2, 4.2])
   - 검증 결과: 컨베이어 벨트 상단을 포함한 40개 작업대 전수가 바운드 내부에 정합하며 ID 중복 없음.

5. **Story 1-5 (`course_story_1_5_pasta`)**
   - 코스 ID: `course_story_1_5_pasta` (`Kitchen34PlayController.ts:774`, `STORY15_COURSE_ID`)
   - 작업대 목록 상수: `story15CourseInteractiveStationsAt` (`src/visual/levels/Story15KitchenCourse.ts:289`)
   - 작업대 생성자: `fixedMainStation(` (L45) 및 `materializeMovedSpec(` (L258)
   - 작업대 수: 총 20개 (메인 고정 데크 9 + 이동 조리대 4 + 이동 서빙 곤돌라 7)
   - workPoint 범위: 초기 x ∈ [-3.450, 3.500] / z ∈ [-2.840, 2.840], 전체 모션 엔벨로프 포함 시 x ∈ [-3.450, 3.500] / z ∈ [-3.040, 3.040]
   - 코스 바운드: `STORY15_MAIN_DECK_BOUNDS` 및 `STORY15_SERVING_DECK_BOUNDS` (`src/visual/levels/Story15KitchenCourse.ts:15, 20`, x: [-3.9, 3.85], z: [-3.4, 3.4])
   - 검증 결과: 좌측 준비대의 Z축 진동(-2.65~2.65) 및 우측 서빙 곤돌라의 이동 전 구간에서 모든 작업대가 결합 바운드 내에 안전하게 유지됨.

6. **Story 1-6 (`OC2_STANDALONE_STORY_1_6`)**
   - 코스/스테이지 ID: `OC2_STANDALONE_STORY_1_6` (`src/visual/story16/story-1-6-config.ts:19`, 전용 Story16PlayableApp 엔진 실행 코스)
   - 작업대 목록 상수:
     - 1단계(열기구): `BALLOON_STATIONS` (`src/visual/story16/story-1-6-config.ts:97`, 12개, 객체 리터럴 선언)
     - 2단계(추락 후 식당): `RESTAURANT_STATIONS` (`src/visual/story16/story-1-6-config.ts:243`, 16개, 객체 리터럴 선언)
   - 작업대 수: 총 28개 (열기구 12 + 식당 16)
   - workPoint 범위:
     - 열기구 단계: x ∈ [-2.400, 2.500], z ∈ [-3.200, 2.500]
     - 식당 단계: x ∈ [-2.600, 3.400], z ∈ [-3.300, 2.700]
   - 코스 바운드:
     - 열기구 바운드: `boundsMinXZ: [-3.4, -3.4]`, `boundsMaxXZ: [3.4, 3.1]` (L558)
     - 식당 바운드: `boundsMinXZ: [-4.1, -3.5]`, `boundsMaxXZ: [4.1, 3.3]` (L534)
   - 검증 결과: 두 단계 모두 각 스테이지 바운드 내부에 정합하며 ID 중복 없음.

## 3. 요약

- **총 작업대 수**: **174개** (Story 1-1: 28개, 1-2: 22개, 1-3: 36개, 1-4: 40개, 1-5: 20개, 1-6: 28개)
- **stationId 중복 건수**: **0건** (전 코스 고유 ID 유지)
- **바운드 이탈 건수**: **0건** (이동 오브젝트의 모션 엔벨로프 포함 전수 바운드 내부 수용)
- **확인 불가 항목 수**: **0건** (모든 코스 ID, 작업대 상수, 바운드 정의 파일 및 라인 확인 완료)
