/**
 * Story 5-1 canal raft runtime (pure; no THREE, no timers/RAF). Owner: integration (Claude Opus).
 *
 * One raft translates along world X across the canal between the left and right dock offsets of
 * Gemini's `Story51KitchenLayout` (raft-local decks/spine + `STORY51_RAFT_TRAVEL_BOUNDS_X_DEV`). A chef
 * engaged at the raft joystick steers it; everyone standing on a deck rides along through the
 * shared `IslandRiderTransport` (same carry rule as Story 4-2 / 3-5 rafts). Station placements come
 * from the course module (OpenCode) in raft-local form, so this file does not depend on it.
 *
 * Source check (2P recording https://www.youtube.com/watch?v=FdyGVlYQI4o, timer = in-game clock):
 * see `STORY51_RAFT_OBSERVATIONS`. Observed: X-only travel, start docked right (04:00), the
 * steering chef standing at the arrow-icon spine tile during crossings, intermediate holds (the raft
 * stops mid-canal), full crossings of ~1.2–1.6 s. NOT observed (DEV here): how the joystick is
 * grabbed/released (interact toggle vs proximity), acceleration/inertia, dock snap, whether the raft
 * can move with nobody at the joystick, water step-in/fall rules.
 */
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import { IslandRiderTransport, type IslandPlanarPose, type IslandRiderPose } from './IslandRiderTransport';
import {
  STORY51_RAFT_CONTROL_POLICY_DEV,
  STORY51_RAFT_ID,
  STORY51_RAFT_JOYSTICK_STATION_ID,
  STORY51_RAFT_TRAVEL_BOUNDS_X_DEV,
  isStory51PointInCanalHazard,
  isStory51PointOnFixedBank,
  isStory51PointOnRaftDeck,
  story51ClampRaftOffsetX,
  story51RaftFloorRectsAt,
  story51RaftSpineRectAt
} from './Story51KitchenLayout';

/** What the 2P recording shows (checked frames; positions measured on a 640×360 render). */
export const STORY51_RAFT_OBSERVATIONS = {
  source: 'https://www.youtube.com/watch?v=FdyGVlYQI4o (2P), in-game timer values',
  axis: 'observed: raft moves only along X (west/east) across the canal; Z never changes',
  start: 'observed: docked against the east (right) bank at 04:00 and again at 00:00',
  steering:
    'observed: during crossings at 3:53–3:49, 3:23–3:22 and 3:15–3:14 the moving chef stands on a deck beside the arrow-icon spine tile (joystick) facing it',
  holds:
    'observed: the raft can stop between docks (≈ 3–4 s mid-canal at 3:52–3:49; ≈ 3 s just off the east dock at 1:51–1:48), so control is continuous, not dock-to-dock',
  crossing:
    'measured: full dock-to-dock crossings take ≈ 1.2–1.6 s (5 fps sampling); speed in world units depends on the DEV 0.7 m/cell scale',
  dockTime: 'measured: docked left ≈ 126 s, docked right ≈ 81 s, between ≈ 36 s over the whole round',
  lights: 'observed: raft corner lights are green while it is being steered and dark when idle',
  unverified: [
    'joystick grab/release input (interact toggle vs hold vs proximity)',
    'acceleration, inertia, dock snap/bump',
    'whether the raft ever moves with nobody at the joystick',
    'whether chefs can step or fall into the canal',
    'whether items can be placed on the joystick tile'
  ]
} as const;

/** DEV policy values (unmeasured unless noted in `STORY51_RAFT_OBSERVATIONS`). */
export const STORY51_RAFT_RUNTIME_DEV = {
  /** Layout DEV speed (2.1 u/s) ≈ 2.8 u travel in ~1.3 s, consistent with the measured 1.2–1.6 s. */
  speedUnitsPerSec: STORY51_RAFT_CONTROL_POLICY_DEV.horizontalSpeedUnitsPerSecDev,
  /** Chef centre within this distance of a joystick work point may engage / stays engaged. */
  controlReach: 0.6,
  /** A chef rides when its centre is at least this far inside a deck. */
  riderInset: 0.05,
  footprintRadius: 0.16,
  /** Chefs never step into the canal (unobserved rule; Story 4-2 allows it, this course does not). */
  allowCanalStepIn: false,
  /** Offset within this distance of a dock counts as docked. */
  dockTolerance: 0.02
} as const;

export const STORY51_RAFT_PLATFORM_ID = `story51_${STORY51_RAFT_ID}`;

export type Story51RaftDockState = 'docked_left' | 'docked_right' | 'between';

