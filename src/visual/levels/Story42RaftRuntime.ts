/**
 * Story 4-2 runtime: two drifting rafts (separate ↔ dock), co-op rider carry, raft-mounted stations
 * and the counter-height belts that carry items along the original belt counters into each raft's
 * trash. Composes existing systems only:
 * - motion: `Story42RaftMotion` (pure, DEV schedule) on the course data's separated/docked offsets;
 * - floor: `Story42FloorGeometry` (deck union, rider membership, floor-item platforms);
 * - riders: the shared `IslandRiderTransport` (one platform pose per raft);
 * - stations/colliders: the course's `story42CourseStationsAt` / `story42CourseCollidersAt`;
 * - items: `KitchenSimulation` public entity APIs through a hidden system actor (no new engine).
 *
 * Belt model: the belt tiles are the course's ordinary counter stations, so chefs place onto any
 * tile with the normal action. Each occupied tile dwells `tileLength / speed` (DEV) and then hops
 * its item to the next tile when free; the last tile empties into the raft's trash (ingredients
 * consumed; vessels emptied and left on the last tile, never destroyed). The shared continuous
 * `ConveyorLaneState` is not used because it cannot accept items placed onto mid-belt counters.
 * Pause = `step(0, ...)`: nothing advances. All timings/trajectories are DEV.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { KitchenSimulation } from '../kitchen/kitchen-simulation';
import type { StaticBoxXZ } from '../movement/MovementController';
import { IslandRiderTransport, type IslandPlanarPose, type IslandRiderPose } from './IslandRiderTransport';
import {
  STORY42_COUNTER_BELTS_DEV,
  STORY42_GRID_STEP_DEV,
  getStory42CourseSpawnPose,
  story42CourseBeltsAt,
  story42CourseCollidersAt,
  story42CourseStationsAt,
  story42RaftFloorRectAt,
  type Story42RaftId
} from './Story42KitchenCourse';
import {
  isStory42PositionWalkable,
  story42PlatformId,
  story42RaftAt,
  story42RaftIdFromPlatform,
  STORY42_RIDER_INSET_DEV,
  type Story42Offsets
} from './Story42FloorGeometry';
import {
  getStory42RaftMotionSnapshot,
  STORY42_RAFT_MOTION_CONFIG_DEV,
  type Story42RaftMotionConfig,
  type Story42RaftMotionSnapshot
} from './Story42RaftMotion';

export const STORY42_SYSTEM_ACTOR_ID = 'story42_raft_system';
/**
 * DEV: chefs may step off the facing (inner) raft rims into the open water gap while the rafts are
 * apart, which starts the shared water fall/respawn. Outer rims stay blocked. Unobserved policy.
 */
export const STORY42_GAP_STEP_IN_DEV = true;
const RAFTS: readonly Story42RaftId[] = ['northRaft', 'southRaft'];

export interface Story42ChefPose {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface Story42BeltItemVisual {
  readonly entityId: string;
  readonly stationId: string;
  /** Interpolated world point towards the next tile (or the trash) for smooth drawing. */
  readonly position: Vec3Tuple;
}

export interface Story42RuntimeStep {
  readonly motion: Story42RaftMotionSnapshot;
  readonly moved: boolean;
  /** Raft-mounted stations at the new offsets (host: interactive map + work points). Empty when unmoved. */
  readonly stationUpserts: readonly Kitchen34StationPlacement[];
  /** Chefs carried by their raft this tick (host: chef poses + rider-pose channel). */
  readonly riderPoses: readonly IslandRiderPose[];
  readonly beltHops: readonly { readonly entityId: string; readonly fromStationId: string; readonly toStationId: string }[];
  readonly disposed: readonly { readonly entityId: string; readonly kind: 'ingredient_consumed' | 'vessel_emptied' }[];
  readonly beltVisuals: readonly Story42BeltItemVisual[];
}

interface TileTimer {
  entityId: string;
  seconds: number;
}

export class Story42RaftRuntime {
  private seconds = 0;
  private snapshot: Story42RaftMotionSnapshot;
  private readonly riders = new Map<Story42RaftId, IslandRiderTransport>(
    RAFTS.map((id) => [id, new IslandRiderTransport()])
  );
  /** Per belt tile: which entity sits there and how long it has dwelt. */
  private readonly tileTimers = new Map<string, TileTimer>();

