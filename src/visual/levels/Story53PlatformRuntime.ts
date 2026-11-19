/**
 * Story 5-3 mine moving-platform runtime (pure TypeScript; no THREE, no timers/RAF).
 *
 * Implements the single 6x5 suspended elevator platform observed in Overcooked! 2 Story 5-3
 * moving in 2D (`world X` West/East and `world Z` North/South) across the 15x9 interior mine
 * chasm to dock against the 17x11 perimeter counter ring (`Story53KitchenLayout`).
 *
 * Composes existing shared systems:
 * - `IslandRiderTransport` for co-op chef carrying on the moving walkways;
 * - dynamic `Kitchen34StationPlacement` + `StaticBoxXZ` updates for the 3x2 center island;
 * - perimeter-less chasm walkability / abyss hazard checks.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  IslandRiderTransport,
  type IslandPlanarPose,
  type IslandRiderPose
} from './IslandRiderTransport';
import {
  STORY53_PLATFORM_CONTROL_POLICY_DEV,
  STORY53_PLATFORM_DOCKED_OFFSETS_DEV,
  STORY53_PLATFORM_ID,
  STORY53_PLATFORM_ISLAND_SLOTS_DEV,
  STORY53_PLATFORM_JOYSTICK_STATION_ID,
  STORY53_PLATFORM_LOCAL_OVERALL_BOUNDS_DEV,
  STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV,
  getStory53SpawnPose,
  isStory53PointInAbyssHazard,
  isStory53PointWalkable,
  story53ClampPlatformOffset,
  story53PlatformIslandRectAt,
  type Story53PlatformIslandSlotDev,
  type Story53PlatformOffsetDev
} from './Story53KitchenLayout';

/**
 * Primary observations from 2P/4P Story 5-3 gameplay stills and overview (`greeny_5_3.png`)
 * vs unverified parameters left as `_DEV`.
 */
export const STORY53_PLATFORM_OBSERVATIONS = {
  sources: [
    'https://overcooked.greeny.dev/overcooked-2/story/5-3/2p',
    'https://overcooked.greeny.dev/assets/images/overcooked-2/story/5-3.png',
    'https://www.youtube.com/watch?v=zyVjvG-oepA (2P @ 02:51, 01:25)',
    'https://www.youtube.com/watch?v=mF4XvOM7pXo (2P @ 02:45, 02:26)',
    'https://www.youtube.com/watch?v=Rrw0jXmYDkQ (2P @ 02:44, 02:35)',
    'https://www.youtube.com/watch?v=bCfw48aJAnw (2P @ 03:53, 02:30)',
    'https://www.youtube.com/watch?v=PkoeE5jsre8 (2P @ 03:02)',
    'https://www.youtube.com/watch?v=cKqNLkAyUb4 (2P @ 02:33)',
    'https://www.youtube.com/watch?v=2a90VXdQwXg (4P @ 03:59 opening frame)'
  ] as const,
  axes:
    'observed: single 6x5 suspended wooden elevator platform translates in 2D (world X West/East and world Z North/South) across the 15x9 interior mine chasm until bumping the 17x11 outer counter ring',
  dockingPositions:
    'observed: platform docks North (zyVjvG-oepA @ 02:51), South/North (mF4XvOM7pXo @ 02:45 & 02:26), SE (Rrw0jXmYDkQ @ 02:44), NW (PkoeE5jsre8 @ 03:02), NE (cKqNLkAyUb4 @ 02:33), and sits centered at 03:59 (2a90VXdQwXg)',
  joystickConsole:
    'observed: south-center slot (I1,1, s53_platform_joystick) of the 3x2 central island shows an idle (X) prompt at 03:59 and an active <^v> 4-way directional prompt while a chef steers from the south walkway (mF4XvOM7pXo @ 02:45 & 02:26)',
  cornerLights:
    'observed: four corner-plate indicator lights on the platform glow green while joystick steering is active and remain dark when idle',
  noFixedPerimeterFloor:
    'observed: no walkable outer floor exists around the perimeter counter ring; all chefs spawn on the suspended platform walkways and steer the platform to reach North (sink/boards/plates 1-2), West (5 burrito crates), South (3 rice pots/3 pans/plates 3-4), and East (trash/double serving hatch/plate return/extinguisher) stations',
  unverified: [
    'READY? 04:00 frame before first input (earliest captured 4P frame is 03:59, 2P frames 03:53)',
    'greeny_5_3.png shows a slight west horizontal bias (~0.8 cells) vs centered 03:59 frame (2a90VXdQwXg)',
    'Metric grid scale (0.7m/cell DEV), 2D travel velocity (2.1 u/s DEV), acceleration and dock bump damping',
    'Joystick grab/release input mode (interact toggle vs hold vs proximity)',
    'Whether carried items can be set down on the joystick tile itself',
    'Whether chefs can step off the outer platform edge into the chasm abyss (blocked in runtime DEV)'
  ] as const
} as const;

