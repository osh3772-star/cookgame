/**
 * Story 3-3 orbiting-supply kitchen layout in shared DEV world coordinates.
 * The captured footage does not establish exact source-game dimensions or motion timing.
 */
export const STORY33_COURSE_ID = 'course_story_3_3_castle_orbit_pizza';
export const STORY33_RECIPE_IDS = ['base.pizza.cheese', 'base.pizza.pepperoni'] as const;
export const STORY33_GRID_STEP_DEV = 0.7;
export const STORY33_STATION_MODEL_TARGET_XZ_DEV = STORY33_GRID_STEP_DEV;

export interface Story33FloorRectDev {
  readonly id: 'main' | 'left_oven_alcove' | 'right_oven_alcove';
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function floorRect(
  id: Story33FloorRectDev['id'],
  x: number,
  z: number,
  width: number,
  depth: number
): Story33FloorRectDev {
  return {
    id,
    x,
    y: 0,
    z,
    width,
    depth,
    minX: x - width / 2,
    maxX: x + width / 2,
    minZ: z - depth / 2,
    maxZ: z + depth / 2
  };
}

/** Suggested central kitchen rectangle; all dimensions and Y0 are DEV. */
export const STORY33_MAIN_FLOOR_DEV = floorRect('main', 0, 0, 10.5, 5.6);

/** Lower corner oven alcoves extend the floor union; they are separate visual regions. */
export const STORY33_OVEN_ALCOVES_DEV: readonly Story33FloorRectDev[] = [
  floorRect('left_oven_alcove', -5.25, 2.1, 2.1, 1.4),
  floorRect('right_oven_alcove', 5.25, 2.1, 2.1, 1.4)
];

export const STORY33_FLOOR_RECTS_DEV: readonly Story33FloorRectDev[] = [
  STORY33_MAIN_FLOOR_DEV,
  ...STORY33_OVEN_ALCOVES_DEV
];

export const STORY33_MOVEMENT_BOUNDS_DEV = {
  minX: -6.3,
  maxX: 6.3,
  minZ: -2.8,
  maxZ: 2.8
} as const;

export const STORY33_VIEW_BOUNDS_DEV = {
  minX: -7.4,
  maxX: 7.4,
  minY: -1.4,
  maxY: 3.2,
  minZ: -4,
  maxZ: 4
} as const;

export const STORY33_ORBIT_PIVOT_DEV = { x: 0, y: 0, z: 0 } as const;
export const STORY33_INNER_CRATE_ORBIT_RADIUS_DEV = STORY33_GRID_STEP_DEV;
export const STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV = STORY33_GRID_STEP_DEV * 3;

export const STORY33_CRATE_STATION_IDS = {
  pepperoni: 's33_crate_pepperoni',
  dough: 's33_crate_dough',
  cheese: 's33_crate_cheese',
  tomato: 's33_crate_tomato'
} as const;

/** Only supply crate cells move; the inner plate and four cardinal blank counters stay fixed. */
export const STORY33_INNER_MOVING_STATION_IDS: readonly string[] = [
  STORY33_CRATE_STATION_IDS.pepperoni,
  STORY33_CRATE_STATION_IDS.dough
];
export const STORY33_OUTER_MOVING_STATION_IDS: readonly string[] = [
  STORY33_CRATE_STATION_IDS.cheese,
  STORY33_CRATE_STATION_IDS.tomato
];
export const STORY33_MOVING_STATION_IDS: readonly string[] = [
  ...STORY33_INNER_MOVING_STATION_IDS,
  ...STORY33_OUTER_MOVING_STATION_IDS
];

/** Initial world offsets relative to the shared pivot, exported for a later motion module. */
export const STORY33_INNER_CRATE_OFFSETS_DEV = [
  { stationId: STORY33_CRATE_STATION_IDS.pepperoni, x: 0, z: -STORY33_INNER_CRATE_ORBIT_RADIUS_DEV },
  { stationId: STORY33_CRATE_STATION_IDS.dough, x: 0, z: STORY33_INNER_CRATE_ORBIT_RADIUS_DEV }
] as const;

export const STORY33_OUTER_CRATE_OFFSETS_DEV = [
  { stationId: STORY33_CRATE_STATION_IDS.cheese, x: -STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV, z: 0 },
  { stationId: STORY33_CRATE_STATION_IDS.tomato, x: STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV, z: 0 }
] as const;

export const STORY33_ORBIT_OBSERVATION_DEV = {
  outer: {
    movement: 'tomato east-to-north; cheese west-to-south',
    triggerAndTiming: 'unmeasured'
  },
  inner: {
    movement: 'pepperoni north-to-east; dough south-to-west',
    triggerAndTiming: 'unmeasured'
  }
} as const;

export const STORY33_PLATE_IDS = {
  left: 's33_plate_left',
  center: 's33_plate_center',
  right: 's33_plate_right'
} as const;
export const STORY33_CARDINAL_PAD_IDS = {
  north: 's33_pad_north',
  east: 's33_pad_east',
  south: 's33_pad_south',
  west: 's33_pad_west'
} as const;
export const STORY33_SINK_ID = 's33_sink';
export const STORY33_PLATE_RETURN_ID = 's33_plate_return';
export const STORY33_SERVING_STATION_ID = 's33_serving';
export const STORY33_EXTINGUISHER_STAND_ID = 's33_extinguisher_stand';
