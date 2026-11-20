/**
 * Story 4-4 standalone runtime for the two opposing outer-wall sliding 2-counter banks
 * (`leftBank` on `leftKitchen` west wall, `rightBank` on `rightKitchen` east wall).
 *
 * Source evidence (`work/references/base-story-4-4-7x23p4Ua1ZA/`):
 * - `preview-1.jpg` (`03:30`): `leftBank` starts south (`s44_left_bank_counter_1..2` holding `plate_1`);
 *   `rightBank` starts north (`s44_right_bank_counter_1..2` holding `plate_2`, `plate_3`).
 * - `preview-2.jpg` (`01:27`): `leftBank` has slid north (`deltaZ = -2.1` DEV); `rightBank` has slid south
 *   (`deltaZ = +2.1` DEV).
 *
 * Composes `PeriodicAxisMotion` with `Story44KitchenCourse` / `Story44KitchenLayout`. Only the four
 * outer-wall counter cells slide vertically along `Z`; floors, bridges, boards, sink, crates, fryers,
 * return, and serving hatch remain fixed. Travel/hold periods (`12s` hold / `4s` travel) and smoothstep
 * curve are unmeasured `DEV` timings. Pure TypeScript (no DOM, RAF, timers, or shared controller edits).
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import * as THREE from 'three';
import {
  loadStory44RopeBridgeAsset,
  type Story44RopeBridgeAsset
} from './Story44RopeBridgeAssetLoader';
import {
  PeriodicAxisMotion,
  type PeriodicAxisMotionConfig,
  type PeriodicAxisMotionSnapshot
} from './PeriodicAxisMotion';
import {
  STORY44_COLLISION_BOXES_DEV,
  STORY44_FIXED_COLLISION_BOXES_DEV,
  STORY44_MOVING_STATION_IDS,
  STORY44_MOVING_STATIONS_HOME_DEV,
  STORY44_SLIDING_BANKS_DEV,
  STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV,
  STORY44_SLIDING_BANK_SHIFTED_OFFSETS_DEV,
  STORY44_STATIONS_DEV,
  STORY44_STATION_HALF_GRID_DEV,
  isStory44PointWalkable,
  story44CollidersAt,
  story44StationsAt,
  type Story44KitchenSide,
  type Story44SlidingBankId
} from './Story44KitchenCourse';
import { STORY44_MOVEMENT_BOUNDS_DEV } from './Story44KitchenLayout';

export const STORY44_SLIDING_COUNTER_TIMING_STATUS =
  'unmeasured_DEV_periodic_axis_motion' as const;

export const STORY44_SLIDING_COUNTER_STATION_IDS: readonly string[] = [
  ...STORY44_MOVING_STATION_IDS
];

export const STORY44_SLIDING_COUNTER_ID_SET: ReadonlySet<string> = new Set(
  STORY44_SLIDING_COUNTER_STATION_IDS
);

export const STORY44_SLIDING_BANK_BY_STATION_ID: Readonly<Record<string, Story44SlidingBankId>> = {
  [STORY44_SLIDING_BANKS_DEV.leftBank.stationIds[0]]: 'leftBank',
  [STORY44_SLIDING_BANKS_DEV.leftBank.stationIds[1]]: 'leftBank',
  [STORY44_SLIDING_BANKS_DEV.rightBank.stationIds[0]]: 'rightBank',
  [STORY44_SLIDING_BANKS_DEV.rightBank.stationIds[1]]: 'rightBank'
};

export const STORY44_SLIDING_BANK_MOTION_CONFIGS_DEV: Readonly<
  Record<Story44SlidingBankId, PeriodicAxisMotionConfig>
> = {
  leftBank: {
    from: STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV.leftBank,
    to: STORY44_SLIDING_BANK_SHIFTED_OFFSETS_DEV.leftBank,
    travelSeconds: STORY44_SLIDING_BANKS_DEV.leftBank.travelSecondsDev,
    holdSeconds: STORY44_SLIDING_BANKS_DEV.leftBank.holdSecondsDev,
    initialElapsedSeconds: 0
  },
  rightBank: {
    from: STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV.rightBank,
    to: STORY44_SLIDING_BANK_SHIFTED_OFFSETS_DEV.rightBank,
    travelSeconds: STORY44_SLIDING_BANKS_DEV.rightBank.travelSecondsDev,
    holdSeconds: STORY44_SLIDING_BANKS_DEV.rightBank.holdSecondsDev,
    initialElapsedSeconds: 0
  }
};

export const STORY44_INITIAL_PARKED_ITEMS_BY_STATION_DEV: Readonly<Record<string, string | null>> =
  Object.freeze(
    Object.fromEntries(
      STORY44_MOVING_STATIONS_HOME_DEV.map((st) => [
        st.stationId,
        st.initialContainer?.containerId ?? null
      ])
    )
  );

const BANK_ORDER: readonly Story44SlidingBankId[] = ['leftBank', 'rightBank'];
const DEFAULT_ACTOR_ID = 'chef_1';
const DEFAULT_CHEF_RADIUS_DEV = 0.3;
const PUSH_MARGIN_DEV = 0.02;

function round4(n: number): number {
  return Number(n.toFixed(4));
}

export interface Story44SlidingCounterAnchor {
  readonly stationId: string;
  readonly bankId: Story44SlidingBankId;
  readonly kitchenSide: Story44KitchenSide;
  readonly labelKo: string;
  readonly position: Vec3Tuple;
  readonly workPoint: Vec3Tuple;
  readonly rotationY: number;
  readonly homeZ: number;
  readonly z: number;
  readonly deltaZ: number;
  readonly stepDeltaZ: number;
  readonly collisionBox: StaticBoxXZ;
  readonly parkedItemId: string | null;
  readonly parkedItemAnchor: Vec3Tuple | null;
}

export interface Story44SlidingBankRuntimeState {
  readonly bankId: Story44SlidingBankId;
  readonly kitchenSide: Story44KitchenSide;
  readonly stationIds: readonly [string, string];
  readonly offsetZ: number;
  readonly stepDeltaZ: number;
  readonly progress: number;
  readonly phase: PeriodicAxisMotionSnapshot['phase'];
  readonly moving: boolean;
  readonly atHome: boolean;
  readonly atShifted: boolean;
  readonly stationCollisionBoxes: readonly [StaticBoxXZ, StaticBoxXZ];
  readonly compoundCollisionBox: StaticBoxXZ;
}

export interface Story44SlidingCountersSnapshot {
  readonly simSeconds: number;
  readonly paused: boolean;
  readonly bankOffsetsZ: Readonly<Record<Story44SlidingBankId, number>>;
  readonly bankStepDeltaZ: Readonly<Record<Story44SlidingBankId, number>>;
  readonly banks: Readonly<Record<Story44SlidingBankId, Story44SlidingBankRuntimeState>>;
  readonly counterAnchors: Readonly<Record<string, Story44SlidingCounterAnchor>>;
  readonly orderedCounters: readonly Story44SlidingCounterAnchor[];
  readonly movingStations: readonly Kitchen34StationPlacement[];
  readonly allStations: readonly Kitchen34StationPlacement[];
  readonly movingStationWorkCoords: Readonly<Record<string, Vec3Tuple>>;
  readonly stationWorkCoords: Readonly<Record<string, Vec3Tuple>>;
  readonly movingCollisionBoxes: readonly StaticBoxXZ[];
  readonly allCollisionBoxes: readonly StaticBoxXZ[];
  readonly parkedItems: Readonly<Record<string, string | null>>;
  readonly parkedItemAnchors: Readonly<Record<string, Vec3Tuple>>;
  readonly heldItems: Readonly<Record<string, string | null>>;
  readonly timingStatus: typeof STORY44_SLIDING_COUNTER_TIMING_STATUS;
}

/** Shifts only the four Story 4-4 sliding bank stations along `Z` by their bank offset (`other` stations unchanged). */
export function story44StationsWithSlidingBanks(
  baseStations: readonly Kitchen34StationPlacement[] = STORY44_STATIONS_DEV,
  bankOffsetsZ: Readonly<Record<Story44SlidingBankId, number>> = STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV
): Kitchen34StationPlacement[] {
  return baseStations.map((st) => {
    const bankId = STORY44_SLIDING_BANK_BY_STATION_ID[st.stationId];
    if (!bankId) return st;
    const dz = bankOffsetsZ[bankId];
    return {
      ...st,
      position: [st.position[0], st.position[1], round4(st.position[2] + dz)],
      workPoint: [st.workPoint[0], st.workPoint[1], round4(st.workPoint[2] + dz)]
    };
  });
}

