import type { Recipe } from '../kitchen/kitchen-core';
import { assembly, prepared, processFood } from '../kitchen/kitchen-core';
import type { StaticBoxXZ } from '../movement/MovementController';

export const HANGRY_HORDE11_COURSE_ID = 'course_dlc_hangry_horde_1_1_soup';
export const HANGRY_HORDE11_COURSE_TITLE_KO = '배고픈 무리의 밤 1-1 · 수프 주방';
export const HANGRY_HORDE11_GRID_STEP_DEV = 0.7;
export const HANGRY_HORDE11_STATION_HALF_GRID_DEV = HANGRY_HORDE11_GRID_STEP_DEV / 2;
export const HANGRY_HORDE11_FLOOR_TOP_Y_DEV = 0;

export const HANGRY_HORDE11_PREP_STATION_ID = 'horde11_prep_button';
export const HANGRY_HORDE11_PREP_STATION_MOUNT_CLASS = 'HangryHorde11PrepStation';
export const HANGRY_HORDE11_PREP_STATION_MOUNT_STATUS =
  'mounted as a chopping_board entity station; Hermes visual mirrors workOnBoard state and never creates items';
export const HANGRY_HORDE11_PREP_INTERACTION_CONTRACT =
  'placeHeldOnStation_then_workOnBoard_then_pickupEntity';

export const HANGRY_HORDE11_SUPPORTED_PREP_VEGETABLES = [
  'potato',
  'onion',
  'leek',
  'carrot'
] as const;

export const HANGRY_HORDE11_CRATE_INGREDIENTS = [
  'potato',
  'onion',
  'carrot',
  'leek'
] as const;

export interface HangryHorde11RecipeCandidate extends Recipe {
  readonly status: 'source_combo_catalog_entry_missing';
  readonly notes: string;
  readonly sourceRefs: readonly string[];
}

export const HANGRY_HORDE11_RECIPE_CANDIDATES: readonly HangryHorde11RecipeCandidate[] = [
  {
    id: 'horde.soup.onion_potato_carrot',
    labelKo: '양파·감자·당근 수프',
    food: processFood(
      'boil',
      assembly(prepared('onion'), prepared('potato'), prepared('carrot'))
    ),
    vessel: 'plate',
    baseScoreCandidate: 80,
    baseScoreConfirmed: null,
    status: 'source_combo_catalog_entry_missing',
    notes: 'Source guide combination; bowl vessel and score/timing are unmeasured.',
    sourceRefs: ['P01', 'README/PS4 play record']
  },
  {
    id: 'horde.soup.onion_potato_leek',
    labelKo: '양파·감자·리크 수프',
    food: processFood(
      'boil',
      assembly(prepared('onion'), prepared('potato'), prepared('leek'))
    ),
    vessel: 'plate',
    baseScoreCandidate: 80,
    baseScoreConfirmed: null,
    status: 'source_combo_catalog_entry_missing',
    notes: 'Source guide combination; leek family classification remains unconfirmed.',
    sourceRefs: ['P01', 'README/PS4 play record']
  }
];

export const HANGRY_HORDE11_RECIPE_IDS = [
  'horde.soup.onion_potato_carrot',
  'horde.soup.onion_potato_leek'
] as const;

export const HANGRY_HORDE11_INITIAL_ORDER_RECIPE_IDS = [
  'horde.soup.onion_potato_carrot',
  'horde.soup.onion_potato_leek'
] as const;

export const HANGRY_HORDE11_REFERENCE_ONLY_SOUP_COMBOS = [
  'onion+potato+carrot',
  'onion+potato+leek',
  'onion+broccoli+cheese'
] as const;

export const HANGRY_HORDE11_RECIPE_STATUS =
  'P01 lists three Hangry Horde soup combinations; this 1-1 concept shows only potato/onion/carrot/leek crates, so broccoli+cheese is reference-only';
export const HANGRY_HORDE11_VESSEL_STATUS =
  'concept shows two clean bowl stacks; VesselKind has no bowl, so plate container identities are the DEV fallback';
export const HANGRY_HORDE11_ORDER_STATUS =
  'recipe combinations are source-backed; order count, weights, sequencing, timer, scoring and tips are unmeasured';
export const HANGRY_HORDE11_RECIPE_CATALOG_STATUS =
  'soup recipe IDs are course-local extraRecipes validated by the simulation, not added to the global DLC catalog or presets';