export interface Story51RaftSnapshot {
  readonly offsetX: number;
  readonly dockState: Story51RaftDockState;
  readonly engagedActorId: string | null;
  /** Last steering axis (−1 west … +1 east) from the engaged chef; 0 = hold position. */
  readonly steerAxis: number;
  /** True on the last tick the raft actually moved. */
  readonly moving: boolean;
  /** Mirrors the observed green corner lights (steering engaged). */
  readonly controlActive: boolean;
}

export interface Story51ChefPose {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface Story51RaftStep {
  readonly snapshot: Story51RaftSnapshot;
  readonly moved: boolean;
  /** Raft-mounted stations at the new offset (host: interactive map + work points). Empty when unmoved. */
  readonly stationUpserts: readonly Kitchen34StationPlacement[];
  /** Chefs carried this tick (host: chef poses + rider-pose channel). */
  readonly riderPoses: readonly IslandRiderPose[];
  /** Set when the engaged chef walked out of reach or left the roster this tick. */
  readonly releasedActorId: string | null;
}

export interface Story51RaftRuntimeOptions {
  /**
   * Raft-mounted stations at raft offset 0 (raft-local X, world Z), from the course module.
   * The runtime only translates them by the current offset.
   */
  readonly raftStationsLocal: readonly Kitchen34StationPlacement[];
  /** Joystick work points in raft-local X/Z (defaults to the layout's west/east deck spots). */
  readonly joystickLocalWorkPointsXZ?: readonly (readonly [number, number])[];
  readonly speedUnitsPerSec?: number;
  readonly initialOffsetX?: number;
}

const EPS = 1e-6;
const RIM_SAMPLES = 12;

function clampAxis(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-1, Math.min(1, v));
}

function insideRect(
  x: number,
  z: number,
  r: { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number },
  inset = 0
): boolean {
  return x >= r.minX + inset - EPS && x <= r.maxX - inset + EPS && z >= r.minZ + inset - EPS && z <= r.maxZ - inset + EPS;
}

/** Layout joystick row 4 work points (west/east deck sides), raft-local. */
const DEFAULT_JOYSTICK_LOCAL_WORK_POINTS: readonly (readonly [number, number])[] = [
  [-0.875, -2.45 + 4 * 0.7],
  [0.875, -2.45 + 4 * 0.7]
];

export class Story51RaftRuntime {
  private offsetX: number;
  private readonly initialOffsetX: number;
  private readonly speed: number;
  private readonly stationsLocal: readonly Kitchen34StationPlacement[];
  private readonly joystickPoints: readonly (readonly [number, number])[];
  private readonly riders = new IslandRiderTransport();
  private engagedActorId: string | null = null;
  private steerAxis = 0;
  private moving = false;
  private seconds = 0;

  public constructor(options: Story51RaftRuntimeOptions) {
    this.initialOffsetX = story51ClampRaftOffsetX(
      options.initialOffsetX ?? STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX
    );
    this.offsetX = this.initialOffsetX;
    const speed = options.speedUnitsPerSec ?? STORY51_RAFT_RUNTIME_DEV.speedUnitsPerSec;
    this.speed = Number.isFinite(speed) && speed > 0 ? speed : STORY51_RAFT_RUNTIME_DEV.speedUnitsPerSec;
    this.stationsLocal = options.raftStationsLocal;
    this.joystickPoints = options.joystickLocalWorkPointsXZ ?? DEFAULT_JOYSTICK_LOCAL_WORK_POINTS;
  }

  // ---- lifecycle ------------------------------------------------------------------------------

  /** Retry / course switch: back to the start dock, control released, riders cleared. */
  public reset(): void {
    this.offsetX = this.initialOffsetX;
    this.engagedActorId = null;
    this.steerAxis = 0;
    this.moving = false;
    this.seconds = 0;
    this.riders.clear();
  }

  public get elapsedSeconds(): number {
    return this.seconds;
  }

  // ---- queries --------------------------------------------------------------------------------

  public getOffsetX(): number {
    return this.offsetX;
  }

  public getSnapshot(): Story51RaftSnapshot {
    return {
      offsetX: this.offsetX,
      dockState: this.dockState(),
      engagedActorId: this.engagedActorId,
      steerAxis: this.steerAxis,
      moving: this.moving,
      controlActive: this.engagedActorId !== null
    };
  }

  public dockState(): Story51RaftDockState {
    const tol = STORY51_RAFT_RUNTIME_DEV.dockTolerance;
    if (Math.abs(this.offsetX - STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.minOffsetX) <= tol) return 'docked_left';
    if (Math.abs(this.offsetX - STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.maxOffsetX) <= tol) return 'docked_right';
    return 'between';
  }