/** Shifts only the four Story 4-4 sliding bank collision boxes along `Z` by their bank offset. */
export function story44CollidersWithSlidingBanks(
  baseBoxes: readonly StaticBoxXZ[] = STORY44_COLLISION_BOXES_DEV,
  bankOffsetsZ: Readonly<Record<Story44SlidingBankId, number>> = STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV
): StaticBoxXZ[] {
  return baseBoxes.map((box) => {
    const bankId = STORY44_SLIDING_BANK_BY_STATION_ID[box.id];
    if (!bankId) return box;
    const dz = bankOffsetsZ[bankId];
    return {
      ...box,
      minZ: round4(box.minZ + dz),
      maxZ: round4(box.maxZ + dz)
    };
  });
}

/** Computes live world anchors (`workPoint`) for items parked on any of the four sliding counters. */
export function story44ProjectParkedItemAnchors(
  parkedByStationId: Readonly<Record<string, string | null>>,
  bankOffsetsZ: Readonly<Record<Story44SlidingBankId, number>> = STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV
): Readonly<Record<string, Vec3Tuple>> {
  const movedMoving = story44StationsWithSlidingBanks(STORY44_MOVING_STATIONS_HOME_DEV, bankOffsetsZ);
  const byId = new Map(movedMoving.map((st) => [st.stationId, st] as const));
  const out: Record<string, Vec3Tuple> = {};
  for (const stationId of STORY44_SLIDING_COUNTER_STATION_IDS) {
    const itemId = parkedByStationId[stationId] ?? null;
    if (!itemId) continue;
    const st = byId.get(stationId);
    if (!st) continue;
    out[itemId] = [st.workPoint[0], st.workPoint[1], st.workPoint[2]];
  }
  return out;
}

