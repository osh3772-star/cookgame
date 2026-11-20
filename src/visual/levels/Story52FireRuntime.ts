/**
 * Story 5-2 hot-air balloon fire hazard runtime (pure TypeScript; no THREE, timers, RAF, or Math.random).
 *
 * Implements BOTH:
 * - All live host call sites wired in `Kitchen34PlayController.ts` (`step(dtSec, chefs, { extinguisher })`,
 *   `findBurningTargetInSprayAim`, `isCentralBurnerInSprayAim`, `applyExtinguisherSpray`,
 *   `getBurningStationIds`, `getExtinguishingStationIds`, `isPointWalkable`, `colliders()` including
 *   `STORY52_CENTRAL_BURNER_COLLIDER_DEV`, `pushedChefs`, `newlyIgnitedCellIds`, `suppressionRatio`), AND
 * - The full `claude-story52-fire-api-contract.md` surface (`Story52FireCellPhase`, `Story52FireCellState`,
 *   `Story52FireSnapshot`, `Story52FireStep`, `Story52FireSprayInput`, `Story52FireSprayTarget`,
 *   `findSprayTarget`, `applySpray`, `isBlockingPoint`, `isStationBurning`, `STORY52_FIRE_RUNTIME_READINESS`).
 *
 * Confirmed 2P evidence (`uNxh-JFhFaE`, `duo-1.jpg` ~ `duo-3.jpg`) is explicitly separated from
 * authored `_DEV` schedules, durations, and suppression timings.
 */
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  DEVELOPMENT_EXTINGUISHER_POLICY,
  type ExtinguisherPolicy,
  type KitchenExtinguisherState
} from '../kitchen/KitchenExtinguisherState';
import {
  STORY52_CENTRAL_BURNER_HAZARD_DEV,
  STORY52_CENTRAL_FIRE_PIT_ID,
  STORY52_EXTINGUISHER_STAND_ID,
  STORY52_FIRE_HAZARD_CELLS_DEV,
  STORY52_FIRE_HAZARD_POLICY_DEV,
  STORY52_FIRE_HAZARD_ZONES_DEV,
  STORY52_FIRE_TIMELINE_OBSERVATIONS,
  STORY52_GRID_STEP_DEV,
  STORY52_MOVEMENT_BOUNDS_DEV,
  STORY52_STATION_SLOTS_DEV,
  isStory52PointBlockedByStationOrBurner,
  isStory52PointInCentralBurnerPit,
  isStory52PointOnDeckFloor,
  type Story52FireHazardCellDev,
  type Story52FireZoneId
} from './Story52KitchenLayout';

/** Primary 2P video & screenshot observations for Story 5-2 fire behavior. */
export const STORY52_FIRE_OBSERVATIONS = {
  source: 'https://www.youtube.com/watch?v=uNxh-JFhFaE (2P) & duo-1.jpg ~ duo-3.jpg',
  centralBurnerPit:
    'observed: Col 5, Rows 4..5 central burner pit remains lit from 04:00 READY?/GO! through 00:00 and blocks movement/placement',
  eastAisleBarrier:
    'observed: two side-by-side floor fire cells ignite at (8,5) & (9,5) at 02:48, 02:08, and 01:40 (duo-2.jpg), severing N<->S travel along the East aisle',
  quadrantJetGates:
    'observed: four symmetrical 2-cell vertical fire columns ignite across Col 3 (Rows 2..3, 7..8) & Col 7 (Rows 2..3, 7..8) at 02:34 and spread onto North Chopping Board (3,1) and North Pan Hob (7,1) by 02:33',
  lateSpread:
    'observed: at 01:40 South counter (5,9) burns; at 00:43 and 00:01 (duo-3.jpg) perimeter corners, NW/NE chokes, and West aisle ignite',
  suppression:
    'observed: active fires are extinguished by the carried extinguisher from NE stand (10,2) and extinguished cells can re-ignite in subsequent waves (02:08)',
  timelineSamples: STORY52_FIRE_TIMELINE_OBSERVATIONS,
  unverified: [
    'Exact server wave trigger cadence / RNG distribution vs deterministic schedule',
    'Pre-ignition warning telegraph duration before floor jet eruption',
    'Individual fire auto-burnout duration and floor-to-station spread tick delay',
    'Cumulative extinguisher spray duration, cone parameters, and active floor fire collision vs damage/push behavior'
  ]
} as const;

/** Authored `_DEV` timing & suppression constants (not retail measurements). */
export const STORY52_FIRE_RUNTIME_DEV = {
  /** East aisle first wave aligned to contract 02:48 observation (`240 - 168 = 72s`). */
  firstEastAisleWaveAtSecDev: 72,
  /** 4 quadrant vertical jet gates aligned to 02:34 observation (`240 - 154 = 86s`). */
  firstQuadrantJetsWaveAtSecDev: 86,
  /** East aisle relight aligned to 02:08 observation (`240 - 128 = 112s`). */
  secondEastAisleWaveAtSecDev: 112,
  /** East aisle + South counter (5,9) aligned to 01:40 observation (`240 - 100 = 140s`). */
  eastAisleAndSouthCounterWaveAtSecDev: 140,
  /** Follow-up 4-gate + West inner aisle wave using `waveCooldownSecondsDev` (140 + 28 = 168s). */
  midLateGatesWaveAtSecDev: 168,
  /** Late perimeter & West aisle wave aligned to 00:43 observation (`240 - 43 = 197s`). */
  lateWestAndPerimeterWaveAtSecDev: 197,
  /** End-of-round climax ahead of duo-3.jpg at 00:01 (`197 + 28 = 225s`). */
  finalClimaxWaveAtSecDev: 225,
  waveCooldownSecondsDev: STORY52_FIRE_HAZARD_POLICY_DEV.waveCooldownSecondsDev,
  activeBurnDurationSecondsDev: STORY52_FIRE_HAZARD_POLICY_DEV.activeBurnDurationSecondsDev,
  extinguishSprayDurationSecondsDev: STORY52_FIRE_HAZARD_POLICY_DEV.extinguishSprayDurationSecondsDev,
  preIgnitionWarningSecondsDev: 3.0,
  stationSpreadDelaySecondsDev: 1.0,
  footprintRadiusDev: 0.16,
  sprayFeedbackHoldSecDev: 0.18,
  blockWalkThroughActiveFloorFireDev: true,
  extinguisherStandId: STORY52_EXTINGUISHER_STAND_ID
} as const;

