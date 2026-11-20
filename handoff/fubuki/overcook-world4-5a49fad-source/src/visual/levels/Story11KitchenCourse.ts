/**
 * Authored development course layout for Story 1-1 ("스토리 1-1 · 사시미 주방"), based on Stage 17
 * reference observations (`story11-reference-notes.md`). All coordinates, counter spacing, and
 * clean-plate return behavior are `_DEV` values only — NOT retail measurements, timings, or rules.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';

export const STORY11_COURSE_ID = 'course_story_1_1_sashimi';

// Authored development dimensions aligned inside global bounds x in [-3.9, +3.9], z in [-3.5, +3.5].
export const STORY11_ROOM_BOUNDS_DEV = {
  halfX: 3.9,
  halfZ: 3.5,
  gridStep: 0.68,
  stationHalfXZ: 0.34,
} as const;

export const STORY11_THROW_ROOM_CLAMP_XZ_DEV = {
  minX: -3.72,
  maxX: 3.72,
  minZ: -3.06,
  maxZ: 3.3,
} as const;

export const STORY11_PLATE_RETURN_SPOT_XZ_DEV: readonly [number, number] = [3.4, -0.68];

export const STORY11_FLOOR_DRAINS_DEV: ReadonlyArray<readonly [number, number]> = [
  [0.68, -1.65],
  [-1.36, 2.04],
];

export const STORY11_CORNER_COUNTERS_DEV: ReadonlyArray<{
  readonly id: string;
  readonly x: number;
  readonly z: number;
}> = [
  { id: 's11_corner_nw', x: -3.4, z: -2.72 },
  { id: 's11_corner_ne', x: 3.4, z: -2.72 },
  { id: 's11_corner_sw', x: -3.4, z: 2.72 },
  { id: 's11_corner_se', x: 3.4, z: 2.72 },
];

function story11Station(
  stationId: string,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number,
  z: number,
  workY: number,
  rotationY = 0,
  options?: {
    readonly defaultCrateIngredientId?: string;
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  }
): Kitchen34StationPlacement {
  const position: Vec3Tuple = [x, 0, z];
  const workPoint: Vec3Tuple = [x, workY, z];
  return {
    stationId,
    labelKo,
    simKind,
    equipmentKey,
    position,
    workPoint,
    rotationY,
    ...(options?.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options?.initialContainer ? { initialContainer: options.initialContainer } : {}),
  };
}

/**
 * Interactive stations for Story 1-1:
 * - Two separate 2-slot center islands (total 4 clean plates) with wide open center aisle
 * - Top-left / top-right counter rows separated by north center doorway
 * - Upper-left trash bin & middle-left fish crate; right serving pass, clean plate return, shrimp crate
 * - Bottom left (2) & bottom right (2) chopping boards with wide open bottom center floor
 * - Zero sinks and zero stoves/burners
 */
