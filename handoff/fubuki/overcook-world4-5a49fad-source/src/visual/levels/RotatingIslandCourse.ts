/**
 * Development course layout: one rotating island (4 stations) + a fixed south dock (prep/mix/wash).
 * Authored development values only — not a W21-observed or Surf 3-3 original layout, and turn /
 * return timings are not retail measurements.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { IslandStationSlot } from './RotatingIslandVisual';
import type { IslandRotationSnapshot } from './IslandRotationState';
import { isInsideIslandDisk, type IslandPlanarPose } from './IslandRiderTransport';

export const ROTATING_ISLAND_COURSE_ID = 'course_dlc_rotating_pancakes';
/** Island centre in kitchen34 world XZ (the visual root sits here). */
export const ISLAND_CENTER_XZ: readonly [number, number] = [0, -0.5];
export const ISLAND_RADIUS = 2.2;
/** Development settings (unmeasured): seconds for one half turn, and auto-return delay (null = off). */
export const ISLAND_TURN_SECONDS_DEV = 1.6;
export const ISLAND_RETURN_DELAY_SECONDS_DEV: number | null = 10;
/** Fixed yellow button (visual anchor at local z 3.1 from the island centre). */
export const ISLAND_BUTTON_XZ: readonly [number, number] = [0, ISLAND_CENTER_XZ[1] + 3.1];
export const ISLAND_BUTTON_REACH = 0.9;
/** Walkable dock strip (fixed footing) south of the island. */
export const ISLAND_DOCK_MIN_Z = 1.55;
const ROOM_HALF_X = 3.9;
const ROOM_MAX_Z = 3.5;
const STATION_HALF = 0.32;
const ANCHOR_HEIGHT = 0.8;

interface IslandSlotSpec {
  readonly slot: IslandStationSlot;
  readonly stationId: string;
  readonly labelKo: string;
  readonly simKind: Kitchen34StationPlacement['simKind'];
  readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
  /** Local XZ on the island (matches RotatingIslandVisual anchors). */
  readonly local: readonly [number, number];
  readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
}

/** Rotating stations, in crate-first order (crate ingredient comes from the course preset). */
export const ISLAND_SLOT_SPECS: readonly IslandSlotSpec[] = [
  { slot: 'ingredient', stationId: 'isl_crate', labelKo: '회전섬 재료 상자', simKind: 'ingredient_crate', equipmentKey: 'crate', local: [-0.85, -0.85] },
  { slot: 'plates', stationId: 'isl_plates', labelKo: '회전섬 접시대', simKind: 'counter', equipmentKey: 'counter', local: [0.85, -0.85], initialContainer: { containerId: 'plate_1', kind: 'plate' } },
  { slot: 'serve', stationId: 'isl_serving', labelKo: '회전섬 배식대', simKind: 'serving_station', equipmentKey: 'serving', local: [-0.85, 0.85] },
  { slot: 'pan', stationId: 'isl_pan', labelKo: '회전섬 프라이팬 화구', simKind: 'hob', equipmentKey: 'pan_hob', local: [0.85, 0.85], initialContainer: { containerId: 'pan_1', kind: 'pan' } }
];

function fixed(
  stationId: string,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number,
  workY: number,
  initialContainer?: Kitchen34StationPlacement['initialContainer']
): Kitchen34StationPlacement {
  return {
    stationId,
    labelKo,
    simKind,
    equipmentKey,
    position: [x, 0, 3.1],
    workPoint: [x, workY, 3.1],
    ...(initialContainer ? { initialContainer } : {})
  };
}

/** Fixed dock stations (do not rotate). Two crates follow the island crate in crate order. */
export const ISLAND_FIXED_STATIONS: readonly Kitchen34StationPlacement[] = [
  fixed('isl_fixed_crate_a', '발판 재료 상자 A', 'ingredient_crate', 'crate', -3.4, 0.8),
  fixed('isl_fixed_crate_b', '발판 재료 상자 B', 'ingredient_crate', 'crate', -2.6, 0.8),
  fixed('isl_fixed_board', '발판 도마 (C 썰기)', 'chopping_board', 'chopping_board', -1.8, 0.84),
  fixed('isl_fixed_mixer', '발판 스탠드 믹서', 'stand_mixer', 'stand_mixer', -1.0, 0.86, { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }),
  fixed('isl_fixed_counter', '발판 접시 작업대', 'counter', 'counter', 1.0, 0.8, { containerId: 'plate_2', kind: 'plate' }),
  fixed('isl_fixed_sink', '발판 싱크대 (C 설거지)', 'sink', 'sink', 1.8, 0.82),
  fixed('isl_fixed_return', '발판 접시 반납대', 'return_station', 'return', 2.6, 0.84)
];

