/**
 * Authored development course layout for Story 1-2 ("스토리 1-2 · 물가의 초밥 주방"), based on
 * Stage 18 reference observations (`story12-reference-notes.md`). Center crate order from left to
 * right is Rice -> Fish -> Nori. All coordinates, collider boxes, spawns, and clean-plate return
 * behavior are `_DEV` values only — NOT retail measurements, speeds, timings, or rules.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';

export const STORY12_COURSE_ID = 'course_story_1_2_sushi';

// Authored development dimensions aligned inside global bounds x in [-3.9, +3.9], z in [-3.5, +3.5].
export const STORY12_ROOM_BOUNDS_DEV = {
  halfX: 3.9,
  halfZ: 3.5,
  gridStep: 0.68,
  stationHalfXZ: 0.34,
} as const;

export const STORY12_THROW_ROOM_CLAMP_XZ_DEV = {
  minX: -3.38,
  maxX: 3.38,
  minZ: -3.06,
  maxZ: 3.06,
} as const;

export const STORY12_PLATE_RETURN_SPOT_XZ_DEV: readonly [number, number] = [1.7, -2.72];
export const STORY12_EXTINGUISHER_STAND_ID = 's12_extinguisher_stand';
export const STORY12_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [-3.06, -2.72];
export const STORY12_FLOOR_DRAIN_XZ_DEV: readonly [number, number] = [-2.38, 1.36];

function story12Station(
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
 * Interactive stations for Story 1-2:
 * - Center 3-crate island (left-to-right: rice, fish, nori) with wide left/right/top/bottom aisles
 * - Top row: empty counter, 3 chopping boards, 2 clean plate slots, purple plate return, serving pass, end counter
 * - Bottom row: left empty counters, center-left trash bin, plate 3, 3 burner+pot slots, plate 4, end counter
 * - Top-left red fire extinguisher sits on a decorative corner stand (not a fake interactive station)
 */
export const STORY12_INTERACTIVE_STATIONS: readonly Kitchen34StationPlacement[] = [
  // Center island: strictly Rice -> Fish -> Nori left to right
  story12Station(
    's12_crate_rice',
    '쌀 상자',
    'ingredient_crate',
    'crate',
    -0.68,
    0.0,
    0.8,
    0,
    { defaultCrateIngredientId: 'rice' }
  ),
  story12Station(
    's12_crate_fish',
    '생선 상자',
    'ingredient_crate',
    'crate',
    0.0,
    0.0,
    0.8,
    0,
    { defaultCrateIngredientId: 'fish' }
  ),
  story12Station(
    's12_crate_nori',
    '김 상자',
    'ingredient_crate',
    'crate',
    0.68,
    0.0,
    0.8,
    0,
    { defaultCrateIngredientId: 'nori' }
  ),

  // Top row (z = -2.72): work counter, 3 chopping boards, 2 plates, plate return, serving pass, right counter
  story12Station('s12_counter_tl', '상단 좌측 작업대', 'counter', 'counter', -2.38, -2.72, 0.8, 0),
  story12Station('s12_board_1', '도마 1 (C 썰기)', 'chopping_board', 'chopping_board', -1.7, -2.72, 0.84, 0),
  story12Station('s12_board_2', '도마 2 (C 썰기)', 'chopping_board', 'chopping_board', -1.02, -2.72, 0.84, 0),
  story12Station('s12_board_3', '도마 3 (C 썰기)', 'chopping_board', 'chopping_board', -0.34, -2.72, 0.84, 0),
  story12Station('s12_counter_plate_1', '상단 접시 작업대 1', 'counter', 'counter', 0.34, -2.72, 0.8, 0, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' },
  }),
  story12Station('s12_counter_plate_2', '상단 접시 작업대 2', 'counter', 'counter', 1.02, -2.72, 0.8, 0, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' },
  }),
  story12Station('s12_plate_return', '접시 반환대', 'return_station', 'return', 1.7, -2.72, 0.84, 0),
  story12Station('s12_serving', '배식대', 'serving_station', 'serving', 2.38, -2.72, 0.869, 0),
  story12Station('s12_counter_tr', '상단 우측 작업대', 'counter', 'counter', 3.06, -2.72, 0.8, 0),

  // Bottom row (z = +2.72): 3 work counters, trash bin, plate 3, 3 hobs+pots, plate 4, end counter
  story12Station('s12_counter_bl1', '하단 좌측 작업대 1', 'counter', 'counter', -3.06, 2.72, 0.8, Math.PI),
  story12Station('s12_counter_bl2', '하단 좌측 작업대 2', 'counter', 'counter', -2.38, 2.72, 0.8, Math.PI),
  story12Station('s12_counter_bl3', '하단 좌측 작업대 3', 'counter', 'counter', -1.7, 2.72, 0.8, Math.PI),
  story12Station('s12_trash', '쓰레기통 (폐기)', 'trash_bin', 'counter', -1.02, 2.72, 0.8, Math.PI),
  story12Station('s12_counter_plate_3', '하단 접시 작업대 3', 'counter', 'counter', -0.34, 2.72, 0.8, Math.PI, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' },
  }),
  story12Station('s12_hob_1', '냄비 화구 1 (삶기)', 'hob', 'hob', 0.34, 2.72, 0.864, Math.PI, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' },
  }),
  story12Station('s12_hob_2', '냄비 화구 2 (삶기)', 'hob', 'hob', 1.02, 2.72, 0.864, Math.PI, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' },
  }),
  story12Station('s12_hob_3', '냄비 화구 3 (삶기)', 'hob', 'hob', 1.7, 2.72, 0.864, Math.PI, {
    initialContainer: { containerId: 'pot_3', kind: 'pot' },
  }),
  story12Station('s12_counter_plate_4', '하단 접시 작업대 4', 'counter', 'counter', 2.38, 2.72, 0.8, Math.PI, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' },
  }),
  story12Station('s12_counter_br', '하단 우측 작업대', 'counter', 'counter', 3.06, 2.72, 0.8, Math.PI),
];