  /** Raft-mounted stations in world space at the current offset. */
  public activeStations(): Kitchen34StationPlacement[] {
    const dx = this.offsetX;
    return this.stationsLocal.map((s) => ({
      ...s,
      position: [s.position[0] + dx, s.position[1], s.position[2]],
      workPoint: [s.workPoint[0] + dx, s.workPoint[1], s.workPoint[2]],
      ...(s.approachXZ ? { approachXZ: [s.approachXZ[0] + dx, s.approachXZ[1]] as const } : {})
    }));
  }

  /** Raft-local stations for the scene adapter's raft group (no offset applied). */
  public localStations(): readonly Kitchen34StationPlacement[] {
    return this.stationsLocal;
  }

  /** Spine counter row as one blocker at the current offset (decks/banks are handled by the floor test). */
  public colliders(): StaticBoxXZ[] {
    const s = story51RaftSpineRectAt(this.offsetX);
    return [{ id: 's51_raft_spine_blocker', minX: s.minX, maxX: s.maxX, minZ: s.minZ, maxZ: s.maxZ }];
  }

  public isOnDeck(x: number, z: number, inset = 0): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    if (inset <= 0) return isStory51PointOnRaftDeck(x, z, this.offsetX);
    const { westDeck, eastDeck } = story51RaftFloorRectsAt(this.offsetX);
    return insideRect(x, z, westDeck, inset) || insideRect(x, z, eastDeck, inset);
  }

  private isPointOnFloor(x: number, z: number): boolean {
    return isStory51PointOnFixedBank(x, z) || isStory51PointOnRaftDeck(x, z, this.offsetX);
  }

  /** Chef centre is on a bank or deck (no footprint test). */
  public isPointWalkable(x: number, z: number): boolean {
    return Number.isFinite(x) && Number.isFinite(z) && this.isPointOnFloor(x, z);
  }

  private hasDockContact(offsetX: number): boolean {
    return (
      offsetX === STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.minOffsetX ||
      offsetX === STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.maxOffsetX
    );
  }

  /**
   * Whole chef footprint on bank/deck floor. A docked deck edge meets the bank edge, so chefs
   * cross only while docked; open water blocks (no canal step-in, DEV).
   */
  public isMovementAllowed(x: number, z: number, radius: number = STORY51_RAFT_RUNTIME_DEV.footprintRadius): boolean {
    return this.isMovementAllowedAt(x, z, radius, this.offsetX);
  }

  private isMovementAllowedAt(x: number, z: number, radius: number, offsetX: number): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const { westDeck, eastDeck } = story51RaftFloorRectsAt(offsetX);
    const onDeck = (px: number, pz: number): boolean =>
      insideRect(px, pz, westDeck) || insideRect(px, pz, eastDeck);
    const centerOnDeck = onDeck(x, z);
    if (!centerOnDeck && !isStory51PointOnFixedBank(x, z)) return false;
    const docked = this.hasDockContact(offsetX);
    const r = Math.max(0, radius - EPS);
    for (let k = 0; k < RIM_SAMPLES && r > 0; k += 1) {
      const a = (k / RIM_SAMPLES) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      const deckSupports = (docked || centerOnDeck) && onDeck(px, pz);
      const bankSupports = (docked || !centerOnDeck) && isStory51PointOnFixedBank(px, pz);
      if (deckSupports || bankSupports) continue;
      if (STORY51_RAFT_RUNTIME_DEV.allowCanalStepIn && isStory51PointInCanalHazard(px, pz, offsetX)) continue;
      return false;
    }
    return true;
  }

  public isInCanal(x: number, z: number): boolean {
    return isStory51PointInCanalHazard(x, z, this.offsetX);
  }

  /** Flight floor sample: deck → riding platform; banks → fixed floor; canal → water. */
  public sampleFloor(
    x: number,
    z: number
  ):
    | { readonly walkable: true; readonly platform: { readonly platformId: string; readonly x: number; readonly z: number; readonly yaw: number } | null }
    | { readonly walkable: false; readonly hazardKind: 'water' } {
    if (this.isOnDeck(x, z)) {
      return { walkable: true, platform: { platformId: STORY51_RAFT_PLATFORM_ID, x: this.offsetX, z: 0, yaw: 0 } };
    }
    if (isStory51PointOnFixedBank(x, z)) return { walkable: true, platform: null };
    return { walkable: false, hazardKind: 'water' };
  }

  public platformPose(platformId: string): { readonly platformId: string; readonly x: number; readonly z: number; readonly yaw: number } | null {
    return platformId === STORY51_RAFT_PLATFORM_ID ? { platformId, x: this.offsetX, z: 0, yaw: 0 } : null;
  }

  // ---- joystick -------------------------------------------------------------------------------

  public get joystickStationId(): string {
    return STORY51_RAFT_JOYSTICK_STATION_ID;
  }

  /** World joystick work points at the current offset. */
  public joystickWorkPoints(): readonly (readonly [number, number])[] {
    return this.joystickPoints.map(([lx, lz]) => [lx + this.offsetX, lz] as const);
  }

  public isWithinControlReach(x: number, z: number): boolean {
    const reach = STORY51_RAFT_RUNTIME_DEV.controlReach;
    return this.joystickWorkPoints().some(([px, pz]) => Math.hypot(x - px, z - pz) <= reach);
  }

  public isSteering(actorId: string): boolean {
    return this.engagedActorId !== null && this.engagedActorId === actorId;
  }

  /**
   * Interact at the joystick (DEV: toggle). Engages when free and in reach; the same chef interacting
   * again releases. Returns the new engaged state for that chef.
   */
  public toggleControl(actorId: string, pose: IslandPlanarPose): boolean {
    if (this.engagedActorId === actorId) {
      this.release(actorId);
      return false;
    }
    if (this.engagedActorId !== null) return false;
    if (!this.isOnDeck(pose.x, pose.z, STORY51_RAFT_RUNTIME_DEV.footprintRadius)) return false;
    if (!this.isWithinControlReach(pose.x, pose.z)) return false;
    this.engagedActorId = actorId;
    this.steerAxis = 0;
    return true;
  }

  public release(actorId: string): void {
    if (this.engagedActorId !== actorId) return;
    this.engagedActorId = null;
    this.steerAxis = 0;
  }

  /**
   * Steering input from the engaged chef: world-X component of its move stick (−1 west … +1 east).
   * While steering, the host must not walk that chef (its stick drives the raft). Others are ignored.
   */
  public setSteerInput(actorId: string, worldAxisX: number): void {
    if (this.engagedActorId !== actorId) return;
    this.steerAxis = clampAxis(worldAxisX);
  }

  // ---- per tick -------------------------------------------------------------------------------

  /**
   * One simulation tick after the host's chef movement. `chefs`: every seated chef's pose.
   * Pause (dt <= 0): nothing advances.
   */
  public step(dtSec: number, chefs: readonly Story51ChefPose[]): Story51RaftStep {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      this.moving = false;
      return { snapshot: this.getSnapshot(), moved: false, stationUpserts: [], riderPoses: [], releasedActorId: null };
    }
    this.seconds += dtSec;

    // Drop control when the steering chef left the roster or walked out of reach.
    let releasedActorId: string | null = null;
    if (this.engagedActorId !== null) {
      const pilot = chefs.find((c) => c.actorId === this.engagedActorId);
      if (!pilot || !this.isWithinControlReach(pilot.x, pilot.z)) {
        releasedActorId = this.engagedActorId;
        this.engagedActorId = null;
        this.steerAxis = 0;
      }
    }

    // Riders are captured at the pre-move offset (centre inside a deck).
    const prevX = this.offsetX;
    this.riders.clear();
    for (const chef of chefs) {
      if (this.isOnDeck(chef.x, chef.z, STORY51_RAFT_RUNTIME_DEV.riderInset)) {
        this.riders.setRider(chef.actorId, { x: chef.x, z: chef.z, yaw: chef.yaw }, { x: prevX, z: 0, yaw: 0 });
      }
    }

    const axis = this.engagedActorId !== null ? this.steerAxis : 0;
    const nextX = story51ClampRaftOffsetX(prevX + axis * this.speed * dtSec);
    let moved = Math.abs(nextX - prevX) > 1e-7;
    const riderPoses = moved ? this.riders.getWorldPoses({ x: nextX, z: 0, yaw: 0 }) : [];
    if (moved && this.hasDockContact(prevX)) {
      // A chef straddling the dock seam needs both surfaces. Hold the raft until
      // everyone has stepped onto a single surface and can move after departure.
      const riderX = new Map(riderPoses.map((pose) => [pose.actorId, pose.x] as const));
      const radius = STORY51_RAFT_RUNTIME_DEV.footprintRadius;
      moved = !chefs.some((chef) =>
        this.isMovementAllowed(chef.x, chef.z) &&
        !this.isMovementAllowedAt(riderX.get(chef.actorId) ?? chef.x, chef.z, radius, nextX)
      );
    }
    this.offsetX = moved ? nextX : prevX;
    this.moving = moved;

    return {
      snapshot: this.getSnapshot(),
      moved,
      stationUpserts: moved ? this.activeStations() : [],
      riderPoses: moved ? riderPoses : [],
      releasedActorId
    };
  }
}
