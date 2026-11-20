/**
 * Surf 'n' Turf 3-4 runtime: drives the four wave layouts on top of the existing engine pieces.
 *
 * Composes, does not replace:
 * - `KitchenSimulation` (the shared engine): every station/entity move goes through its public
 *   entity APIs (`addStation`, `addActor`, `pickupEntity`, `placeHeldOnStation`,
 *   `trashHeldContents`, `getRuntimeEntitiesSnapshot`). A hidden system actor performs the moves.
 * - `ConveyorLaneState` (the shared belt lane) for the two phase-2 belts, with hidden slot
 *   stations carrying the entities exactly like the Kevin shuttle belts.
 * - `SurfStory34WaveKitchen` (layouts, colliders, wave timeline, wind boards, free-spot search).
 *
 * The host (central controller) owns rendering, input and chef movement; it calls `step` once per
 * simulation tick and applies the returned station upserts/removals, chef overrides and belt slot
 * work points. Pure in the sense of no timers/RAF/renderer: time only advances through `step`.
 *
 * Wave policy (DEV, unmeasured): at each wave apex the new layout takes effect; items on stations
 * that leave the stage (incl. belt slots) are washed onto the nearest free on-stage worktop
 * (kept on their station when none is free); carried items are never touched; chefs and floor
 * items covered by the new layout are moved to the nearest free spot. Belt contents reaching the
 * end are disposed through the trash: ingredients are consumed, vessels are emptied and left on the
 * bin (never destroyed).
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { KitchenSimulation } from '../kitchen/kitchen-simulation';
import type { StaticBoxXZ } from '../movement/MovementController';
import { ConveyorLaneState } from './ConveyorLaneState';
import {
  SURF34_ALL_STATIONS_HOME,
  SURF34_BELTS_DEV,
  SURF34_STATION_IDS,
  getSurf34WaveSnapshot,
  isSurf34PositionWalkable,
  surf34BeltLength,
  surf34BeltPointAt,
  surf34CollidersForPhase,
  surf34MovementBoundsForPhase,
  surf34OffstageStationIds,
  surf34ResolveFreeSpot,
  surf34StationsForPhase,
  type Surf34BeltSpec,
  type Surf34PhaseIndex,
  type Surf34WaveSnapshot
} from './SurfStory34WaveKitchen';

/** Hidden actor that performs belt/wave entity moves through the engine's normal APIs. */
export const SURF34_SYSTEM_ACTOR_ID = 'surf34_wave_system';
const BELT_SLOT_COUNT = 4;
const BELT_SPACING_DEV = 0.45;
const BELT_SURFACE_Y = 0.83;
const TRASH_STATION_ID = 's34s_trash';
/** Plain worktops that may receive washed-up items (never serving/return/cups hooks). */
const WASH_TARGET_EXCLUDE = new Set(['s34s_serving', 's34s_return']);

type BeltId = Surf34BeltSpec['beltId'];

export interface Surf34BeltRuntime {
  readonly spec: Surf34BeltSpec;
  readonly intakeStationId: string;
  readonly slotStationIds: readonly string[];
  readonly lane: ConveyorLaneState;
}

export interface Surf34ChefPose {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
}

export interface Surf34FloorItemPose {
  readonly entityId: string;
  readonly x: number;
  readonly z: number;
}

export interface Surf34RuntimeStep {
  readonly snapshot: Surf34WaveSnapshot;
  readonly phaseChanged: boolean;
  /** Stations to (re)place in the host's interactive map / work coordinates this tick. */
  readonly stationUpserts: readonly Kitchen34StationPlacement[];
  /** Stations to remove from the host's interactive map (offstage now). */
  readonly stationRemovals: readonly string[];
  /** Work points for hidden belt slot stations (where the belt's items are drawn). */
  readonly slotWorkPoints: Readonly<Record<string, Vec3Tuple>>;
  /** Chef poses the host must apply (covered by a relocated/moving station). */
  readonly chefOverrides: readonly Surf34ChefPose[];
  /** Floor (WORLD) items covered by the new layout and where they should move. */
  readonly floorItemMoves: readonly Surf34FloorItemPose[];
  /** Entities moved between stations by the wave (from → to). */
  readonly washedUp: readonly { readonly entityId: string; readonly fromStationId: string; readonly toStationId: string }[];
  /** Entities that reached a belt end this tick and went through the trash. */
  readonly disposed: readonly { readonly entityId: string; readonly kind: 'ingredient_consumed' | 'vessel_emptied' }[];
}