/** Estimated runtime tuning constants (marked DEV until frame-timed gameplay capture calibration). */
export const STORY53_PLATFORM_RUNTIME_DEV = {
  /** Authoring policy speed (2.1 u/s DEV -> ~3.0s full W-to-E traverse, ~1.3s full N-to-S traverse). */
  speedUnitsPerSec: STORY53_PLATFORM_CONTROL_POLICY_DEV.moveSpeedUnitsPerSecDev,
  /** Chef center within this distance of a south-walkway joystick work point can engage/hold steering. */
  controlReach: 0.65,
  /** Chef center inset inside outer platform deck bounds to be carried as a rider. */
  riderInset: 0.05,
  /** Circular chef walking footprint radius clamped against the abyss perimeter. */
  footprintRadius: 0.16,
  /** DEV policy: prevent walking off platform edge into abyss unless throw/respawn rules enable fall-off. */
  allowAbyssStepIn: false,
  /** Distance threshold (meters DEV) from travel limit to report docked against a perimeter wall. */
  dockTolerance: 0.02
} as const;

export const STORY53_PLATFORM_RUNTIME_READINESS = {
  status: 'runtime_ready_dev',
  verification: 'pending_fubuki',
  notes:
    '2D joystick-steered mine elevator platform runtime implemented using IslandRiderTransport and dynamic island station/collider translation; awaits Fubuki QA.'
} as const;

export const STORY53_PLATFORM_RUNTIME_ID = `story53_${STORY53_PLATFORM_ID}` as const;

function toLocalStationPlacement(slot: Story53PlatformIslandSlotDev): Kitchen34StationPlacement {
  const [workX, workZ] = slot.localWorkPointsXZ[0];
  const position: Vec3Tuple = [slot.localX, slot.localY, slot.localZ];
  const workPoint: Vec3Tuple = [workX, 0.8, workZ];
  const labelKo =
    slot.role === 'platform_joystick_console' ? '플랫폼 2D 조이스틱' : '플랫폼 중앙 작업대';
  return {
    stationId: slot.stationId,
    labelKo,
    simKind: 'counter',
    equipmentKey: 'counter',
    position,
    workPoint,
    rotationY: slot.rotationY
  };
}

/** Fallback local stations derived directly from `Story53KitchenLayout` center island slots (offset (0, 0)). */
export const STORY53_DEFAULT_PLATFORM_STATIONS_LOCAL_DEV: readonly Kitchen34StationPlacement[] =
  STORY53_PLATFORM_ISLAND_SLOTS_DEV.map(toLocalStationPlacement);

export type Story53PlatformDockState =
  | 'center'
  | 'docked_north'
  | 'docked_south'
  | 'docked_west'
  | 'docked_east'
  | 'docked_north_west'
  | 'docked_north_east'
  | 'docked_south_west'
  | 'docked_south_east'
  | 'between';

export interface Story53DockedWalls {
  readonly north: boolean;
  readonly south: boolean;
  readonly west: boolean;
  readonly east: boolean;
}