export const HANGRY_HORDE11_ROUND_DURATION_SECONDS_DEV = 240;
export const HANGRY_HORDE11_TIMER_POLICY_DEV = {
  durationSeconds: HANGRY_HORDE11_ROUND_DURATION_SECONDS_DEV,
  startRule: 'normal_round_countdown_dev',
  status: 'unmeasured_dev_placeholder'
} as const;

export const HANGRY_HORDE11_WASHING_POLICY_DEV = {
  requiredObserved: true,
  sinkVisible: true,
  dirtyReturnObserved: false,
  washDurationTicksDev: 2,
  returnDelayTicksDev: 4,
  status: 'sink visible in concept; dirty bowl return route and timings unobserved'
} as const;

export const HANGRY_HORDE11_INITIAL_CONTAINER_IDS = [
  'pot_1',
  'pot_2',
  'plate_1',
  'plate_2'
] as const;
export const HANGRY_HORDE11_INITIAL_POT_COUNT = 2;
export const HANGRY_HORDE11_INITIAL_PLATE_COUNT = 2;
export const HANGRY_HORDE11_VISIBLE_BOWL_STACK_COUNT_DEV = 2;

export interface HangryHorde11FloorRectDev {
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
): HangryHorde11FloorRectDev {
  const round = (value: number) => Number(value.toFixed(4));
  return {
    id,
    x,
    z,
    topY: HANGRY_HORDE11_FLOOR_TOP_Y_DEV,
    width,
    depth,
    minX: round(x - width / 2),
    maxX: round(x + width / 2),
    minZ: round(z - depth / 2),
    maxZ: round(z + depth / 2)
  };
}

export const HANGRY_HORDE11_FLOOR_RECTS_DEV: Readonly<
  Record<'courtyard', HangryHorde11FloorRectDev>
> = {
  courtyard: floorRect('horde11_courtyard_floor', 0, 0, 12.6, 7)
};

export const HANGRY_HORDE11_WALKABLE_RECTS_DEV: readonly HangryHorde11FloorRectDev[] = [
  HANGRY_HORDE11_FLOOR_RECTS_DEV.courtyard
];

export const HANGRY_HORDE11_MOVEMENT_BOUNDS_DEV = {
  minX: -6,
  maxX: 6,
  minZ: -3.2,
  maxZ: 3.2
} as const;
export const HANGRY_HORDE11_THROW_BOUNDS_DEV = {
  minX: -5.65,
  maxX: 5.65,
  minZ: -2.85,
  maxZ: 2.85
} as const;
export const HANGRY_HORDE11_VIEW_BOUNDS_DEV = {
  minX: -7.2,
  maxX: 7.2,
  minY: -0.8,
  maxY: 2.6,
  minZ: -5.2,
  maxZ: 5.2
} as const;

export function isHangryHorde11PositionWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= HANGRY_HORDE11_MOVEMENT_BOUNDS_DEV.minX &&
    x <= HANGRY_HORDE11_MOVEMENT_BOUNDS_DEV.maxX &&
    z >= HANGRY_HORDE11_MOVEMENT_BOUNDS_DEV.minZ &&
    z <= HANGRY_HORDE11_MOVEMENT_BOUNDS_DEV.maxZ
  );
}

export const HANGRY_HORDE11_STATION_IDS = {
  prepButton: HANGRY_HORDE11_PREP_STATION_ID,
  potatoCrate: 'horde11_crate_potato',
  onionCrate: 'horde11_crate_onion',
  carrotCrate: 'horde11_crate_carrot',
  leekCrate: 'horde11_crate_leek',
  soupHob1: 'horde11_soup_hob_1',
  soupHob2: 'horde11_soup_hob_2',
  cleanBowl1: 'horde11_clean_bowl_1',
  cleanBowl2: 'horde11_clean_bowl_2',
  dirtyBowlReturn: 'horde11_dirty_bowl_return',
  sink: 'horde11_sink',
  servingHatch: 'horde11_serving_hatch',
  southTable: 'horde11_south_table'
} as const;

export const HANGRY_HORDE11_SOUTH_TABLE_DEV = {
  id: HANGRY_HORDE11_STATION_IDS.southTable,
  x: 0,
  z: 1.4,
  width: 5.6,
  depth: 1,
  topY: 0.8,
  minX: -2.8,
  maxX: 2.8,
  minZ: 0.9,
  maxZ: 1.9
} as const;

