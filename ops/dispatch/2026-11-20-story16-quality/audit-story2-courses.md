# Story 2-1~2-6 코스 작업대 대조표

본 문서는 Story 2-1부터 Story 2-6까지의 kitchen34 코스 프리셋 ID, 소스 코드 내 작업대(스테이션) 목록 상수, 실제 작업대 원소 수(고정/이동 구분 포함), stationId 중복 여부, workPoint 좌표 범위, 코스 바운드 상수 및 바운드 포함 여부를 실측 대조한 보고서입니다.

## 1. 코스별 작업대 대조표

| 코스 ID | 작업대 목록 상수(파일:줄) | 작업대 수 | stationId 중복 | workPoint 범위(x/z) | 코스 바운드 상수(파일:줄) | 범위 안 여부 |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: |
| course_story_2_1_river_fry | story21CourseInteractiveStationsAt (src/visual/levels/Story21KitchenCourse.ts:216) | 26 (고정 14 + 이동 뗏목 12) | 없음 | x: [-3.950, 3.950] / z: [-3.450, 2.800] | STORY21_MOVEMENT_BOUNDS_DEV (src/visual/levels/Story21KitchenLayout.ts:10) | 범위 안 |
| course_story_2_2_sky_pasta | story22CourseInteractiveStationsAt (src/visual/levels/Story22KitchenCourse.ts:233) | 27 (고정 19 + 이동 데크 8) | 없음 | x: [-5.250, 3.850] / z: [-1.750, 1.750] | STORY22_MOVEMENT_BOUNDS_DEV (src/visual/levels/Story22KitchenLayout.ts:10) | 범위 안 |
| course_story_2_3_shuttle_pasta | story23CourseInteractiveStationsAt (src/visual/levels/Story23KitchenCourse.ts:236) | 27 (고정 23 + 이동 바구니 4) | 없음 | x: [-5.250, 5.250] / z: [-2.800, 2.450] | STORY23_VIEW_BOUNDS_DEV (src/visual/levels/Story23KitchenLayout.ts:11) | 범위 안 |
| course_story_2_4_mine_burrito | STORY24_STATIONS (src/visual/levels/Story24KitchenCourse.ts:147) | 26 | 없음 | x: [-4.200, 4.200] / z: [-2.800, 2.800] | STORY24_MOVEMENT_BOUNDS_DEV (src/visual/levels/Story24KitchenLayout.ts:9) | 범위 안 |
| course_story_2_5_mine_burrito | STORY25_STATIONS (src/visual/levels/Story25KitchenCourse.ts:131) | 44 | 없음 | x: [-5.250, 5.250] / z: [-2.450, 2.450] | STORY25_MOVEMENT_BOUNDS_DEV (src/visual/levels/Story25KitchenLayout.ts:8) | 범위 안 |
| course_story_2_6_mine_burger | STORY26_STATIONS (src/visual/levels/Story26KitchenCourse.ts:177) | 31 (고정 24 + 회전 7) | 없음 | x: [-5.250, 4.900] / z: [-2.800, 2.450] | STORY26_MOVEMENT_BOUNDS_DEV (src/visual/levels/Story26KitchenLayout.ts:12) | 범위 안 |

## 2. 세부 검증 내역

1. **Story 2-1 (`course_story_2_1_river_fry`)**
   - 작업대 상수 구성: 고정 조리 뗏목 `STORY21_COOK_LOCAL_SPECS`(14개, L134) + 이동 준비 뗏목 `STORY21_PREP_LOCAL_SPECS`(12개, L118)
   - 작업대 수: 총 26개 (고정 14 + 이동 12)
   - workPoint 범위: x ∈ [-3.950, 3.950], z ∈ [-3.450, 2.800] (이동 뗏목 x ∈ [-1.5, 1.5], z ∈ [-2.75, -2.05] 모션 엔벨로프 포함)
   - 코스 바운드: `STORY21_MOVEMENT_BOUNDS_DEV` (minX: -4.5, maxX: 4.5, minZ: -4.1, maxZ: 3.45)
   - 검증 결과: 뗏목 이동 전 구간에서 모든 작업대 상호작용 지점이 바운드 내부에 정상 정합됨.

