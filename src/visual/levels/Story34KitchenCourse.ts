/** Fixed Story3-4 course data. Source footage establishes equipment/recipes; metric/timing values remain DEV. */
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY34_CENTER_FLOOR_Y_DEV, STORY34_COURSE_ID, STORY34_RECIPE_IDS,
  STORY34_GRID_STEP_DEV, STORY34_FLOOR_RECTS_DEV, STORY34_CENTER_WALLS_DEV,
  STORY34_PORTALS_DEV, STORY34_MOVEMENT_BOUNDS_DEV, STORY34_VIEW_BOUNDS_DEV,
  STORY34_PLATE_RETURN_ID, STORY34_SERVING_STATION_ID, STORY34_SINK_ID,
  STORY34_EXTINGUISHER_STAND_ID, type Story34RegionId
} from './Story34KitchenLayout';
export * from './Story34KitchenLayout';

export const STORY34_COURSE_TITLE_KO = '스토리 3-4 · 두 포털의 버거 주방';
export const STORY34_CRATE_INGREDIENTS = ['tomato', 'cheese', 'beef', 'burger_bun', 'lettuce'] as const;
export const STORY34_ROUND_DURATION_SECONDS_DEV = 240;
export const STORY34_REQUIRES_WASH_ON_RETURN = true;
export const STORY34_WASH_DURATION_TICKS_DEV = 2;
export const STORY34_RETURN_DELAY_TICKS_DEV = 4;
export const STORY34_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [-5.25, 2.45];
export const STORY34_EXT_SLOT_DEV = {
  stationId: STORY34_EXTINGUISHER_STAND_ID,
  worldXZ: STORY34_EXTINGUISHER_STAND_XZ_DEV,
  status: 'unconfirmed_red_prop',
  note: 'Red source prop function unconfirmed; fire-extinguisher placement is DEV only.'
} as const;

type StationOptions = Pick<Kitchen34StationPlacement, 'initialContainer' | 'defaultCrateIngredientId'>;
interface RegionStation { readonly region: Story34RegionId; readonly placement: Kitchen34StationPlacement; }
function station(region: Story34RegionId, id: string, labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'], equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number, z: number, rotationY = 0, options: StationOptions = {}): RegionStation {
  const y = region === 'center' ? STORY34_CENTER_FLOOR_Y_DEV : 0;
  const workHeight = simKind === 'hob' ? 0.864 : simKind === 'serving_station' ? 0.869 : simKind === 'counter' ? 0.8 : 0.84;
  return { region, placement: { stationId: id, labelKo, simKind, equipmentKey,
    position: [x, y, z], workPoint: [x, Number((y + workHeight).toFixed(4)), z], rotationY, ...options } };
}
const counter = (region: Story34RegionId, id: string, x: number, z: number, rotationY = 0) =>
  station(region, id, '빈 작업대', 'counter', 'counter', x, z, rotationY);

const leftStations: readonly RegionStation[] = [
  counter('left', 's34_left_board_north', -2.45, -1.75, Math.PI / 2),
  station('left', 's34_board_1', '도마 1', 'chopping_board', 'chopping_board', -2.45, -1.05, Math.PI / 2),
  counter('left', 's34_left_board_middle', -2.45, -0.35, Math.PI / 2),
  station('left', 's34_board_2', '도마 2', 'chopping_board', 'chopping_board', -2.45, 0.35, Math.PI / 2),
  station('left', 's34_plate_1', '접시 작업대 1', 'counter', 'counter', -5.25, 1.05, Math.PI / 2,
    { initialContainer: { containerId: 'plate_1', kind: 'plate' } }),
  station('left', 's34_plate_2', '접시 작업대 2', 'counter', 'counter', -5.25, 1.75, Math.PI / 2,
    { initialContainer: { containerId: 'plate_2', kind: 'plate' } }),
  station('left', STORY34_EXTINGUISHER_STAND_ID, '붉은 물체 위치 (DEV 기능)', 'counter', 'counter', -5.25, 2.45, Math.PI / 2),
  counter('left', 's34_left_bottom_corner', -5.25, 3.15, Math.PI),
  station('left', 's34_pan_1', '팬 화구 1', 'hob', 'pan_hob', -4.55, 3.15, Math.PI,
    { initialContainer: { containerId: 'pan_1', kind: 'pan' } }),
  counter('left', 's34_left_bottom_work_1', -3.85, 3.15, Math.PI),
  station('left', 's34_pan_2', '팬 화구 2', 'hob', 'pan_hob', -3.15, 3.15, Math.PI,
    { initialContainer: { containerId: 'pan_2', kind: 'pan' } }),
  counter('left', 's34_left_bottom_work_2', -2.45, 3.15, Math.PI),
  station('left', 's34_pan_3', '팬 화구 3', 'hob', 'pan_hob', -1.75, 3.15, Math.PI,
    { initialContainer: { containerId: 'pan_3', kind: 'pan' } }),
  counter('left', 's34_left_bottom_end', -1.05, 3.15, Math.PI)
];
const rightStations: readonly RegionStation[] = [
  counter('right', 's34_sink_north_work', 2.45, -1.75, -Math.PI / 2),
  station('right', STORY34_SINK_ID, '싱크대', 'sink', 'sink', 2.45, -0.7, -Math.PI / 2),
  counter('right', 's34_sink_south_work', 2.45, 0.35, -Math.PI / 2),
  station('right', 's34_trash', '쓰레기통', 'trash_bin', 'dlc_appliance', 5.25, 1.05, -Math.PI / 2),
  station('right', 's34_plate_3', '접시 작업대 3', 'counter', 'counter', 5.25, 1.75, -Math.PI / 2,
    { initialContainer: { containerId: 'plate_3', kind: 'plate' } }),
  station('right', 's34_plate_4', '접시 작업대 4', 'counter', 'counter', 5.25, 2.45, -Math.PI / 2,
    { initialContainer: { containerId: 'plate_4', kind: 'plate' } }),
  counter('right', 's34_right_bottom_start', 1.05, 3.15, Math.PI),
  ...STORY34_CRATE_INGREDIENTS.map((ingredient, i) => station('right', 's34_crate_' + ingredient,
    ['토마토 상자', '치즈 상자', '소고기 상자', '버거 번 상자', '양상추 상자'][i],
    'ingredient_crate', 'crate', Number((1.75 + i * STORY34_GRID_STEP_DEV).toFixed(4)), 3.15, Math.PI,
    { defaultCrateIngredientId: ingredient })),
  counter('right', 's34_right_bottom_corner', 5.25, 3.15, Math.PI)
];
const centerStations: readonly RegionStation[] = [
  station('center', STORY34_PLATE_RETURN_ID, '더러운 접시 반환대', 'return_station', 'return', -1.05, -2.45),
  station('center', STORY34_SERVING_STATION_ID, '배식구', 'serving_station', 'serving', 0.35, -2.45),
  ...[-1.4, -0.7, 0, 0.7, 1.4].map((x, i) => counter('center', 's34_center_work_' + (i + 1), x, 0.35, Math.PI))
];
const entries: readonly RegionStation[] = [...leftStations, ...centerStations, ...rightStations];
export const STORY34_STATIONS: readonly Kitchen34StationPlacement[] = entries.map(e => e.placement);
export const STORY34_STATION_REGION_BY_ID: Readonly<Record<string, Story34RegionId>> =
  Object.fromEntries(entries.map(e => [e.placement.stationId, e.region]));
