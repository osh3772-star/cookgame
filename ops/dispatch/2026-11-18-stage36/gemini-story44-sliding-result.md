# Story 4-4 외벽 반대 위상 이동 작업대 런타임 구현 결과 (구현 완료 / 검증 대기)

- **상태**: **구현 완료 / 검증 대기** (`AGENTS.md` 및 지침에 따라 테스트·타입 검사(`tsc`)·린트·빌드·브라우저 QA·멀티플레이어 작업·커밋 미실행)
- **코스 ID**: `course_story_4_4_temple_fry`
- **소유 및 생성 파일**:
  - `src/visual/levels/Story44SlidingCounters.ts`
  - `ops/dispatch/2026-11-18-stage36/gemini-story44-sliding-result.md`
  - (기존 레이아웃·코스·공유 컨트롤러·멀티플레이어 코드 미수정)

## 1. 원작 프레임 근거 vs `_DEV` 타이밍 정책
- **직접 관찰 근거 (`work/references/base-story-4-4-7x23p4Ua1ZA/`)**:
  - `preview-1.jpg` (`03:30` 시작 화면): 좌측 외벽 2칸 작업대 묶음(`leftBank`: `s44_left_bank_counter_1..2`)이 남쪽 홈(`deltaZ = 0`, `plate_1` 적재)에, 우측 외벽 2칸 작업대 묶음(`rightBank`: `s44_right_bank_counter_1..2`)이 북쪽 홈(`deltaZ = 0`, `plate_2`, `plate_3` 적재)에 정지해 있음.
  - `preview-2.jpg` (`01:27`): `leftBank`가 북쪽(`deltaZ = -2.1` DEV)으로, `rightBank`가 남쪽(`deltaZ = +2.1` DEV)으로 서로 반대 방향 이동 완료 상태.
- **미실측 `_DEV` 타이밍 및 파형 (`STORY44_SLIDING_COUNTER_TIMING_STATUS = 'unmeasured_DEV_periodic_axis_motion'`)**:
  - 양끝 정지 시간(`holdSeconds = 12`), 이동 시간(`travelSeconds = 4`), `PeriodicAxisMotion`의 smoothstep 보간 곡선, 벽면 통과·충돌 밀어내기 간격은 원작 영상 전체 시간 측정 전의 명시적 `_DEV` 설정.

## 2. `Story44SlidingCounters.ts` 주요 구현
1. **안정적 스테이션 ID 및 소지/거치 아이템 ID 보존**:
   - 4개 이동 작업대 ID(`s44_left_bank_counter_1..2`, `s44_right_bank_counter_1..2`)를 고정 유지하고 `STORY44_SLIDING_BANK_BY_STATION_ID`로 은행(`leftBank` / `rightBank`)에 매핑.
   - `pickupParkedItem(stationId, actorId)`, `placeHeldItem(stationId, actorId)`, `parkItem(stationId, itemId)`, `holdItem` / `clearHeldItem` / `releaseParkedItem`, `setStationOccupiedEntity(stationId, entityId)`로 이동·일시정지·상호작용 전후 아이템 ID(`plate_1..3` 등)를 중복·유실 없이 보존.
2. **이동 중 실시간 앵커 및 충돌 박스 동기화**:
   - `PeriodicAxisMotion` 두 인스턴스(`leftBank`: `0 ↔ -2.1`, `rightBank`: `0 ↔ +2.1`)로 매 틱 `position`, `workPoint`, `stationWorkCoords`, `parkedItemAnchors`, `StaticBoxXZ`(`movingCollisionBoxes`, `allCollisionBoxes`, 은행별 `compoundCollisionBox`)를 단일 소스(`story44StationsAt` / `story44CollidersAt`)로 동기화.
   - 순수 투영 헬퍼 `story44StationsWithSlidingBanks`, `story44CollidersWithSlidingBanks`, `story44ProjectParkedItemAnchors` 및 셰프 겹침 해소 `story44PushFromSlidingBanks` / `resolveChefPush`(진행 방향 `Z` 밀어내기 우선, 상·하단 벽/고정 작업대 간섭 시 주방 내측 통로 `±X` 회피) 제공.
3. **일시정지 / 재개 / 초기화 (`pause`, `resume`, `setPaused`, `reset`)**:
   - `pause()` 시 `update(dt)`가 시뮬레이션 시간·모션 위상을 동결하고 `stepDeltaZ`를 `0`으로 유지.
   - `reset()` 시 `simSeconds = 0`, `paused = false`, 두 `PeriodicAxisMotion` 위상을 `03:30` 홈으로 복귀시키고 초기 거치 접시(`plate_1..3`) 및 빈 손 상태를 복원.

## 3. 후부키(Fubuki) 검수 요청 사항
- `tsc --noEmit` 및 `Story44SlidingCounters` 단위 검증: `PeriodicAxisMotion` 위상 진행, `leftBank`(`0 → -2.1`)·`rightBank`(`0 → +2.1`) 대칭 이동, `pickupParkedItem`/`placeHeldItem` 간 아이템 ID 보존 및 `parkedItemAnchors` 동반 이동, `pause`/`resume`/`reset` 상태 복원, `resolveChefPush` 비겹침 해소 확인.
