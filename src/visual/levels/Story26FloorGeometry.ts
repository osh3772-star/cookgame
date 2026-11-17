/**
 * Story 2-6 floor and turntable geometry (pure). One shared module for chef walkability, WORLD
 * item landing and turntable membership:
 *
 * - Floor union: the main mine floor + the lower-right service ledge (shared Layout rectangles,
 *   DEV), minus the track notch south of the turntable (observed: rails run off into the chasm
 *   there, not floor). No fall/respawn rule is introduced.
 * - The rotating bar (7 cells: pans/plates) blocks in pivot-local coordinates, so a diagonal bar
 *   blocks only its real footprint instead of an inflated world AABB. The bar never leaves the
 *   turntable disc, so chefs off the disc can never be swept by it; chefs on the disc ride.
 *
 * Rotation uses Gemini's `Story26Turntable` transforms (THREE yaw about +Y around the Layout pivot).
 */
import type { IslandPlanarPose } from './IslandRiderTransport';
import { STORY26_ROTATING_COLLISION_BOXES, STORY26_ROTATING_STATION_IDS, STORY26_STATIONS } from './Story26KitchenCourse';
import {
  STORY26_MAIN_FLOOR_DEV,
  STORY26_SERVICE_LEDGE_DEV,
  STORY26_SOUTH_TRACK_NOTCH_DEV,
  STORY26_TURNTABLE_PIVOT_DEV
} from './Story26KitchenLayout';
import { isStory26TurntableRider, story26LocalToWorldXZ, story26WorldToLocalXZ } from './Story26Turntable';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';

export interface Story26FloorRectXZ {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rectOf(id: string, r: { x: number; z: number; width: number; depth: number }): Story26FloorRectXZ {
  return { id, minX: r.x - r.width / 2, maxX: r.x + r.width / 2, minZ: r.z - r.depth / 2, maxZ: r.z + r.depth / 2 };
}

export const STORY26_FLOOR_RECTS_DEV: readonly Story26FloorRectXZ[] = [
  rectOf('s26_main_floor', STORY26_MAIN_FLOOR_DEV),
  rectOf('s26_service_ledge', STORY26_SERVICE_LEDGE_DEV)
];

const SOUTH_NOTCH: Story26FloorRectXZ = { id: 's26_south_track_notch', ...STORY26_SOUTH_TRACK_NOTCH_DEV };

export const STORY26_WALK_FOOTPRINT_RADIUS_DEV = 0.16;
/** Chefs/items count as turntable riders when their centre is this far inside the disc rim. */
export const STORY26_RIDER_INSET_DEV = 0.2;

const EPS = 1e-9;
const RIM_SAMPLES = 12;

function inRect(x: number, z: number, r: Story26FloorRectXZ): boolean {
  return x >= r.minX - EPS && x <= r.maxX + EPS && z >= r.minZ - EPS && z <= r.maxZ + EPS;
}

export function story26ToLocal(x: number, z: number, yaw: number): [number, number] {
  const p = story26WorldToLocalXZ(x, z, yaw);
  return [p.x, p.z];
}

export function story26ToWorld(x: number, z: number, yaw: number): [number, number] {
  const p = story26LocalToWorldXZ(x, z, yaw);
  return [p.x, p.z];
}

/** Authored rotating stations are world coordinates at yaw 0; turntable-local = world - pivot. */
function worldAtYaw(x: number, z: number, yaw: number): [number, number] {
  return story26ToWorld(x - STORY26_TURNTABLE_PIVOT_DEV.x, z - STORY26_TURNTABLE_PIVOT_DEV.z, yaw);
}

/** Point on the floor union (fixed rectangles minus the track notch). */
export function isStory26PointOnFloor(x: number, z: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (inRect(x, z, SOUTH_NOTCH)) return false;
  return STORY26_FLOOR_RECTS_DEV.some((r) => inRect(x, z, r));
}

/** Disc of `radius` vs the rotating bar cells, tested in pivot-local coordinates. */
export function overlapsStory26Bar(x: number, z: number, yaw: number, radius: number): boolean {
  const [lx, lz] = story26ToLocal(x, z, yaw);
  if (!Number.isFinite(lx) || !Number.isFinite(lz)) return true;
  return STORY26_ROTATING_COLLISION_BOXES.some((b) => {
    const cx = Math.max(b.minX, Math.min(lx, b.maxX));
    const cz = Math.max(b.minZ, Math.min(lz, b.maxZ));
    return (lx - cx) ** 2 + (lz - cz) ** 2 < Math.max(0, radius - EPS) ** 2;
  });
}

/** Chef footprint fully on the floor union and clear of the bar at the current yaw. */
export function isStory26PositionWalkable(
  x: number,
  z: number,
  yaw: number,
  radius = STORY26_WALK_FOOTPRINT_RADIUS_DEV
): boolean {
  if (!isStory26PointOnFloor(x, z)) return false;
  const r = Math.max(0, radius - EPS);
  for (let k = 0; k < RIM_SAMPLES && r > 0; k += 1) {
    const a = (k / RIM_SAMPLES) * Math.PI * 2;
    if (!isStory26PointOnFloor(x + Math.cos(a) * r, z + Math.sin(a) * r)) return false;
  }
  return !overlapsStory26Bar(x, z, yaw, radius);
}

/** Turntable membership for riders (chefs and WORLD floor items). */
export function isOnStory26Turntable(x: number, z: number): boolean {
  return isStory26TurntableRider(x, z, STORY26_RIDER_INSET_DEV);
}

export function story26TurntablePlatformPose(yaw: number): IslandPlanarPose {
  return { x: STORY26_TURNTABLE_PIVOT_DEV.x, z: STORY26_TURNTABLE_PIVOT_DEV.z, yaw };
}

const ROTATING_ID_SET = new Set(STORY26_ROTATING_STATION_IDS);

export function isStory26RotatingStation(stationId: string): boolean {
  return ROTATING_ID_SET.has(stationId);
}

/** Rotating bar stations at `yaw` in world coordinates (position, work point, facing). */
export function story26RotatingStationsAt(yaw: number): Kitchen34StationPlacement[] {
  return STORY26_STATIONS.filter((st) => ROTATING_ID_SET.has(st.stationId)).map((st) => {
    const [x, z] = worldAtYaw(st.position[0], st.position[2], yaw);
    const [wx, wz] = worldAtYaw(st.workPoint[0], st.workPoint[2], yaw);
    return {
      ...st,
      position: [x, st.position[1], z],
      workPoint: [wx, st.workPoint[1], wz],
      rotationY: (st.rotationY ?? 0) + yaw
    };
  });
}

/** All Story 2-6 stations at `yaw` (fixed unchanged + rotating bar in world pose). */
export function story26StationsAt(yaw: number): Kitchen34StationPlacement[] {
  const rotating = new Map(story26RotatingStationsAt(yaw).map((st) => [st.stationId, st]));
  return STORY26_STATIONS.map((st) => rotating.get(st.stationId) ?? st);
}