/** Three.js +Y rotation of a local island point into world XZ (same as IslandRiderTransport). */
export function islandLocalToWorld(local: readonly [number, number], angle: number): [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [
    ISLAND_CENTER_XZ[0] + local[0] * c + local[1] * s,
    ISLAND_CENTER_XZ[1] - local[0] * s + local[1] * c
  ];
}

/** Rotating station placements at the given island angle (ids stay stable; positions move). */
export function islandStationPlacementsAt(angle: number): Kitchen34StationPlacement[] {
  return ISLAND_SLOT_SPECS.map((spec) => {
    const [x, z] = islandLocalToWorld(spec.local, angle);
    const position: Vec3Tuple = [x, 0, z];
    const workPoint: Vec3Tuple = [x, ANCHOR_HEIGHT, z];
    return {
      stationId: spec.stationId,
      labelKo: spec.labelKo,
      simKind: spec.simKind,
      equipmentKey: spec.equipmentKey,
      position,
      workPoint,
      ...(spec.initialContainer ? { initialContainer: spec.initialContainer } : {})
    };
  });
}

/** All course stations at an angle: rotating first, then fixed (crate order island → dock A → B). */
export function islandCourseStationsAt(angle: number): Kitchen34StationPlacement[] {
  return [...islandStationPlacementsAt(angle), ...ISLAND_FIXED_STATIONS];
}

export function islandCourseColliders(angle: number): StaticBoxXZ[] {
  return islandCourseStationsAt(angle).map((s) => ({
    id: s.stationId,
    minX: s.position[0] - STATION_HALF,
    maxX: s.position[0] + STATION_HALF,
    minZ: s.position[2] - STATION_HALF,
    maxZ: s.position[2] + STATION_HALF
  }));
}

export function islandPlatformPose(angle: number): IslandPlanarPose {
  return { x: ISLAND_CENTER_XZ[0], z: ISLAND_CENTER_XZ[1], yaw: angle };
}

const ISLAND_BRIDGE_HALF_X = 0.55;
const ISLAND_BRIDGE_MIN_Z = 1.3;

export function isOnIsland(x: number, z: number, inset = 0.25): boolean {
  return isInsideIslandDisk(x, z, ISLAND_CENTER_XZ[0], ISLAND_CENTER_XZ[1], ISLAND_RADIUS, inset);
}

/** Walkable area: the island disk, south bridge neck, or the fixed dock strip. No water fall in this scope. */
export function isIslandCourseWalkable(x: number, z: number): boolean {
  if (isOnIsland(x, z, 0.25)) return true;
  if (z >= ISLAND_BRIDGE_MIN_Z && z <= ISLAND_DOCK_MIN_Z && Math.abs(x) <= ISLAND_BRIDGE_HALF_X) {
    return true;
  }
  return z >= ISLAND_DOCK_MIN_Z && z <= ROOM_MAX_Z && Math.abs(x) <= ROOM_HALF_X;
}

/** Smooth continuous angle around +Y across both outward (0→π) and return (π→2π) half turns. */
export function resolveIslandAngleRadians(snapshot: IslandRotationSnapshot): number {
  if (snapshot.phase === 'turning') {
    const startAngle = snapshot.halfTurns % 2 === 1 ? Math.PI : 0;
    return startAngle + Math.PI * snapshot.progress;
  }
  return snapshot.angleRadians;
}

export function isNearIslandButton(x: number, z: number): boolean {
  return Math.hypot(x - ISLAND_BUTTON_XZ[0], z - ISLAND_BUTTON_XZ[1]) <= ISLAND_BUTTON_REACH;
}
