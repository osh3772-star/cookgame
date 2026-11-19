# Story 5-2 화염 런타임 · 어댑터 공개 API 계약 (통합: Claude / 구현: Gemini)

- 기준: HEAD `6f5125c`
- 소유
  - Gemini: `src/visual/levels/Story52FireRuntime.ts` (순수 로직), `src/visual/levels/Story52FireSceneAdapter.ts` (THREE, 기존 에셋만)
  - Claude: 공용 파일 연결 — `Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, `CampaignLevelCatalog.ts`
- 데이터 원천: `Story52KitchenLayout.ts`의 다음 값들. 셀 ID와 좌표는 이 데이터를 그대로 씁니다.
  - `STORY52_FIRE_HAZARD_CELLS_DEV`
  - `STORY52_FIRE_HAZARD_ZONES_DEV`
  - `STORY52_FIRE_TIMELINE_OBSERVATIONS`
  - `STORY52_FIRE_HAZARD_POLICY_DEV`
  - `STORY52_CENTRAL_BURNER_HAZARD_DEV`
- 관찰되지 않은 수치는 `_DEV`로 표기합니다. 파도 주기, 연소 시간, 진압 시간, 확산 규칙이 여기에 해당합니다.

## 1. `Story52FireRuntime.ts` (THREE·타이머·RAF·Math.random 금지, 같은 dt 입력이면 같은 결과)
```ts
import type { StaticBoxXZ } from '../movement/MovementController';

export type Story52FireCellPhase = 'idle' | 'warning' | 'burning';

export interface Story52FireCellState {
  readonly cellId: string;            // STORY52_FIRE_HAZARD_CELLS_DEV[].id
  readonly zoneId: string;
  readonly surfaceKind: 'walkable_floor' | 'counter_or_appliance';
  readonly x: number; readonly z: number;
  readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number;
  readonly phase: Story52FireCellPhase;
  /** 0..1, for the visual; 'burning' > 0. */
  readonly intensity01: number;
  /** Station whose cell this is (counter_or_appliance cells), else null. */
  readonly stationId: string | null;
}

export interface Story52FireSnapshot {
  readonly elapsedSeconds: number;
  readonly centralPitActive: true;
  readonly cells: readonly Story52FireCellState[];
  readonly burningCellIds: readonly string[];
}

export interface Story52FireStep {
  readonly snapshot: Story52FireSnapshot;
  /** True when any cell changed phase this tick (host refreshes colliders/scene). */
  readonly changed: boolean;
  readonly ignitedCellIds: readonly string[];
  readonly extinguishedCellIds: readonly string[];
}

export interface Story52FireSprayInput {
  readonly actorId: string;
  readonly x: number; readonly z: number; readonly yaw: number; // yaw: forward = (sin yaw, cos yaw)
  readonly rangeDev: number;          // host passes the shared extinguisher policy sprayRangeDev (1.65)
  readonly minFacingDotDev: number;   // host passes minFacingDotDev (0.45)
}

export interface Story52FireSprayTarget {
  readonly cellId: string; readonly x: number; readonly z: number; readonly distance: number;
  /** 0..1 progress toward putting this cell out. */
  readonly suppress01: number;
}

export class Story52FireRuntime {
  constructor(options?: { readonly scheduleOffsetSeconds?: number });
  /** Retry / course switch: elapsed 0, every cell idle, spray progress cleared. */
  reset(): void;
  /** Round time advance; dt <= 0 or non-finite → no change, changed=false. */
  step(dtSec: number): Story52FireStep;
  /** Best burning cell in the spray cone (nearest, facing-weighted), or null. No state change. */
  findSprayTarget(input: Story52FireSprayInput): Story52FireSprayTarget | null;
  /** Spray for dtSec at the cone target; returns the target and cells put out this call. */
  applySpray(input: Story52FireSprayInput, dtSec: number):
    { readonly target: Story52FireSprayTarget | null; readonly suppressedCellIds: readonly string[] };
  /** Burning walkable_floor cell or the permanent central pit contains (x, z). */
  isBlockingPoint(x: number, z: number): boolean;
  /** Burning walkable_floor cells as movement colliders (pit is already in the course colliders). */
  colliders(): readonly StaticBoxXZ[];
  /** A counter_or_appliance cell on this station is burning (host blocks interaction there). */
  isStationBurning(stationId: string): boolean;
  getSnapshot(): Story52FireSnapshot;
}

