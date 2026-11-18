/**
 * Authored development course layout for the Kevin-inspired moving shuttle platform kitchen.
 * All coordinates, dock seams, shuttle travel speed, and belt speeds are development values only —
 * NOT original Surf 'n' Turf Kevin 1 pixel measurements or frame timings.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { ConveyorLaneConfig } from './ConveyorLaneState';
import type { IslandPlanarPose } from './IslandRiderTransport';
import type { ShuttlePlatformConfig, ShuttlePlatformSnapshot } from './ShuttlePlatformState';

export const SHUTTLE_COURSE_ID = 'course_dlc_kevin_shuttle';

// Authored development dimensions (unmeasured).
export const SHUTTLE_WIDTH = 4.4;
export const SHUTTLE_DEPTH = 2.4;
export const SHUTTLE_HALF_WIDTH = SHUTTLE_WIDTH / 2;
export const SHUTTLE_HALF_DEPTH = SHUTTLE_DEPTH / 2;
export const SHUTTLE_SPEED_DEV = 1.6;
export const SHUTTLE_PLATFORM_CONFIG_DEV: ShuttlePlatformConfig = {
  from: { x: 0, z: -0.8 },
  to: { x: 0, z: 0.8 },
  speed: SHUTTLE_SPEED_DEV,
  initialProgress: 0,
};

export const NORTH_DOCK_MAX_Z = -1.92;
export const SOUTH_DOCK_MIN_Z = 1.92;
const ROOM_HALF_X = 3.9;
const ROOM_MIN_Z = -3.5;
const ROOM_MAX_Z = 3.5;

const STATION_COLLIDER_HALF = 0.28;
const SHUTTLE_WALK_HALF_X = 2.02;
const SHUTTLE_WALK_HALF_Z = 1.14;
// Usable conveyor bed top height matching HERO_KevinPlatform glTF Y-up candidate (authored dev value).
const SHUTTLE_BELT_SURFACE_Y = 0.83;

export const SHUTTLE_LEVER_POSITIONS: ReadonlyArray<{
  readonly leverId: 'north' | 'south';
  readonly x: number;
  readonly z: number;
}> = [
  { leverId: 'north', x: 3.35, z: -3.05 },
  { leverId: 'south', x: 3.35, z: 3.05 },
];
export const SHUTTLE_LEVER_REACH = 1.15;

export type ShuttleBeltId = 'belt_north' | 'belt_south';
export type ShuttleBeltEndpointKind = 'entrance' | 'exit';

export interface ShuttleBeltSpec {
  readonly beltId: ShuttleBeltId;
  readonly labelKo: string;
  readonly localX: number;
  readonly startLocalZ: number;
  readonly endLocalZ: number;
  readonly entranceStationId: string;
  readonly exitStationId: string;
  readonly laneConfig: ConveyorLaneConfig;
  readonly slotStationIds: readonly [string, string, string, string];
}

// Aligned to Astra HERO_KevinPlatform candidate belts (center x=±0.37, total 1.86m, rollers at z=±0.86,
// usable flat tread path z=±0.72, left arrow +Y Blender=-Z North, right arrow -Y Blender=+Z South).
export const SHUTTLE_BELTS: Readonly<Record<ShuttleBeltId, ShuttleBeltSpec>> = {
  belt_north: {
    beltId: 'belt_north',
    labelKo: '북행 이송 벨트',
    localX: -0.37,
    startLocalZ: 0.72,
    endLocalZ: -0.72,
    entranceStationId: 'kvn_belt_n_in',
    exitStationId: 'kvn_belt_n_out',
    laneConfig: { length: 1.44, speed: 0.72, spacing: 0.36 },
    slotStationIds: ['kvn_belt_north#0', 'kvn_belt_north#1', 'kvn_belt_north#2', 'kvn_belt_north#3'],
  },
  belt_south: {
    beltId: 'belt_south',
    labelKo: '남행 이송 벨트',
    localX: 0.37,
    startLocalZ: -0.72,
    endLocalZ: 0.72,
    entranceStationId: 'kvn_belt_s_in',
    exitStationId: 'kvn_belt_s_out',
    laneConfig: { length: 1.44, speed: 0.72, spacing: 0.36 },
    slotStationIds: ['kvn_belt_south#0', 'kvn_belt_south#1', 'kvn_belt_south#2', 'kvn_belt_south#3'],
  },
};

export const SHUTTLE_ALL_BELT_ENDPOINT_IDS: ReadonlyMap<
  string,
  { readonly beltId: ShuttleBeltId; readonly endpoint: ShuttleBeltEndpointKind }
> = new Map([
  ['kvn_belt_n_in', { beltId: 'belt_north', endpoint: 'entrance' }],
  ['kvn_belt_n_out', { beltId: 'belt_north', endpoint: 'exit' }],
  ['kvn_belt_s_in', { beltId: 'belt_south', endpoint: 'entrance' }],
  ['kvn_belt_s_out', { beltId: 'belt_south', endpoint: 'exit' }],
]);

function fixedStation(
  stationId: string,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number,
  z: number,
  workY: number,
  initialContainer?: Kitchen34StationPlacement['initialContainer']
): Kitchen34StationPlacement {
  return {
    stationId,
    labelKo,
    simKind,
    equipmentKey,
    position: [x, 0, z],
    workPoint: [x, workY, z],
    ...(initialContainer ? { initialContainer } : {}),
  };
}

/** North fixed kitchen (top): 2 steamers, serving pass, 2 clean plate counters, dish return, flour crate. */
/** South fixed kitchen (bottom): 2 stand mixers, trash bin, carrot/beef/fish crates. */
export const SHUTTLE_FIXED_STATIONS: readonly Kitchen34StationPlacement[] = [
  fixedStation('kvn_steamer_1', '북쪽 찜기 1', 'steamer', 'steamer', -2.85, -3.12, 0.86, {
    containerId: 'steamer_1',
    kind: 'bamboo_steamer',
  }),
  fixedStation('kvn_steamer_2', '북쪽 찜기 2', 'steamer', 'steamer', -2.0, -3.12, 0.86, {
    containerId: 'steamer_2',
    kind: 'bamboo_steamer',
  }),
  fixedStation('kvn_serving', '북쪽 배식대', 'serving_station', 'serving', -1.05, -3.12, 0.8),
  fixedStation('kvn_counter_plate_a', '북쪽 접시대 A', 'counter', 'counter', -0.1, -3.12, 0.8, {
    containerId: 'plate_1',
    kind: 'plate',
  }),
  fixedStation('kvn_counter_plate_b', '북쪽 접시대 B', 'counter', 'counter', 0.78, -3.12, 0.8, {
    containerId: 'plate_2',
    kind: 'plate',
  }),
  fixedStation('kvn_return', '북쪽 접시 반납대', 'return_station', 'return', 1.65, -3.12, 0.84),
  fixedStation('kvn_crate_flour', '밀가루 상자', 'ingredient_crate', 'crate', 2.52, -3.12, 0.8),
  fixedStation('kvn_mixer_1', '남쪽 스탠드 믹서 1', 'stand_mixer', 'stand_mixer', -2.85, 3.12, 0.86, {
    containerId: 'mixing_bowl_1',
    kind: 'mixing_bowl',
  }),
  fixedStation('kvn_mixer_2', '남쪽 스탠드 믹서 2', 'stand_mixer', 'stand_mixer', -2.0, 3.12, 0.86, {
    containerId: 'mixing_bowl_2',
    kind: 'mixing_bowl',
  }),
  fixedStation('kvn_trash', '남쪽 폐기구', 'trash_bin', 'counter', -1.1, 3.12, 0.82),
  fixedStation('kvn_crate_carrot', '당근 상자', 'ingredient_crate', 'crate', -0.2, 3.12, 0.8),
  fixedStation('kvn_crate_beef', '소고기 상자', 'ingredient_crate', 'crate', 0.7, 3.12, 0.8),
  fixedStation('kvn_crate_fish', '생선 상자', 'ingredient_crate', 'crate', 1.6, 3.12, 0.8),
];

