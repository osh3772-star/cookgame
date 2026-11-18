/** Story 4-1 fixed street-kitchen layout. All coordinates and extents are authored DEV values. */
export const STORY41_COURSE_ID = 'course_story_4_1_traffic_sushi';
export const STORY41_GRID_STEP_DEV = 0.7;
export const STORY41_STATION_HALF_GRID_DEV = STORY41_GRID_STEP_DEV / 2;
export const STORY41_FLOOR_TOP_Y_DEV = 0;

export const STORY41_RECIPE_IDS = [
  'base.sashimi.fish',
  'base.sashimi.shrimp',
  'base.sushi.cucumber',
  'base.sushi.fish',
  'base.sushi.mixed'
] as const;
export const STORY41_RECIPE_STATUS =
  'Source-observed fish/prawn sashimi and cucumber/fish/fish+cucumber sushi; no prawn sushi observed' as const;

export type Story41FloorAreaId = 'leftKitchen' | 'rightKitchen' | 'roadway' | 'southAccess';
export type Story41KitchenSide = 'leftKitchen' | 'rightKitchen';

export interface Story41AreaOffsetDev {
  readonly x: number;
  readonly z: number;
}

export interface Story41FloorRectDev {
  readonly id: string;
  readonly areaId: Story41FloorAreaId;
  readonly x: number;
  readonly z: number;
  readonly topY: number;
  readonly width: number;
  readonly depth: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function floorRect(
  id: string,
  areaId: Story41FloorAreaId,
  x: number,
  z: number,
  width: number,
  depth: number
): Story41FloorRectDev {
  const round = (value: number) => Number(value.toFixed(4));
  return {
    id,
    areaId,
    x,
    z,
    topY: STORY41_FLOOR_TOP_Y_DEV,
    width,
    depth,
    minX: round(x - width / 2),
    maxX: round(x + width / 2),
    minZ: round(z - depth / 2),
    maxZ: round(z + depth / 2)
  };
}

export const STORY41_LOCAL_FLOOR_RECTS_DEV: Readonly<
  Record<Story41FloorAreaId, Story41FloorRectDev>
> = {
  leftKitchen: floorRect('s41_left_kitchen_floor_local', 'leftKitchen', 0, 0, 8.4, 7),
  rightKitchen: floorRect('s41_right_kitchen_floor_local', 'rightKitchen', 0, 0, 8.4, 7),
  roadway: floorRect('s41_roadway_floor_local', 'roadway', 0, 0, 4.2, 21),
  southAccess: floorRect('s41_south_access_floor_local', 'southAccess', 0, 0, 21, 2.1)
};

/** These offsets only place fixed authored regions; no region moves during play. */
export const STORY41_AREA_OFFSETS_DEV: Readonly<
  Record<Story41FloorAreaId, Story41AreaOffsetDev>
> = {
  leftKitchen: { x: -6.3, z: 0 },
  rightKitchen: { x: 6.3, z: 0 },
  roadway: { x: 0, z: 0 },
  southAccess: { x: 0, z: 4.55 }
};

export function story41FloorRectAt(
  areaId: Story41FloorAreaId,
  offset: Story41AreaOffsetDev = STORY41_AREA_OFFSETS_DEV[areaId]
): Story41FloorRectDev {
  const local = STORY41_LOCAL_FLOOR_RECTS_DEV[areaId];
  return floorRect(
    `${local.id}_world`,
    areaId,
    local.x + offset.x,
    local.z + offset.z,
    local.width,
    local.depth
  );
}

export const STORY41_INITIAL_WORLD_FLOOR_RECTS_DEV: Readonly<
  Record<Story41FloorAreaId, Story41FloorRectDev>
> = {
  leftKitchen: story41FloorRectAt('leftKitchen'),
  rightKitchen: story41FloorRectAt('rightKitchen'),
  roadway: story41FloorRectAt('roadway'),
  southAccess: story41FloorRectAt('southAccess')
};
export const STORY41_FLOOR_RECTS_DEV = STORY41_INITIAL_WORLD_FLOOR_RECTS_DEV;

export const STORY41_MOVEMENT_BOUNDS_DEV = {
  minX: -10.5,
  maxX: 10.5,
  minZ: -7,
  maxZ: 7
} as const;
export const STORY41_THROW_BOUNDS_DEV = {
  minX: -10.15,
  maxX: 10.15,
  minZ: -6.65,
  maxZ: 6.65
} as const;
export const STORY41_VIEW_BOUNDS_DEV = {
  minX: -12,
  maxX: 12,
  minY: -1.4,
  maxY: 3.2,
  minZ: -11.5,
  maxZ: 11.5
} as const;

export const STORY41_ROAD_MARKINGS_DEV = {
  floorAreaId: 'roadway',
  centerlineX: 0,
  centerlineDashLength: 1.4,
  centerlineDashGap: 1.1,
  crosswalkCenterZ: -0.7,
  crosswalkWidthX: 3.5,
  crosswalkDepthZ: 1.05,
  vehicleLaneCentersX: [-0.75, 0.75]
} as const;

export const STORY41_STATION_IDS = {
  leftKitchen: {
    topCounterWest: 's41_left_top_counter_west',
    topCounterCenter: 's41_left_top_counter_center',
    topCounterHobWest: 's41_left_top_counter_hob_west',
    topCounterHobEast: 's41_left_top_counter_hob_east',
    topCounterEast: 's41_left_top_counter_east',
    topCounterEast2: 's41_left_top_counter_east_2',
    topCounterEast3: 's41_left_top_counter_east_3',
    hobNorth: 's41_left_hob_north',
    hobSouth: 's41_left_hob_south',
    boardNorth: 's41_left_board_north',
    boardSouth: 's41_left_board_south',
    sink: 's41_left_sink',
    cucumberCrate: 's41_left_cucumber_crate',
    plateOne: 's41_left_plate_1',
    plateTwo: 's41_left_plate_2',
    bottomCounterInner: 's41_left_bottom_counter_inner',
    bottomCounterCenter: 's41_left_bottom_counter_center',
    bottomCounterEast: 's41_left_bottom_counter_east',
    bottomCounterEast2: 's41_left_bottom_counter_east_2'
  },
  rightKitchen: {
    upperCounterCenter: 's41_right_upper_counter_center',
    upperCounterEast: 's41_right_upper_counter_east',
    cleanPlate: 's41_right_clean_plate',
    servingHatch: 's41_right_serving_hatch',
    dirtyPlateReturn: 's41_right_dirty_plate_return',
    lowerCounterEast: 's41_right_lower_counter_east',
    lowerCounterEast2: 's41_right_lower_counter_east_2'
  }
} as const;

export const STORY41_EXTINGUISHER_STAND_ID = 's41_right_extinguisher_stand';

export const STORY41_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  [STORY41_STATION_IDS.rightKitchen.servingHatch]: [
    STORY41_GRID_STEP_DEV,
    STORY41_STATION_HALF_GRID_DEV
  ]
};

