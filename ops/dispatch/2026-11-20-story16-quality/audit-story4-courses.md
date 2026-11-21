# Story 4-1~4-6 코스 작업대 대조표

- 작성: 2026-11-21
- 성격: 읽기 전용 감사. 코드·GLB·설정 파일은 수정하지 않았다.
- 방법: 소스 파일을 직접 읽어 확인했다. 작업대 수는 배열을 만드는 호출(`station(...)`, `counter(...)`, `localStation(...)`, 벨트 타일)을 하나씩 세었다. 좌표는 지역 좌표에 소스의 구역 오프셋을 더해 계산했다. 프로젝트 코드는 실행하지 않았다.

## 코스 ID

`src/visual/kitchen/Kitchen34PlayController.ts`의 `Kitchen34CoursePresetId`에서 확인했다.

| 스토리 | 코스 ID | 위치 |
| --- | --- | --- |
| 4-1 | `course_story_4_1_traffic_sushi` | Kitchen34PlayController.ts:791 |
| 4-2 | `course_story_4_2_raft_kitchen` | Kitchen34PlayController.ts:766 |
| 4-3 | `course_story_4_3_conveyor_burger` | Kitchen34PlayController.ts:767 |
| 4-4 | `course_story_4_4_temple_fry` | Kitchen34PlayController.ts:768 |
| 4-5 | `course_story_4_5_sushi_kitchen` | Kitchen34PlayController.ts:769 |
| 4-6 | `course_story_4_6_mine_burger` | Kitchen34PlayController.ts:770 |

## 대조표

경로는 모두 `src/visual/levels/` 기준이다. 바운드는 컨트롤러 `getCourseMovementBounds()`가 돌려주는 이동 범위 상수다.

| 코스 ID | 작업대 목록 상수(파일:줄) | 작업대 수 | stationId 중복 | workPoint 범위(x/z) | 코스 바운드 상수(파일:줄) | 범위 안 여부 |
| --- | --- | --- | --- | --- | --- | --- |
| `course_story_4_1_traffic_sushi` | `STORY41_STATIONS_DEV` (Story41KitchenCourse.ts:304) | 26 (왼쪽 주방 19 + 오른쪽 주방 7) | 없음 | x −9.1~9.1 / z −2.8~2.8 | `STORY41_MOVEMENT_BOUNDS_DEV` (Story41KitchenLayout.ts:107), x ±10.5 / z ±7 | 범위 안 |
| `course_story_4_2_raft_kitchen` | `story42CourseStationsAt` (Story42KitchenCourse.ts:306), 초기값 `STORY42_STATIONS` (같은 파일:330) | 38 (북쪽 뗏목 19 + 남쪽 뗏목 19, 각 뗏목 벨트 타일 7 포함) | 없음 | x −2.8~2.8 / z −3.85~3.85 (뗏목 이동 전 구간) | `STORY42_MOVEMENT_BOUNDS_DEV` (Story42KitchenLayout.ts:149), x ±5.6 / z ±5.6 | 범위 안 |
| `course_story_4_3_conveyor_burger` | `STORY43_STATIONS` (Story43KitchenCourse.ts:344) | 26 | 없음 | x −5.25~5.25 / z −1.75~1.75 | `STORY43_MOVEMENT_BOUNDS_DEV` (Story43KitchenLayout.ts:151), x ±6.3 / z ±2.8 | 범위 안 |
| `course_story_4_4_temple_fry` | `STORY44_STATIONS_DEV` (Story44KitchenCourse.ts:455), 이동 시 `story44StationsWithSlidingBanks` (Story44SlidingCounters.ts:156) | 20 (왼쪽 주방 10 + 오른쪽 주방 10) | 없음 | x −5.25~5.25 / z −3.15~3.15 (작업대 묶음 이동 전 구간) | `STORY44_MOVEMENT_BOUNDS_DEV` (Story44KitchenLayout.ts:161), x ±5.6 / z ±3.5 | 범위 안 |
| `course_story_4_5_sushi_kitchen` | `STORY45_STATIONS_DEV` (Story45KitchenCourse.ts:156) | 16 | 없음 | x −5.6~5.6 / z −3.5~3.5 | `STORY45_MOVEMENT_BOUNDS_DEV` (Story45KitchenLayout.ts:105), x ±6 / z ±3.9 | 범위 안 |
| `course_story_4_6_mine_burger` | `STORY46_STATIONS_DEV` (Story46KitchenCourse.ts:171) | 17 | 없음 | x −4.9~4.9 / z −2.1~1.4 | `STORY46_MOVEMENT_BOUNDS_DEV` (Story46KitchenLayout.ts:138), x ±5.25 / z ±2.45 | 범위 안 |

## 코스별 근거

