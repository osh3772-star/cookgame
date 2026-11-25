/** Story 4-5 sushi-kitchen source observations; all positions and extents below are DEV. */
export const STORY45_COURSE_ID = 'course_story_4_5_sushi_kitchen';
export const STORY45_GRID_STEP_DEV = 0.7;
export const STORY45_STATION_HALF_GRID_DEV = STORY45_GRID_STEP_DEV / 2;
export const STORY45_FLOOR_TOP_Y_DEV = 0;

export const STORY45_OBSERVED_RECIPE_IDS = [
  'base.sashimi.fish',
  'base.sushi.cucumber',
  'base.sushi.fish',
  'base.sushi.mixed'
] as const;
export const STORY45_RECIPE_IDS = STORY45_OBSERVED_RECIPE_IDS;
export const STORY45_RECIPE_STATUS =
  'Ticket icons across the three stills show fish sashimi and cucumber/fish sushi combinations; recipe IDs are matched to the base catalog from low-resolution icons. The opening queue and shrimp-sushi orders are not confirmed.' as const;

export const STORY45_CRATE_INGREDIENTS = ['rice', 'nori', 'cucumber', 'fish', 'shrimp'] as const;
export const STORY45_CRATE_INGREDIENT_STATUS =
  'A north supply counter and three south supply boxes are visible; item-icon mapping to rice, nori, cucumber, fish and shrimp is a DEV interpretation of compressed stills.' as const;

export const STORY45_STATION_IDS = {
  north: {
    noriCrate: 's45_north_nori_crate',
    riceCrate: 's45_north_rice_crate',
    cleanPlate: 's45_north_clean_plate',
    servingHatch: 's45_serving_hatch'
  },
  west: {
    hotStation: 's45_west_hot_station',
    upperCounter: 's45_west_upper_counter',
    lowerBoardOne: 's45_west_board_1',
    lowerBoardTwo: 's45_west_board_2'
  },
  east: {
    hotStation: 's45_east_hot_station',
    upperCounter: 's45_east_upper_counter',
    sink: 's45_east_sink',
    dirtyPlateReturn: 's45_east_dirty_plate_return'
  },
  south: {
    cucumberCrate: 's45_south_cucumber_crate',
    shrimpCrate: 's45_south_shrimp_crate',
    fishCrate: 's45_south_fish_crate',
    cleanPlate: 's45_south_clean_plate'
  }
} as const;

export const STORY45_SURFACE_IDS = {
  mainFloor: 's45_main_kitchen_floor',
  northSupplyRun: 's45_north_supply_run',
  westPrepRun: 's45_west_prep_run',
  eastDishRun: 's45_east_dish_run',
  southSupplyRun: 's45_south_supply_run'
} as const;

export interface Story45FloorRectDev {
  readonly id: string;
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
  x: number,
  z: number,
  width: number,
  depth: number
): Story45FloorRectDev {
  const round = (value: number) => Number(value.toFixed(4));
  return {
    id,
    x,
    z,
    topY: STORY45_FLOOR_TOP_Y_DEV,
    width,
    depth,
    minX: round(x - width / 2),
    maxX: round(x + width / 2),
    minZ: round(z - depth / 2),
    maxZ: round(z + depth / 2)
  };
}

/** One continuous playable room is authored from the connected upper/lower floor lanes. */
export const STORY45_FLOOR_RECTS_DEV: Readonly<Record<'mainKitchen', Story45FloorRectDev>> = {
  mainKitchen: floorRect(STORY45_SURFACE_IDS.mainFloor, 0, 0, 12.6, 8.4)
};
export const STORY45_WALKABLE_RECTS_DEV: readonly Story45FloorRectDev[] = [
  STORY45_FLOOR_RECTS_DEV.mainKitchen
];

export const STORY45_ROOM_BOUNDS_DEV = {
  minX: -6.3,
  maxX: 6.3,
  minZ: -4.2,
  maxZ: 4.2
} as const;
export const STORY45_MOVEMENT_BOUNDS_DEV = {
  minX: -6,
  maxX: 6,
  minZ: -3.9,
  maxZ: 3.9
} as const;
export const STORY45_THROW_BOUNDS_DEV = {
  minX: -5.7,
  maxX: 5.7,
  minZ: -3.6,
  maxZ: 3.6
} as const;
export const STORY45_VIEW_BOUNDS_DEV = {
  minX: -7.5,
  maxX: 7.5,
  minY: -1.4,
  maxY: 3.2,
  minZ: -5.5,
  maxZ: 5.5
} as const;