function perimeterAwareBox(id: string, x: number, z: number): StaticBoxXZ {
  const half = STORY12_ROOM_BOUNDS_DEV.stationHalfXZ;
  const minZ = z <= -2.71 ? -STORY12_ROOM_BOUNDS_DEV.halfZ : z - half;
  const maxZ = z >= 2.71 ? STORY12_ROOM_BOUNDS_DEV.halfZ : z + half;
  return {
    id,
    minX: x - half,
    maxX: x + half,
    minZ,
    maxZ,
  };
}

/** Static movement colliders generated from the same Story 1-2 kitchen layout source. */
export const STORY12_COLLIDERS: readonly StaticBoxXZ[] = [
  ...STORY12_INTERACTIVE_STATIONS.map((st) => perimeterAwareBox(st.stationId, st.position[0], st.position[2])),
  perimeterAwareBox(
    STORY12_EXTINGUISHER_STAND_ID,
    STORY12_EXTINGUISHER_STAND_XZ_DEV[0],
    STORY12_EXTINGUISHER_STAND_XZ_DEV[1]
  ),
  {
    id: 's12_wall_west',
    minX: -STORY12_ROOM_BOUNDS_DEV.halfX,
    maxX: -3.4,
    minZ: -STORY12_ROOM_BOUNDS_DEV.halfZ,
    maxZ: STORY12_ROOM_BOUNDS_DEV.halfZ,
  },
  {
    id: 's12_wall_east',
    minX: 3.4,
    maxX: STORY12_ROOM_BOUNDS_DEV.halfX,
    minZ: -STORY12_ROOM_BOUNDS_DEV.halfZ,
    maxZ: STORY12_ROOM_BOUNDS_DEV.halfZ,
  },
];

export function isStory12CourseWalkable(x: number, z: number): boolean {
  return (
    Math.abs(x) <= STORY12_ROOM_BOUNDS_DEV.halfX &&
    Math.abs(z) <= STORY12_ROOM_BOUNDS_DEV.halfZ
  );
}

/** Two chefs start in open walkways matching the 00:14 reference: upper-left before boards & right of center crates. */
export function getStory12CourseSpawnPose(actorId: string): IslandPlanarPose {
  if (actorId === 'chef_2') {
    return { x: 2.05, z: 0.1, yaw: 0 };
  }
  return { x: -1.7, z: -1.45, yaw: 0 };
}