2. **Story 2-2 (`course_story_2_2_sky_pasta`)**
   - 작업대 상수 구성: 서빙 데크 `STORY22_SERVE_LOCAL_SPECS`(6개, L127) + 이동 준비 데크 `STORY22_PREP_LOCAL_SPECS`(8개, L143) + 조리 데크 `STORY22_COOK_LOCAL_SPECS`(13개, L159)
   - 작업대 수: 총 27개 (고정 19 + 이동 8)
   - workPoint 범위: x ∈ [-5.250, 3.850], z ∈ [-1.750, 1.750] (준비 데크 z ∈ [-0.7, 0.7] 모션 포함)
   - 코스 바운드: `STORY22_MOVEMENT_BOUNDS_DEV` (minX: -5.6, maxX: 4.9, minZ: -3.6, maxZ: 2.5)
   - 검증 결과: 3개 열기구 바구니의 전 작업대가 이동 바운드 내에 안전하게 위치함.

3. **Story 2-3 (`course_story_2_3_shuttle_pasta`)**
   - 작업대 상수 구성: 좌측 주방 `STORY23_LEFT_LOCAL_SPECS`(8개, L125) + 우측 주방 `STORY23_RIGHT_LOCAL_SPECS`(15개, L151) + 이동 전달 바구니 `STORY23_SHUTTLE_LOCAL_SPECS`(4개, L199)
   - 작업대 수: 총 27개 (고정 23 + 이동 4)
   - workPoint 범위: x ∈ [-5.250, 5.250], z ∈ [-2.800, 2.450] (셔틀 바구니 x ∈ [-3.5, 3.15], z = 2.45)
   - 코스 바운드: `STORY23_VIEW_BOUNDS_DEV` (minX: -6.6, maxX: 6.6, minZ: -4.0, maxZ: 5.3)
   - 검증 결과: 셰프 이동 바운드(`MOVEMENT_BOUNDS`, maxZ: 1.75)는 좌우 주방 보행 구역에 한정되며, 남측 협곡을 왕복하는 이동 바구니(z=2.45)를 포함한 전 작업대가 코스 전체 룸 바운드(`VIEW_BOUNDS_DEV`) 내부에 완벽히 수용됨.

4. **Story 2-4 (`course_story_2_4_mine_burrito`)**
   - 작업대 상수 구성: `STORY24_STATIONS` (단일 고정 배열 26개, L147)
   - 작업대 수: 26개
   - workPoint 범위: x ∈ [-4.200, 4.200], z ∈ [-2.800, 2.800]
   - 코스 바운드: `STORY24_MOVEMENT_BOUNDS_DEV` (minX: -4.55, maxX: 4.55, minZ: -3.15, maxZ: 3.15)
   - 검증 결과: 모든 작업대가 이동 바운드 내에 대칭 배치됨.

5. **Story 2-5 (`course_story_2_5_mine_burrito`)**
   - 작업대 상수 구성: `STORY25_STATIONS` (고정 주방 작업대 44개, L131)
   - 작업대 수: 44개
   - workPoint 범위: x ∈ [-5.250, 5.250], z ∈ [-2.450, 2.450]
   - 코스 바운드: `STORY25_MOVEMENT_BOUNDS_DEV` (minX: -5.6, maxX: 5.6, minZ: -2.8, maxZ: 2.8)
   - 검증 결과: 44개 전 고정 작업대가 바운드 내부에 정밀 배치됨. (동적 통과 광차 셀은 `story25OnStageCartCellsAt`으로 별도 제공)

6. **Story 2-6 (`course_story_2_6_mine_burger`)**
   - 작업대 상수 구성: 고정 작업대 `FIXED_STATIONS`(24개, L105) + 중앙 턴테이블 회전 작업대 `ROTATING_STATIONS`(7개, L152) → `STORY26_STATIONS`(L177)
   - 작업대 수: 총 31개 (고정 24 + 회전 7)
   - workPoint 범위: x ∈ [-5.250, 4.900], z ∈ [-2.800, 2.450] (턴테이블 회전 반경 2.1m 포함)
   - 코스 바운드: `STORY26_MOVEMENT_BOUNDS_DEV` (minX: -5.6, maxX: 5.6, minZ: -3.15, maxZ: 3.15)
   - 검증 결과: 중앙 회전 화구/접시대 7개 및 외곽 고정 조리대 24개 전수가 바운드 내에 배치됨.

## 3. 요약

Story 2-1부터 2-6까지의 6개 코스 전체에서 작업대 ID 중복이나 바운드 이탈 문제가 있는 코스는 **0개**입니다.
이동 오브젝트가 포함된 2-1(뗏목), 2-2(데크), 2-3(셔틀), 2-6(턴테이블) 코스 모두 모션 엔벨로프 전 구간에서 지정된 코스 바운드 내에 정확히 안착합니다.
바운드 상수 역시 각 레벨 레이아웃 파일에 누락 없이 완비되어 확인 불가 항목은 **0건**입니다.
