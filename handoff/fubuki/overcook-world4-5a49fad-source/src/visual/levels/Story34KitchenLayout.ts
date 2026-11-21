/** Story 3-4: three fixed kitchen regions joined by two portal pairs. All metric values are DEV. */
export const STORY34_COURSE_ID = 'course_story_3_4_castle_portal_burger';
export const STORY34_RECIPE_IDS = [
  'base.burger.basic', 'base.burger.cheese', 'base.burger.lettuce_tomato',
  'base.burger.cheese_lettuce'
] as const;
export const STORY34_GRID_STEP_DEV = 0.7;
export const STORY34_STATION_MODEL_TARGET_XZ_DEV = STORY34_GRID_STEP_DEV;
export type Story34RegionId = 'left' | 'center' | 'right';
export type Story34PortalId = 'cyan_outer' | 'cyan_inner' | 'purple_inner' | 'purple_outer';
export type Story34PortalPairId = 'cyan' | 'purple';

export interface Story34FloorRectDev {
  readonly id: string;
  readonly region: Story34RegionId;
  readonly x: number; readonly y: number; readonly z: number;
  readonly width: number; readonly depth: number;
  readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number;
}

function rect(id: string, region: Story34RegionId, x: number, y: number, z: number, width: number, depth: number): Story34FloorRectDev {
  const rounded = (n: number) => Number(n.toFixed(4));
  return { id, region, x, y, z, width, depth,
    minX: rounded(x - width / 2), maxX: rounded(x + width / 2),
    minZ: rounded(z - depth / 2), maxZ: rounded(z + depth / 2) };
}

/** Apparent central enclosure elevation is authored, not measured from the perspective video. */
export const STORY34_CENTER_FLOOR_Y_DEV = 0.7;
export const STORY34_CENTER_FLOOR_DEV = rect('center_enclosure', 'center', 0, STORY34_CENTER_FLOOR_Y_DEV, -1.05, 4.2, 3.5);
export const STORY34_LEFT_FLOOR_SLABS_DEV = [
  rect('left_north', 'left', -3.85, 0, -0.7, 3.5, 2.8),
  rect('left_south', 'left', -3.15, 0, 2.1, 4.9, 2.8)
] as const;
export const STORY34_RIGHT_FLOOR_SLABS_DEV = [
  rect('right_north', 'right', 3.85, 0, -0.7, 3.5, 2.8),
  rect('right_south', 'right', 3.15, 0, 2.1, 4.9, 2.8)
] as const;
export const STORY34_FLOOR_RECTS_DEV: readonly Story34FloorRectDev[] = [
  ...STORY34_LEFT_FLOOR_SLABS_DEV, STORY34_CENTER_FLOOR_DEV, ...STORY34_RIGHT_FLOOR_SLABS_DEV
];
export const STORY34_SOUTH_CHASM_DEV = { minX: -0.7, maxX: 0.7, minZ: 0.7, maxZ: 3.5 } as const;

/** Collision and visual consumers share these enclosing walls; no walkable stair/bridge is present. */
export const STORY34_CENTER_WALLS_DEV = [
  { id: 's34_center_west_wall', minX: -2.16, maxX: -2.04, minZ: -2.8, maxZ: 0.76 },
  { id: 's34_center_east_wall', minX: 2.04, maxX: 2.16, minZ: -2.8, maxZ: 0.76 },
  { id: 's34_center_south_wall', minX: -2.16, maxX: 2.16, minZ: 0.64, maxZ: 0.76 }
] as const;

export interface Story34PortalSpecDev {
  readonly id: Story34PortalId;
  readonly pairId: Story34PortalPairId;
  readonly region: Story34RegionId;
  readonly targetPortalId: Story34PortalId;
  readonly color: number;
  readonly center: { readonly x: number; readonly y: number; readonly z: number };
  readonly triggerRadius: number;
  /** This endpoint's local landing pose. To transfer here, use the target endpoint's exitPose. */
  readonly exitPose: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number };
}

function portal(id: Story34PortalId, pairId: Story34PortalPairId, region: Story34RegionId,
  targetPortalId: Story34PortalId, x: number, y: number, z: number): Story34PortalSpecDev {
  return { id, pairId, region, targetPortalId, color: pairId === 'cyan' ? 0x33e8ee : 0x9f6dff,
    center: { x, y, z }, triggerRadius: 0.26,
    exitPose: { x: region === 'center' ? Math.sign(x) * 1.4 : x, y, z: Number((z + 0.8).toFixed(4)), yaw: 0 } };
}

/** Pairs observed in source playback; contact radius, exits and cooldown are authored DEV policies. */
export const STORY34_PORTALS_DEV: Readonly<Record<Story34PortalId, Story34PortalSpecDev>> = {
  cyan_outer: portal('cyan_outer', 'cyan', 'left', 'cyan_inner', -4.55, 0, -1.85),
  cyan_inner: portal('cyan_inner', 'cyan', 'center', 'cyan_outer', -1.75, STORY34_CENTER_FLOOR_Y_DEV, -2.55),
  purple_inner: portal('purple_inner', 'purple', 'center', 'purple_outer', 1.75, STORY34_CENTER_FLOOR_Y_DEV, -2.55),
  purple_outer: portal('purple_outer', 'purple', 'right', 'purple_inner', 4.55, 0, -1.85)
};
export const STORY34_PORTAL_PAIR_IDS = {
  cyan: ['cyan_outer', 'cyan_inner'], purple: ['purple_outer', 'purple_inner']
} as const;
export const STORY34_PORTAL_COOLDOWN_SECONDS_DEV = 1;

export const STORY34_PLATE_RETURN_ID = 's34_plate_return';
export const STORY34_SERVING_STATION_ID = 's34_serving';
export const STORY34_SINK_ID = 's34_sink';
export const STORY34_EXTINGUISHER_STAND_ID = 's34_extinguisher_stand';
export const STORY34_MOVEMENT_BOUNDS_DEV = { minX: -5.6, maxX: 5.6, minZ: -2.8, maxZ: 3.5 } as const;
export const STORY34_VIEW_BOUNDS_DEV = { minX: -6.8, maxX: 6.8, minY: -1.7, maxY: 3.5, minZ: -4.2, maxZ: 4.5 } as const;