export interface Surf34InteractResult {
  readonly ok: boolean;
  readonly action: 'conveyor_enqueue' | 'conveyor_rejected' | 'none';
  readonly message: string;
}

export class SurfStory34Runtime {
  private seconds = 0;
  private phase: Surf34PhaseIndex = 0;
  private lastWindKey = '';
  private readonly belts: Readonly<Record<BeltId, Surf34BeltRuntime>>;
  private readonly slotOwner = new Map<string, { readonly beltId: BeltId; readonly slotStationId: string }>();

  public constructor(private readonly simulation: KitchenSimulation) {
    const make = (spec: Surf34BeltSpec): Surf34BeltRuntime => ({
      spec,
      intakeStationId: `s34s_${spec.beltId}_in`,
      slotStationIds: Array.from({ length: BELT_SLOT_COUNT }, (_, i) => `s34s_${spec.beltId}#${i}`),
      lane: new ConveyorLaneState({
        length: surf34BeltLength(spec),
        speed: spec.speedDev,
        spacing: Math.min(BELT_SPACING_DEV, surf34BeltLength(spec))
      })
    });
    const [left, right] = SURF34_BELTS_DEV;
    this.belts = { belt_left: make(left), belt_right: make(right) };
  }

  // ---- course start ------------------------------------------------------------------------------

  /**
   * Stations the host registers with the simulation in its normal course-start loop (all layout
   * stations at home pose, incl. ones offstage in phase 0, plus the two belt intakes). The host's
   * loop already does `addStation` + `spawnContainer(initialContainer)` + crate defaults.
   */
  public getRegistrationStations(): readonly Kitchen34StationPlacement[] {
    return [...SURF34_ALL_STATIONS_HOME, ...Object.values(this.belts).map((b) => this.intakePlacement(b))];
  }

  /** Engine-side extras: hidden belt slot stations and the wave system actor. Call once per course start. */
  public registerEngineExtras(): void {
    this.simulation.addActor(SURF34_SYSTEM_ACTOR_ID);
    for (const belt of Object.values(this.belts)) {
      for (const slotId of belt.slotStationIds) this.simulation.addStation(slotId, 'counter');
    }
  }

  /** Initial host sync (phase 0): stations to place and ids to keep out of the interactive map. */
  public getInitialSync(): { readonly upserts: readonly Kitchen34StationPlacement[]; readonly removals: readonly string[] } {
    return { upserts: this.activeStations(), removals: this.inactiveIds() };
  }

  /** Retry / course switch: clock, lanes and slot bookkeeping back to the start. */
  public reset(): void {
    this.seconds = 0;
    this.phase = 0;
    this.lastWindKey = '';
    for (const belt of Object.values(this.belts)) belt.lane.clear();
    this.slotOwner.clear();
  }

  // ---- queries for the host ----------------------------------------------------------------------

  /** Course gameplay seconds driving the wave timeline (same clock the scene timeline uses). */
  public get elapsedSeconds(): number {
    return this.seconds;
  }

  public getSnapshot(): Surf34WaveSnapshot {
    return getSurf34WaveSnapshot(this.seconds);
  }

  /** Interactive candidates now (`findNearestStation`), incl. the belt intakes during phase 1. */
  public activeStations(): Kitchen34StationPlacement[] {
    const snap = this.getSnapshot();
    const stations = surf34StationsForPhase(snap.phase, snap.phaseSeconds);
    if (snap.phase === 1) stations.push(...Object.values(this.belts).map((b) => this.intakePlacement(b)));
    return stations;
  }

