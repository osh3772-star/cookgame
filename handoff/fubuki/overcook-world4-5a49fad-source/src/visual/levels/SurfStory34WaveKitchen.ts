/**
 * Surf 'n' Turf 3-4 — beach kitchen rebuilt by waves into four layouts (pure level module).
 *
 * Reference: work/references/fubuki-6448ce9/surf-n-turf-3-4-wave22-v2 (four still layouts, order
 * top-left → top-right → bottom-left → bottom-right; waves sweep the beach between them):
 *   1. split  — a centre counter wall divides left/right (kebab side left, smoothie side right; blender
 *               left, grill right; plates + bellows top-left, cups top-right)
 *   2. belts  — grill and blender swap sides; two belts carry anything left on them into a trash bin
 *   3. wind   — two chopping boards slide on rails pushed by the wind; grill/blender bottom corners
 *   4. maze   — sides connect through a narrow S passage; crates are scattered
 *
 * Station identity is stable across phases: every station id exists in every phase; a phase either
 * places it (world position/work point/facing) or parks it OFFSTAGE (not interactable, no collider,
 * contents kept). Nothing here creates, deletes or moves items — items on a station stay with that
 * station, and items in hands stay in hands. All coordinates, sizes, phase durations, wave length,
 * wind timing and belt speed are DEV choices: tile sizes, collision bounds, layout coordinates and
 * transition timing of the original were NOT measured (reference README).
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';

export const SURF34_COURSE_ID = 'course_surf_3_4_wave_beach';
export const SURF34_TITLE_KO = 'Surf 3-4 · 파도가 바꾸는 해변 주방';

/**
 * Recipes from the existing Surf catalog matching the reference crate sides (DEV mapping): left
 * meat + vegetable crates → chicken/tomato skewer; right fruit crates → banana-based smoothies.
 * The third (mango-looking) fruit crate has no catalog ingredient; strawberry stands in (DEV).
 */
export const SURF34_RECIPE_IDS = [
  'surf.skewer.tomato_chicken',
  'surf.smoothie.banana',
  'surf.smoothie.banana_pineapple',
  'surf.smoothie.strawberry'
] as const;

export type Surf34PhaseIndex = 0 | 1 | 2 | 3;
export type Surf34PhaseId = 'split' | 'belts' | 'wind' | 'maze';
export const SURF34_PHASE_IDS: readonly Surf34PhaseId[] = ['split', 'belts', 'wind', 'maze'];

// ---- DEV geometry -------------------------------------------------------------------------------

export const SURF34_GRID_STEP_DEV = 0.7;
/** Sand floor inside the fence (15 × 10 tiles, DEV). Same in all four phases. */
export const SURF34_ROOM_BOUNDS_DEV = { minX: -5.25, maxX: 5.25, minZ: -3.5, maxZ: 3.5 } as const;
export const SURF34_VIEW_BOUNDS_DEV = { minX: -6.6, maxX: 6.6, minY: -1.2, maxY: 2.6, minZ: -4.8, maxZ: 4.8 } as const;
const HALF = SURF34_GRID_STEP_DEV / 2;
const COUNTER_Y = 0.8;
const CRATE_Y = 0.84;
const APPLIANCE_Y = 0.9;

// ---- DEV timing ---------------------------------------------------------------------------------

/** Seconds each layout stays before the next wave (DEV; original timing unmeasured). */
export const SURF34_PHASE_SECONDS_DEV = 55;
/** Wave sweep duration; stations relocate at the wave apex (half-way). DEV. */
export const SURF34_WAVE_SECONDS_DEV = 3;
/** Phase 3 wind: boards hold inner, slide out, hold outer, slide back (DEV). */
export const SURF34_WIND_TIMING_DEV = { holdInnerSeconds: 6, slideSeconds: 2, holdOuterSeconds: 6 } as const;
/** Phase 2 belt speed towards the trash (units/s, DEV). */
export const SURF34_BELT_SPEED_DEV = 0.6;

// ---- stations -----------------------------------------------------------------------------------

type Simkind = Kitchen34StationPlacement['simKind'];
type EquipKey = Kitchen34StationPlacement['equipmentKey'];

