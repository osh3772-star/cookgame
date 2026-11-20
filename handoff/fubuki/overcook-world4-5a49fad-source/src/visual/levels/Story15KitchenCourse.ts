/**
 * Authored development course layout for Story 1-5 ("곤돌라 파스타"), based on Stage 12 reference
 * observations (`story15-reference-notes.md`). All coordinates, deck gaps, and motion cycle timings
 * are `_DEV` values only — NOT original retail measurements, timings, or star/unlock rules.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import type { PeriodicAxisMotionConfig } from './PeriodicAxisMotion';

export const STORY15_COURSE_ID = 'course_story_1_5_pasta';

// Authored development dimensions within bounds x in [-3.9, +3.9], z in [-3.5, +3.5].
export const STORY15_MAIN_DECK_BOUNDS = {
  minX: -3.9,
  maxX: 1.05,
  minZ: -3.4,
  maxZ: 3.4,
} as const;

export const STORY15_SERVING_DECK_BOUNDS = {
  minX: 1.15,
  maxX: 3.85,
  halfDepthZ: 1.58,
} as const;

const MAIN_WALK_MIN_X = -3.76;
const MAIN_WALK_MAX_X = 1.05;
const MAIN_WALK_MAX_ABS_Z = 3.22;

const SERVING_WALK_MIN_X = 1.15;
const SERVING_WALK_MAX_X = 3.68;
const SERVING_WALK_HALF_Z = 1.42;
const SEAM_CROSSING_HALF_Z = 1.4;
const GONDOLA_SEAM_MID_X = 1.1;

const STATION_HALF = 0.26;
const PREP_BENCH_MIN_X = -3.72;
const PREP_BENCH_MAX_X = -1.56;
const PREP_BENCH_HALF_Z = 0.27;
const CHEF_COLLIDER_RADIUS = 0.3;

export const STORY15_BRAZIER_XZ: readonly [number, number] = [-1.06, 0];

/**
 * Independent development Z-oscillation for the left horizontal prep bench (trash + 3 boards).
 * Period = 18.0s, phase offset 1.5s; never coupled to serving gondola arrival.
 */
export const STORY15_PREP_BENCH_MOTION_DEV: PeriodicAxisMotionConfig = {
  from: -2.65,
  to: 2.65,
  travelSeconds: 5.5,
  holdSeconds: 3.5,
  initialElapsedSeconds: 1.5,
};

/**
 * Independent development Z-oscillation for the small right serving gondola.
 * Period = 14.0s, phase offset 0s; rides within [-3.20, +3.20] inside global Z ±3.5 bounds.
 */
export const STORY15_SERVING_DECK_MOTION_DEV: PeriodicAxisMotionConfig = {
  from: -1.62,
  to: 1.62,
  travelSeconds: 4.2,
  holdSeconds: 2.8,
  initialElapsedSeconds: 0,
};

function fixedMainStation(
  stationId: string,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number,
  z: number,
  workY: number,
  rotationY = 0,
  initialContainer?: Kitchen34StationPlacement['initialContainer']
): Kitchen34StationPlacement {
  return {
    stationId,
    labelKo,
    simKind,
    equipmentKey,
    position: [x, 0, z],
    workPoint: [x, workY, z],
    rotationY,
    ...(initialContainer ? { initialContainer } : {}),
  };
}

/**
 * Fixed stations on the left large cooking gondola (`mainDeck`):
 * top 2 burners + mid slot, bottom 2 burners + mid slot, and fixed center counters.
 * Stoves and center counters never move vertically with the left prep bench.
 */
