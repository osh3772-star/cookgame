/**
 * Authored development course layout for Story 1-4 ("스토리 1-4 · 컨베이어 초밥 주방"), consuming
 * shared geometry from `Story14KitchenLayout.ts` and Stage 21 reference notes. All coordinates,
 * ring offsets, outer placements, spawns, and belt speeds are `_DEV` values only — NOT retail
 * measurements, speeds, timings, or rules.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import {
  STORY14_COURSE_ID,
  STORY14_EXTINGUISHER_STAND_ID,
  STORY14_EXTINGUISHER_STAND_XZ_DEV,
  STORY14_FLOOR_BELTS_DEV,
  STORY14_MOVEMENT_BOUNDS_DEV,
  STORY14_PLANTERS_DEV,
  STORY14_PLATE_RETURN_ID,
  STORY14_RECIPE_IDS,
  STORY14_RING_CENTERS_DEV,
  STORY14_RING_HALF_SIZE_DEV,
  STORY14_RING_TILE_OFFSETS_DEV,
  STORY14_ROOM_BOUNDS_DEV,
  STORY14_STATION_MODEL_TARGET_XZ_DEV,
  STORY14_THROW_ROOM_CLAMP_XZ_DEV,
  STORY14_VIEW_BOUNDS_DEV
} from './Story14KitchenLayout';

export {
  STORY14_COURSE_ID,
  STORY14_EXTINGUISHER_STAND_ID,
  STORY14_EXTINGUISHER_STAND_XZ_DEV,
  STORY14_FLOOR_BELTS_DEV,
  STORY14_MOVEMENT_BOUNDS_DEV,
  STORY14_PLATE_RETURN_ID,
  STORY14_RECIPE_IDS,
  STORY14_STATION_MODEL_TARGET_XZ_DEV,
  STORY14_THROW_ROOM_CLAMP_XZ_DEV,
  STORY14_VIEW_BOUNDS_DEV
};

type Station = Kitchen34StationPlacement;

const RING_ROCK_HALF_XZ_DEV = STORY14_RING_HALF_SIZE_DEV - STORY14_ROOM_BOUNDS_DEV.gridStep;

function story14Station(
  stationId: string,
  labelKo: string,
  simKind: Station['simKind'],
  equipmentKey: Station['equipmentKey'],
  x: number,
  z: number,
  rotationY = 0,
  initialContainer?: Station['initialContainer'],
  defaultCrateIngredientId?: string
): Station {
  const workY =
    simKind === 'hob' ? 0.864 : simKind === 'serving_station' ? 0.869 : simKind === 'counter' ? 0.8 : 0.84;
  const position: Vec3Tuple = [x, 0, z];
  const workPoint: Vec3Tuple = [x, workY, z];
  return {
    stationId,
    labelKo,
    simKind,
    equipmentKey,
    position,
    workPoint,
    rotationY,
    ...(initialContainer ? { initialContainer } : {}),
    ...(defaultCrateIngredientId ? { defaultCrateIngredientId } : {})
  };
}

function buildRingStations(
  ringKey: 'l' | 'r',
  centerXZ: readonly [number, number],
  plateFaceOffsetX: number,
  plateIds: readonly [string, string],
  plateStartIndex: number,
  plateRotationY: number
): Station[] {
  const stations: Station[] = [];
  const [cx, cz] = centerXZ;
  const outerOffset = STORY14_RING_TILE_OFFSETS_DEV[STORY14_RING_TILE_OFFSETS_DEV.length - 1];
  let tileIdx = 0;

  for (const oz of STORY14_RING_TILE_OFFSETS_DEV) {
    for (const ox of STORY14_RING_TILE_OFFSETS_DEV) {
      const isPerimeter = Math.abs(ox) >= outerOffset - 1e-4 || Math.abs(oz) >= outerOffset - 1e-4;
      if (!isPerimeter) continue;

      const x = Number((cx + ox).toFixed(4));
      const z = Number((cz + oz).toFixed(4));
      const isPlateUpper = Math.abs(ox - plateFaceOffsetX) < 1e-4 && Math.abs(oz - -0.33) < 1e-4;
      const isPlateLower = Math.abs(ox - plateFaceOffsetX) < 1e-4 && Math.abs(oz - 0.33) < 1e-4;

      if (isPlateUpper || isPlateLower) {
        const slotNum = plateStartIndex + (isPlateUpper ? 0 : 1);
        const plateId = plateIds[isPlateUpper ? 0 : 1];
        stations.push(
          story14Station(
            `s14_ring_${ringKey}_plate_${slotNum}`,
            `접시 작업대 ${slotNum}`,
            'counter',
            'counter',
            x,
            z,
            plateRotationY,
            { containerId: plateId, kind: 'plate' }
          )
        );
      } else {
        tileIdx += 1;
        const rotationY =
          oz <= -outerOffset + 1e-4
            ? Math.PI
            : oz >= outerOffset - 1e-4
              ? 0
              : ox < 0
                ? -Math.PI / 2
                : Math.PI / 2;
        stations.push(
          story14Station(`s14_ring_${ringKey}_${tileIdx}`, '작업대', 'counter', 'counter', x, z, rotationY)
        );
      }
    }
  }
  return stations;
}

/**
 * Interactive stations for Story 1-4:
 * - Two fixed 4x4 counter rings (`[-1.7, 0]` and `[+1.7, 0]`) with 2 inner-aisle plates each (`plate_1..4`)
 * - Top-center 2x3 cluster: fish/cucumber crates, north planter (collider only) + extinguisher stand, empty counter + board 1
 * - Top-left nori/rice crates; top-right board 2
 * - Left wall cleanup bank (trash, drainer, sink); right wall cooking bank (`pot_1..3`)
 * - Bottom-center return station immediately left of 2-tile serving station
 */