export interface Story53SteerVector {
  readonly x: number;
  readonly z: number;
}

export interface Story53PlatformSnapshot {
  readonly offset: Story53PlatformOffsetDev;
  readonly offsetX: number;
  readonly offsetZ: number;
  readonly dockState: Story53PlatformDockState;
  readonly dockedWalls: Story53DockedWalls;
  readonly engagedActorId: string | null;
  readonly steerAxis: Story53SteerVector;
  readonly steerAxisX: number;
  readonly steerAxisZ: number;
  readonly moving: boolean;
  /** Mirrors observed green corner lights on the suspended platform while steering is active. */
  readonly controlActive: boolean;
}

export interface Story53ChefPose {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface Story53PlatformStep {
  readonly snapshot: Story53PlatformSnapshot;
  readonly moved: boolean;
  /** Platform-mounted island stations at the new world XZ offset. Empty when unmoved. */
  readonly stationUpserts: readonly Kitchen34StationPlacement[];
  /** Chefs carried with the platform this tick. */
  readonly riderPoses: readonly IslandRiderPose[];
  /** Set when the steering chef walked out of joystick reach or left the roster this tick. */
  readonly releasedActorId: string | null;
}

export interface Story53PlatformRuntimeOptions {
  /** Center-island stations at platform offset (0, 0), supplied by `Story53KitchenCourse`. */
  readonly platformStationsLocal?: readonly Kitchen34StationPlacement[];
  /** Optional alias for `platformStationsLocal`. */
  readonly islandStationsLocal?: readonly Kitchen34StationPlacement[];
  /** Joystick work points in platform-local XZ (defaults to layout south-center slot work point). */
  readonly joystickLocalWorkPointsXZ?: readonly (readonly [number, number])[];
  readonly speedUnitsPerSec?: number;
  readonly initialOffset?: Partial<Story53PlatformOffsetDev>;
}

const EPS = 1e-6;
const RIM_SAMPLES = 12;

const DEFAULT_JOYSTICK_LOCAL_WORK_POINTS: readonly (readonly [number, number])[] =
  STORY53_PLATFORM_ISLAND_SLOTS_DEV.find(
    (slot) => slot.stationId === STORY53_PLATFORM_JOYSTICK_STATION_ID
  )?.localWorkPointsXZ ?? [[0, 1.225]];

function normalizeSteerVector(rawX: number, rawZ: number): Story53SteerVector {
  const x = Number.isFinite(rawX) ? rawX : 0;
  const z = Number.isFinite(rawZ) ? rawZ : 0;
  const len = Math.hypot(x, z);
  if (len <= EPS) {
    return { x: 0, z: 0 };
  }
  if (len > 1) {
    return { x: x / len, z: z / len };
  }
  return { x, z };
}

export class Story53PlatformRuntime {
  private offset: Story53PlatformOffsetDev;
  private readonly initialOffset: Story53PlatformOffsetDev;
  private readonly speed: number;
  private readonly stationsLocal: readonly Kitchen34StationPlacement[];
  private readonly joystickPoints: readonly (readonly [number, number])[];
  private readonly riders = new IslandRiderTransport();

  private engagedActorId: string | null = null;
  private steerAxis: Story53SteerVector = { x: 0, z: 0 };
  private moving = false;
  private seconds = 0;

  public constructor(options: Story53PlatformRuntimeOptions = {}) {
    this.initialOffset = story53ClampPlatformOffset(options.initialOffset);
    this.offset = this.initialOffset;
    const speed = options.speedUnitsPerSec ?? STORY53_PLATFORM_RUNTIME_DEV.speedUnitsPerSec;
    this.speed =
      Number.isFinite(speed) && speed > 0 ? speed : STORY53_PLATFORM_RUNTIME_DEV.speedUnitsPerSec;
    this.stationsLocal =
      options.platformStationsLocal ??
      options.islandStationsLocal ??
      STORY53_DEFAULT_PLATFORM_STATIONS_LOCAL_DEV;
    this.joystickPoints = options.joystickLocalWorkPointsXZ ?? DEFAULT_JOYSTICK_LOCAL_WORK_POINTS;
  }