export const STORY52_FIRE_RUNTIME_READINESS: {
  readonly status: 'runtime_ready_dev' | 'in_progress';
  readonly unverified: readonly string[];
} = {
  status: 'runtime_ready_dev',
  unverified: [
    'Wave schedule timestamps (72s/86s/112s/140s/168s/197s/225s) and 28s periodic loop are DEV interpretations aligned to observed video clocks.',
    'Pre-ignition warning duration (3.0s), auto-burnout lifetime (14s), station spread delay (1.0s), and spray duration (1.2s DEV / extinguisher policy) are unmeasured DEV values.',
    'Dedicated 3D assets for balloon burner pit, floor fire vents, and per-tile green health bars belong to Fubuki; Story52FireSceneAdapter uses existing KitchenApplianceFx loops only.',
    'Typecheck, build, and 2P gameplay QA remain pending per AGENTS.md.'
  ]
};

export const STORY52_CENTRAL_BURNER_COLLIDER_DEV: StaticBoxXZ = {
  id: STORY52_CENTRAL_FIRE_PIT_ID,
  minX: STORY52_CENTRAL_BURNER_HAZARD_DEV.minX,
  maxX: STORY52_CENTRAL_BURNER_HAZARD_DEV.maxX,
  minZ: STORY52_CENTRAL_BURNER_HAZARD_DEV.minZ,
  maxZ: STORY52_CENTRAL_BURNER_HAZARD_DEV.maxZ
};

export type Story52FireCellPhase = 'idle' | 'warning' | 'burning';

export interface Story52FireCellState {
  readonly cellId: string;
  readonly suppressionKey: string;
  readonly zoneId: Story52FireZoneId;
  readonly gridCell: string;
  readonly surfaceKind: 'walkable_floor' | 'counter_or_appliance';
  readonly x: number;
  readonly z: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly phase: Story52FireCellPhase;
  /** 0..1 intensity for visual presentation (`burning` > 0). */
  readonly intensity01: number;
  /** Station ID from `STORY52_STATION_SLOTS_DEV` covering this cell, else null. */
  readonly stationId: string | null;
  readonly burning: boolean;
  readonly warning: boolean;
  readonly beingSprayed: boolean;
  readonly burnElapsedSec: number;
  readonly remainingBurnSec: number;
  readonly warningProgressRatio: number;
  readonly suppressionProgressSec: number;
  readonly suppressionRatio: number;
  /** Remaining flame HP ratio (`1.0` -> fresh ignition, `0.0` -> extinguished). */
  readonly healthBarRatio: number;
}

export type Story52FireCellSnapshot = Story52FireCellState;