export const STORY14_INTERACTIVE_STATIONS: readonly Station[] = [
  ...buildRingStations('l', STORY14_RING_CENTERS_DEV[0], 0.99, ['plate_1', 'plate_2'], 1, Math.PI / 2),
  ...buildRingStations('r', STORY14_RING_CENTERS_DEV[1], -0.99, ['plate_3', 'plate_4'], 3, -Math.PI / 2),

  // Top-left crates (`x = -4.42`, facing east)
  story14Station('s14_crate_nori', '김 상자', 'ingredient_crate', 'crate', -4.42, -3.3, Math.PI / 2, undefined, 'nori'),
  story14Station('s14_crate_rice', '쌀 상자', 'ingredient_crate', 'crate', -4.42, -2.64, Math.PI / 2, undefined, 'rice'),

  // Top-center 2x3 bank (note: `[0, -3.3]` holds the planter collider, not a station)
  story14Station('s14_crate_fish', '생선 상자', 'ingredient_crate', 'crate', -0.66, -3.3, 0, undefined, 'fish'),
  story14Station('s14_crate_cucumber', '오이 상자', 'ingredient_crate', 'crate', -0.66, -2.64, 0, undefined, 'cucumber'),
  story14Station(
    STORY14_EXTINGUISHER_STAND_ID,
    '소화기 거치대',
    'counter',
    'counter',
    STORY14_EXTINGUISHER_STAND_XZ_DEV[0],
    STORY14_EXTINGUISHER_STAND_XZ_DEV[1],
    0
  ),
  story14Station('s14_counter_top_right', '상단 작업대', 'counter', 'counter', 0.66, -3.3, 0),
  story14Station('s14_board_1', '도마 1 (C 썰기)', 'chopping_board', 'chopping_board', 0.66, -2.64, 0),

  // Top-right chopping board + right-wall hobs (`x = +4.42`, facing west)
  story14Station('s14_board_2', '도마 2 (C 썰기)', 'chopping_board', 'chopping_board', 4.42, -3.3, -Math.PI / 2),
  story14Station('s14_hob_1', '냄비 화구 1 (삶기)', 'hob', 'hob', 4.42, -0.66, -Math.PI / 2, {
    containerId: 'pot_1',
    kind: 'pot'
  }),
  story14Station('s14_hob_2', '냄비 화구 2 (삶기)', 'hob', 'hob', 4.42, 0.0, -Math.PI / 2, {
    containerId: 'pot_2',
    kind: 'pot'
  }),
  story14Station('s14_hob_3', '냄비 화구 3 (삶기)', 'hob', 'hob', 4.42, 2.64, -Math.PI / 2, {
    containerId: 'pot_3',
    kind: 'pot'
  }),

  // Left-wall cleanup bank (`x = -4.42`, facing east)
  story14Station('s14_trash', '쓰레기통 (폐기)', 'trash_bin', 'counter', -4.42, 0.66, Math.PI / 2),
  story14Station('s14_sink_drainer', '배수 작업대', 'counter', 'counter', -4.42, 1.32, Math.PI / 2),
  story14Station('s14_sink', '싱크대 (C 설거지)', 'sink', 'sink', -4.42, 1.98, Math.PI / 2),

  // Bottom-center pass (`z = +3.72`, facing north): plate return left of 2-tile serving pass
  story14Station(STORY14_PLATE_RETURN_ID, '접시 반환대', 'return_station', 'return', -0.66, 3.72, Math.PI),
  story14Station('s14_serving', '배식대', 'serving_station', 'serving', 0.33, 3.72, Math.PI)
];

