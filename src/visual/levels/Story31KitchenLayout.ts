/**
 * Story 3-1 castle pizza kitchen shared layout contract (`_DEV` proportions & elevations; NOT retail measurements).
 * Shared across course data (`Story31KitchenCourse.ts`), OMH castle visual, and Claude floor/stair collision.
 */
export const STORY31_COURSE_ID = 'course_story_3_1_castle_pizza';
export const STORY31_RECIPE_IDS = ['base.pizza.cheese'] as const;
export const STORY31_GRID_STEP_DEV = 0.7;
export const STORY31_STATION_MODEL_TARGET_XZ_DEV = 0.7;

export type Story31SurfaceId = 'main' | 'service';

/** Lower main stone kitchen floor (`~16 x 6` tiles, `y = 0`, `x in [-5.6, 5.6], z in [0.0, 4.2]`). */
export const STORY31_MAIN_FLOOR_DEV = {
  x: 0,
  y: 0,
  z: 2.1,
  width: 11.2,
  depth: 4.2
} as const;

/**
 * Walkable lower-floor slabs (Astra 07 final DEV): west part from the north wall, east part starts at
 * z = 0.7 because there is no passage behind the north-east oven/counter row. `STORY31_MAIN_FLOOR_DEV`
 * stays as the overall lower-floor bounds.
 */
export const STORY31_MAIN_FLOOR_SLABS_DEV = [
  { id: 's31_main_floor_west', x: -2.8, y: 0, z: 2.1, width: 5.6, depth: 4.2 },
  { id: 's31_main_floor_east', x: 2.8, y: 0, z: 2.45, width: 5.6, depth: 3.5 }
] as const;

/** Elevated upper-left tile service room (`~7 x 4` tiles, `y = 0.7`, `x in [-4.9, 0.0], z in [-4.2, -1.4]`). */
export const STORY31_SERVICE_FLOOR_DEV = {
  x: -2.45,
  y: 0.7,
  z: -2.8,
  width: 4.9,
  depth: 2.8
} as const;

/** Connecting stone stairs rising south-to-north from `MainFloor (y=0, z=0)` up to `ServiceFloor (y=0.7, z=-1.4)`. */
export const STORY31_STAIRS_DEV = {
  x: -0.7,
  z: -0.7,
  width: 1.4,
  depth: 1.4,
  minX: -1.4,
  maxX: 0,
  minZ: -1.4,
  maxZ: 0,
  southY: 0,
  northY: 0.7,
  slopePerUnitZ: -0.5
} as const;

export const STORY31_MOVEMENT_BOUNDS_DEV = {
  minX: -5.6,
  maxX: 5.6,
  minZ: -4.2,
  maxZ: 4.2
} as const;

export const STORY31_VIEW_BOUNDS_DEV = {
  minX: -6.8,
  maxX: 6.8,
  minY: -1.2,
  maxY: 3.4,
  minZ: -5.4,
  maxZ: 5.4
} as const;

/** Station ID constants; `s31_extinguisher_stand` keeps DEV extinguisher slot while original red glass bottle/device function remains unconfirmed. */
export const STORY31_PLATE_RETURN_ID = 's31_plate_return';
export const STORY31_SERVING_STATION_ID = 's31_serving';
export const STORY31_EXTINGUISHER_STAND_ID = 's31_extinguisher_stand';

/**
 * Purple circular dirty-plate return pad on south wall of `ServiceFloor` left of stairs
 * (`09_dirty_plate_return.png`).
 */
export const STORY31_PLATE_RETURN_SPOT_DEV = {
  id: STORY31_PLATE_RETURN_ID,
  status: 'confirmed_dirty_plate_return',
  surface: 'service' as Story31SurfaceId,
  x: -2.45,
  y: STORY31_SERVICE_FLOOR_DEV.y,
  z: -1.75,
  width: 0.7,
  depth: 0.7
} as const;

/**
 * Red-curtain serving hatch on east wall of `ServiceFloor` facing the guest dining hall
 * (`08_serving.png`: `+88 / +8 TIP`).
 */
export const STORY31_SERVING_SPOT_DEV = {
  id: STORY31_SERVING_STATION_ID,
  status: 'confirmed_serving_hatch',
  surface: 'service' as Story31SurfaceId,
  x: -0.35,
  y: STORY31_SERVICE_FLOOR_DEV.y,
  z: -2.8,
  width: 0.7,
  depth: 1.4,
  rotationY: -Math.PI / 2
} as const;

/**
 * Horizontal X-axis slide envelope (`_DEV` hold/travel timings; retail trigger, period, and speed unmeasured)
 * for the 3-chopping-board vertical divider (`s31_board_1..3` at `z = 1.75, 2.45, 3.15`; Astra 07 final DEV).
 * At both ends the bank touches the north and south counters; the passage changes only while it moves.
 * Floors, stairs, outer counters, ovens, sink, crates and the two left corner worktops remain fixed.
 */
export const STORY31_BOARD_SLIDE_DEV = {
  leftX: -2.45,
  rightX: 1.75,
  initialX: -2.45,
  zCenter: 2.45,
  width: 0.7,
  depth: 2.1,
  holdSeconds: 20,
  travelSeconds: 8
} as const;

/** @deprecated Use `STORY31_PLATE_RETURN_SPOT_DEV`; kept briefly until `Story31FloorGeometry.ts` drops interim wrapping. */
export const SERVICE_PAD_PENDING_DEV = STORY31_PLATE_RETURN_SPOT_DEV;

/** @deprecated Use `STORY31_SERVING_SPOT_DEV`; kept briefly until `Story31FloorGeometry.ts` drops interim wrapping. */
export const STORY31_SERVING_PROVISIONAL_DEV = STORY31_SERVING_SPOT_DEV;