  public constructor(
    private readonly simulation: KitchenSimulation,
    private readonly config: Story42RaftMotionConfig = STORY42_RAFT_MOTION_CONFIG_DEV
  ) {
    this.snapshot = getStory42RaftMotionSnapshot(0, config);
  }

  // ---- setup / lifecycle ------------------------------------------------------------------------

  /** Stations the host registers at course start (current offsets; crate defaults/containers as authored). */
  public getRegistrationStations(): Kitchen34StationPlacement[] {
    return story42CourseStationsAt(this.snapshot.offsets);
  }

  /** Hidden system actor for belt moves. Call once after the simulation is created. */
  public registerEngineExtras(): void {
    this.simulation.addActor(STORY42_SYSTEM_ACTOR_ID);
  }

  /** Retry / course switch: clock to 0 (separated), belt timers cleared. */
  public reset(): void {
    this.seconds = 0;
    this.snapshot = getStory42RaftMotionSnapshot(0, this.config);
    this.tileTimers.clear();
    for (const r of this.riders.values()) r.clear();
  }

  public get elapsedSeconds(): number {
    return this.seconds;
  }

  // ---- queries -------------------------------------------------------------------------------------

  public getOffsets(): Story42Offsets {
    return this.snapshot.offsets;
  }

  public getMotionSnapshot(): Story42RaftMotionSnapshot {
    return this.snapshot;
  }

  public activeStations(): Kitchen34StationPlacement[] {
    return story42CourseStationsAt(this.snapshot.offsets);
  }

  public colliders(): StaticBoxXZ[] {
    return story42CourseCollidersAt(this.snapshot.offsets);
  }

  public isWalkable(x: number, z: number): boolean {
    return isStory42PositionWalkable(x, z, this.snapshot.offsets);
  }

  public raftAt(x: number, z: number): Story42RaftId | null {
    return story42RaftAt(x, z, this.snapshot.offsets);
  }

  /** Open water between the facing raft rims (empty while docked). */
  public isInWaterGap(x: number, z: number): boolean {
    const north = story42RaftFloorRectAt('northRaft', this.snapshot.offsets.northRaft);
    const south = story42RaftFloorRectAt('southRaft', this.snapshot.offsets.southRaft);
    const minX = Math.max(north.minX, south.minX);
    const maxX = Math.min(north.maxX, south.maxX);
    return south.minZ - north.maxZ > 1e-6 && x >= minX && x <= maxX && z > north.maxZ && z < south.minZ;
  }

  /**
   * Chef movement: whole footprint on deck; with the DEV gap rule, footprint points may also hang
   * over (or the chef may step into) the open gap between the rafts, never past the outer rims.
   */
  public isMovementAllowed(x: number, z: number, radius = 0.16): boolean {
    if (this.isWalkable(x, z)) return true;
    if (!STORY42_GAP_STEP_IN_DEV) return false;
    const ok = (px: number, pz: number): boolean => this.raftAt(px, pz) !== null || this.isInWaterGap(px, pz);
    if (!ok(x, z)) return false;
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * Math.PI * 2;
      if (!ok(x + Math.cos(a) * radius, z + Math.sin(a) * radius)) return false;
    }
    return true;
  }

  public spawnPose(actorId: string): IslandPlanarPose {
    const pose = getStory42CourseSpawnPose(actorId, this.snapshot.offsets);
    return { x: pose.x, z: pose.z, yaw: pose.yaw };
  }

  /** Flight floor sample: deck → riding platform; water elsewhere. */
  public sampleFloor(
    x: number,
    z: number
  ):
    | { readonly walkable: true; readonly platform: { readonly platformId: string; readonly x: number; readonly z: number; readonly yaw: number } }
    | { readonly walkable: false; readonly hazardKind: 'water' } {
    const raftId = story42RaftAt(x, z, this.snapshot.offsets);
    if (!raftId) return { walkable: false, hazardKind: 'water' };
    const o = this.snapshot.offsets[raftId];
    return { walkable: true, platform: { platformId: story42PlatformId(raftId), x: o.x, z: o.z, yaw: 0 } };
  }