function stationBox(st: Station): StaticBoxXZ {
  const [x, , z] = st.position;
  const half = STORY14_ROOM_BOUNDS_DEV.stationHalfXZ;
  const halfX = st.simKind === 'serving_station' ? half * 2 : half;
  return {
    id: st.stationId,
    minX: x <= -4.41 ? -STORY14_ROOM_BOUNDS_DEV.halfX : Number((x - halfX).toFixed(4)),
    maxX: x >= 4.41 ? STORY14_ROOM_BOUNDS_DEV.halfX : Number((x + halfX).toFixed(4)),
    minZ: z <= -3.29 ? -STORY14_ROOM_BOUNDS_DEV.halfZ : Number((z - half).toFixed(4)),
    maxZ: z >= 3.71 ? STORY14_ROOM_BOUNDS_DEV.halfZ : Number((z + half).toFixed(4))
  };
}

/** Static movement colliders generated from the Story 1-4 stations, planters, and ring interiors. */
export const STORY14_COLLIDERS: readonly StaticBoxXZ[] = [
  ...STORY14_INTERACTIVE_STATIONS.map(stationBox),
  ...STORY14_PLANTERS_DEV.map(([x, z], i) => {
    const half = STORY14_ROOM_BOUNDS_DEV.stationHalfXZ;
    return {
      id: `s14_planter_${i + 1}`,
      minX: Number((x - half).toFixed(4)),
      maxX: Number((x + half).toFixed(4)),
      minZ: z <= -3.29 ? -STORY14_ROOM_BOUNDS_DEV.halfZ : Number((z - half).toFixed(4)),
      maxZ: Number((z + half).toFixed(4))
    };
  }),
  ...STORY14_RING_CENTERS_DEV.map(([cx, cz], i) => ({
    id: `s14_ring_interior_${i + 1}`,
    minX: Number((cx - RING_ROCK_HALF_XZ_DEV).toFixed(4)),
    maxX: Number((cx + RING_ROCK_HALF_XZ_DEV).toFixed(4)),
    minZ: Number((cz - RING_ROCK_HALF_XZ_DEV).toFixed(4)),
    maxZ: Number((cz + RING_ROCK_HALF_XZ_DEV).toFixed(4))
  }))
];

export function isStory14CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= STORY14_MOVEMENT_BOUNDS_DEV.minX &&
    x <= STORY14_MOVEMENT_BOUNDS_DEV.maxX &&
    z >= STORY14_MOVEMENT_BOUNDS_DEV.minZ &&
    z <= STORY14_MOVEMENT_BOUNDS_DEV.maxZ
  );
}

/** Two chefs spawn in separate upper-left and upper-right open bays clear of rings and belts. */
export function getStory14CourseSpawnPose(actorId: string): IslandPlanarPose {
  if (actorId === 'chef_2') {
    return { x: 2.54, z: -2.64, yaw: 0 };
  }
  return { x: -2.54, z: -2.64, yaw: 0 };
}