export interface Story52CentralBurnerSnapshot {
  readonly id: typeof STORY52_CENTRAL_FIRE_PIT_ID;
  readonly active: true;
  readonly extinguishable: false;
  readonly flareWarning: boolean;
  readonly flareIntensity: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface Story52FireZoneSummarySnapshot {
  readonly zoneId: Story52FireZoneId;
  readonly role: string;
  readonly warningCount: number;
  readonly burningCount: number;
  readonly active: boolean;
  readonly eastAisleBlocked: boolean;
}

export interface Story52FireSnapshot {
  readonly elapsedSeconds: number;
  readonly centralPitActive: true;
  readonly centralBurner: Story52CentralBurnerSnapshot;
  readonly schedulePaused: boolean;
  readonly cells: readonly Story52FireCellState[];
  readonly burningCellIds: readonly string[];
  readonly warningCellIds: readonly string[];
  readonly burningFloorCellIds: readonly string[];
  readonly burningStationIds: readonly string[];
  readonly extinguishingStationIds: readonly string[];
  readonly eastAisleBlocked: boolean;
  readonly westAisleDangerActive: boolean;
  readonly zones: readonly Story52FireZoneSummarySnapshot[];
}

export interface Story52FireChefPose {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface Story52FirePushedChef {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly reasonCellId: string;
}

export interface Story52FireSprayInput {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly rangeDev: number;
  readonly minFacingDotDev: number;
}

export interface Story52FireSprayTarget {
  readonly cellId: string;
  readonly x: number;
  readonly z: number;
  readonly distance: number;
  /** 0..1 cumulative progress toward putting this cell out. */
  readonly suppress01: number;
}

export interface Story52FireSprayAimTarget {
  readonly cellId: string;
  readonly suppressionKey: string;
  readonly zoneId: Story52FireZoneId;
  readonly stationId: string | null;
  readonly surfaceKind: Story52FireHazardCellDev['surfaceKind'];
  readonly x: number;
  readonly z: number;
  readonly distance: number;
}

export interface Story52FireSprayStepResult {
  readonly hit: boolean;
  readonly hitCentralBurnerOnly: boolean;
  readonly target: Story52FireSprayAimTarget | null;
  readonly progressSec: number;
  readonly ratio: number;
  readonly suppressed: boolean;
  readonly messageKo: string | null;
}

export interface Story52FireStep {
  readonly snapshot: Story52FireSnapshot;
  /** True when any cell changed phase this tick (host refreshes colliders/scene). */
  readonly changed: boolean;
  readonly ignitedCellIds: readonly string[];
  readonly newlyIgnitedCellIds: readonly string[];
  readonly newlyIgnitedStationIds: readonly string[];
  readonly extinguishedCellIds: readonly string[];
  readonly expiredCellIds: readonly string[];
  readonly pushedChefs: readonly Story52FirePushedChef[];
  readonly sprayResult: Story52FireSprayStepResult | null;
}

export interface Story52FireRuntimeOptions {
  readonly scheduleOffsetSeconds?: number;
  readonly schedulePaused?: boolean;
  readonly activeBurnDurationSecondsDev?: number;
  readonly preIgnitionWarningSecondsDev?: number;
  readonly stationSpreadDelaySecondsDev?: number;
  readonly extinguishSprayDurationSecondsDev?: number;
  readonly blockWalkThroughActiveFloorFireDev?: boolean;
}

interface FireWaveEntryDev {
  readonly waveId: string;
  readonly triggerAtSecDev: number;
  readonly cellIds: readonly string[];
}

const WAVE_SCHEDULE_DEV: readonly FireWaveEntryDev[] = [
  {
    waveId: 'wave_east_aisle_1',
    triggerAtSecDev: STORY52_FIRE_RUNTIME_DEV.firstEastAisleWaveAtSecDev,
    cellIds: ['s52_fire_east_aisle_col8_row5', 's52_fire_east_aisle_col9_row5']
  },
  {
    waveId: 'wave_quadrant_gates_1',
    triggerAtSecDev: STORY52_FIRE_RUNTIME_DEV.firstQuadrantJetsWaveAtSecDev,
    cellIds: [
      's52_fire_nw_gate_row2',
      's52_fire_nw_gate_row3',
      's52_fire_ne_gate_row2',
      's52_fire_ne_gate_row3',
      's52_fire_sw_gate_row7',
      's52_fire_sw_gate_row8',
      's52_fire_se_gate_row7',
      's52_fire_se_gate_row8'
    ]
  },
  {
    waveId: 'wave_east_aisle_2',
    triggerAtSecDev: STORY52_FIRE_RUNTIME_DEV.secondEastAisleWaveAtSecDev,
    cellIds: ['s52_fire_east_aisle_col8_row5', 's52_fire_east_aisle_col9_row5']
  },
  {
    waveId: 'wave_east_and_south_counter',
    triggerAtSecDev: STORY52_FIRE_RUNTIME_DEV.eastAisleAndSouthCounterWaveAtSecDev,
    cellIds: [
      's52_fire_east_aisle_col8_row5',
      's52_fire_east_aisle_col9_row5',
      's52_fire_south_mid_5_9'
    ]
  },
  {
    waveId: 'wave_quadrant_and_west_1',
    triggerAtSecDev: STORY52_FIRE_RUNTIME_DEV.midLateGatesWaveAtSecDev,
    cellIds: [
      's52_fire_nw_gate_row2',
      's52_fire_nw_gate_row3',
      's52_fire_ne_gate_row2',
      's52_fire_ne_gate_row3',
      's52_fire_sw_gate_row7',
      's52_fire_sw_gate_row8',
      's52_fire_se_gate_row7',
      's52_fire_se_gate_row8',
      's52_fire_west_aisle_col1_row4',
      's52_fire_west_aisle_col1_row5'
    ]
  },
  {
    waveId: 'wave_late_west_and_corners',
    triggerAtSecDev: STORY52_FIRE_RUNTIME_DEV.lateWestAndPerimeterWaveAtSecDev,
    cellIds: [
      's52_fire_east_aisle_col8_row5',
      's52_fire_east_aisle_col9_row5',
      's52_fire_west_aisle_col1_row4',
      's52_fire_west_aisle_col1_row5',
      's52_fire_nw_corner_0_1',
      's52_fire_nw_choke_2_1',
      's52_fire_ne_choke_8_2',
      's52_fire_ne_corner_10_1',
      's52_fire_sw_corner_0_9'
    ]
  },
  {
    waveId: 'wave_climax_multi_aisle',
    triggerAtSecDev: STORY52_FIRE_RUNTIME_DEV.finalClimaxWaveAtSecDev,
    cellIds: [
      's52_fire_nw_gate_row2',
      's52_fire_nw_gate_row3',
      's52_fire_ne_gate_row2',
      's52_fire_ne_gate_row3',
      's52_fire_east_aisle_col8_row5',
      's52_fire_east_aisle_col9_row5',
      's52_fire_west_aisle_col1_row4',
      's52_fire_west_aisle_col1_row5',
      's52_fire_west_aisle_col2_row4',
      's52_fire_west_aisle_col2_row5',
      's52_fire_nw_corner_0_1',
      's52_fire_ne_corner_10_1',
      's52_fire_sw_corner_0_9',
      's52_fire_south_mid_5_9'
    ]
  }
] as const;

const STATION_SPREAD_LINKS_DEV = [
  {
    sourceCellId: 's52_fire_nw_gate_row2',
    targetCellId: 's52_fire_nw_board_ignited',
    delaySecDev: STORY52_FIRE_RUNTIME_DEV.stationSpreadDelaySecondsDev
  },
  {
    sourceCellId: 's52_fire_ne_gate_row2',
    targetCellId: 's52_fire_ne_pan_ignited',
    delaySecDev: STORY52_FIRE_RUNTIME_DEV.stationSpreadDelaySecondsDev
  }
] as const;

interface MutableCell {
  readonly meta: Story52FireHazardCellDev;
  readonly stationId: string | null;
  readonly suppressionKey: string;
  phase: Story52FireCellPhase;
  burnElapsedSec: number;
  warningElapsedSec: number;
  suppressSec: number;
  suppressRequiredSec: number;
  sprayFeedbackTimerSec: number;
  spreadTriggered: boolean;
}

const EPS = 1e-6;
const RIM_SAMPLES = 12;

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function positiveOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function insideCell(
  x: number,
  z: number,
  cell: Pick<Story52FireHazardCellDev, 'minX' | 'maxX' | 'minZ' | 'maxZ'>,
  pad = 0
): boolean {
  return (
    x >= cell.minX + pad - EPS &&
    x <= cell.maxX - pad + EPS &&
    z >= cell.minZ + pad - EPS &&
    z <= cell.maxZ - pad + EPS
  );
}

function resolveStationIdForCell(cell: Story52FireHazardCellDev): string | null {
  if (cell.surfaceKind !== 'counter_or_appliance') return null;
  for (const s of STORY52_STATION_SLOTS_DEV) {
    const [spanX, spanZ] = s.spanCellsXZ;
    const halfX = (spanX * STORY52_GRID_STEP_DEV) / 2;
    const halfZ = (spanZ * STORY52_GRID_STEP_DEV) / 2;
    if (
      cell.x >= s.x - halfX - EPS &&
      cell.x <= s.x + halfX + EPS &&
      cell.z >= s.z - halfZ - EPS &&
      cell.z <= s.z + halfZ + EPS
    ) {
      return s.stationId;
    }
  }
  return null;
}

export class Story52FireRuntime {
  private readonly scheduleOffsetSeconds: number;
  private readonly activeBurnDurationSec: number;
  private readonly preIgnitionWarningSec: number;
  private readonly stationSpreadDelaySec: number;
  private readonly defaultSuppressSec: number;
  private readonly blockWalkThroughActiveFloorFire: boolean;

  private readonly cells: MutableCell[] = [];
  private readonly cellsById = new Map<string, MutableCell>();
  private readonly cellIdByStationId = new Map<string, string>();
  private readonly firedWaves = new Set<number>();

  private schedulePaused: boolean;
  private elapsedSeconds = 0;
  private periodicWaveCount = 0;
  private dirtyPhaseSinceLastStep = false;