export const STORY15_MAIN_FIXED_STATIONS: readonly Kitchen34StationPlacement[] = [
  // North stove island (pot + mid counter + pan)
  fixedMainStation('s15_hob_n_pot', '상단 냄비 화구 1 (삶기)', 'hob', 'hob', -0.8, -2.84, 0.864, 0, {
    containerId: 'pot_1',
    kind: 'pot',
  }),
  fixedMainStation('s15_counter_n_mid', '상단 중간 놓기칸', 'counter', 'counter', -0.22, -2.84, 0.8, 0),
  fixedMainStation('s15_hob_n_pan', '상단 팬 화구 1 (볶기)', 'hob', 'pan_hob', 0.36, -2.84, 0.864, 0, {
    containerId: 'pan_1',
    kind: 'pan',
  }),
  // South stove island (pot + mid counter + pan)
  fixedMainStation('s15_hob_s_pot', '하단 냄비 화구 2 (삶기)', 'hob', 'hob', -0.8, 2.84, 0.864, Math.PI, {
    containerId: 'pot_2',
    kind: 'pot',
  }),
  fixedMainStation('s15_counter_s_mid', '하단 중간 놓기칸', 'counter', 'counter', -0.22, 2.84, 0.8, Math.PI),
  fixedMainStation('s15_hob_s_pan', '하단 팬 화구 2 (볶기)', 'hob', 'pan_hob', 0.36, 2.84, 0.864, Math.PI, {
    containerId: 'pan_2',
    kind: 'pan',
  }),
  // Center fixed counters extending to the east edge beside the gondola junction (no hazard fire)
  fixedMainStation('s15_center_1', '중앙 작업대 1', 'counter', 'counter', -0.56, 0, 0.8, 0),
  fixedMainStation('s15_center_2', '중앙 작업대 2', 'counter', 'counter', 0.0, 0, 0.8, 0),
  fixedMainStation('s15_center_3', '중앙 작업대 3', 'counter', 'counter', 0.54, 0, 0.8, 0),
];

export interface Story15LocalStationSpec {
  readonly stationId: string;
  readonly labelKo: string;
  readonly simKind: Kitchen34StationPlacement['simKind'];
  readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
  readonly localX: number;
  readonly localZ: number;
  readonly workY: number;
  readonly rotationY?: number;
  readonly defaultCrateIngredientId?: string;
  readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
}

/**
 * Horizontal moving prep bench on the left side of `mainDeck` (trash bin + 3 chopping boards).
 * Only this horizontal strip oscillates along Z between top and bottom stove areas.
 */
export const STORY15_PREP_BENCH_SPECS: readonly Story15LocalStationSpec[] = [
  {
    stationId: 's15_prep_trash',
    labelKo: '이동 폐기구',
    simKind: 'trash_bin',
    equipmentKey: 'counter',
    localX: -3.45,
    localZ: 0,
    workY: 0.82,
  },
  {
    stationId: 's15_prep_board_1',
    labelKo: '이동 도마 1 (C 썰기)',
    simKind: 'chopping_board',
    equipmentKey: 'chopping_board',
    localX: -2.91,
    localZ: 0,
    workY: 0.84,
  },
  {
    stationId: 's15_prep_board_2',
    labelKo: '이동 도마 2 (C 썰기)',
    simKind: 'chopping_board',
    equipmentKey: 'chopping_board',
    localX: -2.37,
    localZ: 0,
    workY: 0.84,
  },
  {
    stationId: 's15_prep_board_3',
    labelKo: '이동 도마 3 (C 썰기)',
    simKind: 'chopping_board',
    equipmentKey: 'chopping_board',
    localX: -1.83,
    localZ: 0,
    workY: 0.84,
  },
];

/**
 * Stations mounted on the right moving serving gondola (`servingDeck`):
 * tomato crate, pasta crate, 2 clean plate counters, dish return, sink, and serving pass.
 */
export const STORY15_SERVING_DECK_LOCAL_SPECS: readonly Story15LocalStationSpec[] = [
  {
    stationId: 's15_srv_plate_counter_b',
    labelKo: '접시대 2',
    simKind: 'counter',
    equipmentKey: 'counter',
    localX: 1.54,
    localZ: -1.24,
    workY: 0.8,
    rotationY: 0,
    initialContainer: { containerId: 'plate_2', kind: 'plate' },
  },
  {
    stationId: 's15_srv_sink',
    labelKo: '싱크대 (C 설거지)',
    simKind: 'sink',
    equipmentKey: 'sink',
    localX: 2.16,
    localZ: -1.24,
    workY: 0.82,
    rotationY: 0,
  },
  {
    stationId: 's15_srv_return',
    labelKo: '접시 반납대',
    simKind: 'return_station',
    equipmentKey: 'return',
    localX: 2.78,
    localZ: -1.24,
    workY: 0.84,
    rotationY: 0,
  },
  {
    stationId: 's15_crate_tomato',
    labelKo: '토마토 상자',
    simKind: 'ingredient_crate',
    equipmentKey: 'crate',
    localX: 3.5,
    localZ: -0.62,
    workY: 0.8,
    rotationY: -Math.PI / 2,
    defaultCrateIngredientId: 'tomato',
  },
  {
    stationId: 's15_srv_plate_counter_a',
    labelKo: '접시대 1',
    simKind: 'counter',
    equipmentKey: 'counter',
    localX: 3.5,
    localZ: 0,
    workY: 0.8,
    rotationY: -Math.PI / 2,
    initialContainer: { containerId: 'plate_1', kind: 'plate' },
  },
  {
    stationId: 's15_crate_pasta',
    labelKo: '파스타 상자',
    simKind: 'ingredient_crate',
    equipmentKey: 'crate',
    localX: 3.5,
    localZ: 0.62,
    workY: 0.8,
    rotationY: -Math.PI / 2,
    defaultCrateIngredientId: 'pasta',
  },
  {
    stationId: 's15_serving',
    labelKo: '배식대',
    simKind: 'serving_station',
    equipmentKey: 'serving',
    localX: 2.4,
    localZ: 1.24,
    workY: 0.869,
    rotationY: Math.PI,
  },
];