function overlapsAnyBox(x: number, z: number, boxes: readonly StaticBoxXZ[], radius: number): boolean {
  const effectiveRadiusSq = Math.max(0, radius - 1e-4) ** 2;
  for (const box of boxes) {
    const cx = Math.max(box.minX, Math.min(x, box.maxX));
    const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < effectiveRadiusSq) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves a chef disc overlapping a moving Story 4-4 sliding bank by nudging along the bank's `Z`
 * motion direction when clear, or inboard into the open kitchen aisle (`+X` for `leftBank`, `-X` for
 * `rightBank`) when end-of-travel walls or fixed counters block a pure `Z` push.
 * Returns `null` when the chef does not overlap any sliding bank collider.
 */
export function story44PushFromSlidingBanks(
  x: number,
  z: number,
  radius: number,
  snapshot: Story44SlidingCountersSnapshot,
  fixedBoxes: readonly StaticBoxXZ[] = STORY44_FIXED_COLLISION_BOXES_DEV
): { readonly x: number; readonly z: number } | null {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius <= 0) {
    return null;
  }
  const bankBoxes = snapshot.movingCollisionBoxes;
  if (!overlapsAnyBox(x, z, bankBoxes, radius)) {
    return null;
  }

  for (const bankId of BANK_ORDER) {
    const bank = snapshot.banks[bankId];
    const box = bank.compoundCollisionBox;
    if (!overlapsAnyBox(x, z, [box], radius)) {
      continue;
    }

    const margin = radius + PUSH_MARGIN_DEV;
    const centerZ = (box.minZ + box.maxZ) * 0.5;
    const preferSouth =
      Math.abs(bank.stepDeltaZ) > 1e-7 ? bank.stepDeltaZ > 0 : z >= centerZ;
    const firstZ = preferSouth ? box.maxZ + margin : box.minZ - margin;
    const secondZ = preferSouth ? box.minZ - margin : box.maxZ + margin;
    const inboardX = bank.kitchenSide === 'leftKitchen' ? box.maxX + margin : box.minX - margin;

    const candidates: ReadonlyArray<readonly [number, number]> = [
      [x, firstZ],
      [x, secondZ],
      [inboardX, z],
      [inboardX, firstZ],
      [inboardX, secondZ]
    ];

    for (const [cx, cz] of candidates) {
      if (!isStory44PointWalkable(cx, cz)) continue;
      if (bank.kitchenSide === 'leftKitchen' && cx > -1.4 - radius) continue;
      if (bank.kitchenSide === 'rightKitchen' && cx < 1.4 + radius) continue;
      if (overlapsAnyBox(cx, cz, bankBoxes, radius)) continue;
      if (overlapsAnyBox(cx, cz, fixedBoxes, radius)) continue;
      return { x: round4(cx), z: round4(cz) };
    }

    // Fallback intentionally returns an unverified position: last-resort escape so a chef never stays trapped inside a moving bank.
    return {
      x: round4(inboardX),
      z: round4(Math.max(STORY44_MOVEMENT_BOUNDS_DEV.minZ, Math.min(STORY44_MOVEMENT_BOUNDS_DEV.maxZ, z)))
    };
  }

  return null;
}