interface StationBase {
  readonly stationId: string;
  readonly labelKo: string;
  readonly simKind: Simkind;
  readonly equipmentKey: EquipKey;
  readonly workY: number;
  readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  readonly defaultCrateIngredientId?: string;
  readonly dlcAssetId?: 'grill' | 'blender';
}

/** [x, z, rotationY] per phase, or null = offstage in that phase. */
type PhaseSpots = readonly [
  readonly [number, number, number] | null,
  readonly [number, number, number] | null,
  readonly [number, number, number] | null,
  readonly [number, number, number] | null
];

interface StationDef extends StationBase {
  readonly spots: PhaseSpots;
}

const N = 0; // facing south (+Z) for north-row stations
const S = Math.PI;
const E = -Math.PI / 2;
const W = Math.PI / 2;
const all = (x: number, z: number, r: number): PhaseSpots => [[x, z, r], [x, z, r], [x, z, r], [x, z, r]];

const counter = (id: string, label: string, spots: PhaseSpots, initialContainer?: StationBase['initialContainer']): StationDef => ({
  stationId: id, labelKo: label, simKind: 'counter', equipmentKey: 'counter', workY: COUNTER_Y, spots,
  ...(initialContainer ? { initialContainer } : {})
});
const crate = (id: string, label: string, ingredient: string, spots: PhaseSpots): StationDef => ({
  stationId: id, labelKo: label, simKind: 'ingredient_crate', equipmentKey: 'crate', workY: CRATE_Y,
  defaultCrateIngredientId: ingredient, spots
});
const board = (id: string, label: string, spots: PhaseSpots): StationDef => ({
  stationId: id, labelKo: label, simKind: 'chopping_board', equipmentKey: 'chopping_board', workY: CRATE_Y, spots
});

/** Pool of plain worktops: the phase-1 centre wall and the phase-4 maze pieces (same 8 ids). */
const WALL_COUNTER_SPOTS: readonly PhaseSpots[] = [
  [[-0.35, -3.15, W], null, null, [-0.35, -3.15, W]],
  [[-0.35, -2.45, W], null, null, [-0.35, -2.45, W]],
  [[-0.35, -1.05, W], null, null, [-0.35, -1.05, S]],
  [[-0.35, -0.35, W], null, null, [-1.05, -1.05, S]],
  [[-0.35, 1.05, W], null, null, [-2.45, -1.05, S]],
  [[-0.35, 1.75, W], null, null, [1.75, -1.05, E]],
  [[-0.35, 2.45, W], null, null, [1.75, -0.35, E]],
  [[-0.35, 3.15, W], null, null, [1.75, 0.35, E]]
];