  /** Current pose of a raft platform id (for floor items riding it), or null for other ids. */
  public platformPose(platformId: string): { readonly platformId: string; readonly x: number; readonly z: number; readonly yaw: number } | null {
    const raftId = story42RaftIdFromPlatform(platformId);
    if (!raftId) return null;
    const o = this.snapshot.offsets[raftId];
    return { platformId, x: o.x, z: o.z, yaw: 0 };
  }

  // ---- per tick ------------------------------------------------------------------------------------

  /**
   * One simulation tick after the host's chef movement. `chefs`: every seated chef's pose.
   * Pause (dt <= 0): nothing advances; belt visuals still reflect the current state.
   */
  public step(dtSec: number, chefs: readonly Story42ChefPose[]): Story42RuntimeStep {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return {
        motion: this.snapshot,
        moved: false,
        stationUpserts: [],
        riderPoses: [],
        beltHops: [],
        disposed: [],
        beltVisuals: this.beltVisuals()
      };
    }
    const prev = this.snapshot;
    for (const [raftId, transport] of this.riders) {
      transport.clear();
      const o = prev.offsets[raftId];
      for (const chef of chefs) {
        if (story42RaftAt(chef.x, chef.z, prev.offsets, STORY42_RIDER_INSET_DEV) === raftId) {
          transport.setRider(chef.actorId, { x: chef.x, z: chef.z, yaw: chef.yaw }, { x: o.x, z: o.z, yaw: 0 });
        }
      }
    }
    this.seconds += dtSec;
    this.snapshot = getStory42RaftMotionSnapshot(this.seconds, this.config);
    const moved = RAFTS.some(
      (id) =>
        Math.abs(this.snapshot.offsets[id].x - prev.offsets[id].x) > 1e-7 ||
        Math.abs(this.snapshot.offsets[id].z - prev.offsets[id].z) > 1e-7
    );
    const riderPoses: IslandRiderPose[] = [];
    if (moved) {
      for (const [raftId, transport] of this.riders) {
        const o = this.snapshot.offsets[raftId];
        riderPoses.push(...transport.getWorldPoses({ x: o.x, z: o.z, yaw: 0 }));
      }
    }
    const { hops, disposed } = this.advanceBelts(dtSec);
    return {
      motion: this.snapshot,
      moved,
      stationUpserts: moved ? this.activeStations() : [],
      riderPoses,
      beltHops: hops,
      disposed,
      beltVisuals: this.beltVisuals()
    };
  }

  // ---- belts ---------------------------------------------------------------------------------------

  private dwellSeconds(raftId: Story42RaftId): number {
    const speed = STORY42_COUNTER_BELTS_DEV[raftId].speedUnitsPerSecondDev;
    return speed > 0 ? STORY42_GRID_STEP_DEV / speed : Infinity;
  }

  private advanceBelts(dtSec: number): {
    hops: { entityId: string; fromStationId: string; toStationId: string }[];
    disposed: { entityId: string; kind: 'ingredient_consumed' | 'vessel_emptied' }[];
  } {
    const hops: { entityId: string; fromStationId: string; toStationId: string }[] = [];
    const disposed: { entityId: string; kind: 'ingredient_consumed' | 'vessel_emptied' }[] = [];
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const occupied = new Map(runtime.stations.map((s) => [s.stationId, s.occupiedEntityId]));
    const vesselIds = new Set(runtime.containers.map((c) => c.containerId));
    for (const raftId of RAFTS) {
      const tiles = STORY42_COUNTER_BELTS_DEV[raftId].tiles;
      const dwell = this.dwellSeconds(raftId);
      // Walk from the end backwards so a freed tile can receive the item behind it next tick.
      for (let i = tiles.length - 1; i >= 0; i -= 1) {
        const tileId = tiles[i].stationId;
        const entityId = occupied.get(tileId) ?? null;
        const timer = this.tileTimers.get(tileId);
        if (!entityId) {
          this.tileTimers.delete(tileId);
          continue;
        }
        if (!timer || timer.entityId !== entityId) {
          // Newly placed (by a chef or a hop): start its dwell on this tile.
          this.tileTimers.set(tileId, { entityId, seconds: 0 });
          continue;
        }
        timer.seconds += dtSec;
        if (timer.seconds < dwell) continue;
        const isLast = i === tiles.length - 1;
        if (isLast) {
          if (vesselIds.has(entityId)) {
            // Vessel at the bin mouth: contents go to the trash once, the vessel stays on the tile.
            const vessel = runtime.containers.find((c) => c.containerId === entityId);
            const hasContents = !!vessel && (vessel.rawItems.length > 0 || vessel.completedFood !== null || vessel.ruined);
            if (hasContents && this.trashFromStation(tileId, true)) {
              disposed.push({ entityId, kind: 'vessel_emptied' });
            }
            continue;
          }
          if (this.trashFromStation(tileId, false)) {
            this.tileTimers.delete(tileId);
            occupied.set(tileId, null);
            disposed.push({ entityId, kind: 'ingredient_consumed' });
          }
          continue;
        }
        const nextId = tiles[i + 1].stationId;
        if ((occupied.get(nextId) ?? null) !== null) continue; // blocked: wait on this tile
        if (this.moveStationEntity(tileId, nextId)) {
          occupied.set(tileId, null);
          occupied.set(nextId, entityId);
          this.tileTimers.delete(tileId);
          this.tileTimers.set(nextId, { entityId, seconds: 0 });
          hops.push({ entityId, fromStationId: tileId, toStationId: nextId });
        }
      }
    }
    return { hops, disposed };
  }

  private moveStationEntity(fromStationId: string, toStationId: string): boolean {
    try {
      this.simulation.pickupEntity(STORY42_SYSTEM_ACTOR_ID, fromStationId);
    } catch {
      return false;
    }
    try {
      this.simulation.placeHeldOnStation(STORY42_SYSTEM_ACTOR_ID, toStationId);
      return true;
    } catch {
      this.simulation.placeHeldOnStation(STORY42_SYSTEM_ACTOR_ID, fromStationId);
      return false;
    }
  }

  /** Empties the tile's entity into the trash; a vessel is put back on the same tile emptied. */
  private trashFromStation(stationId: string, keepVessel: boolean): boolean {
    try {
      this.simulation.pickupEntity(STORY42_SYSTEM_ACTOR_ID, stationId);
    } catch {
      return false;
    }
    this.simulation.trashHeldContents(STORY42_SYSTEM_ACTOR_ID);
    if (keepVessel) this.simulation.placeHeldOnStation(STORY42_SYSTEM_ACTOR_ID, stationId);
    return true;
  }

  private beltVisuals(): Story42BeltItemVisual[] {
    const belts = story42CourseBeltsAt(this.snapshot.offsets);
    const out: Story42BeltItemVisual[] = [];
    for (const raftId of RAFTS) {
      const tiles = belts[raftId].tiles;
      const dwell = this.dwellSeconds(raftId);
      tiles.forEach((tile, i) => {
        const timer = this.tileTimers.get(tile.stationId);
        if (!timer) return;
        const k = Number.isFinite(dwell) && dwell > 0 ? Math.min(1, timer.seconds / dwell) : 0;
        const next = tiles[i + 1];
        // Items glide halfway towards the next tile (or the trash end) while they dwell.
        const tx = next ? next.worldX : tile.worldX + tile.directionX * STORY42_GRID_STEP_DEV;
        const tz = next ? next.worldZ : tile.worldZ + tile.directionZ * STORY42_GRID_STEP_DEV;
        out.push({
          entityId: timer.entityId,
          stationId: tile.stationId,
          position: [tile.worldX + (tx - tile.worldX) * k * 0.5, tile.worldY, tile.worldZ + (tz - tile.worldZ) * k * 0.5]
        });
      });
    }
    return out;
  }
}