export interface ShuttleLocalStationSpec {
  readonly stationId: string;
  readonly labelKo: string;
  readonly simKind: Kitchen34StationPlacement['simKind'];
  readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
  readonly localX: number;
  readonly localZ: number;
  readonly workY: number;
  readonly colliderHalfX: number;
  readonly colliderHalfZ: number;
}

/** Equipment riding on the central shuttle: sink left, 2 chopping boards right (candidate v1 coords). */
export const SHUTTLE_LOCAL_EQUIPMENT_SPECS: readonly ShuttleLocalStationSpec[] = [
  {
    stationId: 'kvn_sink',
    labelKo: '발판 싱크대 (C 설거지)',
    simKind: 'sink',
    equipmentKey: 'sink',
    localX: -1.45,
    localZ: 0,
    workY: 0.9,
    colliderHalfX: 0.47,
    colliderHalfZ: 0.56,
  },
  {
    stationId: 'kvn_board_1',
    labelKo: '발판 도마 1 (C 썰기)',
    simKind: 'chopping_board',
    equipmentKey: 'chopping_board',
    localX: 1.43,
    localZ: -0.52,
    workY: 0.79,
    colliderHalfX: 0.48,
    colliderHalfZ: 0.26,
  },
  {
    stationId: 'kvn_board_2',
    labelKo: '발판 도마 2 (C 썰기)',
    simKind: 'chopping_board',
    equipmentKey: 'chopping_board',
    localX: 1.43,
    localZ: 0.52,
    workY: 0.79,
    colliderHalfX: 0.48,
    colliderHalfZ: 0.26,
  },
];