export const SURF34_STATION_DEFS: readonly StationDef[] = [
  // Fixed in every phase: plates + bellows top-left, cups top-right.
  counter('s34s_plate_1', '접시 작업대 1', all(-4.2, -3.15, N), { containerId: 'plate_1', kind: 'plate' }),
  counter('s34s_plate_2', '접시 작업대 2', all(-3.5, -3.15, N), { containerId: 'plate_2', kind: 'plate' }),
  {
    stationId: 's34s_bellows_hook', labelKo: '풀무 걸이 (Space 집기·걸기)', simKind: 'tool_hook',
    equipmentKey: 'dlc_appliance', workY: 1.0, spots: all(-2.8, -3.15, N)
  },
  counter('s34s_cup_1', '컵 작업대 1', all(2.1, -3.15, N), { containerId: 'cup_1', kind: 'cup' }),
  counter('s34s_cup_2', '컵 작업대 2', all(2.8, -3.15, N), { containerId: 'cup_2', kind: 'cup' }),
  counter('s34s_cup_3', '컵 작업대 3', all(3.5, -3.15, N), { containerId: 'cup_3', kind: 'cup' }),
  // Not visible in the four reference stills: DEV serving + clean-return pair on the fixed top row so
  // orders can be delivered (no sink in the stills → plates return clean, requiresWashOnReturn false).
  {
    stationId: 's34s_serving', labelKo: '배식대 (DEV · 시안 미표시)', simKind: 'serving_station',
    equipmentKey: 'serving', workY: 0.869, spots: all(0.7, -3.15, N)
  },
  {
    stationId: 's34s_return', labelKo: '접시 반환대 (DEV · 시안 미표시)', simKind: 'return_station',
    equipmentKey: 'return', workY: 0.84, spots: all(1.4, -3.15, N)
  },

  // Crates: left meat/veg and right fruit columns; scattered in the maze.
  crate('s34s_crate_meat', '닭고기 상자', 'chicken', [[-4.9, -1.75, W], [-4.9, -1.75, W], [-4.9, -1.75, W], [-4.55, -1.4, W]]),
  crate('s34s_crate_veg', '토마토 상자', 'tomato', [[-4.9, -1.05, W], [-4.9, -1.05, W], [-4.9, -1.05, W], [-4.55, 1.05, W]]),
  crate('s34s_crate_pineapple', '파인애플 상자', 'pineapple', [[4.9, -1.75, E], [4.9, -1.75, E], [4.9, -1.75, E], [4.55, -1.4, E]]),
  crate('s34s_crate_banana', '바나나 상자', 'banana', [[4.9, -1.05, E], [4.9, -1.05, E], [4.9, -1.05, E], [4.55, 0, E]]),
  // Mango-looking crate in the reference; no mango ingredient exists → strawberry (DEV stand-in).
  crate('s34s_crate_fruit3', '세 번째 과일 상자 (딸기 DEV)', 'strawberry', [[4.9, -0.35, E], [4.9, -0.35, E], [4.9, -0.35, E], [-0.35, 1.75, S]]),

  // Appliances move with every wave (sides swap in phase 2, corners in phase 3, centre/right in phase 4).
  {
    stationId: 's34s_grill', labelKo: '바비큐 그릴 (꼬치 굽기)', simKind: 'grill', equipmentKey: 'dlc_appliance',
    workY: APPLIANCE_Y, dlcAssetId: 'grill', initialContainer: { containerId: 'grill_rack_1', kind: 'grill_rack' },
    spots: [[2.1, -0.35, N], [-2.8, -1.4, N], [-3.85, 2.45, S], [3.85, 2.1, S]]
  },
  {
    stationId: 's34s_blender', labelKo: '블렌더 (스무디)', simKind: 'blender', equipmentKey: 'dlc_appliance',
    workY: APPLIANCE_Y, dlcAssetId: 'blender', initialContainer: { containerId: 'blender_pitcher_1', kind: 'blender_pitcher' },
    spots: [[-3.15, 1.75, S], [2.45, -1.4, N], [3.5, 2.45, S], [1.05, -1.05, S]]
  },

  // Chopping boards: island + centre wall; bottom corners; wind rails (moving); maze pieces.
  board('s34s_board_1', '도마 1 (C 썰기)', [[-2.8, -1.05, N], [-4.2, 2.45, S], [-1.4, -0.35, N], [-1.75, -1.05, S]]),
  board('s34s_board_2', '도마 2 (C 썰기)', [[-0.35, -1.75, W], [4.2, 2.45, S], [1.05, -0.35, N], [-0.35, -1.75, W]]),
  board('s34s_board_3', '도마 3 (C 썰기)', [[-0.35, 0.35, W], null, null, [1.05, 1.05, S]]),

  // Phase-2 belt sink: everything the belts carry ends here.
  {
    stationId: 's34s_trash', labelKo: '폐기구 (벨트 끝)', simKind: 'trash_bin', equipmentKey: 'counter',
    workY: 0.82, spots: [null, [0, 2.45, S], null, null]
  },

  ...WALL_COUNTER_SPOTS.map((spots, i) => counter(`s34s_wall_${i + 1}`, `작업대 ${i + 1}`, spots))
];

/** Station ids in a stable order (register all of them with the simulation at course start). */
export const SURF34_STATION_IDS: readonly string[] = SURF34_STATION_DEFS.map((d) => d.stationId);

/** Phase-3 wind boards (slide along X on rails, outward = away from the centre). */
export const SURF34_WIND_BOARD_RAILS_DEV: Readonly<Record<string, { readonly innerX: number; readonly outerX: number; readonly z: number }>> = {
  s34s_board_1: { innerX: -1.4, outerX: -3.15, z: -0.35 },
  s34s_board_2: { innerX: 1.05, outerX: 3.15, z: -0.35 }
};

