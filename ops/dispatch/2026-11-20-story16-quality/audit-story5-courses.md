# Story 5-1 · 5-2 코스 작업대 대조표 감사 보고서

- **작성 일자:** 2026-11-21
- **감사 대상:**
  - Story 5-1: `src/visual/levels/Story51KitchenCourse.ts`, `src/visual/levels/Story51KitchenLayout.ts`
  - Story 5-2: `src/visual/levels/Story52KitchenCourse.ts`, `src/visual/levels/Story52KitchenLayout.ts`

---

## 1. 코스별 작업대 대조표

| 코스 ID | 작업대 목록 상수(파일:줄) | 작업대 수 | stationId 중복 | workPoint 범위(x/z) | 코스 바운드 상수(파일:줄) | 범위 안 여부 |
|---|---|---|---|---|---|---|
| course_story_5_1_kitchen | STORY51_STATIONS_DEV (`Story51KitchenCourse.ts:228`)<br>- 고정: STORY51_FIXED_STATION_SLOTS_DEV (`Story51KitchenLayout.ts:490`)<br>- 이동(뗏목): STORY51_RAFT_SPINE_SLOTS_DEV (`Story51KitchenLayout.ts:931`) | 총 41개<br>- 고정: 34개 (객체 리터럴 생성 후 `fixedStation`)<br>- 이동: 7개 (객체 리터럴 생성 후 `raftStation`) | 0건 (중복 없음) | x: [-5.95, 5.95]<br>z: [-1.75, 2.45] | STORY51_MOVEMENT_BOUNDS_DEV (`Story51KitchenLayout.ts:352`)<br>STORY51_ROOM_BOUNDS_DEV (`Story51KitchenLayout.ts:131`) | 범위 안 (정상, 이탈 0건) |
| course_story_5_2_kitchen | STORY52_STATIONS_DEV (`Story52KitchenCourse.ts:379`)<br>- 슬롯: STORY52_STATION_SLOTS_DEV (`Story52KitchenLayout.ts:416`) | 총 44개<br>- 고정: 44개 (`slot(...)` 생성 후 `story52StationPlacement`)<br>- 이동/회전: 없음 | 0건 (중복 없음) | x: [-3.5, 2.8]<br>z: [-2.1, 2.1] | STORY52_MOVEMENT_BOUNDS_DEV (`Story52KitchenLayout.ts:339`)<br>STORY52_ROOM_BOUNDS_DEV (`Story52KitchenLayout.ts:318`) | 범위 안 (정상, 이탈 0건) |

---

## 2. 세부 검증 내역

### 1) Story 5-1 (스토리 5-1 · 운하 뗏목 주방)
- **코스 식별자:** `STORY51_COURSE_ID` 상수에 정의된 실제 값은 `'course_story_5_1_kitchen'`입니다(`Story51KitchenLayout.ts:7`).
- **작업대 목록 및 생성 방식:**
  - 고정 작업대 34개는 `STORY51_FIXED_STATION_SLOTS_DEV`(`Story51KitchenLayout.ts:490`)에 개별 객체 리터럴로 선언되어 있으며, `Story51KitchenCourse.ts:219`의 `fixedStation` 매핑을 통해 생성됩니다.
  - 이동 작업대 7개는 운하 뗏목 중앙 스파인(척추) 배치용 `STORY51_RAFT_SPINE_SLOTS_DEV`(`Story51KitchenLayout.ts:931`)에 객체 리터럴로 선언되어 있으며, `Story51KitchenCourse.ts:222`의 `raftStation` 매핑을 통해 로컬 좌표로 생성됩니다.
  - 통합 배치 배열 `STORY51_STATIONS_DEV`(`Story51KitchenCourse.ts:228`)는 고정 34개와 초기 뗏목 오프셋이 적용된 7개를 합산하여 총 41개의 작업대를 포함합니다.