export type Story44RopeBridgeLoadStatus =
  | 'loading'
  | 'loaded'
  | 'failed'
  | 'disposed'
  | 'disabled';

export interface Story44SlidingCountersOptions {
  readonly configs?: Partial<Readonly<Record<Story44SlidingBankId, PeriodicAxisMotionConfig>>>;
  readonly loadRopeBridgeGlb?: boolean;
  readonly ropeBridgeUrl?: string;
}

/**
 * Pure runtime controller for Story 4-4's opposing outer-wall sliding 2-counter banks
 * and rope bridge visual mounting.
 * Preserves stable station IDs and held/parked item identities while keeping anchors,
 * work coordinates, and collision boxes synchronized across `update`, `pause`/`resume`, and `reset`.
 */
export class Story44SlidingCounters {
  public readonly ropeBridgeRoot: THREE.Group;

  private readonly configs: Readonly<Record<Story44SlidingBankId, PeriodicAxisMotionConfig>>;
  private readonly motions: Readonly<Record<Story44SlidingBankId, PeriodicAxisMotion>>;
  private readonly baseMovingById: ReadonlyMap<string, Kitchen34StationPlacement>;
  private readonly baseColliderById: ReadonlyMap<string, StaticBoxXZ>;
  private readonly parkedItems = new Map<string, string | null>();
  private readonly heldItems = new Map<string, string | null>();
  private simSeconds = 0;
  private paused = false;
  private lastBankOffsetsZ: Record<Story44SlidingBankId, number> = {
    leftBank: STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV.leftBank,
    rightBank: STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV.rightBank
  };
  private lastStepDeltaZ: Record<Story44SlidingBankId, number> = {
    leftBank: 0,
    rightBank: 0
  };
  private snapshot: Story44SlidingCountersSnapshot;

  private ropeBridgeAsset: Story44RopeBridgeAsset | null = null;
  private readonly ropeBridgeInstances: THREE.Object3D[] = [];
  private ropeBridgeLoadStatus: Story44RopeBridgeLoadStatus = 'loading';
  private disposed = false;

  public constructor(
    optionsOrConfigs:
      | Story44SlidingCountersOptions
      | Partial<Readonly<Record<Story44SlidingBankId, PeriodicAxisMotionConfig>>> = {}
  ) {
    const isOptions =
      'configs' in optionsOrConfigs ||
      'loadRopeBridgeGlb' in optionsOrConfigs ||
      'ropeBridgeUrl' in optionsOrConfigs;
    const configs =
      (isOptions
        ? (optionsOrConfigs as Story44SlidingCountersOptions).configs
        : (optionsOrConfigs as Partial<
            Readonly<Record<Story44SlidingBankId, PeriodicAxisMotionConfig>>
          >)) ?? {};
    const loadGlb = isOptions
      ? (optionsOrConfigs as Story44SlidingCountersOptions).loadRopeBridgeGlb !== false
      : true;
    const bridgeUrl = isOptions
      ? (optionsOrConfigs as Story44SlidingCountersOptions).ropeBridgeUrl
      : undefined;

    this.configs = {
      leftBank: configs.leftBank ?? STORY44_SLIDING_BANK_MOTION_CONFIGS_DEV.leftBank,
      rightBank: configs.rightBank ?? STORY44_SLIDING_BANK_MOTION_CONFIGS_DEV.rightBank
    };
    this.motions = {
      leftBank: new PeriodicAxisMotion(this.configs.leftBank),
      rightBank: new PeriodicAxisMotion(this.configs.rightBank)
    };
    this.baseMovingById = new Map(
      STORY44_MOVING_STATIONS_HOME_DEV.map((st) => [st.stationId, st] as const)
    );
    const homeMovingColliders = story44CollidersAt(STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV).filter(
      (box) => STORY44_SLIDING_COUNTER_ID_SET.has(box.id)
    );
    this.baseColliderById = new Map(homeMovingColliders.map((box) => [box.id, box] as const));
    this.restoreInitialItems();
    this.snapshot = this.buildSnapshot();

    this.ropeBridgeRoot = new THREE.Group();
    this.ropeBridgeRoot.name = 'Story44RopeBridgeRoot';

    if (!loadGlb) {
      this.ropeBridgeLoadStatus = 'disabled';
    } else {
      this.ropeBridgeLoadStatus = 'loading';
      void this.loadRopeBridgeAsync(bridgeUrl);
    }
  }

