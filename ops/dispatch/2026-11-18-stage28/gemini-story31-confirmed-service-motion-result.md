# Stage 28 — Story 3-1 확정 서비스·이동 보드 데이터 반영 결과

- **상태**: `구현 완료 / 검증 대기`
- **Task ID**: `task_cfb57a373b45`
- **Dispatch ID**: `ctx_1da9fb3e2b97`
- **후속 인계 대상**: Claude (중앙 연결 및 순수 동작 구현) / Astra

---

## 1. 수정·생성 파일 (단독 소유 범위)

1. `src/visual/levels/Story31KitchenLayout.ts`
2. `src/visual/levels/Story31KitchenCourse.ts`
3. `ops/dispatch/2026-11-18-stage28/gemini-story31-confirmed-service-motion-result.md`

> `Story31FloorGeometry.ts`, `Kitchen34InteractiveScene.ts`, `Kitchen34PlayController.ts`, 시뮬레이션/엔진, 비주얼, UI, 잠금 파일은 수정하지 않았습니다.

---

## 2. 공유 API 및 데이터 변경 요약

### A. `Story31KitchenLayout.ts`

- **확정 서비스 상수 (기존 pending/provisional 교체)**
  - `STORY31_SERVING_STATION_ID = 's31_serving'`
  - `STORY31_PLATE_RETURN_ID = 's31_plate_return'`
  - `STORY31_PLATE_RETURN_SPOT_DEV`: `{ id: 's31_plate_return', status: 'confirmed_dirty_plate_return', surface: 'service', x: -2.45, y: 0.7, z: -1.75, width: 0.7, depth: 0.7 }` (`09_dirty_plate_return.png`)
  - `STORY31_SERVING_SPOT_DEV`: `{ id: 's31_serving', status: 'confirmed_serving_hatch', surface: 'service', x: -0.35, y: 0.7, z: -2.8, width: 0.7, depth: 1.4, rotationY: -Math.PI / 2 }` (`08_serving.png`)
- **이동 도마 3열 DEV 슬라이드 범위 (`05/06/07`)**
  - `STORY31_BOARD_SLIDE_DEV`: `{ leftX: -2.45, rightX: 2.45, initialX: -2.45, zCenter: 1.75, width: 0.7, depth: 2.1, holdSeconds: 20, travelSeconds: 8 }`
- **임시 `@deprecated` 호환 alias (중앙 `Story31FloorGeometry.ts` 정리 전까지 유지)**
  - `SERVICE_PAD_PENDING_DEV = STORY31_PLATE_RETURN_SPOT_DEV`
  - `STORY31_SERVING_PROVISIONAL_DEV = STORY31_SERVING_SPOT_DEV`

### B. `Story31KitchenCourse.ts` (`Story31KitchenLayout.ts` 전체 re-export 포함)

- **확정 서비스 스테이션 직접 편입**
  - `STORY31_STATIONS`(초기 전체 39개 = `main` 31 + `service` 8) 및 `STORY31_FIXED_STATIONS`(36개)에 아래 2개 확정 스테이션 추가:
    - `s31_plate_return` (`simKind: 'return_station'`, `equipmentKey: 'return'`, `position: [-2.45, 0.7, -1.75]`, `workPoint: [-2.45, 1.54, -1.75]`, `rotationY: Math.PI`)
    - `s31_serving` (`simKind: 'serving_station'`, `equipmentKey: 'serving'`, `position: [-0.35, 0.7, -2.8]`, `workPoint: [-0.35, 1.569, -2.8]`, `rotationY: -Math.PI / 2`, 2타일 X=0.7 × Z=1.4)
  - `STORY31_DOUBLE_SPAN_STATION_HALF_XZ_DEV` / `STORY31_DOUBLE_SPAN_MODELS_DEV`에 `s31_serving` 추가.
  - `STORY31_COLLISION_BOXES`에 `s31_plate_return`, `s31_serving` 포함 (`STORY31_UNCONFIRMED_SERVICE_COLLIDERS_DEV = []`는 임시 `@deprecated` 빈 배열로 유지).
  - `STORY31_REQUIRES_WASH_ON_RETURN = true` 유지 (`10_washing.png` 싱크 세척 확정; 세척·반환·이동 주기는 `_DEV` 유지).
- **고정/이동 스테이션 및 충돌 박스 분리 export**
  - `STORY31_MOVING_STATION_IDS = ['s31_board_1', 's31_board_2', 's31_board_3']` (유일한 이동 대상; `s31_left_top_corner` 등 외곽/바닥/계단/오븐/싱크/재료함/서비스 설비는 고정)
  - `STORY31_FIXED_STATIONS` (36개)
  - `STORY31_MOVING_STATIONS_HOME` (`s31_board_1..3`, home `x = -2.45`, `z = 1.05 / 1.75 / 2.45`, `y = 0`)
  - `STORY31_STATIONS` (초기 전체 39개 배열 유지)
  - `STORY31_FIXED_COLLISION_BOXES` (36개)
  - `STORY31_MOVING_COLLISION_BOXES_HOME` (`s31_board_1..3` home world 좌표 박스 3개 — 중앙에서 X delta만 적용)
- **하단 붉은 장치 슬롯 분리 (미확정 유지)**
  - `STORY31_EXT_SLOT_DEV` 및 `STORY31_COURSE_METADATA.extSlotDev`:
    - `status: 'unconfirmed_red_prop'`
    - `note: 'DEV fire-extinguisher placement, original function unconfirmed'`
  - 원작 소화기 기능은 확정하지 않았습니다. (`STORY31_COURSE_METADATA` 내 기존 `servicePadPendingDev`, `servingProvisionalDev` 키는 `plateReturnSpotDev`, `servingSpotDev`, `servingStationId`, `boardSlideDev`, `movingStationIds`, `extSlotDev` 등으로 교체.)

---

## 3. Claude / Astra 중앙 인계 유의사항

1. `Story31FloorGeometry.ts`가 현재 `STORY31_STATIONS`에 `SERVICE_PAD_PENDING_DEV`/`STORY31_SERVING_PROVISIONAL_DEV` 기반 `STORY31_SERVICE_STATIONS`를 추가로 이어 붙여 `STORY31_ACTIVE_STATIONS`를 만들고 있으므로, 중앙 통합 시 중복 생성을 제거하고 `STORY31_FIXED_STATIONS` / `STORY31_MOVING_STATIONS_HOME` / `STORY31_FIXED_COLLISION_BOXES` / `STORY31_MOVING_COLLISION_BOXES_HOME` + `STORY31_BOARD_SLIDE_DEV`로 전환하세요.
2. `AGENTS.md` 및 작업 지시에 따라 `tsc`, 테스트, 린트, 빌드, 브라우저 QA는 실행하지 않았습니다.