function materializeMovedSpec(spec: Story15LocalStationSpec, deckZ: number): Kitchen34StationPlacement {
  const z = deckZ + spec.localZ;
  return {
    stationId: spec.stationId,
    labelKo: spec.labelKo,
    simKind: spec.simKind,
    equipmentKey: spec.equipmentKey,
    position: [spec.localX, 0, z] as Vec3Tuple,
    workPoint: [spec.localX, spec.workY, z] as Vec3Tuple,
    ...(spec.rotationY !== undefined ? { rotationY: spec.rotationY } : {}),
    ...(spec.defaultCrateIngredientId
      ? { defaultCrateIngredientId: spec.defaultCrateIngredientId }
      : {}),
    ...(spec.initialContainer ? { initialContainer: spec.initialContainer } : {}),
  };
}

export function story15MovingStationsAt(
  prepBenchZ: number,
  servingDeckZ: number
): Kitchen34StationPlacement[] {
  return [
    ...STORY15_PREP_BENCH_SPECS.map((s) => materializeMovedSpec(s, prepBenchZ)),
    ...STORY15_SERVING_DECK_LOCAL_SPECS.map((s) => materializeMovedSpec(s, servingDeckZ)),
  ];
}

export function story15CourseInteractiveStationsAt(
  prepBenchZ: number,
  servingDeckZ: number
): Kitchen34StationPlacement[] {
  return [...STORY15_MAIN_FIXED_STATIONS, ...story15MovingStationsAt(prepBenchZ, servingDeckZ)];
}

function story15MainFixedColliders(): StaticBoxXZ[] {
  const boxes: StaticBoxXZ[] = STORY15_MAIN_FIXED_STATIONS.map((s) => ({
    id: s.stationId,
    minX: s.position[0] - STATION_HALF,
    maxX: s.position[0] + STATION_HALF,
    minZ: s.position[2] - STATION_HALF,
    maxZ: s.position[2] + STATION_HALF,
  }));

  boxes.push({
    id: 's15_center_brazier',
    minX: STORY15_BRAZIER_XZ[0] - 0.24,
    maxX: STORY15_BRAZIER_XZ[0] + 0.24,
    minZ: STORY15_BRAZIER_XZ[1] - STATION_HALF,
    maxZ: STORY15_BRAZIER_XZ[1] + STATION_HALF,
  });
  return boxes;
}

export function story15CourseColliders(prepBenchZ: number, servingDeckZ: number): StaticBoxXZ[] {
  const boxes = story15MainFixedColliders();

  // Solid obstacle bar for the horizontal moving prep bench on mainDeck.
  boxes.push({
    id: 'k15_prep_bench',
    minX: PREP_BENCH_MIN_X,
    maxX: PREP_BENCH_MAX_X,
    minZ: prepBenchZ - PREP_BENCH_HALF_Z,
    maxZ: prepBenchZ + PREP_BENCH_HALF_Z,
  });

  for (const s of STORY15_SERVING_DECK_LOCAL_SPECS) {
    boxes.push({
      id: s.stationId,
      minX: s.localX - STATION_HALF,
      maxX: s.localX + STATION_HALF,
      minZ: servingDeckZ + s.localZ - STATION_HALF,
      maxZ: servingDeckZ + s.localZ + STATION_HALF,
    });
  }

  return boxes;
}

export function story15ServingPlatformPose(servingDeckZ: number): IslandPlanarPose {
  return { x: 0, z: servingDeckZ, yaw: 0 };
}

export function isOnStory15MainDeck(x: number, z: number): boolean {
  return x >= MAIN_WALK_MIN_X && x <= MAIN_WALK_MAX_X && Math.abs(z) <= MAIN_WALK_MAX_ABS_Z;
}