export interface Story41BeltRegionDev {
  readonly beltId: string;
  readonly areaId: Story41KitchenSide;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly raisedSurfaceYDev: number;
  readonly direction: { readonly x: number; readonly z: number };
  readonly ingredientIds: readonly string[];
  readonly directTraversalStatus: 'unconfirmed';
}

export const STORY41_BELT_LOCAL_REGIONS_DEV: Readonly<
  Record<'leftSupply' | 'rightSupply', Story41BeltRegionDev>
> = {
  leftSupply: {
    beltId: 's41_left_supply_belt',
    areaId: 'leftKitchen',
    x: -3.5,
    z: 0,
    width: STORY41_GRID_STEP_DEV,
    depth: 4.2,
    raisedSurfaceYDev: 0.18,
    direction: { x: 0, z: -1 },
    ingredientIds: ['rice', 'nori'],
    directTraversalStatus: 'unconfirmed'
  },
  rightSupply: {
    beltId: 's41_right_supply_belt',
    areaId: 'rightKitchen',
    x: -3.5,
    z: 0,
    width: STORY41_GRID_STEP_DEV,
    depth: 4.2,
    raisedSurfaceYDev: 0.18,
    direction: { x: 0, z: -1 },
    ingredientIds: ['fish', 'shrimp'],
    directTraversalStatus: 'unconfirmed'
  }
};

export const STORY41_BELT_CYCLE_DEV = {
  spawnIntervalSeconds: 3.6,
  travelSeconds: 6.8,
  maxVisibleItems: 2,
  timingStatus: 'authored DEV cadence; source interval and belt-end trigger unmeasured'
} as const;

export const STORY41_SUPPLY_INGREDIENTS = ['rice', 'nori', 'fish', 'shrimp', 'cucumber'] as const;
export const STORY41_FIXED_CRATE_INGREDIENTS = ['cucumber'] as const;
export const STORY41_INITIAL_CONTAINER_IDS = ['pot_1', 'pot_2', 'plate_1', 'plate_2', 'plate_3'] as const;
export const STORY41_INITIAL_POT_COUNT = 2;
export const STORY41_INITIAL_PLATE_COUNT = 3;

export const STORY41_PLATE_STACKS_DEV = {
  visibleLocationsObserved: 3,
  authoredPlateIdentities: 3,
  stackSizePerLocation: 1,
  stackSizeStatus: 'authored one-plate identities; source stack quantity is unmeasured'
} as const;

export const STORY41_SOURCE_METADATA = {
  title: 'Overcooked! 2: Level 4-1 - 3 Stars Single Player!',
  creator: 'Voxel Voice',
  videoUrl: 'https://www.youtube.com/watch?v=rmrdIIpiKuQ',
  sourcePackPath: 'C:/Users/eric5/.aside/u/0/sessions/2026-11-18_p88fMHgaR27ZSM3Z/artifacts/overcooked2_story_4-1/',
  readme: 'README.md',
  manifest: 'manifest.json',
  layoutEvidence: '02_opening_layout_equipment.png',
  crossingEvidence: [
    '07_crossing_before.png',
    '08_crossing_during.png',
    '09_crossing_after_serving.png'
  ],
  sourceStatus: 'Original base-story 4-1; fixed kitchens, connected road, belts, recipes and return/wash loop observed',
  geometryStatus: 'All coordinates, dimensions, elevations and collider extents are authored DEV values, not measurements',
  beltStatus: 'Belts move ingredients screen-up relative to fixed housings; chef belt traversal and collision are unconfirmed',
  roadStatus: 'Chefs cross fixed ground carrying dishes; no moving floor, jump gap or ferry observed',
  trafficStatus: 'Green northbound and blue southbound on opposite sides of the dashed centerline; exact cycle and collision outcomes unknown',
  uncertaintyStatus: [
    'Belt-mouth disposal/spawn behavior, spawn order and cadence are unmeasured',
    'Traffic/light timing, vehicle speed, impact penalties, knockback, death and respawn are unverified',
    'World dimensions, curb heights, plate stack sizes and washing/return timings are unmeasured',
    'Standalone trash/bin count is unresolved; no trash station is authored'
  ]
} as const;
