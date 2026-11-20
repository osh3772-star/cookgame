/**
 * Story 3-2 castle portal burger kitchen shared layout contract (`_DEV` proportions & elevations; NOT retail measurements).
 * Shared across course data (`Story32KitchenCourse.ts`), Opus bridge/portal motion, and visual construction.
 *
 * Key facts from Astra's inspection of `02/04/08/09/10`:
 * - Three fixed stone islands separated by `1.4` chasms (external dining hall, wall paintings, books, chandeliers are non-walkable scenery).
 * - Two north-wall portals (trigger + exit poses only; NOT interactive stations).
 * - Alternating left/right 4-stone stepping bridges across the two `1.4` chasms (fixed full span rects only; stone rise/fall unmeasured).
 */
export const STORY32_COURSE_ID = 'course_story_3_2_castle_portal_burger';
export const STORY32_RECIPE_IDS = [
  'base.burger.basic',
  'base.burger.cheese',
  'base.burger.cheese_lettuce'
] as const;
export const STORY32_GRID_STEP_DEV = 0.7;
export const STORY32_STATION_MODEL_TARGET_XZ_DEV = 0.7;
export const STORY32_CHASM_GAP_X_DEV = 1.4;

export type Story32IslandId = 'left' | 'center' | 'right';
export type Story32BridgeId = 'left_bridge' | 'right_bridge';
export type Story32PortalId = 'left_portal' | 'right_portal';

export interface Story32FloorRectDev {
  readonly id: Story32IslandId;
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

export interface Story32BridgeRectDev {
  readonly id: Story32BridgeId;
  readonly fromIsland: Story32IslandId;
  readonly toIsland: Story32IslandId;
  readonly stoneCount: 4;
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

export interface Story32PortalSpecDev {
  readonly id: Story32PortalId;
  readonly island: 'left' | 'right';
  readonly targetPortalId: Story32PortalId;
  readonly wallZ: number;
  readonly center: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
  };
  readonly triggerBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly exitPose: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly yaw: number;
  };
}

/** Left stone island (`4 x 6` tiles = `2.8 x 4.2`, `y = 0` DEV; `x in [-7.0, -4.2], z in [-2.8, 1.4]`). */
export const STORY32_LEFT_ISLAND_DEV: Story32FloorRectDev = {
  id: 'left',
  x: -5.6,
  y: 0,
  z: -0.7,
  width: 2.8,
  depth: 4.2,
  minX: -7.0,
  maxX: -4.2,
  minZ: -2.8,
  maxZ: 1.4
} as const;

/**
 * Center stone island (`8 x 7` tiles = `5.6 x 4.9`, `y = 0` DEV; `x in [-2.8, 2.8], z in [-2.8, 2.1]`).
 * Adjusted from `5.6 x 5.6 (0, 0)` draft so north edge `z = -2.8` aligns with Left/Right islands and
 * bottom Beef/Cheese bar extends `0.7` south past Left/Right (`1.4 -> 2.1`), matching `02/04/08/10`.
 */
export const STORY32_CENTER_ISLAND_DEV: Story32FloorRectDev = {
  id: 'center',
  x: 0,
  y: 0,
  z: -0.35,
  width: 5.6,
  depth: 4.9,
  minX: -2.8,
  maxX: 2.8,
  minZ: -2.8,
  maxZ: 2.1
} as const;

/** Right stone island (`4 x 6` tiles = `2.8 x 4.2`, `y = 0` DEV; `x in [4.2, 7.0], z in [-2.8, 1.4]`). */
export const STORY32_RIGHT_ISLAND_DEV: Story32FloorRectDev = {
  id: 'right',
  x: 5.6,
  y: 0,
  z: -0.7,
  width: 2.8,
  depth: 4.2,
  minX: 4.2,
  maxX: 7.0,
  minZ: -2.8,
  maxZ: 1.4
} as const;

export const STORY32_ISLANDS_DEV: Readonly<Record<Story32IslandId, Story32FloorRectDev>> = {
  left: STORY32_LEFT_ISLAND_DEV,
  center: STORY32_CENTER_ISLAND_DEV,
  right: STORY32_RIGHT_ISLAND_DEV
};

/** Full 4-stepping-stone span connecting Left (`x = -4.2`) <-> Center (`x = -2.8`) across `z in [-0.7, 0.7]`. */
export const STORY32_LEFT_BRIDGE_DEV: Story32BridgeRectDev = {
  id: 'left_bridge',
  fromIsland: 'left',
  toIsland: 'center',
  stoneCount: 4,
  x: -3.5,
  y: 0,
  z: 0,
  width: 1.4,
  depth: 1.4,
  minX: -4.2,
  maxX: -2.8,
  minZ: -0.7,
  maxZ: 0.7
} as const;

/** Full 4-stepping-stone span connecting Center (`x = 2.8`) <-> Right (`x = 4.2`) across `z in [-0.7, 0.7]`. */
export const STORY32_RIGHT_BRIDGE_DEV: Story32BridgeRectDev = {
  id: 'right_bridge',
  fromIsland: 'center',
  toIsland: 'right',
  stoneCount: 4,
  x: 3.5,
  y: 0,
  z: 0,
  width: 1.4,
  depth: 1.4,
  minX: 2.8,
  maxX: 4.2,
  minZ: -0.7,
  maxZ: 0.7
} as const;

/**
 * North-wall portal trigger centers and south-facing (`yaw = 0`) landing poses on Left and Right islands.
 * `exitPose` sits south of `triggerBounds` (`z = -1.75` vs `[-2.8, -2.3]`) so teleport arrival avoids retriggering.
 */
export const STORY32_PORTALS_DEV: Readonly<{
  readonly left: Story32PortalSpecDev;
  readonly right: Story32PortalSpecDev;
}> = {
  left: {
    id: 'left_portal',
    island: 'left',
    targetPortalId: 'right_portal',
    wallZ: -2.8,
    center: { x: -5.25, y: 0, z: -2.55 },
    triggerBounds: { minX: -5.6, maxX: -4.9, minZ: -2.8, maxZ: -2.3 },
    exitPose: { x: -5.25, y: 0, z: -1.75, yaw: 0 }
  },
  right: {
    id: 'right_portal',
    island: 'right',
    targetPortalId: 'left_portal',
    wallZ: -2.8,
    center: { x: 5.25, y: 0, z: -2.55 },
    triggerBounds: { minX: 4.9, maxX: 5.6, minZ: -2.8, maxZ: -2.3 },
    exitPose: { x: 5.25, y: 0, z: -1.75, yaw: 0 }
  }
} as const;

export const STORY32_MOVEMENT_BOUNDS_DEV = {
  minX: -7.0,
  maxX: 7.0,
  minZ: -2.8,
  maxZ: 2.1
} as const;

export const STORY32_VIEW_BOUNDS_DEV = {
  minX: -8.2,
  maxX: 8.2,
  minY: -1.6,
  maxY: 3.4,
  minZ: -4.2,
  maxZ: 3.4
} as const;

/** Station ID constants; `s32_extinguisher_stand` preserves DEV slot while red object function awaits confirmation. */
export const STORY32_PLATE_RETURN_ID = 's32_plate_return';
export const STORY32_SERVING_STATION_ID = 's32_serving';
export const STORY32_EXTINGUISHER_STAND_ID = 's32_extinguisher_stand';