  /** Movement colliders now (`getCourseObstacles`). */
  public colliders(): StaticBoxXZ[] {
    const snap = this.getSnapshot();
    return surf34CollidersForPhase(snap.phase, snap.phaseSeconds);
  }

  public isWalkable(x: number, z: number): boolean {
    return isSurf34PositionWalkable(x, z);
  }

  public movementBounds(): ReturnType<typeof surf34MovementBoundsForPhase> {
    return surf34MovementBoundsForPhase(this.getSnapshot().phase);
  }

  // ---- interaction --------------------------------------------------------------------------------

  /**
   * Belt intake interaction. Returns null when `stationId` is not a Surf 3-4 belt intake (host falls
   * through to its normal interaction). Places the held item/vessel on the belt via the engine.
   */
  public interactBeltIntake(actorId: string, stationId: string): Surf34InteractResult | null {
    const belt = Object.values(this.belts).find((b) => b.intakeStationId === stationId);
    if (!belt) return null;
    if (this.getSnapshot().phase !== 1) {
      return { ok: false, action: 'none', message: '지금은 벨트가 없습니다.' };
    }
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const held =
      runtime.ingredients.find((i) => i.ownerType === 'ACTOR_HAND' && i.ownerId === actorId)?.entityId ??
      runtime.containers.find((c) => c.ownerType === 'ACTOR_HAND' && c.ownerId === actorId)?.containerId ??
      null;
    if (!held) return { ok: false, action: 'none', message: '벨트에 올릴 물건을 들고 Space를 누르세요.' };
    const occupied = new Map(runtime.stations.map((s) => [s.stationId, s.occupiedEntityId]));
    const freeSlot = belt.slotStationIds.find((id) => (occupied.get(id) ?? null) === null);
    if (!freeSlot) return { ok: false, action: 'conveyor_rejected', message: '벨트가 가득 찼습니다.' };
    if (!belt.lane.enqueue(held)) {
      return { ok: false, action: 'conveyor_rejected', message: '벨트 입구 간격 확보 대기 중입니다.' };
    }
    try {
      this.simulation.placeHeldOnStation(actorId, freeSlot);
    } catch (err) {
      belt.lane.remove(held);
      return { ok: false, action: 'conveyor_rejected', message: `벨트 올리기 불가: ${err instanceof Error ? err.message : String(err)}` };
    }
    this.slotOwner.set(held, { beltId: belt.spec.beltId, slotStationId: freeSlot });
    return { ok: true, action: 'conveyor_enqueue', message: '벨트에 올렸습니다 (폐기구로 이동).' };
  }

  // ---- per tick ------------------------------------------------------------------------------------

  /**
   * One simulation tick. `chefs`: every seated chef's pose after the host's movement. `floorItems`:
   * optional WORLD item positions. Pause (dt <= 0): nothing advances, only the current poses return.
   */
  public step(dtSec: number, chefs: readonly Surf34ChefPose[], floorItems: readonly Surf34FloorItemPose[] = []): Surf34RuntimeStep {
    const empty = {
      stationUpserts: [] as Kitchen34StationPlacement[],
      stationRemovals: [] as string[],
      chefOverrides: [] as Surf34ChefPose[],
      floorItemMoves: [] as Surf34FloorItemPose[],
      washedUp: [] as { entityId: string; fromStationId: string; toStationId: string }[],
      disposed: [] as { entityId: string; kind: 'ingredient_consumed' | 'vessel_emptied' }[]
    };
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return { snapshot: this.getSnapshot(), phaseChanged: false, slotWorkPoints: this.slotWorkPoints(), ...empty };
    }
    this.seconds += dtSec;
    const snap = this.getSnapshot();
    const phaseChanged = snap.phase !== this.phase;
    const out = { ...empty };