  public constructor(options: Story52FireRuntimeOptions = {}) {
    const offset = options.scheduleOffsetSeconds ?? 0;
    this.scheduleOffsetSeconds = Number.isFinite(offset) ? offset : 0;
    this.schedulePaused = Boolean(options.schedulePaused);
    this.activeBurnDurationSec = positiveOr(
      options.activeBurnDurationSecondsDev,
      STORY52_FIRE_RUNTIME_DEV.activeBurnDurationSecondsDev
    );
    this.preIgnitionWarningSec = positiveOr(
      options.preIgnitionWarningSecondsDev,
      STORY52_FIRE_RUNTIME_DEV.preIgnitionWarningSecondsDev
    );
    this.stationSpreadDelaySec = positiveOr(
      options.stationSpreadDelaySecondsDev,
      STORY52_FIRE_RUNTIME_DEV.stationSpreadDelaySecondsDev
    );
    this.defaultSuppressSec = positiveOr(
      options.extinguishSprayDurationSecondsDev,
      STORY52_FIRE_RUNTIME_DEV.extinguishSprayDurationSecondsDev
    );
    this.blockWalkThroughActiveFloorFire =
      options.blockWalkThroughActiveFloorFireDev ??
      STORY52_FIRE_RUNTIME_DEV.blockWalkThroughActiveFloorFireDev;

    for (const meta of STORY52_FIRE_HAZARD_CELLS_DEV) {
      const stationId = resolveStationIdForCell(meta);
      const cell: MutableCell = {
        meta,
        stationId,
        suppressionKey: stationId ? `fire_station:${stationId}` : `fire:${meta.id}`,
        phase: 'idle',
        burnElapsedSec: 0,
        warningElapsedSec: 0,
        suppressSec: 0,
        suppressRequiredSec: this.defaultSuppressSec,
        sprayFeedbackTimerSec: 0,
        spreadTriggered: false
      };
      this.cells.push(cell);
      this.cellsById.set(meta.id, cell);
      if (stationId) {
        this.cellIdByStationId.set(stationId, meta.id);
      }
    }
  }

  // ---- lifecycle ------------------------------------------------------------------------------

  public reset(extinguisher?: KitchenExtinguisherState | null): void {
    this.elapsedSeconds = 0;
    this.periodicWaveCount = 0;
    this.dirtyPhaseSinceLastStep = false;
    this.firedWaves.clear();
    for (const cell of this.cells) {
      this.setCellIdle(cell, extinguisher);
    }
  }

  public setSchedulePaused(paused: boolean): void {
    this.schedulePaused = Boolean(paused);
  }

  public get extinguisherStandId(): string {
    return STORY52_EXTINGUISHER_STAND_ID;
  }

  public getElapsedSeconds(): number {
    return this.elapsedSeconds;
  }

  // ---- engine & scene compatibility queries ---------------------------------------------------

  public isStationBurning(stationId: string): boolean {
    const cellId = this.cellIdByStationId.get(stationId);
    return cellId ? this.cellsById.get(cellId)?.phase === 'burning' : false;
  }

  public getBurningStationIds(): Set<string> {
    const ids = new Set<string>();
    for (const cell of this.cells) {
      if (cell.phase === 'burning' && cell.stationId) {
        ids.add(cell.stationId);
      }
    }
    return ids;
  }

  public getExtinguishingStationIds(): Set<string> {
    const ids = new Set<string>();
    for (const cell of this.cells) {
      if (cell.phase === 'burning' && cell.stationId && cell.sprayFeedbackTimerSec > 0) {
        ids.add(cell.stationId);
      }
    }
    return ids;
  }

  public mergeBurningStationIds(engineBurningStationIds: Iterable<string>): Set<string> {
    const merged = new Set<string>(engineBurningStationIds);
    for (const cell of this.cells) {
      if (cell.phase === 'burning' && cell.stationId) {
        merged.add(cell.stationId);
      }
    }
    return merged;
  }

  public isEastAisleBlocked(): boolean {
    const c8 = this.cellsById.get('s52_fire_east_aisle_col8_row5');
    const c9 = this.cellsById.get('s52_fire_east_aisle_col9_row5');
    return Boolean(c8?.phase === 'burning' || c9?.phase === 'burning');
  }

  public isWestAisleDangerActive(): boolean {
    const ids = [
      's52_fire_west_aisle_col1_row4',
      's52_fire_west_aisle_col1_row5',
      's52_fire_west_aisle_col2_row4',
      's52_fire_west_aisle_col2_row5'
    ];
    return ids.some((id) => this.cellsById.get(id)?.phase === 'burning');
  }

  // ---- colliders & walkability ----------------------------------------------------------------

  public isBlockingPoint(x: number, z: number): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    if (isStory52PointInCentralBurnerPit(x, z)) return true;
    return this.getActiveFloorFireAtPoint(x, z) !== null;
  }

  public getActiveFloorFireAtPoint(x: number, z: number, pad = 0): Story52FireHazardCellDev | null {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    for (const cell of this.cells) {
      if (cell.phase === 'burning' && cell.meta.surfaceKind === 'walkable_floor') {
        if (insideCell(x, z, cell.meta, -pad)) {
          return cell.meta;
        }
      }
    }
    return null;
  }

  /**
   * Returns active dynamic hazard colliders. Includes `STORY52_CENTRAL_BURNER_COLLIDER_DEV` by
   * default so the central burner pit blocks movement even before course colliders add it.
   */
  public colliders(includeCentralBurnerPit = true): readonly StaticBoxXZ[] {
    const boxes: StaticBoxXZ[] = [];
    if (includeCentralBurnerPit) {
      boxes.push(STORY52_CENTRAL_BURNER_COLLIDER_DEV);
    }
    if (this.blockWalkThroughActiveFloorFire) {
      for (const cell of this.cells) {
        if (cell.phase === 'burning' && cell.meta.surfaceKind === 'walkable_floor') {
          boxes.push({
            id: cell.meta.id,
            minX: cell.meta.minX,
            maxX: cell.meta.maxX,
            minZ: cell.meta.minZ,
            maxZ: cell.meta.maxZ
          });
        }
      }
    }
    return boxes;
  }

  public isPointWalkable(x: number, z: number): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    if (!isStory52PointOnDeckFloor(x, z)) return false;
    if (isStory52PointBlockedByStationOrBurner(x, z)) return false;
    if (this.blockWalkThroughActiveFloorFire && this.getActiveFloorFireAtPoint(x, z) !== null) {
      return false;
    }
    return true;
  }

  public isMovementAllowed(
    x: number,
    z: number,
    radius: number = STORY52_FIRE_RUNTIME_DEV.footprintRadiusDev
  ): boolean {
    if (!this.isPointWalkable(x, z)) return false;
    const r = Math.max(0, radius - EPS);
    for (let k = 0; k < RIM_SAMPLES && r > 0; k += 1) {
      const a = (k / RIM_SAMPLES) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (!this.isPointWalkable(px, pz)) return false;
    }
    return true;
  }