function placementOf(def: StationDef, x: number, z: number, rotationY: number): Kitchen34StationPlacement {
  const position: Vec3Tuple = [x, 0, z];
  const workPoint: Vec3Tuple = [x, def.workY, z];
  return {
    stationId: def.stationId,
    labelKo: def.labelKo,
    simKind: def.simKind,
    equipmentKey: def.equipmentKey,
    position,
    workPoint,
    rotationY,
    ...(def.initialContainer ? { initialContainer: def.initialContainer } : {}),
    ...(def.defaultCrateIngredientId ? { defaultCrateIngredientId: def.defaultCrateIngredientId } : {}),
    ...(def.dlcAssetId ? { dlcAssetId: def.dlcAssetId } : {})
  };
}

/** Wind offset of a phase-3 rail board at `phaseSeconds` (0 = inner). Continuous, sim time only. */
export function surf34WindBoardX(stationId: string, phaseSeconds: number): number | null {
  const rail = SURF34_WIND_BOARD_RAILS_DEV[stationId];
  if (!rail) return null;
  const { holdInnerSeconds: hi, slideSeconds: sl, holdOuterSeconds: ho } = SURF34_WIND_TIMING_DEV;
  const period = hi + sl + ho + sl;
  const t = Number.isFinite(phaseSeconds) && phaseSeconds > 0 ? phaseSeconds % period : 0;
  let k: number;
  if (t < hi) k = 0;
  else if (t < hi + sl) k = (t - hi) / sl;
  else if (t < hi + sl + ho) k = 1;
  else k = 1 - (t - hi - sl - ho) / sl;
  return rail.innerX + (rail.outerX - rail.innerX) * k;
}

/**
 * Every station placed in `phase` (offstage ones omitted), in world coordinates. In phase 3 the rail
 * boards are placed at their wind position for `phaseSeconds`.
 */
export function surf34StationsForPhase(phase: Surf34PhaseIndex, phaseSeconds = 0): Kitchen34StationPlacement[] {
  const out: Kitchen34StationPlacement[] = [];
  for (const def of SURF34_STATION_DEFS) {
    const spot = def.spots[phase];
    if (!spot) continue;
    const windX = phase === 2 ? surf34WindBoardX(def.stationId, phaseSeconds) : null;
    out.push(placementOf(def, windX ?? spot[0], spot[1], spot[2]));
  }
  return out;
}

/** Station ids parked offstage in `phase` (keep their contents; not interactable, no collider). */
export function surf34OffstageStationIds(phase: Surf34PhaseIndex): readonly string[] {
  return SURF34_STATION_DEFS.filter((d) => d.spots[phase] === null).map((d) => d.stationId);
}

/** Every station at its first on-stage spot (course-start registration incl. offstage ones). */
export const SURF34_ALL_STATIONS_HOME: readonly Kitchen34StationPlacement[] = SURF34_STATION_DEFS.map((def) => {
  const spot = def.spots.find((s) => s !== null) ?? [0, 0, 0];
  return placementOf(def, spot[0], spot[1], spot[2]);
});

// ---- phase 2 belts --------------------------------------------------------------------------------

export interface Surf34BeltSpec {
  readonly beltId: 'belt_left' | 'belt_right';
  /** Polyline in travel order; the last point is beside the trash. */
  readonly path: readonly (readonly [number, number])[];
  readonly endStationId: 's34s_trash';
  readonly speedDev: number;
}

/** Two belts under the grill/blender running down and inward into the trash (direction per art, DEV). */
export const SURF34_BELTS_DEV: readonly Surf34BeltSpec[] = [
  { beltId: 'belt_left', path: [[-2.8, -0.7], [-2.8, 1.75], [-0.7, 1.75]], endStationId: 's34s_trash', speedDev: SURF34_BELT_SPEED_DEV },
  { beltId: 'belt_right', path: [[2.45, -0.7], [2.45, 1.75], [0.7, 1.75]], endStationId: 's34s_trash', speedDev: SURF34_BELT_SPEED_DEV }
];