  // ---- lifecycle ------------------------------------------------------------------------------

  /** Retry / course switch: returns platform to initial offset, releases steering, clears riders. */
  public reset(): void {
    this.offset = this.initialOffset;
    this.engagedActorId = null;
    this.steerAxis = { x: 0, z: 0 };
    this.moving = false;
    this.seconds = 0;
    this.riders.clear();
  }

  public get elapsedSeconds(): number {
    return this.seconds;
  }

  // ---- queries --------------------------------------------------------------------------------

  public getOffset(): Story53PlatformOffsetDev {
    return this.offset;
  }

  public getOffsetX(): number {
    return this.offset.x;
  }

  public getOffsetZ(): number {
    return this.offset.z;
  }

  public getSnapshot(): Story53PlatformSnapshot {
    return {
      offset: { x: this.offset.x, z: this.offset.z },
      offsetX: this.offset.x,
      offsetZ: this.offset.z,
      dockState: this.dockState(),
      dockedWalls: this.dockedWalls(),
      engagedActorId: this.engagedActorId,
      steerAxis: { x: this.steerAxis.x, z: this.steerAxis.z },
      steerAxisX: this.steerAxis.x,
      steerAxisZ: this.steerAxis.z,
      moving: this.moving,
      controlActive: this.engagedActorId !== null
    };
  }

  public dockedWalls(): Story53DockedWalls {
    const tol = STORY53_PLATFORM_RUNTIME_DEV.dockTolerance;
    const bounds = STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV;
    return {
      north: Math.abs(this.offset.z - bounds.minOffsetZ) <= tol,
      south: Math.abs(this.offset.z - bounds.maxOffsetZ) <= tol,
      west: Math.abs(this.offset.x - bounds.minOffsetX) <= tol,
      east: Math.abs(this.offset.x - bounds.maxOffsetX) <= tol
    };
  }

  public dockState(): Story53PlatformDockState {
    const walls = this.dockedWalls();
    if (walls.north && walls.west) return 'docked_north_west';
    if (walls.north && walls.east) return 'docked_north_east';
    if (walls.south && walls.west) return 'docked_south_west';
    if (walls.south && walls.east) return 'docked_south_east';
    if (walls.north) return 'docked_north';
    if (walls.south) return 'docked_south';
    if (walls.west) return 'docked_west';
    if (walls.east) return 'docked_east';
    const center = STORY53_PLATFORM_DOCKED_OFFSETS_DEV.center;
    if (
      Math.hypot(this.offset.x - center.x, this.offset.z - center.z) <=
      STORY53_PLATFORM_RUNTIME_DEV.dockTolerance
    ) {
      return 'center';
    }
    return 'between';
  }

  /** Center-island stations translated to world coordinates at the current platform offset. */
  public activeStations(): Kitchen34StationPlacement[] {
    const { x: dx, z: dz } = this.offset;
    return this.stationsLocal.map((s) => ({
      ...s,
      position: [s.position[0] + dx, s.position[1], s.position[2] + dz],
      workPoint: [s.workPoint[0] + dx, s.workPoint[1], s.workPoint[2] + dz],
      ...(s.approachXZ
        ? { approachXZ: [s.approachXZ[0] + dx, s.approachXZ[1] + dz] as const }
        : {})
    }));
  }

  /** Island stations in platform-local XZ for mounting directly into `adapter.stationRoot`. */
  public localStations(): readonly Kitchen34StationPlacement[] {
    return this.stationsLocal;
  }

  /** Solid 3x2 center island blocker at the current platform offset (perimeter wall colliders stay static). */
  public colliders(): StaticBoxXZ[] {
    const s = story53PlatformIslandRectAt(this.offset);
    return [
      {
        id: 's53_platform_world_island_blocker',
        minX: s.minX,
        maxX: s.maxX,
        minZ: s.minZ,
        maxZ: s.maxZ
      }
    ];
  }