  public resolveChefFirePush(
    x: number,
    z: number,
    radius: number = STORY52_FIRE_RUNTIME_DEV.footprintRadiusDev
  ): { readonly x: number; readonly z: number; readonly reasonCellId: string } | null {
    if (!this.blockWalkThroughActiveFloorFire) return null;
    const blockingCell = this.getActiveFloorFireAtPoint(x, z, radius);
    if (!blockingCell) return null;

    const minX = STORY52_MOVEMENT_BOUNDS_DEV.minX + radius;
    const maxX = STORY52_MOVEMENT_BOUNDS_DEV.maxX - radius;
    const minZ = STORY52_MOVEMENT_BOUNDS_DEV.minZ + radius;
    const maxZ = STORY52_MOVEMENT_BOUNDS_DEV.maxZ - radius;
    const step = STORY52_GRID_STEP_DEV * 0.5;

    let best: { readonly x: number; readonly z: number; readonly distSq: number } | null = null;
    for (let ring = 1; ring <= 4; ring += 1) {
      const dist = ring * step;
      for (let dir = 0; dir < 8; dir += 1) {
        const angle = (dir / 8) * Math.PI * 2;
        const cx = Math.max(minX, Math.min(maxX, Number((x + Math.cos(angle) * dist).toFixed(4))));
        const cz = Math.max(minZ, Math.min(maxZ, Number((z + Math.sin(angle) * dist).toFixed(4))));
        if (!this.isMovementAllowed(cx, cz, radius)) continue;
        const dx = cx - x;
        const dz = cz - z;
        const distSq = dx * dx + dz * dz;
        if (!best || distSq < best.distSq) {
          best = { x: cx, z: cz, distSq };
        }
      }
      if (best) break;
    }
    return best ? { x: best.x, z: best.z, reasonCellId: blockingCell.id } : null;
  }

  // ---- extinguisher spray cone & suppression --------------------------------------------------

  public isCentralBurnerInSprayAim(
    chefX: number,
    chefZ: number,
    yawRad: number,
    policy: ExtinguisherPolicy = DEVELOPMENT_EXTINGUISHER_POLICY
  ): boolean {
    if (!Number.isFinite(chefX) || !Number.isFinite(chefZ) || !Number.isFinite(yawRad)) {
      return false;
    }
    const dx = STORY52_CENTRAL_BURNER_HAZARD_DEV.x - chefX;
    const dz = STORY52_CENTRAL_BURNER_HAZARD_DEV.z - chefZ;
    const dist = Math.hypot(dx, dz);
    if (dist > policy.sprayRangeDev || dist < 1e-4) return false;
    const dot = (dx * Math.sin(yawRad) + dz * Math.cos(yawRad)) / dist;
    return dot >= policy.minFacingDotDev;
  }

  /** Contract method: best burning cell in spray cone. No state change. */
  public findSprayTarget(input: Story52FireSprayInput): Story52FireSprayTarget | null {
    const aim = this.findBurningTargetInSprayAim(input.x, input.z, input.yaw, {
      policyId: DEVELOPMENT_EXTINGUISHER_POLICY.policyId,
      profile: DEVELOPMENT_EXTINGUISHER_POLICY.profile,
      evidenceGrade: DEVELOPMENT_EXTINGUISHER_POLICY.evidenceGrade,
      sprayRangeDev: input.rangeDev,
      minFacingDotDev: input.minFacingDotDev,
      suppressRequiredSecDev: this.defaultSuppressSec,
      pressPulseSecDev: DEVELOPMENT_EXTINGUISHER_POLICY.pressPulseSecDev
    });
    if (!aim) return null;
    const cell = this.cellsById.get(aim.cellId);
    const req = cell?.suppressRequiredSec ?? this.defaultSuppressSec;
    return {
      cellId: aim.cellId,
      x: aim.x,
      z: aim.z,
      distance: aim.distance,
      suppress01: clamp01((cell?.suppressSec ?? 0) / req)
    };
  }

  /** Host helper matching `Kitchen34PlayController.findBurningTargetInSprayAim`. */
  public findBurningTargetInSprayAim(
    chefX: number,
    chefZ: number,
    yawRad: number,
    policy: ExtinguisherPolicy = DEVELOPMENT_EXTINGUISHER_POLICY
  ): Story52FireSprayAimTarget | null {
    if (
      !Number.isFinite(chefX) ||
      !Number.isFinite(chefZ) ||
      !Number.isFinite(yawRad) ||
      !Number.isFinite(policy.sprayRangeDev) ||
      policy.sprayRangeDev <= 0 ||
      !Number.isFinite(policy.minFacingDotDev)
    ) {
      return null;
    }

    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);