export function surf34BeltLength(belt: Surf34BeltSpec): number {
  let len = 0;
  for (let i = 1; i < belt.path.length; i += 1) {
    len += Math.hypot(belt.path[i][0] - belt.path[i - 1][0], belt.path[i][1] - belt.path[i - 1][1]);
  }
  return len;
}

/** World XZ at `progress` (0..1) along a belt (for ConveyorLaneState entries). */
export function surf34BeltPointAt(belt: Surf34BeltSpec, progress: number): [number, number] {
  const total = surf34BeltLength(belt);
  let remaining = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0)) * total;
  for (let i = 1; i < belt.path.length; i += 1) {
    const [ax, az] = belt.path[i - 1];
    const [bx, bz] = belt.path[i];
    const seg = Math.hypot(bx - ax, bz - az);
    if (remaining <= seg || i === belt.path.length - 1) {
      const k = seg > 0 ? Math.min(1, remaining / seg) : 0;
      return [ax + (bx - ax) * k, az + (bz - az) * k];
    }
    remaining -= seg;
  }
  return [belt.path[0][0], belt.path[0][1]];
}

function beltBoxes(belt: Surf34BeltSpec): StaticBoxXZ[] {
  const boxes: StaticBoxXZ[] = [];
  for (let i = 1; i < belt.path.length; i += 1) {
    const [ax, az] = belt.path[i - 1];
    const [bx, bz] = belt.path[i];
    boxes.push({
      id: `${belt.beltId}_${i}`,
      minX: Math.min(ax, bx) - HALF,
      maxX: Math.max(ax, bx) + HALF,
      minZ: Math.min(az, bz) - HALF,
      maxZ: Math.max(az, bz) + HALF
    });
  }
  return boxes;
}

// ---- colliders, walkability, bounds ---------------------------------------------------------------

/** Movement colliders for a phase: placed stations (one tile each) + phase-2 belts. */
export function surf34CollidersForPhase(phase: Surf34PhaseIndex, phaseSeconds = 0): StaticBoxXZ[] {
  const boxes: StaticBoxXZ[] = surf34StationsForPhase(phase, phaseSeconds).map((st) => ({
    id: st.stationId,
    minX: st.position[0] - HALF,
    maxX: st.position[0] + HALF,
    minZ: st.position[2] - HALF,
    maxZ: st.position[2] + HALF
  }));
  if (phase === 1) for (const belt of SURF34_BELTS_DEV) boxes.push(...beltBoxes(belt));
  return boxes;
}

/** Movement bounds per phase (the fenced sand area is the same in all four layouts, DEV). */
export function surf34MovementBoundsForPhase(_phase: Surf34PhaseIndex): {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
} {
  return { ...SURF34_ROOM_BOUNDS_DEV };
}

export function isSurf34PositionWalkable(x: number, z: number): boolean {
  const b = SURF34_ROOM_BOUNDS_DEV;
  return Number.isFinite(x) && Number.isFinite(z) && x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
}

/**
 * After a relocation, moves a point (chef or floor item) that now sits inside a collider to the
 * nearest free spot (deterministic ring search, DEV). Returns the input when already free.
 */
export function surf34ResolveFreeSpot(
  x: number,
  z: number,
  colliders: readonly StaticBoxXZ[],
  radius = 0.32
): { readonly x: number; readonly z: number } {
  const free = (px: number, pz: number): boolean =>
    isSurf34PositionWalkable(px, pz) &&
    colliders.every((b) => px + radius <= b.minX || px - radius >= b.maxX || pz + radius <= b.minZ || pz - radius >= b.maxZ);
  if (free(x, z)) return { x, z };
  for (const r of [0.35, 0.7, 1.05, 1.4, 1.75, 2.1]) {
    for (let k = 0; k < 16; k += 1) {
      const a = (k / 16) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (free(px, pz)) return { x: px, z: pz };
    }
  }
  return { x, z };
}

// ---- wave timeline ---------------------------------------------------------------------------------