export const STORY34_STATION_IDS_BY_REGION = {
  left: leftStations.map(e => e.placement.stationId), center: centerStations.map(e => e.placement.stationId),
  right: rightStations.map(e => e.placement.stationId)
} as const;

export const STORY34_DOUBLE_SPAN_MODELS_DEV = {
  [STORY34_SINK_ID]: { spanX: 0.7, spanZ: 1.4, rotationY: -Math.PI / 2 },
  [STORY34_SERVING_STATION_ID]: { spanX: 1.4, spanZ: 0.7, rotationY: 0 }
} as const;
export const STORY34_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<Record<string, readonly [number, number]>> = {
  [STORY34_SINK_ID]: [0.35, 0.7], [STORY34_SERVING_STATION_ID]: [0.7, 0.35]
};
export const STORY34_COLLISION_BOXES: readonly StaticBoxXZ[] = STORY34_STATIONS.map(s => {
  const [hx, hz] = STORY34_DOUBLE_SPAN_STATION_HALF_XZ_DEV[s.stationId] ?? [0.35, 0.35];
  const r = (n: number) => Number(n.toFixed(4));
  return { id: s.stationId, minX: r(s.position[0] - hx), maxX: r(s.position[0] + hx),
    minZ: r(s.position[2] - hz), maxZ: r(s.position[2] + hz) };
});

export interface Story34SpawnPose { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number; }
export const STORY34_SPAWN_POSES_DEV: readonly Story34SpawnPose[] = [
  { x: -3.5, y: 0, z: -0.35, yaw: 0 }, { x: 3.5, y: 0, z: -0.35, yaw: 0 },
  { x: -2.1, y: 0, z: 2.1, yaw: Math.PI }, { x: 2.1, y: 0, z: 2.1, yaw: Math.PI }
];
export function getStory34SpawnForIndex(index: number): Story34SpawnPose {
  const n = Number.isFinite(index) ? Math.max(0, Math.floor(index)) % STORY34_SPAWN_POSES_DEV.length : 0;
  return { ...STORY34_SPAWN_POSES_DEV[n] };
}
export function getStory34CourseSpawnPose(actorId: string): Story34SpawnPose {
  const n = Number(actorId.match(/(\d+)$/)?.[1] ?? 1);
  return getStory34SpawnForIndex(Math.max(0, n - 1));
}
export const STORY34_COURSE_METADATA = {
  courseId: STORY34_COURSE_ID, titleKo: STORY34_COURSE_TITLE_KO, recipeIds: STORY34_RECIPE_IDS,
  crateIngredients: STORY34_CRATE_INGREDIENTS, initialPlateCount: 4, initialPanCount: 3,
  plateReturnId: STORY34_PLATE_RETURN_ID, servingStationId: STORY34_SERVING_STATION_ID,
  sinkId: STORY34_SINK_ID, requiresWashOnReturn: STORY34_REQUIRES_WASH_ON_RETURN,
  washDurationTicksDev: STORY34_WASH_DURATION_TICKS_DEV, returnDelayTicksDev: STORY34_RETURN_DELAY_TICKS_DEV,
  roundDurationSecondsDev: STORY34_ROUND_DURATION_SECONDS_DEV, timerStartRule: 'round_start',
  floorRectsDev: STORY34_FLOOR_RECTS_DEV, centerWallsDev: STORY34_CENTER_WALLS_DEV,
  heightStatus: 'central_enclosure_height_authored_dev_not_measured', portalsDev: STORY34_PORTALS_DEV,
  movingStations: false, extSlotDev: STORY34_EXT_SLOT_DEV,
  movementBounds: STORY34_MOVEMENT_BOUNDS_DEV, viewBounds: STORY34_VIEW_BOUNDS_DEV
} as const;