export interface ShuttleEndpointPlacementSpec {
  readonly stationId: string;
  readonly labelKo: string;
  readonly beltId: ShuttleBeltId;
  readonly endpoint: ShuttleBeltEndpointKind;
  readonly localX: number;
  readonly localZ: number;
  readonly workY: number;
}

export const SHUTTLE_BELT_ENDPOINT_SPECS: readonly ShuttleEndpointPlacementSpec[] = [
  {
    stationId: SHUTTLE_BELTS.belt_north.entranceStationId,
    labelKo: '북행 벨트 입구 (남→북 내려놓기)',
    beltId: 'belt_north',
    endpoint: 'entrance',
    localX: SHUTTLE_BELTS.belt_north.localX,
    localZ: SHUTTLE_BELTS.belt_north.startLocalZ,
    workY: SHUTTLE_BELT_SURFACE_Y,
  },
  {
    stationId: SHUTTLE_BELTS.belt_north.exitStationId,
    labelKo: '북행 벨트 출구 (집기)',
    beltId: 'belt_north',
    endpoint: 'exit',
    localX: SHUTTLE_BELTS.belt_north.localX,
    localZ: SHUTTLE_BELTS.belt_north.endLocalZ,
    workY: SHUTTLE_BELT_SURFACE_Y,
  },
  {
    stationId: SHUTTLE_BELTS.belt_south.entranceStationId,
    labelKo: '남행 벨트 입구 (북→남 내려놓기)',
    beltId: 'belt_south',
    endpoint: 'entrance',
    localX: SHUTTLE_BELTS.belt_south.localX,
    localZ: SHUTTLE_BELTS.belt_south.startLocalZ,
    workY: SHUTTLE_BELT_SURFACE_Y,
  },
  {
    stationId: SHUTTLE_BELTS.belt_south.exitStationId,
    labelKo: '남행 벨트 출구 (집기)',
    beltId: 'belt_south',
    endpoint: 'exit',
    localX: SHUTTLE_BELTS.belt_south.localX,
    localZ: SHUTTLE_BELTS.belt_south.endLocalZ,
    workY: SHUTTLE_BELT_SURFACE_Y,
  },
];

export function shuttleMovingStationsAt(shuttleZ: number): Kitchen34StationPlacement[] {
  const equip = SHUTTLE_LOCAL_EQUIPMENT_SPECS.map((spec) => ({
    stationId: spec.stationId,
    labelKo: spec.labelKo,
    simKind: spec.simKind,
    equipmentKey: spec.equipmentKey,
    position: [spec.localX, 0, shuttleZ + spec.localZ] as Vec3Tuple,
    workPoint: [spec.localX, spec.workY, shuttleZ + spec.localZ] as Vec3Tuple,
  }));
  const endpoints = SHUTTLE_BELT_ENDPOINT_SPECS.map((ep) => ({
    stationId: ep.stationId,
    labelKo: ep.labelKo,
    simKind: 'counter' as const,
    equipmentKey: 'counter' as const,
    position: [ep.localX, 0, shuttleZ + ep.localZ] as Vec3Tuple,
    workPoint: [ep.localX, ep.workY, shuttleZ + ep.localZ] as Vec3Tuple,
  }));
  return [...equip, ...endpoints];
}