    let best: { readonly target: Story52FireSprayAimTarget; readonly score: number } | null = null;
    for (const cell of this.cells) {
      if (cell.phase !== 'burning') continue;
      const dx = cell.meta.x - chefX;
      const dz = cell.meta.z - chefZ;
      const dist = Math.hypot(dx, dz);
      if (dist > policy.sprayRangeDev) continue;
      const dot = dist < 1e-4 ? 1 : (dx * fwdX + dz * fwdZ) / dist;
      if (dot < policy.minFacingDotDev) continue;
      const score = dist + (1 - dot) * 0.25;
      if (!best || score < best.score) {
        best = {
          score,
          target: {
            cellId: cell.meta.id,
            suppressionKey: cell.suppressionKey,
            zoneId: cell.meta.zoneId,
            stationId: cell.stationId,
            surfaceKind: cell.meta.surfaceKind,
            x: cell.meta.x,
            z: cell.meta.z,
            distance: dist
          }
        };
      }
    }
    return best?.target ?? null;
  }

  /** Contract method: spray at cone target for `dtSec`. */
  public applySpray(
    input: Story52FireSprayInput,
    dtSec: number
  ): { readonly target: Story52FireSprayTarget | null; readonly suppressedCellIds: readonly string[] } {
    const aim = this.findSprayTarget(input);
    if (!aim || !Number.isFinite(dtSec) || dtSec <= 0) {
      return { target: aim, suppressedCellIds: [] };
    }
    const cell = this.cellsById.get(aim.cellId);
    if (!cell || cell.phase !== 'burning') {
      return { target: null, suppressedCellIds: [] };
    }

    cell.sprayFeedbackTimerSec = STORY52_FIRE_RUNTIME_DEV.sprayFeedbackHoldSecDev;
    cell.suppressRequiredSec = this.defaultSuppressSec;
    cell.suppressSec += dtSec;
    const suppress01 = clamp01(cell.suppressSec / cell.suppressRequiredSec);

    if (cell.suppressSec >= cell.suppressRequiredSec) {
      this.setCellIdle(cell);
      this.dirtyPhaseSinceLastStep = true;
      return {
        target: { ...aim, suppress01: 1 },
        suppressedCellIds: [aim.cellId]
      };
    }

    return {
      target: { ...aim, suppress01 },
      suppressedCellIds: []
    };
  }

  /** Host helper integrated with `KitchenExtinguisherState`. */
  public applyExtinguisherSpray(
    chefX: number,
    chefZ: number,
    yawRad: number,
    dtSec: number,
    extinguisher?: KitchenExtinguisherState | null
  ): Story52FireSprayStepResult {
    const policy = extinguisher?.getPolicy() ?? DEVELOPMENT_EXTINGUISHER_POLICY;
    const aim = this.findBurningTargetInSprayAim(chefX, chefZ, yawRad, policy);
    if (!aim) {
      const hittingCentral = this.isCentralBurnerInSprayAim(chefX, chefZ, yawRad, policy);
      return {
        hit: false,
        hitCentralBurnerOnly: hittingCentral,
        target: null,
        progressSec: 0,
        ratio: 0,
        suppressed: false,
        messageKo: hittingCentral ? '중앙 열기구 버너의 상시 불꽃은 끌 수 없습니다' : null
      };
    }

    const cell = this.cellsById.get(aim.cellId);
    if (!cell || cell.phase !== 'burning' || !Number.isFinite(dtSec) || dtSec <= 0) {
      return {
        hit: false,
        hitCentralBurnerOnly: false,
        target: null,
        progressSec: 0,
        ratio: 0,
        suppressed: false,
        messageKo: null
      };
    }

    cell.sprayFeedbackTimerSec = STORY52_FIRE_RUNTIME_DEV.sprayFeedbackHoldSecDev;
    let progressSec: number;
    let ratio: number;
    let suppressed: boolean;

    if (extinguisher && extinguisher.isActive() && extinguisher.isSpraying()) {
      const step = extinguisher.applySprayStep(cell.suppressionKey, dtSec);
      progressSec = step.progressSec;
      ratio = step.ratio;
      suppressed = step.suppressed;
      cell.suppressRequiredSec = extinguisher.getPolicy().suppressRequiredSecDev;
    } else {
      cell.suppressRequiredSec = this.defaultSuppressSec;
      const next = cell.suppressSec + dtSec;
      suppressed = next >= cell.suppressRequiredSec;
      progressSec = suppressed ? cell.suppressRequiredSec : next;
      ratio = clamp01(progressSec / cell.suppressRequiredSec);
    }

    cell.suppressSec = progressSec;
    if (suppressed) {
      this.setCellIdle(cell, extinguisher);
      this.dirtyPhaseSinceLastStep = true;
      return {
        hit: true,
        hitCentralBurnerOnly: false,
        target: aim,
        progressSec,
        ratio: 1,
        suppressed: true,
        messageKo: `열기구 화염(${cell.meta.gridCell}) 진압 완료 (_DEV)`
      };
    }

    return {
      hit: true,
      hitCentralBurnerOnly: false,
      target: aim,
      progressSec,
      ratio,
      suppressed: false,
      messageKo: `열기구 화염 진압 중 ${Math.round(ratio * 100)}% (_DEV)`
    };
  }

  // ---- step & snapshot ------------------------------------------------------------------------

  public step(
    dtSec: number,
    chefs: readonly Story52FireChefPose[] = [],
    options?: {
      readonly extinguisher?: KitchenExtinguisherState | null;
      readonly sprayActor?: Story52FireChefPose | null;
    }
  ): Story52FireStep {
    const extinguisher = options?.extinguisher ?? null;
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return {
        snapshot: this.getSnapshot(),
        changed: false,
        ignitedCellIds: [],
        newlyIgnitedCellIds: [],
        newlyIgnitedStationIds: [],
        extinguishedCellIds: [],
        expiredCellIds: [],
        pushedChefs: [],
        sprayResult: null
      };
    }

    const ignitedCellIds: string[] = [];
    const newlyIgnitedStationIds: string[] = [];
    const extinguishedCellIds: string[] = [];
    const expiredCellIds: string[] = [];
    const pushedChefs: Story52FirePushedChef[] = [];
    let changed = this.dirtyPhaseSinceLastStep;
    this.dirtyPhaseSinceLastStep = false;

    this.elapsedSeconds += dtSec;

    // 1. Advance existing warning/burning cells and expire self-burnouts
    for (const cell of this.cells) {
      if (cell.sprayFeedbackTimerSec > 0) {
        cell.sprayFeedbackTimerSec = Math.max(0, cell.sprayFeedbackTimerSec - dtSec);
      }
      if (cell.phase === 'warning') {
        cell.warningElapsedSec += dtSec;
      } else if (cell.phase === 'burning') {
        cell.burnElapsedSec += dtSec;
        if (cell.burnElapsedSec >= this.activeBurnDurationSec) {
          this.setCellIdle(cell, extinguisher);
          extinguishedCellIds.push(cell.meta.id);
          expiredCellIds.push(cell.meta.id);
          changed = true;
        }
      }
    }

    // 2. Spread active gate fires onto adjacent north stations (`3,2` -> `3,1`, `7,2` -> `7,1`)
    if (STORY52_FIRE_HAZARD_POLICY_DEV.spreadsToAdjacentFloorOrCounterDev) {
      for (const link of STATION_SPREAD_LINKS_DEV) {
        const src = this.cellsById.get(link.sourceCellId);
        if (!src || src.phase !== 'burning' || src.spreadTriggered) continue;
        const requiredDelay = Math.min(this.stationSpreadDelaySec, link.delaySecDev);
        if (src.burnElapsedSec >= requiredDelay) {
          src.spreadTriggered = true;
          const target = this.cellsById.get(link.targetCellId);
          if (target && target.phase !== 'burning') {
            this.igniteMutableCell(target, extinguisher);
            ignitedCellIds.push(target.meta.id);
            if (target.stationId) newlyIgnitedStationIds.push(target.stationId);
            changed = true;
          }
        }
      }
    }

    // 3. Deterministic wave schedule + repeating cooldown beyond wave schedule
    if (!this.schedulePaused) {
      changed = this.advanceWaveSchedule(extinguisher, ignitedCellIds, newlyIgnitedStationIds) || changed;
    }

    // 4. Optional inline spray
    let sprayResult: Story52FireSprayStepResult | null = null;
    if (options?.sprayActor) {
      sprayResult = this.applyExtinguisherSpray(
        options.sprayActor.x,
        options.sprayActor.z,
        options.sprayActor.yaw,
        dtSec,
        extinguisher
      );
      if (sprayResult.suppressed && sprayResult.target) {
        extinguishedCellIds.push(sprayResult.target.cellId);
        changed = true;
      }
    }

    // 5. Gently push any overlapping chef off newly erupted floor fire cells
    if (this.blockWalkThroughActiveFloorFire && chefs.length > 0) {
      for (const chef of chefs) {
        const push = this.resolveChefFirePush(chef.x, chef.z);
        if (push) {
          pushedChefs.push({
            actorId: chef.actorId,
            x: push.x,
            z: push.z,
            yaw: chef.yaw,
            reasonCellId: push.reasonCellId
          });
        }
      }
    }

    return {
      snapshot: this.getSnapshot(),
      changed,
      ignitedCellIds,
      newlyIgnitedCellIds: ignitedCellIds,
      newlyIgnitedStationIds,
      extinguishedCellIds,
      expiredCellIds,
      pushedChefs,
      sprayResult
    };
  }

  public getSnapshot(): Story52FireSnapshot {
    const burningCellIds: string[] = [];
    const warningCellIds: string[] = [];
    const burningFloorCellIds: string[] = [];
    const burningStationIds: string[] = [];
    const extinguishingStationIds: string[] = [];
    const cellStates: Story52FireCellState[] = [];

    for (const cell of this.cells) {
      const burning = cell.phase === 'burning';
      const warning = cell.phase === 'warning';
      const beingSprayed = burning && cell.sprayFeedbackTimerSec > 0;
      const suppressionRatio = burning ? clamp01(cell.suppressSec / cell.suppressRequiredSec) : 0;
      const healthBarRatio = burning ? Number((1 - suppressionRatio).toFixed(4)) : 0;
      const intensity01 = this.computeIntensity01(cell, suppressionRatio);

      if (burning) {
        burningCellIds.push(cell.meta.id);
        if (cell.meta.surfaceKind === 'walkable_floor') {
          burningFloorCellIds.push(cell.meta.id);
        }
        if (cell.stationId) {
          burningStationIds.push(cell.stationId);
          if (beingSprayed) extinguishingStationIds.push(cell.stationId);
        }
      } else if (warning) {
        warningCellIds.push(cell.meta.id);
      }

      cellStates.push({
        cellId: cell.meta.id,
        suppressionKey: cell.suppressionKey,
        zoneId: cell.meta.zoneId,
        gridCell: cell.meta.gridCell,
        surfaceKind: cell.meta.surfaceKind,
        x: cell.meta.x,
        z: cell.meta.z,
        minX: cell.meta.minX,
        maxX: cell.meta.maxX,
        minZ: cell.meta.minZ,
        maxZ: cell.meta.maxZ,
        phase: cell.phase,
        intensity01,
        stationId: cell.stationId,
        burning,
        warning,
        beingSprayed,
        burnElapsedSec: Number(cell.burnElapsedSec.toFixed(4)),
        remainingBurnSec: burning
          ? Math.max(0, Number((this.activeBurnDurationSec - cell.burnElapsedSec).toFixed(4)))
          : 0,
        warningProgressRatio: warning
          ? Number(clamp01(cell.warningElapsedSec / this.preIgnitionWarningSec).toFixed(4))
          : 0,
        suppressionProgressSec: Number(cell.suppressSec.toFixed(4)),
        suppressionRatio: Number(suppressionRatio.toFixed(4)),
        healthBarRatio
      });
    }

    const eastAisleBlocked = this.isEastAisleBlocked();
    const zones: Story52FireZoneSummarySnapshot[] = STORY52_FIRE_HAZARD_ZONES_DEV.map((zone) => {
      let warningCount = 0;
      let burningCount = 0;
      for (const c of cellStates) {
        if (c.zoneId !== zone.zoneId) continue;
        if (c.warning) warningCount += 1;
        if (c.burning) burningCount += 1;
      }
      return {
        zoneId: zone.zoneId,
        role: zone.role,
        warningCount,
        burningCount,
        active: burningCount > 0,
        eastAisleBlocked: zone.zoneId === 'east_aisle_barrier_row5' ? eastAisleBlocked : false
      };
    });

    const dtToNext = this.secondsUntilNextTrigger();
    const flareWarning = !this.schedulePaused && dtToNext !== null && dtToNext <= this.preIgnitionWarningSec;
    const flareIntensity = flareWarning && dtToNext !== null
      ? Number((1.05 + 0.15 * clamp01(1 - dtToNext / this.preIgnitionWarningSec)).toFixed(4))
      : burningCellIds.length > 0
        ? 1.10
        : 1.0;

    return {
      elapsedSeconds: Number(this.elapsedSeconds.toFixed(4)),
      centralPitActive: true,
      centralBurner: {
        id: STORY52_CENTRAL_FIRE_PIT_ID,
        active: true,
        extinguishable: false,
        flareWarning,
        flareIntensity,
        x: STORY52_CENTRAL_BURNER_HAZARD_DEV.x,
        y: STORY52_CENTRAL_BURNER_HAZARD_DEV.y,
        z: STORY52_CENTRAL_BURNER_HAZARD_DEV.z,
        minX: STORY52_CENTRAL_BURNER_HAZARD_DEV.minX,
        maxX: STORY52_CENTRAL_BURNER_HAZARD_DEV.maxX,
        minZ: STORY52_CENTRAL_BURNER_HAZARD_DEV.minZ,
        maxZ: STORY52_CENTRAL_BURNER_HAZARD_DEV.maxZ
      },
      schedulePaused: this.schedulePaused,
      cells: cellStates,
      burningCellIds,
      warningCellIds,
      burningFloorCellIds,
      burningStationIds,
      extinguishingStationIds,
      eastAisleBlocked,
      westAisleDangerActive: this.isWestAisleDangerActive(),
      zones
    };
  }

  // ---- diagnostics / manual triggers ----------------------------------------------------------

  public igniteCell(cellId: string, extinguisher?: KitchenExtinguisherState | null): boolean {
    const cell = this.cellsById.get(cellId);
    if (!cell || cell.phase === 'burning') return false;
    this.igniteMutableCell(cell, extinguisher);
    this.dirtyPhaseSinceLastStep = true;
    return true;
  }

  public igniteZone(
    zoneId: Story52FireZoneId,
    extinguisher?: KitchenExtinguisherState | null
  ): readonly string[] {
    const ignited: string[] = [];
    for (const cell of this.cells) {
      if (cell.meta.zoneId === zoneId && cell.meta.surfaceKind === 'walkable_floor' && cell.phase !== 'burning') {
        this.igniteMutableCell(cell, extinguisher);
        ignited.push(cell.meta.id);
      }
    }
    if (ignited.length > 0) this.dirtyPhaseSinceLastStep = true;
    return ignited;
  }

  public extinguishCell(cellId: string, extinguisher?: KitchenExtinguisherState | null): boolean {
    const cell = this.cellsById.get(cellId);
    if (!cell || cell.phase !== 'burning') return false;
    this.setCellIdle(cell, extinguisher);
    this.dirtyPhaseSinceLastStep = true;
    return true;
  }

  // ---- internals ------------------------------------------------------------------------------

  private igniteMutableCell(cell: MutableCell, extinguisher?: KitchenExtinguisherState | null): void {
    cell.phase = 'burning';
    cell.burnElapsedSec = 0;
    cell.warningElapsedSec = 0;
    cell.suppressSec = 0;
    cell.suppressRequiredSec = this.defaultSuppressSec;
    cell.sprayFeedbackTimerSec = 0;
    cell.spreadTriggered = false;
    extinguisher?.clearSuppression(cell.suppressionKey);
  }

  private setCellIdle(cell: MutableCell, extinguisher?: KitchenExtinguisherState | null): void {
    cell.phase = 'idle';
    cell.burnElapsedSec = 0;
    cell.warningElapsedSec = 0;
    cell.suppressSec = 0;
    cell.suppressRequiredSec = this.defaultSuppressSec;
    cell.sprayFeedbackTimerSec = 0;
    cell.spreadTriggered = false;
    extinguisher?.clearSuppression(cell.suppressionKey);
  }

  private advanceWaveSchedule(
    extinguisher: KitchenExtinguisherState | null,
    ignitedCellIds: string[],
    newlyIgnitedStationIds: string[]
  ): boolean {
    let changed = false;

    for (let i = 0; i < WAVE_SCHEDULE_DEV.length; i += 1) {
      if (this.firedWaves.has(i)) continue;
      const entry = WAVE_SCHEDULE_DEV[i];
      const triggerAt = Math.max(0, entry.triggerAtSecDev + this.scheduleOffsetSeconds);
      if (this.elapsedSeconds >= triggerAt) {
        this.firedWaves.add(i);
        changed = this.igniteWaveCells(entry.cellIds, extinguisher, ignitedCellIds, newlyIgnitedStationIds) || changed;
      } else if (
        this.elapsedSeconds >= triggerAt - this.preIgnitionWarningSec &&
        this.elapsedSeconds < triggerAt
      ) {
        changed = this.markWaveWarning(entry.cellIds) || changed;
      }
    }

    const lastBaseTrigger = Math.max(
      0,
      WAVE_SCHEDULE_DEV[WAVE_SCHEDULE_DEV.length - 1].triggerAtSecDev + this.scheduleOffsetSeconds
    );
    const repeatInterval = STORY52_FIRE_RUNTIME_DEV.waveCooldownSecondsDev;
    const nextPeriodicAt = lastBaseTrigger + (this.periodicWaveCount + 1) * repeatInterval;
    const cycleEntry = WAVE_SCHEDULE_DEV[this.periodicWaveCount % WAVE_SCHEDULE_DEV.length];
    if (this.elapsedSeconds >= nextPeriodicAt) {
      this.periodicWaveCount += 1;
      changed = this.igniteWaveCells(cycleEntry.cellIds, extinguisher, ignitedCellIds, newlyIgnitedStationIds) || changed;
    } else if (
      this.elapsedSeconds >= nextPeriodicAt - this.preIgnitionWarningSec &&
      this.elapsedSeconds < nextPeriodicAt
    ) {
      changed = this.markWaveWarning(cycleEntry.cellIds) || changed;
    }

    return changed;
  }

  private igniteWaveCells(
    cellIds: readonly string[],
    extinguisher: KitchenExtinguisherState | null,
    ignitedCellIds: string[],
    newlyIgnitedStationIds: string[]
  ): boolean {
    let changed = false;
    for (const id of cellIds) {
      const cell = this.cellsById.get(id);
      if (cell && cell.phase !== 'burning') {
        this.igniteMutableCell(cell, extinguisher);
        ignitedCellIds.push(cell.meta.id);
        if (cell.stationId) newlyIgnitedStationIds.push(cell.stationId);
        changed = true;
      }
    }
    return changed;
  }

  private markWaveWarning(cellIds: readonly string[]): boolean {
    let changed = false;
    for (const id of cellIds) {
      const cell = this.cellsById.get(id);
      if (cell && cell.phase === 'idle') {
        cell.phase = 'warning';
        cell.warningElapsedSec = 0;
        changed = true;
      }
    }
    return changed;
  }

  private secondsUntilNextTrigger(): number | null {
    for (let i = 0; i < WAVE_SCHEDULE_DEV.length; i += 1) {
      if (!this.firedWaves.has(i)) {
        const triggerAt = Math.max(0, WAVE_SCHEDULE_DEV[i].triggerAtSecDev + this.scheduleOffsetSeconds);
        return Math.max(0, triggerAt - this.elapsedSeconds);
      }
    }
    const lastBaseTrigger = Math.max(
      0,
      WAVE_SCHEDULE_DEV[WAVE_SCHEDULE_DEV.length - 1].triggerAtSecDev + this.scheduleOffsetSeconds
    );
    const nextPeriodicAt =
      lastBaseTrigger + (this.periodicWaveCount + 1) * STORY52_FIRE_RUNTIME_DEV.waveCooldownSecondsDev;
    return Math.max(0, nextPeriodicAt - this.elapsedSeconds);
  }

  private computeIntensity01(cell: MutableCell, suppressionRatio: number): number {
    if (cell.phase === 'idle') return 0;
    if (cell.phase === 'warning') {
      const ratio = clamp01(cell.warningElapsedSec / this.preIgnitionWarningSec);
      return Number((0.20 + 0.20 * ratio).toFixed(4));
    }
    return Number(Math.max(0.35, Math.min(1.0, 1 - 0.65 * suppressionRatio)).toFixed(4));
  }
}