/** True strictly when standing on the small right serving gondola (carried by IslandRiderTransport). */
export function isOnStory15ServingDeck(x: number, z: number, servingDeckZ: number): boolean {
  return (
    x >= GONDOLA_SEAM_MID_X &&
    x <= SERVING_WALK_MAX_X &&
    Math.abs(z - servingDeckZ) <= SERVING_WALK_HALF_Z
  );
}

/**
 * Walkable rule enforcing gondola junction Z overlap:
 * crossing `[1.05, 1.15]` is allowed only where both decks overlap in Z (no void crossing).
 */
export function isStory15CourseWalkable(x: number, z: number, servingDeckZ: number): boolean {
  if (x >= MAIN_WALK_MIN_X && x <= MAIN_WALK_MAX_X && Math.abs(z) <= MAIN_WALK_MAX_ABS_Z) {
    return true;
  }
  if (x >= SERVING_WALK_MIN_X && x <= SERVING_WALK_MAX_X && Math.abs(z - servingDeckZ) <= SERVING_WALK_HALF_Z) {
    return true;
  }
  if (x > MAIN_WALK_MAX_X && x < SERVING_WALK_MIN_X) {
    return Math.abs(z) <= MAIN_WALK_MAX_ABS_Z && Math.abs(z - servingDeckZ) <= SEAM_CROSSING_HALF_Z;
  }
  return false;
}

export function getStory15CourseSpawnPose(actorId: string, servingDeckZ: number): IslandPlanarPose {
  if (actorId === 'chef_2') {
    return { x: 2.25, z: servingDeckZ, yaw: -Math.PI / 2 };
  }
  return { x: -1.15, z: -1.25, yaw: 0 };
}

function overlapsAnyBox(x: number, z: number, boxes: readonly StaticBoxXZ[], radius: number): boolean {
  for (const box of boxes) {
    const cx = Math.max(box.minX, Math.min(x, box.maxX));
    const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
    if (Math.hypot(x - cx, z - cz) < radius - 1e-4) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves chef penetration when `prepBench` moves vertically past a chef standing on `mainDeck`.
 * Nudges only to a nearby collision-free spot on `mainDeck` (never across onto `servingDeck`).
 */
export function resolveStory15PrepBenchPush(
  pose: IslandPlanarPose,
  nextPrepZ: number,
  prevPrepZ: number
): IslandPlanarPose | null {
  if (!isOnStory15MainDeck(pose.x, pose.z) || pose.x >= GONDOLA_SEAM_MID_X) {
    return null;
  }

  const benchBox: StaticBoxXZ = {
    id: 'k15_prep_bench',
    minX: PREP_BENCH_MIN_X,
    maxX: PREP_BENCH_MAX_X,
    minZ: nextPrepZ - PREP_BENCH_HALF_Z,
    maxZ: nextPrepZ + PREP_BENCH_HALF_Z,
  };
  if (!overlapsAnyBox(pose.x, pose.z, [benchBox], CHEF_COLLIDER_RADIUS)) {
    return null;
  }

  const fixedBoxes = story15MainFixedColliders();
  const margin = CHEF_COLLIDER_RADIUS + 0.02;
  const pushNorthZ = benchBox.minZ - margin;
  const pushSouthZ = benchBox.maxZ + margin;
  const preferNorth = Math.abs(nextPrepZ - prevPrepZ) > 1e-6 ? nextPrepZ < prevPrepZ : pose.z <= nextPrepZ;
  const firstZ = preferNorth ? pushNorthZ : pushSouthZ;
  const secondZ = preferNorth ? pushSouthZ : pushNorthZ;
  const clearRightX = benchBox.maxX + margin;

  const candidates: ReadonlyArray<readonly [number, number]> = [
    [pose.x, firstZ],
    [pose.x, secondZ],
    [clearRightX, pose.z],
    [clearRightX, firstZ],
    [clearRightX, secondZ],
  ];

  for (const [cx, cz] of candidates) {
    if (!isOnStory15MainDeck(cx, cz) || cx >= GONDOLA_SEAM_MID_X) {
      continue;
    }
    if (overlapsAnyBox(cx, cz, [benchBox], CHEF_COLLIDER_RADIUS)) {
      continue;
    }
    if (overlapsAnyBox(cx, cz, fixedBoxes, CHEF_COLLIDER_RADIUS)) {
      continue;
    }
    return { x: cx, z: cz, yaw: pose.yaw };
  }

  return { x: clearRightX, z: Math.max(-2.1, Math.min(2.1, firstZ)), yaw: pose.yaw };
}