export function shuttleCourseInteractiveStationsAt(shuttleZ: number): Kitchen34StationPlacement[] {
  return [...SHUTTLE_FIXED_STATIONS, ...shuttleMovingStationsAt(shuttleZ)];
}

export function shuttleBeltSlotWorldPos(
  beltId: ShuttleBeltId,
  progress: number,
  shuttleZ: number
): Vec3Tuple {
  const spec = SHUTTLE_BELTS[beltId];
  const clamped = Math.max(0, Math.min(1, progress));
  const localZ = spec.startLocalZ + (spec.endLocalZ - spec.startLocalZ) * clamped;
  return [spec.localX, SHUTTLE_BELT_SURFACE_Y, shuttleZ + localZ];
}

export function shuttleCourseColliders(shuttleZ: number): StaticBoxXZ[] {
  const boxes: StaticBoxXZ[] = [];

  for (const s of SHUTTLE_FIXED_STATIONS) {
    boxes.push({
      id: s.stationId,
      minX: s.position[0] - STATION_COLLIDER_HALF,
      maxX: s.position[0] + STATION_COLLIDER_HALF,
      minZ: s.position[2] - STATION_COLLIDER_HALF,
      maxZ: s.position[2] + STATION_COLLIDER_HALF,
    });
  }

  for (const lever of SHUTTLE_LEVER_POSITIONS) {
    boxes.push({
      id: `kvn_lever_${lever.leverId}`,
      minX: lever.x - 0.22,
      maxX: lever.x + 0.22,
      minZ: lever.z - 0.22,
      maxZ: lever.z + 0.22,
    });
  }

  for (const eq of SHUTTLE_LOCAL_EQUIPMENT_SPECS) {
    boxes.push({
      id: eq.stationId,
      minX: eq.localX - eq.colliderHalfX,
      maxX: eq.localX + eq.colliderHalfX,
      minZ: shuttleZ + eq.localZ - eq.colliderHalfZ,
      maxZ: shuttleZ + eq.localZ + eq.colliderHalfZ,
    });
  }

  // Dual opposing belt core acts as one central conveyor divider obstacle (never per-mesh GLB colliders).
  boxes.push({
    id: 'kvn_conveyor_center',
    minX: -0.68,
    maxX: 0.68,
    minZ: shuttleZ - 0.78,
    maxZ: shuttleZ + 0.78,
  });

  return boxes;
}

export function isOnFixedNorthDock(x: number, z: number): boolean {
  return Math.abs(x) <= ROOM_HALF_X && z >= ROOM_MIN_Z && z <= NORTH_DOCK_MAX_Z;
}

export function isOnFixedSouthDock(x: number, z: number): boolean {
  return Math.abs(x) <= ROOM_HALF_X && z >= SOUTH_DOCK_MIN_Z && z <= ROOM_MAX_Z;
}

/** True when standing strictly on the shuttle deck itself (excludes fixed north/south docks). */
export function isOnShuttleDeck(x: number, z: number, shuttleZ: number): boolean {
  if (isOnFixedNorthDock(x, z) || isOnFixedSouthDock(x, z)) {
    return false;
  }
  return Math.abs(x) <= SHUTTLE_WALK_HALF_X && Math.abs(z - shuttleZ) <= SHUTTLE_WALK_HALF_Z;
}

export function shuttlePlatformPose(snap: ShuttlePlatformSnapshot): IslandPlanarPose {
  return { x: snap.x, z: snap.z, yaw: 0 };
}

/**
 * Water is unwalkable; chefs cross between dock and shuttle only across docked seams (`dock !== null`)
 * or remain safely inside whichever platform they currently stand on.
 */