- **좌표 범위 및 바운드 검증:**
  - 작업대 중심 위치(position): $x \in [-6.65, 6.65]$, $z \in [-2.45, 2.45]$
  - 셰프 작업 상호작용 지점(workPoint): $x \in [-5.95, 5.95]$, $z \in [-1.75, 2.45]$
  - 보행 한계 바운드 `STORY51_MOVEMENT_BOUNDS_DEV`(`Story51KitchenLayout.ts:352`): $x \in [-6.3, 6.3]$, $z \in [-2.1, 2.8]$
  - 룸 전체 바운드 `STORY51_ROOM_BOUNDS_DEV`(`Story51KitchenLayout.ts:131`): $x \in [-7.0, 7.0]$, $z \in [-2.8, 3.15]$
  - 모든 작업대의 `workPoint`는 이동 한계 및 룸 바운드 내에 안전하게 안착하여 이탈이 전혀 없습니다.
- **런타임 동작 및 폴백 상태:**
  - 이동 작업대는 `Story51RaftRuntime`에 의해 실시간 X축 오프셋이 갱신되며, 전용 GLB가 없는 환경에서는 Story 3-5 뗏목 쉘(`Story35RaftAsset`)을 폴백 스탠드인으로 삼아 기본 주방 덱 위에 온전하게 렌더링됩니다.

### 2) Story 5-2 (스토리 5-2 · 화염 분출 주방)
- **코스 식별자:** `STORY52_COURSE_ID` 상수에 정의된 실제 값은 `'course_story_5_2_kitchen'`입니다(`Story52KitchenLayout.ts:8`).
- **작업대 목록 및 생성 방식:**
  - 44개의 작업대 슬롯이 `STORY52_STATION_SLOTS_DEV`(`Story52KitchenLayout.ts:416`)에 도우미 생성자 `slot(...)` 호출 형태로 작성되어 있습니다.
  - `Story52KitchenCourse.ts:379`에서 `STORY52_STATION_SLOTS_DEV.map(story52StationPlacement)`를 통해 `STORY52_STATIONS_DEV`로 최종 구체화됩니다.
  - 이동 또는 회전 작업대는 존재하지 않으며, 전 구역 44개 고정 작업대로 구성됩니다.
- **좌표 범위 및 바운드 검증:**
  - 작업대 중심 위치(position): $x \in [-4.2, 3.5]$, $z \in [-2.8, 2.8]$
  - 셰프 작업 상호작용 지점(workPoint): $x \in [-3.5, 2.8]$, $z \in [-2.1, 2.1]$
  - 보행 한계 바운드 `STORY52_MOVEMENT_BOUNDS_DEV`(`Story52KitchenLayout.ts:339`): $x \in [-3.85, 3.85]$, $z \in [-3.15, 3.15]$
  - 룸 전체 바운드 `STORY52_ROOM_BOUNDS_DEV`(`Story52KitchenLayout.ts:318`): $x \in [-4.55, 4.2]$, $z \in [-3.5, 3.5]$
  - 모든 작업대의 `workPoint`는 이동 한계선($[-3.85, 3.85] \times [-3.15, 3.15]$) 안쪽에 배치되어 이탈이 없습니다.
- **런타임 동작 및 폴백 상태:**
  - 화염 분출 게이트 스케줄(`Story52FireRuntime`)과 씬 화염 앵커(`Story52FireSceneAdapter`)가 정상 연동되며, 전용 레벨 GLB가 없더라도 기본 주방 바닥 텍스처와 코스 스테이션 모델을 활용한 폴백 구동이 완결되어 있습니다.

---

## 3. 요약

- **총 작업대 수:** **85개** (Story 5-1: 41개, Story 5-2: 44개)
- **stationId 중복 건수:** **0건** (전 작업대 고유 식별자 보유)
- **바운드 이탈 건수:** **0건** (모든 작업대의 `workPoint`가 보행 및 룸 바운드 내부에 위치)
- **확인 불가 항목 수:** **0건** (모든 상수, 생성자, 좌표 범위 실측 완료)
