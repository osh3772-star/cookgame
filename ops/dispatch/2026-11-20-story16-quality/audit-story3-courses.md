# Story 3-1~3-6 코스 작업대 대조표

본 문서는 Story 3-1부터 Story 3-6까지의 kitchen34 코스 프리셋 ID, 소스 코드 내 작업대(스테이션) 목록 상수, 실제 작업대 원소 수, stationId 중복 여부, workPoint 좌표 범위, 코스 이동 바운드 상수 및 바운드 포함 여부를 실측 대조한 보고서입니다.

## 1. 코스별 작업대 대조표

| 코스 ID | 작업대 목록 상수(파일:줄) | 작업대 수 | stationId 중복 | workPoint 범위(x/z) | 코스 바운드 상수(파일:줄) | 범위 안 여부 |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: |
| course_story_3_1_castle_pizza | STORY31_STATIONS (src/visual/levels/Story31KitchenCourse.ts:304) | 40 | 없음 | x: [-5.250, 5.250] / z: [-3.850, 3.850] | STORY31_MOVEMENT_BOUNDS_DEV (src/visual/levels/Story31KitchenLayout.ts:55) | 범위 안 |
| course_story_3_2_castle_portal_burger | STORY32_STATIONS (src/visual/levels/Story32KitchenCourse.ts:277) | 32 | 없음 | x: [-6.650, 6.650] / z: [-2.450, 1.750] | STORY32_MOVEMENT_BOUNDS_DEV (src/visual/levels/Story32KitchenLayout.ts:191) | 범위 안 |
| course_story_3_3_castle_orbit_pizza | STORY33_STATIONS (src/visual/levels/Story33KitchenCourse.ts:251) | 39 | 없음 | x: [-5.600, 5.600] / z: [-2.450, 2.450] | STORY33_MOVEMENT_BOUNDS_DEV (src/visual/levels/Story33KitchenLayout.ts:58) | 범위 안 |
| course_story_3_4_castle_portal_burger | STORY34_STATIONS (src/visual/levels/Story34KitchenCourse.ts:83) | 34 | 없음 | x: [-5.250, 5.250] / z: [-2.450, 3.150] | STORY34_MOVEMENT_BOUNDS_DEV (src/visual/levels/Story34KitchenLayout.ts:86) | 범위 안 |
| course_story_3_5_river_raft_fried | STORY35_STATIONS (src/visual/levels/Story35KitchenCourse.ts:366) | 35 | 없음 | x: [-6.650, 6.650] / z: [-1.400, 1.400] | STORY35_MOVEMENT_BOUNDS_DEV (src/visual/levels/Story35KitchenLayout.ts:117) | 범위 안 |
| course_story_3_6_mine_kitchen | STORY36_STATIONS (src/visual/levels/Story36KitchenCourse.ts:521) | 31 | 없음 | x: [-4.900, 7.350] / z: [-4.550, 4.550] | STORY36_MOVEMENT_BOUNDS_DEV (src/visual/levels/Story36KitchenLayout.ts:224) | 범위 안 |

## 2. 세부 검증 내역

1. **Story 3-1 (`course_story_3_1_castle_pizza`)**
   - 작업대 수: 40개 (`STORY31_STATION_ENTRIES` 매핑)
   - workPoint 범위: x ∈ [-5.250, 5.250], z ∈ [-3.850, 3.850]
   - 코스 바운드 (`STORY31_MOVEMENT_BOUNDS_DEV`): minX: -5.6, maxX: 5.6, minZ: -4.2, maxZ: 4.2
   - 검증 결과: 모든 작업대 위치 및 상호작용 지점이 이동 바운드 내부(여유 마진 0.35m)에 정상 배치됨.

2. **Story 3-2 (`course_story_3_2_castle_portal_burger`)**
   - 작업대 수: 32개 (`STORY32_STATION_ENTRIES` 매핑)
   - workPoint 범위: x ∈ [-6.650, 6.650], z ∈ [-2.450, 1.750]
   - 코스 바운드 (`STORY32_MOVEMENT_BOUNDS_DEV`): minX: -7.0, maxX: 7.0, minZ: -2.8, maxZ: 2.1
   - 검증 결과: 3개 분할 섬의 모든 작업대가 좌우/상하 바운드 내에 배치됨.

3. **Story 3-3 (`course_story_3_3_castle_orbit_pizza`)**
   - 작업대 수: 39개 (`STORY33_STATION_ENTRIES` 매핑)
   - workPoint 범위: x ∈ [-5.600, 5.600], z ∈ [-2.450, 2.450]
   - 코스 바운드 (`STORY33_MOVEMENT_BOUNDS_DEV`): minX: -6.3, maxX: 6.3, minZ: -2.8, maxZ: 2.8
   - 검증 결과: 회전 궤도 중심 및 외곽 조리대 전수가 바운드 내부에 정합.

4. **Story 3-4 (`course_story_3_4_castle_portal_burger`)**
   - 작업대 수: 34개 (좌측 14개 + 중앙 7개 + 우측 13개)
   - workPoint 범위: x ∈ [-5.250, 5.250], z ∈ [-2.450, 3.150]
   - 코스 바운드 (`STORY34_MOVEMENT_BOUNDS_DEV`): minX: -5.6, maxX: 5.6, minZ: -2.8, maxZ: 3.5
   - 검증 결과: 좌우 포털 구역 및 중앙 섬 작업대가 바운드 내부에 안전하게 위치함.

5. **Story 3-5 (`course_story_3_5_river_raft_fried`)**
   - 작업대 수: 35개 (고정 제방 23개 + 이동 뗏목 2기 12개)
   - workPoint 범위: x ∈ [-6.650, 6.650], z ∈ [-1.400, 1.400]
   - 코스 바운드 (`STORY35_MOVEMENT_BOUNDS_DEV`): minX: -11.2, maxX: 11.2, minZ: -4.2, maxZ: 4.2
   - 검증 결과: 초기 뗏목 위치 기준 모든 작업대가 광폭 강 바운드 내에 완전히 수용됨.

6. **Story 3-6 (`course_story_3_6_mine_kitchen`)**
   - 작업대 수: 31개 (중앙 15개 + 상단 광차 8개 + 하단 광차 8개)
   - workPoint 범위: x ∈ [-4.900, 7.350], z ∈ [-4.550, 4.550]
   - 코스 바운드 (`STORY36_MOVEMENT_BOUNDS_DEV`): minX: -6.0, maxX: 9.1, minZ: -5.25, maxZ: 5.25
   - 검증 결과: 상·하단 이동 레일 및 중앙 고정 플랫폼의 전 작업대가 바운드 내에 배치됨.

## 3. 요약

Story 3-1부터 3-6까지의 6개 코스 전체에서 작업대 ID 중복이나 바운드 이탈 문제가 있는 코스는 **0개**입니다.
모든 작업대(총 211개)는 각 코스 레이아웃에 명시된 이동 바운드(`MOVEMENT_BOUNDS_DEV`) 내에 오차 없이 정확히 배치되어 있습니다.
코스별 바운드 상수 또한 누락 없이 모두 소스 파일에 정의되어 있어 확인 불가 항목은 **0건**입니다.