export function isShuttleCourseWalkable(
  x: number,
  z: number,
  snap: ShuttlePlatformSnapshot
): boolean {
  if (isOnFixedNorthDock(x, z) || isOnFixedSouthDock(x, z)) {
    return true;
  }
  return Math.abs(x) <= SHUTTLE_WALK_HALF_X && Math.abs(z - snap.z) <= SHUTTLE_WALK_HALF_Z;
}

/**
 * chef_1 north dock, chef_2 south dock (unchanged). Local co-op chef_3/chef_4 get their own dock
 * spots (north / south, mirrored across X) instead of reusing chef_1's pose. DEV positions.
 */
export const SHUTTLE_SPAWN_POSES_DEV: Readonly<Record<string, IslandPlanarPose>> = {
  chef_1: { x: -0.9, z: -2.35, yaw: 0 },
  chef_2: { x: 0.9, z: 2.35, yaw: Math.PI },
  chef_3: { x: 0.9, z: -2.35, yaw: 0 },
  chef_4: { x: -0.9, z: 2.35, yaw: Math.PI },
};

export function getShuttleCourseSpawnPose(actorId: string): IslandPlanarPose {
  const pose = SHUTTLE_SPAWN_POSES_DEV[actorId] ?? SHUTTLE_SPAWN_POSES_DEV.chef_1;
  return { x: pose.x, z: pose.z, yaw: pose.yaw };
}

export function getNearestShuttleLever(x: number, z: number): 'north' | 'south' | null {
  let closest: 'north' | 'south' | null = null;
  let bestDist = SHUTTLE_LEVER_REACH;
  for (const lever of SHUTTLE_LEVER_POSITIONS) {
    const dist = Math.hypot(x - lever.x, z - lever.z);
    if (dist <= bestDist) {
      bestDist = dist;
      closest = lever.leverId;
    }
  }
  return closest;
}

// ---------------------------------------------------------------------------------------------
// Dock-gated reach for the moving platform (Kevin 1 core loop: call the platform to your side).
// ---------------------------------------------------------------------------------------------

/** Every station that rides the platform (sink, two boards, four belt endpoints). */
export const SHUTTLE_MOVING_STATION_IDS: ReadonlySet<string> = new Set([
  ...SHUTTLE_LOCAL_EQUIPMENT_SPECS.map((spec) => spec.stationId),
  ...SHUTTLE_BELT_ENDPOINT_SPECS.map((ep) => ep.stationId),
]);

export type ShuttleChefZone = 'north_dock' | 'south_dock' | 'deck' | 'none';

/** Where a chef stands: a fixed dock, the platform deck, or neither (water/outside). */
export function getShuttleChefZone(x: number, z: number, snap: ShuttlePlatformSnapshot): ShuttleChefZone {
  if (isOnFixedNorthDock(x, z)) return 'north_dock';
  if (isOnFixedSouthDock(x, z)) return 'south_dock';
  if (isOnShuttleDeck(x, z, snap.z)) return 'deck';
  return 'none';
}

/**
 * Whether a chef at (x, z) may use `stationId` given the platform state:
 * - fixed dock stations: always (distance rules stay with the caller);
 * - platform stations: from the deck itself, or from the dock the platform is currently docked at
 *   (north = `dock === 'from'`, south = `dock === 'to'`). While the platform travels, or when it is
 *   docked at the far side, its equipment cannot be reached across the water.
 */
export function isShuttleStationReachable(
  stationId: string,
  x: number,
  z: number,
  snap: ShuttlePlatformSnapshot
): boolean {
  if (!SHUTTLE_MOVING_STATION_IDS.has(stationId)) return true;
  const zone = getShuttleChefZone(x, z, snap);
  if (zone === 'deck') return true;
  if (zone === 'north_dock') return snap.dock === 'from';
  if (zone === 'south_dock') return snap.dock === 'to';
  return false;
}

/** Interaction candidates for a chef: fixed stations + platform stations it can reach right now. */
export function shuttleReachableStationsAt(
  x: number,
  z: number,
  snap: ShuttlePlatformSnapshot
): Kitchen34StationPlacement[] {
  return shuttleCourseInteractiveStationsAt(snap.z).filter((st) =>
    isShuttleStationReachable(st.stationId, x, z, snap)
  );
}