export interface Surf34WaveSnapshot {
  /** Layout in force right now (switches at the wave apex). */
  readonly phase: Surf34PhaseIndex;
  readonly phaseId: Surf34PhaseId;
  /** Seconds since this layout took effect (drives the phase-3 wind boards). */
  readonly phaseSeconds: number;
  /** Active wave, or null between waves. `progress` 0..1; apex at 0.5. */
  readonly wave: { readonly fromPhase: Surf34PhaseIndex; readonly toPhase: Surf34PhaseIndex; readonly progress: number } | null;
}

/**
 * Layout at `simulationSeconds` (negative/non-finite → 0). Phase k holds for `phaseSeconds`; a wave
 * of `waveSeconds` then sweeps the beach and the next layout takes effect at its apex. The last
 * layout (maze) stays for the rest of the round.
 */
export function getSurf34WaveSnapshot(
  simulationSeconds: number,
  phaseSeconds = SURF34_PHASE_SECONDS_DEV,
  waveSeconds = SURF34_WAVE_SECONDS_DEV
): Surf34WaveSnapshot {
  const t = Number.isFinite(simulationSeconds) && simulationSeconds > 0 ? simulationSeconds : 0;
  const hold = Number.isFinite(phaseSeconds) && phaseSeconds > 0 ? phaseSeconds : SURF34_PHASE_SECONDS_DEV;
  const wave = Number.isFinite(waveSeconds) && waveSeconds >= 0 ? waveSeconds : SURF34_WAVE_SECONDS_DEV;
  const block = hold + wave;
  let index = Math.min(3, Math.floor(t / block));
  const local = t - index * block;
  if (index >= 3) {
    // Maze layout persists; its timer runs from its own apex.
    const apex = 3 * block - wave / 2;
    return { phase: 3, phaseId: 'maze', phaseSeconds: Math.max(0, t - apex), wave: null };
  }
  if (local < hold) {
    const since = index === 0 ? t : t - (index * block - wave / 2);
    return { phase: index as Surf34PhaseIndex, phaseId: SURF34_PHASE_IDS[index], phaseSeconds: Math.max(0, since), wave: null };
  }
  const progress = wave > 0 ? (local - hold) / wave : 1;
  const from = index as Surf34PhaseIndex;
  const to = (index + 1) as Surf34PhaseIndex;
  const current = progress < 0.5 ? from : to;
  if (current === to) index += 1;
  const apex = (index) * block - wave / 2;
  const since = current === from ? (from === 0 ? t : t - (from * block - wave / 2)) : t - apex;
  return {
    phase: current,
    phaseId: SURF34_PHASE_IDS[current],
    phaseSeconds: Math.max(0, since),
    wave: { fromPhase: from, toPhase: to, progress: Math.min(1, Math.max(0, progress)) }
  };
}

/** Phase-0 (split) spawns: chef_1/chef_3 left of the wall, chef_2/chef_4 right of it (DEV). */
export const SURF34_SPAWN_POSES_DEV: Readonly<Record<string, { readonly x: number; readonly z: number; readonly yaw: number }>> = {
  chef_1: { x: -2.1, z: 0.7, yaw: 0 },
  chef_2: { x: 2.1, z: 1.05, yaw: 0 },
  chef_3: { x: -3.5, z: 2.45, yaw: 0 },
  chef_4: { x: 3.5, z: 1.75, yaw: 0 }
};

export function getSurf34SpawnPose(actorId: string): { readonly x: number; readonly z: number; readonly yaw: number } {
  const pose = SURF34_SPAWN_POSES_DEV[actorId] ?? SURF34_SPAWN_POSES_DEV.chef_1;
  return { x: pose.x, z: pose.z, yaw: pose.yaw };
}

export const SURF34_COURSE_METADATA = {
  courseId: SURF34_COURSE_ID,
  titleKo: SURF34_TITLE_KO,
  recipeIds: SURF34_RECIPE_IDS,
  phaseIds: SURF34_PHASE_IDS,
  requiresWashOnReturn: false,
  layoutSource: 'development',
  devNote:
    'Four layouts from the wave22-v2 reference stills; coordinates, sizes, phase/wave/wind timing, belt direction/speed and the third fruit (strawberry stand-in) are DEV, not measured.'
} as const;