export interface Story45SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** The stills are mid-round; starts are safe authored points in the central open aisle. */
export const STORY45_SPAWN_POSES_DEV: readonly Story45SpawnPoseDev[] = [
  { spawnId: 's45_spawn_1', x: -0.7, y: 0, z: 0, yaw: -Math.PI / 2 },
  { spawnId: 's45_spawn_2', x: 0.7, y: 0, z: 0, yaw: Math.PI / 2 },
  { spawnId: 's45_spawn_3', x: -1.4, y: 0, z: 0.7, yaw: -Math.PI / 2 },
  { spawnId: 's45_spawn_4', x: 1.4, y: 0, z: 0.7, yaw: Math.PI / 2 }
];

export function getStory45SpawnPose(actorId: string): Story45SpawnPoseDev {
  const suffix = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  const index = Number.isFinite(suffix)
    ? Math.max(0, Math.floor(suffix) - 1) % STORY45_SPAWN_POSES_DEV.length
    : 0;
  return STORY45_SPAWN_POSES_DEV[index];
}

export const STORY45_OBSERVED_STATION_ROLES = [
  {
    role: 'sushi_service',
    stationId: STORY45_STATION_IDS.north.servingHatch,
    status: 'observed',
    evidence: 'A north-side illuminated SUSHI sign sits above a service counter in all three stills.'
  },
  {
    role: 'chopping_boards',
    stationIds: [STORY45_STATION_IDS.west.lowerBoardOne, STORY45_STATION_IDS.west.lowerBoardTwo],
    status: 'observed',
    evidence: 'Two board-like work surfaces are visible on the lower west counter.'
  },
  {
    role: 'ingredient_supply',
    stationIds: [
      STORY45_STATION_IDS.north.noriCrate,
      STORY45_STATION_IDS.north.riceCrate,
      STORY45_STATION_IDS.south.cucumberCrate,
      STORY45_STATION_IDS.south.shrimpCrate,
      STORY45_STATION_IDS.south.fishCrate
    ],
    status: 'role_observed_items_inferred',
    evidence: 'A north supply run and three south ingredient boxes are visible; exact icon-to-crate assignment is uncertain.'
  },
  {
    role: 'hot_appliances',
    stationIds: [STORY45_STATION_IDS.west.hotStation, STORY45_STATION_IDS.east.hotStation],
    status: 'role_inferred',
    evidence: 'Matching red/yellow hot-looking fixtures appear on the two side runs; exact appliance kind is unresolved.'
  },
  {
    role: 'dishwashing',
    stationIds: [STORY45_STATION_IDS.east.sink, STORY45_STATION_IDS.east.dirtyPlateReturn],
    status: 'unresolved',
    evidence: 'Gray circular/square fixtures appear at the east run; sink versus plate return role is not legible.'
  }
] as const;

export const STORY45_TIMER_SAMPLES_OBSERVED = [
  { frame: 'preview-1.jpg', timerText: '02:43', scoreObserved: 256 },
  { frame: 'preview-2.jpg', timerText: '02:16', scoreObserved: 420 },
  { frame: 'preview-3.jpg', timerText: '00:43', scoreObserved: 972 }
] as const;

export const STORY45_CHEF_START_STATUS =
  'Two chefs are visible near the central aisle in the gameplay stills, but no opening READY frame or spawn positions were captured; four central spawn poses are authored DEV.' as const;

export const STORY45_GEOMETRY_STATUS =
  'Room dimensions, grid scale, station positions, collision extents, work heights, spawn points and camera bounds are authored DEV values, not measurements.' as const;

export const STORY45_SOURCE_METADATA = {
  title: 'Overcooked! 2 Story 4-5 gameplay reference',
  videoUrl: 'https://youtu.be/y-97beWSP0Q',
  rankingsUrl: 'https://overcooked.greeny.dev/overcooked-2/story/4-5/2p',
  sourcePackPath: 'work/references/base-story-4-5-y-97beWSP0Q/',
  framesObserved: ['preview-1.jpg', 'preview-2.jpg', 'preview-3.jpg'],
  exactCaptureTimesStatus: 'unknown',
  observedRecipeIds: STORY45_OBSERVED_RECIPE_IDS,
  recipeStatus: STORY45_RECIPE_STATUS,
  observedStationRoles: STORY45_OBSERVED_STATION_ROLES,
  crateIngredientStatus: STORY45_CRATE_INGREDIENT_STATUS,
  timerSamples: STORY45_TIMER_SAMPLES_OBSERVED,
  chefStartStatus: STORY45_CHEF_START_STATUS,
  geometryStatus: STORY45_GEOMETRY_STATUS,
  uncertaintyStatus: [
    'Recipe IDs are matched from low-resolution tickets; exact ticket sequence, initial queue, and shrimp-sushi use are unverified.',
    'Exact station count, appliance/fixture roles, crate-to-item mapping, serving and washing behavior remain uncertain.',
    'Frame captures are mid-round; 1P/3P/4P starts, initial container counts, timer duration, and star thresholds were not captured.',
    'All dimensions, elevations, collision boxes, floor connectivity details, and spawn points are DEV.'
  ]
} as const;