export const STORY52_FIRE_RUNTIME_READINESS: {
  readonly status: 'runtime_ready_dev' | 'in_progress';
  readonly unverified: readonly string[];
};
```
- 셀 ↔ 작업대 매핑(`stationId`)은 각 셀 좌표가 들어가는 `STORY52_STATIONS_DEV` 작업대에서 구합니다. 해당 작업대가 없으면 `null`입니다.
- 시간표
  - 관찰된 순서를 따릅니다: 동쪽 통로 02:48(라운드 72초), 4개 수직 화염 02:34(86초), 남쪽 (5,9) 01:40(140초), 후반 확산 00:43(197초).
  - 반복 주기와 연소 시간은 `waveCooldownSecondsDev` 28초, `activeBurnDurationSecondsDev` 14초를 쓰고 DEV로 표기합니다.
  - 점화 전 `'warning'` 단계 길이도 DEV입니다.
- 진압: `extinguishSprayDurationSecondsDev` 1.2초 동안 누적 분사하면 꺼집니다. 꺼진 셀은 다음 파도 때 다시 점화될 수 있습니다 (02:08 재점화 관찰).

## 2. `Story52FireSceneAdapter.ts` (기존 에셋·기존 FX만 사용, 새 절차 외형 금지)
```ts
export class Story52FireSceneAdapter {
  readonly root: THREE.Group;
  constructor(options?: { readonly loadAssets?: boolean });
  mount(parent: THREE.Object3D): void;      // host: 5-2 course group, once
  applySnapshot(snapshot: Story52FireSnapshot): void;
  update(elapsedSeconds: number): void;     // animation only, driven by host sim time
  getStatus(): 'loading' | 'loaded' | 'failed' | 'disabled' | 'disposed';
  dispose(): void;                          // idempotent; detach before release; dispose-during-load safe
}
```
- 불꽃 표시에 쓸 수 있는 기존 FX가 없으면 그 사실을 보고하고, 외형은 후부키에게 넘깁니다. 새 Three.js 불꽃 메시는 만들지 않습니다.

## 3. 호스트 연결 (Claude 담당, 공용 파일)
- **플레이 틱**: 5-2가 활성화되어 있을 때 `advanceWorld4Course`에서 `fire.step(dt)`를 호출합니다. `changed`이면 장면에 `setStory52FireSnapshot`을 보냅니다. 일시정지(dt ≤ 0)이면 진행하지 않습니다.
- **이동**
  - `isWorld4PositionWalkable`에 `!fire.isBlockingPoint`를 추가합니다.
  - `getCourseObstacles`에 `fire.colliders()`를 추가합니다.
  - 불이 붙을 때 그 칸에 서 있던 셰프는 밖으로 걸어 나갈 수 있습니다. 목적지만 검사합니다.
- **상호작용**: `isStationBurning`인 작업대는 `findNearestStation` 후보에서 제외합니다. 이 차단 규칙은 DEV입니다.
- **소화기**
  - 기존 분사 경로(`extinguisher.isSpraying()` 프레임 처리, `extinguishAt` 메시지)에서 먼저 불탄 용기를 찾습니다. 없으면 `fire.applySpray`를 호출합니다.
  - 분사 범위와 정면 판정 기준은 공용 정책 값을 그대로 넘깁니다.
- **재시작/전환**
  - 코스를 선택할 때마다 런타임을 새로 만듭니다.
  - 해제할 때 런타임을 `null`로 두고, 씬 teardown에서 어댑터를 `dispose`합니다.
- **메뉴**: `STORY52_FIRE_RUNTIME_READINESS.status === 'runtime_ready_dev'`이고 위 연결이 들어간 뒤에만 `CampaignLevelCatalog`에서 5-2를 `candidate`로 엽니다.