  private restoreInitialItems(): void {
    this.parkedItems.clear();
    this.heldItems.clear();
    for (const stationId of STORY44_SLIDING_COUNTER_STATION_IDS) {
      this.parkedItems.set(stationId, STORY44_INITIAL_PARKED_ITEMS_BY_STATION_DEV[stationId] ?? null);
    }
  }

  public reset(): Story44SlidingCountersSnapshot {
    this.simSeconds = 0;
    this.paused = false;
    this.motions.leftBank.reset();
    this.motions.rightBank.reset();
    this.lastBankOffsetsZ = {
      leftBank: round4(this.motions.leftBank.getSnapshot().value),
      rightBank: round4(this.motions.rightBank.getSnapshot().value)
    };
    this.lastStepDeltaZ = { leftBank: 0, rightBank: 0 };
    this.restoreInitialItems();
    this.snapshot = this.buildSnapshot();
    return this.snapshot;
  }

  public pause(): Story44SlidingCountersSnapshot {
    if (this.paused) return this.snapshot;
    this.paused = true;
    this.lastStepDeltaZ = { leftBank: 0, rightBank: 0 };
    this.snapshot = this.buildSnapshot();
    return this.snapshot;
  }

  public resume(): Story44SlidingCountersSnapshot {
    if (!this.paused) return this.snapshot;
    this.paused = false;
    this.lastStepDeltaZ = { leftBank: 0, rightBank: 0 };
    this.snapshot = this.buildSnapshot();
    return this.snapshot;
  }