### 4-1 교통 체증 스시
- 왼쪽 주방(Story41KitchenCourse.ts:122~211) 지역 좌표는 x −2.8~3.5, z −2.8~2.8이다. 원소는 19개다.
- 오른쪽 주방(같은 파일:213~254) 지역 좌표는 x −2.8~2.8, z −2.8~2.8이다. 원소는 7개다.
- 구역 오프셋 `STORY41_AREA_OFFSETS_DEV`(Story41KitchenLayout.ts:73)는 왼쪽 x −6.3, 오른쪽 x +6.3이다. 이를 더하면 세계 좌표는 x −9.1~−2.8과 3.5~9.1이 된다.
- `STORY41_STATION_IDS`(Story41KitchenLayout.ts:139)의 값 26개는 모두 다르다.

### 4-2 두 뗏목 주방
- 북쪽 뗏목은 고정 작업대 12개와 벨트 타일 7개로 19개다(Story42KitchenCourse.ts:190~216).
- 남쪽 뗏목은 벨트 타일 7개와 고정 작업대 12개로 19개다(같은 파일:218~240).
- 지역 좌표는 x −2.8~2.8, z −1.4~1.4이다.
- 뗏목 z 오프셋은 분리 상태 `STORY42_RAFT_INITIAL_OFFSETS_DEV`(Story42KitchenLayout.ts:101) ∓2.45와 결합 상태 `STORY42_RAFT_DOCKED_OFFSETS_DEV`(같은 파일:107) ∓1.75 사이를 보간한다(Story42RaftMotion.ts:45~57). 그래서 z 범위는 −3.85~3.85이다.
- `STORY42_STATION_IDS`의 값 38개는 모두 다르다.

### 4-3 컨베이어 버거
- `STORY43_STATION_SPECS_DEV`(Story43KitchenCourse.ts:144~324)의 `station(...)` 호출은 26개이며, 좌표가 세계 좌표로 바로 적혀 있다.
- 상수 ID 16개(`STORY43_STATION_IDS`, 서빙·싱크·화구·도마·쓰레기통·소화기·반환대 상수)와 문자열 ID 10개는 모두 다르다.
- 컨베이어는 재료와 요리사를 옮길 뿐 작업대를 옮기지 않으므로 좌표는 고정이다.

### 4-4 늪지 사원 튀김
- 왼쪽 주방 10개, 오른쪽 주방 10개다(Story44KitchenCourse.ts:186~369).
- 구역 오프셋 `STORY44_AREA_OFFSETS_DEV`(Story44KitchenLayout.ts:92)는 x ∓3.5다.
- 움직이는 작업대 묶음은 다음과 같다.
  - 왼쪽 묶음은 지역 z 1.05·1.75에 이동량 −2.1~0을 더한다.
  - 오른쪽 묶음은 지역 z −1.75·−1.05에 이동량 0~2.1을 더한다.
  - 두 묶음 모두 `STORY44_SLIDING_BANKS_DEV` 기준이고, 이동 중에도 z −1.75~1.75 안에 머문다.
- 고정 작업대를 포함한 전체 z 범위는 −3.15~3.15다.
- `STORY44_STATION_IDS`의 값 20개는 모두 다르다.

### 4-5 스시 주방
- `STORY45_STATION_SPECS_DEV`(Story45KitchenCourse.ts:97~136)의 `station(...)` 호출은 16개이며, 좌표가 세계 좌표다.
- 벽면 작업대 x ±5.6은 이동 범위 ±6 안에 있다.
- `STORY45_STATION_IDS`(Story45KitchenLayout.ts:21)의 값에 중복은 없다.

### 4-6 광산 버거
- `STORY46_STATION_SPECS_DEV`(Story46KitchenCourse.ts:108~152)의 `station(...)` 호출은 17개이며, 좌표가 세계 좌표다.
- `STORY46_STATION_IDS`(Story46KitchenCourse.ts:31)의 값에 중복은 없다.
- 이동 범위와 별도로 방 경계 상수 `STORY46_ROOM_BOUNDS_DEV`(Story46KitchenLayout.ts:132, x ±5.6 / z ±2.8)도 있다. 작업대는 두 범위 모두의 안쪽에 있다.

## 확인 불가 항목

없음. 여섯 코스 모두 바운드 상수가 소스에 있다.

## 요약

- 문제가 있는 코스는 6개 중 0개다. 모든 코스에서 작업대가 1개 이상이고, stationId 중복이 없으며, workPoint가 이동 범위 상수 안에 있다.
- 움직이는 작업대(4-2 뗏목, 4-4 작업대 묶음)는 이동 범위 양 끝 값으로 계산했을 때도 바운드 안에 있다.
- 이 결과는 소스를 읽어 계산한 값이다. 실제 실행 결과는 `story-4-courses.test.ts`를 후부키가 실행해 확인해야 한다.
