/** Story 1-3 layout input. All metric coordinates are authored DEV values, not retail measurements. */
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';

export const STORY13_COURSE_ID = 'course_story_1_3_sushi_wash';
export const STORY13_RECIPE_IDS = ['base.sashimi.shrimp', 'base.sushi.cucumber'] as const;
export const STORY13_ROOM_BOUNDS_DEV = { halfX: 3.9, halfZ: 3.5, gridStep: 0.63, stationHalfXZ: 0.315 } as const;
export const STORY13_STATION_MODEL_TARGET_XZ_DEV = 0.63;
export const STORY13_PLATE_RETURN_ID = 's13_plate_return';
export const STORY13_EXTINGUISHER_STAND_ID = 's13_extinguisher_stand';
export const STORY13_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [0.63, -2.52];
export const STORY13_FLOOR_DRAINS_DEV: ReadonlyArray<readonly [number, number]> = [[1.89, -0.1]];
export const STORY13_PLANTERS_DEV: ReadonlyArray<readonly [number, number]> = [[-1.89, 1.26], [1.26, 2.52]];
export const STORY13_THROW_ROOM_CLAMP_XZ_DEV = { minX: -3.6, maxX: 3.6, minZ: -3.2, maxZ: 3.2 } as const;

type Station = Kitchen34StationPlacement;
function station(
  stationId: string, labelKo: string, simKind: Station['simKind'], equipmentKey: Station['equipmentKey'],
  x: number, z: number, rotationY = 0,
  initialContainer?: Station['initialContainer'], defaultCrateIngredientId?: string,
): Station {
  const workY = simKind === 'hob' ? 0.864 : simKind === 'serving_station' ? 0.869 : simKind === 'counter' ? 0.8 : 0.84;
  return {
    stationId, labelKo, simKind, equipmentKey, position: [x, 0, z], workPoint: [x, workY, z], rotationY,
    ...(initialContainer ? { initialContainer } : {}),
    ...(defaultCrateIngredientId ? { defaultCrateIngredientId } : {}),
  };
}
const counter = (id: string, x: number, z: number, rotation = 0): Station =>
  station(id, '작업대', 'counter', 'counter', x, z, rotation);
const plateCounter = (id: string, plate: string, x: number, z: number, rotation = 0): Station =>
  station(id, '접시 작업대', 'counter', 'counter', x, z, rotation, { containerId: plate, kind: 'plate' });

// Fixed topology: left inverted U, narrow left plating island, right hob/ingredient bank,
// detached lower-right sink. The bottom connection between bays is intentionally open.
export const STORY13_INTERACTIVE_STATIONS: readonly Station[] = [
  counter('s13_corner_nw', -3.78, -2.52),
  station('s13_board_1', '도마 1', 'chopping_board', 'chopping_board', -3.15, -2.52),
  counter('s13_north_counter_1', -2.52, -2.52),
  station('s13_board_2', '도마 2', 'chopping_board', 'chopping_board', -1.89, -2.52),
  counter('s13_north_counter_2', -1.26, -2.52),
  station('s13_board_3', '도마 3', 'chopping_board', 'chopping_board', -0.63, -2.52),
  counter('s13_divider_north', 0, -2.52),
  ...[-1.89, -1.26, -0.63, 0, 0.63, 1.26].map((z, i) => counter(`s13_divider_${i + 1}`, 0, z)),
  station('s13_trash', '쓰레기통', 'trash_bin', 'counter', 0, 1.89),

  counter('s13_left_upper', -3.78, -1.89, Math.PI / 2),
  station('s13_crate_rice', '쌀 상자', 'ingredient_crate', 'crate', -3.78, -1.26, Math.PI / 2, undefined, 'rice'),
  station('s13_crate_shrimp', '새우 상자', 'ingredient_crate', 'crate', -3.78, -0.63, Math.PI / 2, undefined, 'shrimp'),
  station('s13_crate_nori', '김 상자', 'ingredient_crate', 'crate', -3.78, 0, Math.PI / 2, undefined, 'nori'),
  station('s13_serving', '배식구', 'serving_station', 'serving', -3.78, 0.945, Math.PI / 2),

  plateCounter('s13_island_plate_1', 'plate_1', -1.89, -0.63),
  counter('s13_island_middle', -1.89, 0),
  plateCounter('s13_island_plate_2', 'plate_2', -1.89, 0.63),

  counter(STORY13_EXTINGUISHER_STAND_ID, 0.63, -2.52),
  ...[1.26, 1.89, 2.52].map((x, i) => station(
    `s13_hob_${i + 1}`, `냄비 화구 ${i + 1}`, 'hob', 'hob', x, -2.52, 0,
    { containerId: `pot_${i + 1}`, kind: 'pot' },
  )),
  counter('s13_corner_ne', 3.15, -2.52),
  counter('s13_right_upper', 3.15, -1.89, -Math.PI / 2),
  plateCounter('s13_right_plate_3', 'plate_3', 3.15, -1.26, -Math.PI / 2),
  station('s13_crate_cucumber', '오이 상자', 'ingredient_crate', 'crate', 3.15, -0.63, -Math.PI / 2, undefined, 'cucumber'),
  counter('s13_right_middle', 3.15, 0, -Math.PI / 2),
  plateCounter('s13_right_plate_4', 'plate_4', 3.15, 0.63, -Math.PI / 2),
  counter('s13_right_end', 3.15, 1.26, -Math.PI / 2),

  counter('s13_sink_drainer', 1.26, 1.89),
  station('s13_sink', '싱크대', 'sink', 'sink', 1.89, 1.89),
  station(STORY13_PLATE_RETURN_ID, '접시 반환대', 'return_station', 'return', 2.52, 1.89),
];

function stationBox(st: Station): StaticBoxXZ {
  const [x, , z] = st.position;
  const half = STORY13_ROOM_BOUNDS_DEV.stationHalfXZ;
  const servingHalfZ = st.stationId === 's13_serving' ? 0.63 : half;
  return {
    id: st.stationId,
    minX: x <= -3.77 ? -3.9 : x - half,
    maxX: x >= 3.14 ? 3.9 : x + half,
    minZ: z <= -2.51 ? -3.5 : z - servingHalfZ,
    maxZ: z + servingHalfZ,
  };
}

export const STORY13_COLLIDERS: readonly StaticBoxXZ[] = [
  ...STORY13_INTERACTIVE_STATIONS.map(stationBox),
  ...STORY13_PLANTERS_DEV.map(([x, z], i) => ({
    id: `s13_planter_${i + 1}`, minX: x - 0.24, maxX: x + 0.24, minZ: z - 0.24, maxZ: z + 0.24,
  })),
];

export function isStory13CourseWalkable(x: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) <= 3.9 && Math.abs(z) <= 3.5;
}

export function getStory13CourseSpawnPose(actorId: string): IslandPlanarPose {
  return actorId === 'chef_2' ? { x: 1.89, z: -1.35, yaw: Math.PI } : { x: -1.0, z: -1.35, yaw: Math.PI };
}