  public isOnDeck(x: number, z: number, inset = 0): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    if (inset <= 0) {
      return isStory53PointWalkable(x, z, this.offset);
    }
    // Check overall deck bounds shrunk by `inset` minus center island to avoid corner-seam deadzones.
    const overall = STORY53_PLATFORM_LOCAL_OVERALL_BOUNDS_DEV;
    const minX = overall.minX + this.offset.x + inset - EPS;
    const maxX = overall.maxX + this.offset.x - inset + EPS;
    const minZ = overall.minZ + this.offset.z + inset - EPS;
    const maxZ = overall.maxZ + this.offset.z - inset + EPS;
    if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
    const island = story53PlatformIslandRectAt(this.offset);
    return !(x >= island.minX && x <= island.maxX && z >= island.minZ && z <= island.maxZ);
  }

  public isPointWalkable(x: number, z: number): boolean {
    return Number.isFinite(x) && Number.isFinite(z) && isStory53PointWalkable(x, z, this.offset);
  }

  /** Whole chef circular footprint remains inside the platform walkway ring (no outer chasm floor exists). */
  public isMovementAllowed(
    x: number,
    z: number,
    radius: number = STORY53_PLATFORM_RUNTIME_DEV.footprintRadius
  ): boolean {
    if (!this.isPointWalkable(x, z)) return false;
    const r = Math.max(0, radius - EPS);
    for (let k = 0; k < RIM_SAMPLES && r > 0; k += 1) {
      const a = (k / RIM_SAMPLES) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (this.isPointWalkable(px, pz)) continue;
      if (STORY53_PLATFORM_RUNTIME_DEV.allowAbyssStepIn && this.isInAbyss(px, pz)) continue;
      return false;
    }
    return true;
  }

  public isInAbyss(x: number, z: number): boolean {
    return isStory53PointInAbyssHazard(x, z, this.offset);
  }

  /** Flight floor sample: riding on platform deck vs abyss gap (for thrown ingredients). */
  public sampleFloor(
    x: number,
    z: number
  ):
    | {
        readonly walkable: true;
        readonly platform: {
          readonly platformId: string;
          readonly x: number;
          readonly z: number;
          readonly yaw: number;
        };
      }
    | { readonly walkable: false; readonly hazardKind: 'abyss' } {
    if (this.isPointWalkable(x, z)) {
      return {
        walkable: true,
        platform: {
          platformId: STORY53_PLATFORM_RUNTIME_ID,
          x: this.offset.x,
          z: this.offset.z,
          yaw: 0
        }
      };
    }
    return { walkable: false, hazardKind: 'abyss' };
  }

  public platformPose(
    platformId: string
  ): { readonly platformId: string; readonly x: number; readonly z: number; readonly yaw: number } | null {
    if (platformId !== STORY53_PLATFORM_RUNTIME_ID && platformId !== STORY53_PLATFORM_ID) {
      return null;
    }
    return { platformId, x: this.offset.x, z: this.offset.z, yaw: 0 };
  }

  public spawnPose(actorId: string): IslandPlanarPose {
    const pose = getStory53SpawnPose(actorId, this.offset);
    return { x: pose.x, z: pose.z, yaw: pose.yaw };
  }

  // ---- joystick -------------------------------------------------------------------------------

  public get joystickStationId(): string {
    return STORY53_PLATFORM_JOYSTICK_STATION_ID;
  }

  /** World XZ joystick work points at the current platform offset. */
  public joystickWorkPoints(): readonly (readonly [number, number])[] {
    return this.joystickPoints.map(
      ([lx, lz]) => [lx + this.offset.x, lz + this.offset.z] as const
    );
  }

  public isWithinControlReach(x: number, z: number): boolean {
    const reach = STORY53_PLATFORM_RUNTIME_DEV.controlReach;
    return this.joystickWorkPoints().some(([px, pz]) => Math.hypot(x - px, z - pz) <= reach);
  }