  public setPaused(paused: boolean): Story44SlidingCountersSnapshot {
    return paused ? this.pause() : this.resume();
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public update(dtSec: number): Story44SlidingCountersSnapshot {
    if (this.paused || !Number.isFinite(dtSec) || dtSec <= 0) {
      if (this.lastStepDeltaZ.leftBank !== 0 || this.lastStepDeltaZ.rightBank !== 0) {
        this.lastStepDeltaZ = { leftBank: 0, rightBank: 0 };
        this.snapshot = this.buildSnapshot();
      }
      return this.snapshot;
    }

    const prevLeft = this.lastBankOffsetsZ.leftBank;
    const prevRight = this.lastBankOffsetsZ.rightBank;
    this.simSeconds = round4(this.simSeconds + dtSec);

    const nextLeft = round4(this.motions.leftBank.update(dtSec).value);
    const nextRight = round4(this.motions.rightBank.update(dtSec).value);

    this.lastBankOffsetsZ = { leftBank: nextLeft, rightBank: nextRight };
    this.lastStepDeltaZ = {
      leftBank: round4(nextLeft - prevLeft),
      rightBank: round4(nextRight - prevRight)
    };

    this.snapshot = this.buildSnapshot();
    return this.snapshot;
  }

  /** Transfers a parked item from sliding counter `stationId` into `actorId`'s empty hand without mutating `itemId`. */
  public pickupParkedItem(stationId: string, actorId = DEFAULT_ACTOR_ID): string | null {
    if (!STORY44_SLIDING_COUNTER_ID_SET.has(stationId)) return null;
    if ((this.heldItems.get(actorId) ?? null) !== null) return null;
    const itemId = this.parkedItems.get(stationId) ?? null;
    if (!itemId) return null;
    this.parkedItems.set(stationId, null);
    this.heldItems.set(actorId, itemId);
    this.snapshot = this.buildSnapshot();
    return itemId;
  }

  /** Places `actorId`'s held item onto an empty sliding counter `stationId`, preserving its exact `itemId`. */
  public placeHeldItem(stationId: string, actorId = DEFAULT_ACTOR_ID): boolean {
    if (!STORY44_SLIDING_COUNTER_ID_SET.has(stationId)) return false;
    if ((this.parkedItems.get(stationId) ?? null) !== null) return false;
    const itemId = this.heldItems.get(actorId) ?? null;
    if (!itemId) return false;
    this.heldItems.set(actorId, null);
    this.clearItemReferences(itemId);
    this.parkedItems.set(stationId, itemId);
    this.snapshot = this.buildSnapshot();
    return true;
  }

  /** Parks a specific `itemId` onto empty sliding counter `stationId`, preserving unique identity. */
  public parkItem(stationId: string, itemId: string): boolean {
    if (!STORY44_SLIDING_COUNTER_ID_SET.has(stationId) || !itemId) return false;
    if ((this.parkedItems.get(stationId) ?? null) !== null) return false;
    this.clearItemReferences(itemId);
    this.parkedItems.set(stationId, itemId);
    this.snapshot = this.buildSnapshot();
    return true;
  }

  /** Assigns a held item ID directly to `actorId` when its hand is empty. */
  public holdItem(itemId: string, actorId = DEFAULT_ACTOR_ID): boolean {
    if (!itemId || (this.heldItems.get(actorId) ?? null) !== null) return false;
    this.clearItemReferences(itemId);
    this.heldItems.set(actorId, itemId);
    this.snapshot = this.buildSnapshot();
    return true;
  }

  /** Releases and clears the item held by `actorId`, returning its stable ID or `null`. */
  public clearHeldItem(actorId = DEFAULT_ACTOR_ID): string | null {
    const existing = this.heldItems.get(actorId) ?? null;
    if (!existing) return null;
    this.heldItems.set(actorId, null);
    this.snapshot = this.buildSnapshot();
    return existing;
  }

  /** Releases and clears whatever item is currently parked on `stationId`. */
  public releaseParkedItem(stationId: string): string | null {
    if (!STORY44_SLIDING_COUNTER_ID_SET.has(stationId)) return null;
    const existing = this.parkedItems.get(stationId) ?? null;
    if (!existing) return null;
    this.parkedItems.set(stationId, null);
    this.snapshot = this.buildSnapshot();
    return existing;
  }

  /** Synchronizes a sliding counter's parked entity ID with external simulation state. */
  public setStationOccupiedEntity(stationId: string, entityId: string | null): void {
    if (!STORY44_SLIDING_COUNTER_ID_SET.has(stationId)) return;
    if (entityId) {
      this.clearItemReferences(entityId);
    }
    this.parkedItems.set(stationId, entityId);
    this.snapshot = this.buildSnapshot();
  }

  private clearItemReferences(itemId: string): void {
    for (const [stationId, existing] of this.parkedItems.entries()) {
      if (existing === itemId) {
        this.parkedItems.set(stationId, null);
      }
    }
    for (const [actorId, existing] of this.heldItems.entries()) {
      if (existing === itemId) {
        this.heldItems.set(actorId, null);
      }
    }
  }

  public resolveChefPush(
    x: number,
    z: number,
    radius = DEFAULT_CHEF_RADIUS_DEV,
    fixedBoxes: readonly StaticBoxXZ[] = STORY44_FIXED_COLLISION_BOXES_DEV
  ): { readonly x: number; readonly z: number } | null {
    return story44PushFromSlidingBanks(x, z, radius, this.snapshot, fixedBoxes);
  }

  public getSnapshot(): Story44SlidingCountersSnapshot {
    return this.snapshot;
  }

  public getSimulationSeconds(): number {
    return this.simSeconds;
  }

  public getBankOffsetsZ(): Readonly<Record<Story44SlidingBankId, number>> {
    return this.snapshot.bankOffsetsZ;
  }

  public getStations(): readonly Kitchen34StationPlacement[] {
    return this.snapshot.allStations;
  }

  public getMovingStations(): readonly Kitchen34StationPlacement[] {
    return this.snapshot.movingStations;
  }

  public getCollisionBoxes(): readonly StaticBoxXZ[] {
    return this.snapshot.allCollisionBoxes;
  }

  public getMovingCollisionBoxes(): readonly StaticBoxXZ[] {
    return this.snapshot.movingCollisionBoxes;
  }

  public getStationAnchor(stationId: string): Story44SlidingCounterAnchor | null {
    return this.snapshot.counterAnchors[stationId] ?? null;
  }

  public getStationWorkPoint(stationId: string): Vec3Tuple | null {
    return this.snapshot.stationWorkCoords[stationId] ?? null;
  }

  public getParkedItemId(stationId: string): string | null {
    return this.snapshot.parkedItems[stationId] ?? null;
  }

  public getParkedItems(): Readonly<Record<string, string | null>> {
    return this.snapshot.parkedItems;
  }

  public getParkedItemAnchor(itemId: string): Vec3Tuple | null {
    return this.snapshot.parkedItemAnchors[itemId] ?? null;
  }

  public getParkedItemAnchors(): Readonly<Record<string, Vec3Tuple>> {
    return this.snapshot.parkedItemAnchors;
  }

  public getHeldItemId(actorId = DEFAULT_ACTOR_ID): string | null {
    return this.snapshot.heldItems[actorId] ?? null;
  }

  public getHeldItems(): Readonly<Record<string, string | null>> {
    return this.snapshot.heldItems;
  }

  public mount(parent: THREE.Object3D): void {
    if (this.disposed) return;
    parent.add(this.ropeBridgeRoot);
  }

  public getMountedProps(): readonly THREE.Object3D[] {
    return this.ropeBridgeInstances;
  }

  public getRopeBridgeLoadStatus(): Story44RopeBridgeLoadStatus {
    return this.ropeBridgeLoadStatus;
  }

  /**
   * Minimum clearance between S44_RopeBridge bounding box (|X| <= 1.394) and any sliding counter
   * station footprint (|X| >= 5.25): 5.25 - 1.394 = 3.856u.
   */
  public getRopeBridgeMinClearanceToSlidingBanks(): number {
    return 3.856;
  }

  public getRopeBridge(id: 'northBridge' | 'southBridge'): THREE.Object3D | null {
    return this.ropeBridgeRoot.getObjectByName(`s44_rope_bridge_${id}`) ?? null;
  }

  private async loadRopeBridgeAsync(url?: string): Promise<void> {
    try {
      const asset = await loadStory44RopeBridgeAsset(url);
      if (this.disposed) {
        asset.dispose();
        return;
      }
      for (const [id, pos] of [
        ['northBridge', [0, -0.05, -1.05]],
        ['southBridge', [0, -0.05, 1.4]]
      ] as const) {
        const inst = asset.create();
        if (!inst) continue;
        inst.name = `s44_rope_bridge_${id}`;
        inst.userData.story44RopeBridge = id;
        inst.userData.placementStatus = 'story44_rope_bridge_glb_mounted';
        inst.position.set(pos[0], pos[1], pos[2]);
        this.ropeBridgeInstances.push(inst);
        this.ropeBridgeRoot.add(inst);
      }
      this.ropeBridgeAsset = asset;
      this.ropeBridgeLoadStatus = 'loaded';
    } catch {
      if (this.disposed) return;
      this.ropeBridgeInstances.length = 0;
      this.ropeBridgeLoadStatus = 'failed';
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.ropeBridgeLoadStatus = 'disposed';
    for (const inst of this.ropeBridgeInstances) {
      inst.removeFromParent();
    }
    this.ropeBridgeInstances.length = 0;
    if (this.ropeBridgeAsset) {
      this.ropeBridgeAsset.dispose();
      this.ropeBridgeAsset = null;
    }
    this.ropeBridgeRoot.removeFromParent();
    this.ropeBridgeRoot.clear();
  }

  private buildSnapshot(): Story44SlidingCountersSnapshot {
    const bankOffsetsZ: Record<Story44SlidingBankId, number> = {
      leftBank: this.lastBankOffsetsZ.leftBank,
      rightBank: this.lastBankOffsetsZ.rightBank
    };
    const bankStepDeltaZ: Record<Story44SlidingBankId, number> = {
      leftBank: this.lastStepDeltaZ.leftBank,
      rightBank: this.lastStepDeltaZ.rightBank
    };

    const allStations = story44StationsAt(bankOffsetsZ);
    const allCollisionBoxes = story44CollidersAt(bankOffsetsZ);
    const movingStations = allStations.filter((st) => STORY44_SLIDING_COUNTER_ID_SET.has(st.stationId));
    const movingCollisionBoxes = allCollisionBoxes.filter((box) =>
      STORY44_SLIDING_COUNTER_ID_SET.has(box.id)
    );

    const movedStationById = new Map(movingStations.map((st) => [st.stationId, st] as const));
    const movedBoxById = new Map(movingCollisionBoxes.map((box) => [box.id, box] as const));

    const parkedItems: Record<string, string | null> = {};
    const parkedItemAnchors: Record<string, Vec3Tuple> = {};
    const counterAnchors: Record<string, Story44SlidingCounterAnchor> = {};
    const orderedCounters: Story44SlidingCounterAnchor[] = [];

    for (const stationId of STORY44_SLIDING_COUNTER_STATION_IDS) {
      const bankId = STORY44_SLIDING_BANK_BY_STATION_ID[stationId];
      const spec = STORY44_SLIDING_BANKS_DEV[bankId];
      const base = this.baseMovingById.get(stationId)!;
      const moved = movedStationById.get(stationId)!;
      const baseBox = this.baseColliderById.get(stationId);
      const halfGrid = STORY44_STATION_HALF_GRID_DEV;
      const collisionBox =
        movedBoxById.get(stationId) ??
        ({
          id: stationId,
          minX: baseBox ? baseBox.minX : round4(moved.position[0] - halfGrid),
          maxX: baseBox ? baseBox.maxX : round4(moved.position[0] + halfGrid),
          minZ: round4(moved.position[2] - halfGrid),
          maxZ: round4(moved.position[2] + halfGrid)
        } satisfies StaticBoxXZ);

      const parkedItemId = this.parkedItems.get(stationId) ?? null;
      const parkedItemAnchor: Vec3Tuple | null = parkedItemId
        ? [moved.workPoint[0], moved.workPoint[1], moved.workPoint[2]]
        : null;

      parkedItems[stationId] = parkedItemId;
      if (parkedItemId && parkedItemAnchor) {
        parkedItemAnchors[parkedItemId] = parkedItemAnchor;
      }

      const anchor: Story44SlidingCounterAnchor = {
        stationId,
        bankId,
        kitchenSide: spec.kitchenSide,
        labelKo: moved.labelKo,
        position: [moved.position[0], moved.position[1], moved.position[2]],
        workPoint: [moved.workPoint[0], moved.workPoint[1], moved.workPoint[2]],
        rotationY: moved.rotationY ?? 0,
        homeZ: base.position[2],
        z: moved.position[2],
        deltaZ: bankOffsetsZ[bankId],
        stepDeltaZ: bankStepDeltaZ[bankId],
        collisionBox,
        parkedItemId,
        parkedItemAnchor
      };
      counterAnchors[stationId] = anchor;
      orderedCounters.push(anchor);
    }

    const banks = {} as Record<Story44SlidingBankId, Story44SlidingBankRuntimeState>;
    for (const bankId of BANK_ORDER) {
      const spec = STORY44_SLIDING_BANKS_DEV[bankId];
      const motionSnap = this.motions[bankId].getSnapshot();
      const box1 = counterAnchors[spec.stationIds[0]].collisionBox;
      const box2 = counterAnchors[spec.stationIds[1]].collisionBox;
      const offsetZ = bankOffsetsZ[bankId];
      banks[bankId] = {
        bankId,
        kitchenSide: spec.kitchenSide,
        stationIds: spec.stationIds,
        offsetZ,
        stepDeltaZ: bankStepDeltaZ[bankId],
        progress: motionSnap.progress,
        phase: motionSnap.phase,
        moving: !this.paused && motionSnap.moving,
        atHome: Math.abs(offsetZ - this.configs[bankId].from) <= 1e-4,
        atShifted: Math.abs(offsetZ - this.configs[bankId].to) <= 1e-4,
        stationCollisionBoxes: [box1, box2],
        compoundCollisionBox: {
          id: `s44_sliding_bank_${bankId}`,
          minX: Math.min(box1.minX, box2.minX),
          maxX: Math.max(box1.maxX, box2.maxX),
          minZ: Math.min(box1.minZ, box2.minZ),
          maxZ: Math.max(box1.maxZ, box2.maxZ)
        }
      };
    }

    const movingStationWorkCoords: Record<string, Vec3Tuple> = {};
    for (const st of movingStations) {
      movingStationWorkCoords[st.stationId] = [st.workPoint[0], st.workPoint[1], st.workPoint[2]];
    }

    const stationWorkCoords: Record<string, Vec3Tuple> = {};
    for (const st of allStations) {
      stationWorkCoords[st.stationId] = [st.workPoint[0], st.workPoint[1], st.workPoint[2]];
    }

    const heldItems: Record<string, string | null> = {};
    for (const [actorId, itemId] of this.heldItems.entries()) {
      heldItems[actorId] = itemId;
    }

    return {
      simSeconds: this.simSeconds,
      paused: this.paused,
      bankOffsetsZ,
      bankStepDeltaZ,
      banks,
      counterAnchors,
      orderedCounters,
      movingStations,
      allStations,
      movingStationWorkCoords,
      stationWorkCoords,
      movingCollisionBoxes,
      allCollisionBoxes,
      parkedItems,
      parkedItemAnchors,
      heldItems,
      timingStatus: STORY44_SLIDING_COUNTER_TIMING_STATUS
    };
  }
}