export const HANGRY_HORDE11_SOUTH_TABLE_COLLIDER_DEV: StaticBoxXZ = {
  id: HANGRY_HORDE11_SOUTH_TABLE_DEV.id,
  minX: HANGRY_HORDE11_SOUTH_TABLE_DEV.minX,
  maxX: HANGRY_HORDE11_SOUTH_TABLE_DEV.maxX,
  minZ: HANGRY_HORDE11_SOUTH_TABLE_DEV.minZ,
  maxZ: HANGRY_HORDE11_SOUTH_TABLE_DEV.maxZ
};

export interface HangryHorde11PrepStationAnchorDev {
  readonly stationId: string;
  readonly labelKo: string;
  readonly simKind: 'chopping_board';
  readonly equipmentKey: 'chopping_board';
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly workY: number;
  readonly rotationY: number;
  readonly colliderHalfX: number;
  readonly colliderHalfZ: number;
  readonly supportedVegetableIds: readonly string[];
  readonly mountClassName: string;
  readonly mountStatus: string;
  readonly interactionContract: string;
}

export const HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV: HangryHorde11PrepStationAnchorDev = {
  stationId: HANGRY_HORDE11_PREP_STATION_ID,
  labelKo: '버튼식 채소 손질대',
  simKind: 'chopping_board',
  equipmentKey: 'chopping_board',
  x: 0,
  y: HANGRY_HORDE11_FLOOR_TOP_Y_DEV,
  z: -2.1,
  workY: 0.84,
  rotationY: 0,
  colliderHalfX: 1.4,
  colliderHalfZ: 0.6,
  supportedVegetableIds: HANGRY_HORDE11_SUPPORTED_PREP_VEGETABLES,
  mountClassName: HANGRY_HORDE11_PREP_STATION_MOUNT_CLASS,
  mountStatus: HANGRY_HORDE11_PREP_STATION_MOUNT_STATUS,
  interactionContract: HANGRY_HORDE11_PREP_INTERACTION_CONTRACT
};

export const HANGRY_HORDE11_INFERRED_STATIONS_STATUS = {
  serving: 'south archway is treated as an inferred serving hatch; source does not explicitly label it',
  dirtyReturn: 'no dirty return is visible; west end of the south table is authored as an inferred return point',
  trash: 'no trash bin is visible; no trash station is authored'
} as const;

export const HANGRY_HORDE11_COURSE_PRESET_FRAGMENT_DEV = {
  id: HANGRY_HORDE11_COURSE_ID,
  labelKo: HANGRY_HORDE11_COURSE_TITLE_KO,
  recipeIds: HANGRY_HORDE11_RECIPE_IDS,
  prepStationId: HANGRY_HORDE11_PREP_STATION_ID,
  crateIngredients: HANGRY_HORDE11_CRATE_INGREDIENTS,
  hangryHorde11Course: true
} as const;

export const HANGRY_HORDE11_SOURCE_METADATA = {
  title: 'Night of the Hangry Horde Story 1-1 soup kitchen concept',
  sourceArticle: 'https://coublood.hatenablog.com/entry/2021/02/01/180000',
  officialDlc: 'https://www.team17.com/news/overcooked-2-introducing-night-of-the-hangry-horde',
  sourcePackPath: 'work/references/fubuki-6448ce9/hangry-horde-1-1-wave24/',
  readme: 'README.md',
  layoutEvidence: 'hangry-horde-1-1-soup-kitchen.png',
  sourceStatus:
    'PS4 play record confirms soup, potato/onion/carrot and long-green-onion/leek ingredients, and a button vegetable prep device',
  ingredientStatus:
    'exact leek classification is unconfirmed; broccoli and cheese are not visible in this 1-1 concept',
  recipeStatus: HANGRY_HORDE11_RECIPE_STATUS,
  orderStatus: HANGRY_HORDE11_ORDER_STATUS,
  vesselStatus: HANGRY_HORDE11_VESSEL_STATUS,
  geometryStatus:
    'all coordinates, dimensions, elevations, spawns and collider extents are authored DEV values, not measurements',
  visualStatus:
    'concept art only; safety cover is non-operational, and pot/crate/sink placement, walls, lighting and frames are modeling references',
  courseStatus: 'normal story 1-1, not the Horde 1 defense map or a Campfire course',
  uncertaintyStatus: [
    'order sequence, count, weights, timer, score, tips and round duration are unmeasured',
    'clean bowl stack sizes, dirty return route and wash timing are unmeasured',
    'the south archway serving role is inferred',
    'button prep duration, batch quantity, cover behavior and loading rules are unmeasured',
    'exact frame geometry, collision, camera and retail game import are unverified'
  ]
} as const;