  public isSteering(actorId: string): boolean {
    return this.engagedActorId !== null && this.engagedActorId === actorId;
  }

  /**
   * Interact at the platform joystick (`s53_platform_joystick`, DEV toggle).
   * Engages when free and in south-walkway reach; interacting again releases.
   */
  public toggleControl(actorId: string, pose: IslandPlanarPose): boolean {
    if (this.engagedActorId === actorId) {
      this.release(actorId);
      return false;
    }
    if (this.engagedActorId !== null) return false;
    if (!this.isWithinControlReach(pose.x, pose.z)) return false;
    this.engagedActorId = actorId;
    this.steerAxis = { x: 0, z: 0 };
    return true;
  }

  public release(actorId: string): void {
    if (this.engagedActorId !== actorId) return;
    this.engagedActorId = null;
    this.steerAxis = { x: 0, z: 0 };
  }

  /**
   * 2D steering vector from the engaged chef (`-1..+1` in world X and Z, normalized to magnitude <= 1).
   * While steering, the host keeps that chef planted at the joystick instead of walking.
   */
  public setSteerInput(
    actorId: string,
    worldAxisXOrVec: number | Story53SteerVector,
    worldAxisZ = 0
  ): void {
    if (this.engagedActorId !== actorId) return;
    if (typeof worldAxisXOrVec === 'number') {
      this.steerAxis = normalizeSteerVector(worldAxisXOrVec, worldAxisZ);
    } else {
      this.steerAxis = normalizeSteerVector(worldAxisXOrVec.x, worldAxisXOrVec.z);
    }
  }

  // ---- per tick -------------------------------------------------------------------------------

  /**
   * Advances platform translation by `dtSec` and carries all deck riders with it.
   * Pause (`dtSec <= 0`): nothing advances.
   */
  public step(dtSec: number, chefs: readonly Story53ChefPose[]): Story53PlatformStep {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      this.moving = false;
      return {
        snapshot: this.getSnapshot(),
        moved: false,
        stationUpserts: [],
        riderPoses: [],
        releasedActorId: null
      };
    }

    this.seconds += dtSec;

    // Release control automatically if the pilot left the roster or moved out of joystick reach.
    let releasedActorId: string | null = null;
    if (this.engagedActorId !== null) {
      const pilot = chefs.find((c) => c.actorId === this.engagedActorId);
      if (!pilot || !this.isWithinControlReach(pilot.x, pilot.z)) {
        releasedActorId = this.engagedActorId;
        this.engagedActorId = null;
        this.steerAxis = { x: 0, z: 0 };
      }
    }

    // Record rider local coordinates before applying the platform step.
    const prev = this.offset;
    this.riders.clear();
    for (const chef of chefs) {
      if (this.isOnDeck(chef.x, chef.z, STORY53_PLATFORM_RUNTIME_DEV.riderInset)) {
        this.riders.setRider(
          chef.actorId,
          { x: chef.x, z: chef.z, yaw: chef.yaw },
          { x: prev.x, z: prev.z, yaw: 0 }
        );
      }
    }

    const ax = this.engagedActorId !== null ? this.steerAxis.x : 0;
    const az = this.engagedActorId !== null ? this.steerAxis.z : 0;
    const next = story53ClampPlatformOffset({
      x: prev.x + ax * this.speed * dtSec,
      z: prev.z + az * this.speed * dtSec
    });
    const moved = Math.abs(next.x - prev.x) > 1e-7 || Math.abs(next.z - prev.z) > 1e-7;
    this.offset = moved ? next : prev;
    this.moving = moved;

    return {
      snapshot: this.getSnapshot(),
      moved,
      stationUpserts: moved ? this.activeStations() : [],
      riderPoses: moved ? this.riders.getWorldPoses({ x: this.offset.x, z: this.offset.z, yaw: 0 }) : [],
      releasedActorId
    };
  }
}