export const STORY11_INTERACTIVE_STATIONS: readonly Kitchen34StationPlacement[] = [
  // Two separate 2-slot center islands (plates 1..4)
  story11Station('s11_island_l1', '좌측 섬 작업대 1', 'counter', 'counter', -1.74, -0.25, 0.8, 0, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' },
  }),
  story11Station('s11_island_l2', '좌측 섬 작업대 2', 'counter', 'counter', -1.06, -0.25, 0.8, 0, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' },
  }),
  story11Station('s11_island_r1', '우측 섬 작업대 1', 'counter', 'counter', 1.06, -0.25, 0.8, 0, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' },
  }),
  story11Station('s11_island_r2', '우측 섬 작업대 2', 'counter', 'counter', 1.74, -0.25, 0.8, 0, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' },
  }),

  // Top-left & top-right perimeter counters flanking the center doorway
  story11Station('s11_counter_tl1', '상단 좌측 작업대 1', 'counter', 'counter', -2.72, -2.72, 0.8, 0),
  story11Station('s11_counter_tl2', '상단 좌측 작업대 2', 'counter', 'counter', -2.04, -2.72, 0.8, 0),
  story11Station('s11_counter_tl3', '상단 좌측 작업대 3', 'counter', 'counter', -1.36, -2.72, 0.8, 0),
  story11Station('s11_counter_tr1', '상단 우측 작업대 1', 'counter', 'counter', 1.36, -2.72, 0.8, 0),
  story11Station('s11_counter_tr2', '상단 우측 작업대 2', 'counter', 'counter', 2.04, -2.72, 0.8, 0),
  story11Station('s11_counter_tr3', '상단 우측 작업대 3', 'counter', 'counter', 2.72, -2.72, 0.8, 0),

  // West wall: upper trash bin + middle fish crate + work counters
  story11Station('s11_counter_w1', '좌측 상단 작업대', 'counter', 'counter', -3.4, -2.04, 0.8, Math.PI / 2),
  story11Station('s11_trash', '쓰레기통 (폐기)', 'trash_bin', 'counter', -3.4, -1.36, 0.8, Math.PI / 2),
  story11Station('s11_counter_w2', '좌측 작업대 2', 'counter', 'counter', -3.4, -0.68, 0.8, Math.PI / 2),
  story11Station(
    's11_crate_fish',
    '생선 상자',
    'ingredient_crate',
    'crate',
    -3.4,
    0.0,
    0.8,
    Math.PI / 2,
    { defaultCrateIngredientId: 'fish' }
  ),
  story11Station('s11_counter_w3', '좌측 하단 작업대 1', 'counter', 'counter', -3.4, 0.68, 0.8, Math.PI / 2),
  story11Station('s11_counter_w4', '좌측 하단 작업대 2', 'counter', 'counter', -3.4, 1.36, 0.8, Math.PI / 2),
  story11Station('s11_counter_w5', '좌측 하단 작업대 3', 'counter', 'counter', -3.4, 2.04, 0.8, Math.PI / 2),

  // East wall: serving pass, clean plate return spot directly below, shrimp crate, and work counters
  story11Station('s11_counter_e1', '우측 상단 작업대', 'counter', 'counter', 3.4, -2.04, 0.8, -Math.PI / 2),
  story11Station('s11_serving', '배식대', 'serving_station', 'serving', 3.4, -1.36, 0.869, -Math.PI / 2),
  story11Station(
    's11_plate_return',
    '깨끗한 접시 반환대',
    'return_station',
    'return',
    3.4,
    -0.68,
    0.84,
    -Math.PI / 2
  ),
  story11Station(
    's11_crate_shrimp',
    '새우 상자',
    'ingredient_crate',
    'crate',
    3.4,
    0.0,
    0.8,
    -Math.PI / 2,
    { defaultCrateIngredientId: 'shrimp' }
  ),
  story11Station('s11_counter_e2', '우측 하단 작업대 1', 'counter', 'counter', 3.4, 0.68, 0.8, -Math.PI / 2),
  story11Station('s11_counter_e3', '우측 하단 작업대 2', 'counter', 'counter', 3.4, 1.36, 0.8, -Math.PI / 2),
  story11Station('s11_counter_e4', '우측 하단 작업대 3', 'counter', 'counter', 3.4, 2.04, 0.8, -Math.PI / 2),

  // Bottom-left & bottom-right pairs of chopping boards (bottom center remains wide open floor)
  story11Station('s11_board_l1', '좌측 도마 1 (C 썰기)', 'chopping_board', 'chopping_board', -2.72, 2.72, 0.84, Math.PI),
  story11Station('s11_board_l2', '좌측 도마 2 (C 썰기)', 'chopping_board', 'chopping_board', -2.04, 2.72, 0.84, Math.PI),
  story11Station('s11_board_r1', '우측 도마 1 (C 썰기)', 'chopping_board', 'chopping_board', 2.04, 2.72, 0.84, Math.PI),
  story11Station('s11_board_r2', '우측 도마 2 (C 썰기)', 'chopping_board', 'chopping_board', 2.72, 2.72, 0.84, Math.PI),
];

function perimeterAwareBox(id: string, x: number, z: number): StaticBoxXZ {
  const half = STORY11_ROOM_BOUNDS_DEV.stationHalfXZ;
  // Flush outer wall boxes against room bounds so chefs never slip behind perimeter counters.
  const minX = x <= -3.39 ? -STORY11_ROOM_BOUNDS_DEV.halfX : x - half;
  const maxX = x >= 3.39 ? STORY11_ROOM_BOUNDS_DEV.halfX : x + half;
  const minZ = z <= -2.71 ? -STORY11_ROOM_BOUNDS_DEV.halfZ : z - half;
  const maxZ = z + half;
  return { id, minX, maxX, minZ, maxZ };
}

/** Static movement colliders generated from the same Story 1-1 station layout source. */
export const STORY11_COLLIDERS: readonly StaticBoxXZ[] = [
  ...STORY11_INTERACTIVE_STATIONS.map((st) => perimeterAwareBox(st.stationId, st.position[0], st.position[2])),
  ...STORY11_CORNER_COUNTERS_DEV.map((c) => perimeterAwareBox(c.id, c.x, c.z)),
  {
    id: 's11_doorway_north',
    minX: -1.02,
    maxX: 1.02,
    minZ: -STORY11_ROOM_BOUNDS_DEV.halfZ,
    maxZ: -2.38,
  },
];

export function isStory11CourseWalkable(x: number, z: number): boolean {
  return (
    Math.abs(x) <= STORY11_ROOM_BOUNDS_DEV.halfX &&
    Math.abs(z) <= STORY11_ROOM_BOUNDS_DEV.halfZ
  );
}

/** Both chefs start in the open north aisles directly above the two central plate islands. */
export function getStory11CourseSpawnPose(actorId: string): IslandPlanarPose {
  if (actorId === 'chef_2') {
    return { x: 1.4, z: -1.35, yaw: 0 };
  }
  return { x: -1.4, z: -1.35, yaw: 0 };
}