    if (phaseChanged) {
      const previous = this.phase;
      this.phase = snap.phase;
      out.stationUpserts = this.activeStations();
      out.stationRemovals = this.inactiveIds();
      out.washedUp = this.washUpOffstageItems(previous, snap.phase);
      const colliders = this.colliders();
      out.chefOverrides = this.displaceChefs(chefs, colliders);
      out.floorItemMoves = floorItems
        .map((item) => ({ item, spot: surf34ResolveFreeSpot(item.x, item.z, colliders, 0.12) }))
        .filter(({ item, spot }) => spot.x !== item.x || spot.z !== item.z)
        .map(({ item, spot }) => ({ entityId: item.entityId, x: spot.x, z: spot.z }));
    } else if (snap.phase === 2) {
      // Wind boards slide: re-place them and push chefs they run into.
      const key = snap.phaseSeconds.toFixed(3);
      if (key !== this.lastWindKey) {
        this.lastWindKey = key;
        out.stationUpserts = surf34StationsForPhase(2, snap.phaseSeconds).filter((st) =>
          st.stationId === 's34s_board_1' || st.stationId === 's34s_board_2'
        );
        out.chefOverrides = this.displaceChefs(chefs, this.colliders());
      }
    }

    if (snap.phase === 1) {
      for (const belt of Object.values(this.belts)) belt.lane.update(dtSec);
      out.disposed = this.disposeBeltExits();
    }
    return { snapshot: snap, phaseChanged, slotWorkPoints: this.slotWorkPoints(), ...out };
  }

  // ---- internals ------------------------------------------------------------------------------------

  private intakePlacement(belt: Surf34BeltRuntime): Kitchen34StationPlacement {
    const [x, z] = belt.spec.path[0];
    return {
      stationId: belt.intakeStationId,
      labelKo: belt.spec.beltId === 'belt_left' ? '왼쪽 벨트 입구 (폐기구행)' : '오른쪽 벨트 입구 (폐기구행)',
      simKind: 'counter',
      equipmentKey: 'counter',
      position: [x, 0, z],
      workPoint: [x, BELT_SURFACE_Y, z],
      rotationY: 0
    };
  }

  private inactiveIds(): string[] {
    const phase = this.getSnapshot().phase;
    const ids = [...surf34OffstageStationIds(phase)];
    if (phase !== 1) ids.push(...Object.values(this.belts).map((b) => b.intakeStationId));
    return ids;
  }

  private slotWorkPoints(): Record<string, Vec3Tuple> {
    const points: Record<string, Vec3Tuple> = {};
    for (const belt of Object.values(this.belts)) {
      for (const entry of belt.lane.getEntries()) {
        const owner = this.slotOwner.get(entry.entityId);
        if (!owner) continue;
        const [x, z] = surf34BeltPointAt(belt.spec, entry.progress);
        points[owner.slotStationId] = [x, BELT_SURFACE_Y, z];
      }
    }
    return points;
  }

  private occupancy(): Map<string, string | null> {
    return new Map(this.simulation.getRuntimeEntitiesSnapshot().stations.map((s) => [s.stationId, s.occupiedEntityId]));
  }

  /** Free plain worktops on stage, nearest to (x, z) first. */
  private freeWorktopsNear(x: number, z: number, occupied: Map<string, string | null>, phase: Surf34PhaseIndex): string[] {
    return surf34StationsForPhase(phase)
      .filter((st) => st.simKind === 'counter' && !WASH_TARGET_EXCLUDE.has(st.stationId))
      .filter((st) => (occupied.get(st.stationId) ?? null) === null)
      .sort((a, b) => Math.hypot(a.position[0] - x, a.position[2] - z) - Math.hypot(b.position[0] - x, b.position[2] - z))
      .map((st) => st.stationId);
  }

  /** Moves one station's entity to another station with the system actor (engine APIs only). */
  private moveStationEntity(fromStationId: string, toStationId: string): string | null {
    try {
      const entityId = this.simulation.pickupEntity(SURF34_SYSTEM_ACTOR_ID, fromStationId);
      try {
        this.simulation.placeHeldOnStation(SURF34_SYSTEM_ACTOR_ID, toStationId);
        return entityId;
      } catch {
        this.simulation.placeHeldOnStation(SURF34_SYSTEM_ACTOR_ID, fromStationId);
        return null;
      }
    } catch {
      return null;
    }
  }

  /** Wave apex: items on stations (and belt slots) leaving the stage wash onto free worktops. */
  private washUpOffstageItems(previous: Surf34PhaseIndex, next: Surf34PhaseIndex): { entityId: string; fromStationId: string; toStationId: string }[] {
    const moved: { entityId: string; fromStationId: string; toStationId: string }[] = [];
    const occupied = this.occupancy();
    const leaving = new Set(surf34OffstageStationIds(next));
    const previousPose = new Map(surf34StationsForPhase(previous).map((st) => [st.stationId, st]));
    const sources: { stationId: string; x: number; z: number }[] = [];
    for (const id of SURF34_STATION_IDS) {
      if (!leaving.has(id) || (occupied.get(id) ?? null) === null) continue;
      const pose = previousPose.get(id);
      sources.push({ stationId: id, x: pose?.position[0] ?? 0, z: pose?.position[2] ?? 0 });
    }
    if (previous === 1 && next !== 1) {
      for (const belt of Object.values(this.belts)) {
        for (const entry of belt.lane.getEntries()) {
          const owner = this.slotOwner.get(entry.entityId);
          if (!owner) continue;
          const [x, z] = surf34BeltPointAt(belt.spec, entry.progress);
          sources.push({ stationId: owner.slotStationId, x, z });
        }
      }
    }
    for (const src of sources) {
      const target = this.freeWorktopsNear(src.x, src.z, occupied, next)[0];
      if (!target) continue; // stays on its (offstage) station, recovered when the station returns
      const entityId = this.moveStationEntity(src.stationId, target);
      if (!entityId) continue;
      occupied.set(src.stationId, null);
      occupied.set(target, entityId);
      moved.push({ entityId, fromStationId: src.stationId, toStationId: target });
      const owner = this.slotOwner.get(entityId);
      if (owner) {
        this.belts[owner.beltId].lane.remove(entityId);
        this.slotOwner.delete(entityId);
      }
    }
    return moved;
  }

  /** Belt ends: ingredients are consumed; vessels are emptied and left on the bin (or held at the exit). */
  private disposeBeltExits(): { entityId: string; kind: 'ingredient_consumed' | 'vessel_emptied' }[] {
    const disposed: { entityId: string; kind: 'ingredient_consumed' | 'vessel_emptied' }[] = [];
    for (const belt of Object.values(this.belts)) {
      const entityId = belt.lane.peekExit();
      if (!entityId) continue;
      const owner = this.slotOwner.get(entityId);
      if (!owner) {
        belt.lane.takeExit();
        continue;
      }
      const runtime = this.simulation.getRuntimeEntitiesSnapshot();
      const isVessel = runtime.containers.some((c) => c.containerId === entityId);
      const binFree = (runtime.stations.find((s) => s.stationId === TRASH_STATION_ID)?.occupiedEntityId ?? null) === null;
      if (isVessel && !binFree) continue; // wait at the exit until the bin is cleared
      try {
        this.simulation.pickupEntity(SURF34_SYSTEM_ACTOR_ID, owner.slotStationId);
      } catch {
        continue;
      }
      belt.lane.takeExit();
      this.slotOwner.delete(entityId);
      this.simulation.trashHeldContents(SURF34_SYSTEM_ACTOR_ID);
      if (isVessel) {
        this.simulation.placeHeldOnStation(SURF34_SYSTEM_ACTOR_ID, TRASH_STATION_ID);
        disposed.push({ entityId, kind: 'vessel_emptied' });
      } else {
        disposed.push({ entityId, kind: 'ingredient_consumed' });
      }
    }
    return disposed;
  }

  private displaceChefs(chefs: readonly Surf34ChefPose[], colliders: readonly StaticBoxXZ[]): Surf34ChefPose[] {
    const out: Surf34ChefPose[] = [];
    for (const chef of [...chefs].sort((a, b) => a.actorId.localeCompare(b.actorId))) {
      const spot = surf34ResolveFreeSpot(chef.x, chef.z, colliders);
      if (spot.x !== chef.x || spot.z !== chef.z) out.push({ actorId: chef.actorId, x: spot.x, z: spot.z });
    }
    return out;
  }
}
