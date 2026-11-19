/**
 * Pure planar floor geometry, shared stepping-stone elevations, and DEV bridge safe-return helpers
 * for Story 3-2 ("성 내부 포털 버거 주방").
 *
 * Consumes ONLY shared Layout rectangles (`Story32KitchenLayout.ts`) and `Story32BridgeSnapshot`
 * (`Story32BridgeMotion.ts`) so walkability, floor items, and visual stepping stones never drift apart.
 * All safe-return and sinking depths are authored DEV policy; original fall/respawn is unestablished.
 */
import type { StaticBoxXZ } from '../movement/MovementController';
import type { Story32BridgeSnapshot, Story32BridgeState } from './Story32BridgeMotion';
import {
  STORY32_CENTER_ISLAND_DEV,
  STORY32_LEFT_BRIDGE_DEV,
  STORY32_LEFT_ISLAND_DEV,
  STORY32_PORTALS_DEV,
  STORY32_RIGHT_BRIDGE_DEV,
  STORY32_RIGHT_ISLAND_DEV,
  type Story32BridgeId,
  type Story32BridgeRectDev,
  type Story32FloorRectDev,
  type Story32IslandId,
  type Story32PortalSpecDev
} from './Story32KitchenLayout';

export interface Story32BridgeWalkability {
  readonly leftWalkable: boolean;
  readonly rightWalkable: boolean;
}

export interface Story32PlanarPose {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface Story32SteppingStonePoseDev {
  readonly bridgeId: Story32BridgeId;
  readonly index: number;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly thickness: number;
  readonly topY: number;
  readonly visible: boolean;
}

export const STORY32_ISLAND_RECTS_DEV: readonly Story32FloorRectDev[] = [
  STORY32_LEFT_ISLAND_DEV,
  STORY32_CENTER_ISLAND_DEV,
  STORY32_RIGHT_ISLAND_DEV
];

export const STORY32_BRIDGE_RECTS_DEV: readonly Story32BridgeRectDev[] = [
  STORY32_LEFT_BRIDGE_DEV,
  STORY32_RIGHT_BRIDGE_DEV
];

export const STORY32_WALK_FOOTPRINT_RADIUS_DEV = 0.16;
export const STORY32_BRIDGE_SINK_DEPTH_DEV = -1.65;
export const STORY32_BRIDGE_STONE_THICKNESS_DEV = 0.18;

const EPS = 1e-9;
const RIM_SAMPLES = 12;
const ISLAND_SAFE_CHEF_RADIUS_DEV = 0.3;
const RETURN_SEARCH_RING_DEV: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [[0, 0]];
  for (const r of [0.3, 0.6, 0.95, 1.35]) {
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      out.push([Number((Math.cos(a) * r).toFixed(4)), Number((Math.sin(a) * r).toFixed(4))]);
    }
  }
  return out;
})();

function insideRect(
  x: number,
  z: number,
  rect: { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number }
): boolean {
  return x >= rect.minX - EPS && x <= rect.maxX + EPS && z >= rect.minZ - EPS && z <= rect.maxZ + EPS;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smooth01(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

export function story32WalkabilityFromBridgeSnapshot(
  snapshot: Story32BridgeSnapshot
): Story32BridgeWalkability {
  return {
    leftWalkable: snapshot.left.walkable,
    rightWalkable: snapshot.right.walkable
  };
}

/**
 * Computes the 4 individual stone stepping-slab poses for one bridge gap from shared Layout bounds
 * and `Story32BridgeState.extension` (`1 -> flush at bridge.y`, `0 -> sunk below the abyss`).
 */
export function story32BridgeStoneStates(
  bridge: Story32BridgeRectDev,
  state: Story32BridgeState
): readonly Story32SteppingStonePoseDev[] {
  const stepSpanX = bridge.width / bridge.stoneCount;
  const stoneWidth = Math.max(0.18, Number((stepSpanX - 0.04).toFixed(4)));
  const stoneDepth = Math.max(0.4, Number((bridge.depth - 0.12).toFixed(4)));
  const e = clamp01(Number.isFinite(state.extension) ? state.extension : 0);
  const staggerSpan = 0.36;

  const stones: Story32SteppingStonePoseDev[] = [];
  for (let i = 0; i < bridge.stoneCount; i += 1) {
    const orderedIdx = bridge.id === 'left_bridge' ? i : bridge.stoneCount - 1 - i;
    const delay = (orderedIdx / Math.max(1, bridge.stoneCount - 1)) * staggerSpan;
    const localProgress =
      e >= 1 ? 1 : e <= 0 ? 0 : smooth01((e * (1 + staggerSpan) - delay) / 1);
    const topY =
      localProgress >= 1 - EPS
        ? bridge.y
        : Number((bridge.y + (1 - localProgress) * STORY32_BRIDGE_SINK_DEPTH_DEV).toFixed(4));
    stones.push({
      bridgeId: bridge.id,
      index: i,
      x: Number((bridge.minX + (i + 0.5) * stepSpanX).toFixed(4)),
      z: bridge.z,
      width: stoneWidth,
      depth: stoneDepth,
      thickness: STORY32_BRIDGE_STONE_THICKNESS_DEV,
      topY,
      visible: localProgress > 0.02
    });
  }
  return stones;
}

export function sampleStory32IslandId(
  x: number,
  z: number,
  islands: readonly Story32FloorRectDev[] = STORY32_ISLAND_RECTS_DEV
): Story32IslandId | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  for (const island of islands) {
    if (insideRect(x, z, island)) return island.id;
  }
  return null;
}

export function sampleStory32FloorRegion(
  x: number,
  z: number,
  walkability: Story32BridgeWalkability,
  islands: readonly Story32FloorRectDev[] = STORY32_ISLAND_RECTS_DEV,
  bridges: readonly Story32BridgeRectDev[] = STORY32_BRIDGE_RECTS_DEV
): Story32IslandId | Story32BridgeId | null {
  const islandId = sampleStory32IslandId(x, z, islands);
  if (islandId) return islandId;
  for (const bridge of bridges) {
    const open = bridge.id === 'left_bridge' ? walkability.leftWalkable : walkability.rightWalkable;
    if (open && insideRect(x, z, bridge)) return bridge.id;
  }
  return null;
}

export function isStory32PointOnFloor(
  x: number,
  z: number,
  walkability: Story32BridgeWalkability,
  islands: readonly Story32FloorRectDev[] = STORY32_ISLAND_RECTS_DEV,
  bridges: readonly Story32BridgeRectDev[] = STORY32_BRIDGE_RECTS_DEV
): boolean {
  return sampleStory32FloorRegion(x, z, walkability, islands, bridges) !== null;
}

/**
 * Disc walkability across the union of the three fixed stone islands plus currently walkable bridges.
 * Prevents stepping into an open chasm while a bridge is closed or retracting.
 */
export function isStory32PositionWalkable(
  x: number,
  z: number,
  walkability: Story32BridgeWalkability,
  radius = STORY32_WALK_FOOTPRINT_RADIUS_DEV,
  islands: readonly Story32FloorRectDev[] = STORY32_ISLAND_RECTS_DEV,
  bridges: readonly Story32BridgeRectDev[] = STORY32_BRIDGE_RECTS_DEV
): boolean {
  if (!isStory32PointOnFloor(x, z, walkability, islands, bridges)) return false;
  if (!Number.isFinite(radius) || radius <= 0) return true;
  const r = Math.max(0, radius - EPS);
  for (let k = 0; k < RIM_SAMPLES; k += 1) {
    const a = (k / RIM_SAMPLES) * Math.PI * 2;
    if (!isStory32PointOnFloor(x + Math.cos(a) * r, z + Math.sin(a) * r, walkability, islands, bridges)) {
      return false;
    }
  }
  return true;
}

const ISLAND_ONLY_WALKABILITY: Story32BridgeWalkability = {
  leftWalkable: false,
  rightWalkable: false
};

function overlapsAnyBox(x: number, z: number, radius: number, boxes: readonly StaticBoxXZ[]): boolean {
  for (const box of boxes) {
    if (
      x > box.minX - radius &&
      x < box.maxX + radius &&
      z > box.minZ - radius &&
      z < box.maxZ + radius
    ) {
      return true;
    }
  }
  return false;
}

function clampToIslandSafeMargin(
  x: number,
  z: number,
  island: Story32FloorRectDev,
  margin = 0.28
): { readonly x: number; readonly z: number } {
  return {
    x: Number(Math.max(island.minX + margin, Math.min(island.maxX - margin, x)).toFixed(4)),
    z: Number(Math.max(island.minZ + margin, Math.min(island.maxZ - margin, z)).toFixed(4))
  };
}

function nearestIslandForXZ(
  x: number,
  z: number,
  islands: readonly Story32FloorRectDev[] = STORY32_ISLAND_RECTS_DEV
): Story32FloorRectDev {
  let best = islands[0] ?? STORY32_CENTER_ISLAND_DEV;
  let bestDistSq = Infinity;
  for (const island of islands) {
    const cx = Math.max(island.minX, Math.min(island.maxX, x));
    const cz = Math.max(island.minZ, Math.min(island.maxZ, z));
    const dSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = island;
    }
  }
  return best;
}

/**
 * Explicit DEV safe-return policy when an actor remains on a retracting/closed bridge gap:
 * returns the actor cleanly to their last valid fixed-island pose (or nearest free island threshold),
 * keeping them grounded on `y = 0` without altering or dropping held items.
 */
export function resolveStory32SafeIslandReturnPose(
  currentPose: Story32PlanarPose,
  lastValidIslandPose: Story32PlanarPose | null,
  colliders: readonly StaticBoxXZ[],
  occupiedPoses: readonly { readonly x: number; readonly z: number }[] = [],
  islands: readonly Story32FloorRectDev[] = STORY32_ISLAND_RECTS_DEV
): Story32PlanarPose {
  const isCandidateValid = (x: number, z: number, checkOccupied: boolean): boolean => {
    if (!isStory32PositionWalkable(x, z, ISLAND_ONLY_WALKABILITY, STORY32_WALK_FOOTPRINT_RADIUS_DEV, islands)) {
      return false;
    }
    if (overlapsAnyBox(x, z, ISLAND_SAFE_CHEF_RADIUS_DEV, colliders)) {
      return false;
    }
    if (checkOccupied) {
      for (const other of occupiedPoses) {
        if (Math.hypot(x - other.x, z - other.z) < 0.65) return false;
      }
    }
    return true;
  };

  const targetIsland = lastValidIslandPose
    ? nearestIslandForXZ(lastValidIslandPose.x, lastValidIslandPose.z, islands)
    : nearestIslandForXZ(currentPose.x, currentPose.z, islands);
  const clampedFallback = clampToIslandSafeMargin(
    lastValidIslandPose?.x ?? currentPose.x,
    lastValidIslandPose?.z ?? currentPose.z,
    targetIsland
  );
  const anchors: readonly { readonly x: number; readonly z: number }[] = [
    ...(lastValidIslandPose ? [{ x: lastValidIslandPose.x, z: lastValidIslandPose.z }] : []),
    clampedFallback,
    { x: -1.9, z: 0 },
    { x: 1.9, z: 0 },
    { x: -4.75, z: 0 },
    { x: 4.75, z: 0 },
    { x: 0, z: -0.35 }
  ];

  const yaw = lastValidIslandPose?.yaw ?? currentPose.yaw;
  for (const checkOccupied of [true, false]) {
    for (const anchor of anchors) {
      for (const [dx, dz] of RETURN_SEARCH_RING_DEV) {
        const cx = Number((anchor.x + dx).toFixed(4));
        const cz = Number((anchor.z + dz).toFixed(4));
        if (isCandidateValid(cx, cz, checkOccupied)) {
          return { x: cx, z: cz, yaw };
        }
      }
    }
  }
  return { x: 0, z: -0.35, yaw };
}

const RESPAWN_CHEF_CLEARANCE_DEV = 0.65;
const RESPAWN_PORTAL_MARGIN_DEV = 0.08;
const RESPAWN_GRID_STEP_DEV = 0.35;

/** True when a circle of `radius` overlaps either Story 3-2 north-wall portal trigger zone. */
export function isStory32PointInPortalTrigger(
  x: number,
  z: number,
  radius = ISLAND_SAFE_CHEF_RADIUS_DEV,
  portals: { readonly left: Story32PortalSpecDev; readonly right: Story32PortalSpecDev } = STORY32_PORTALS_DEV
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const r = Math.max(0, radius) + RESPAWN_PORTAL_MARGIN_DEV;
  for (const portal of [portals.left, portals.right]) {
    const b = portal.triggerBounds;
    if (x >= b.minX - r && x <= b.maxX + r && z >= b.minZ - r && z <= b.maxZ + r) {
      return true;
    }
    const cx = portal.center.x;
    const cz = portal.center.z;
    const dx = x - cx;
    const dz = z - cz;
    const triggerR = Math.min(b.maxX - b.minX, b.maxZ - b.minZ) * 0.5 + r;
    if (dx * dx + dz * dz <= triggerR * triggerR) {
      return true;
    }
  }
  return false;
}

/**
 * Safe fixed-island respawn search for Story 3-2 `ChefFallState` (`awaiting_respawn` -> `recovering`).
 * Prefers the chef's `lastValidIslandPose`, then other fixed-island anchors and grid tiles.
 * Never returns a bridge, counter, occupied chef spot, or portal trigger; returns `null` when
 * every legal spot is currently occupied so the chef continues waiting cleanly.
 */
export function findStory32SafeRespawnPose(
  currentPose: Story32PlanarPose,
  lastValidIslandPose: Story32PlanarPose | null,
  colliders: readonly StaticBoxXZ[],
  occupiedPoses: readonly { readonly x: number; readonly z: number }[] = [],
  islands: readonly Story32FloorRectDev[] = STORY32_ISLAND_RECTS_DEV,
  portals: { readonly left: Story32PortalSpecDev; readonly right: Story32PortalSpecDev } = STORY32_PORTALS_DEV
): Story32PlanarPose | null {
  const isCandidateLegal = (x: number, z: number): boolean => {
    if (!isStory32PositionWalkable(x, z, ISLAND_ONLY_WALKABILITY, STORY32_WALK_FOOTPRINT_RADIUS_DEV, islands)) {
      return false;
    }
    if (overlapsAnyBox(x, z, ISLAND_SAFE_CHEF_RADIUS_DEV, colliders)) {
      return false;
    }
    if (isStory32PointInPortalTrigger(x, z, ISLAND_SAFE_CHEF_RADIUS_DEV, portals)) {
      return false;
    }
    for (const other of occupiedPoses) {
      if (Math.hypot(x - other.x, z - other.z) < RESPAWN_CHEF_CLEARANCE_DEV) {
        return false;
      }
    }
    return true;
  };

  const preferredIsland = lastValidIslandPose
    ? nearestIslandForXZ(lastValidIslandPose.x, lastValidIslandPose.z, islands)
    : nearestIslandForXZ(currentPose.x, currentPose.z, islands);
  const clampedFallback = clampToIslandSafeMargin(
    lastValidIslandPose?.x ?? currentPose.x,
    lastValidIslandPose?.z ?? currentPose.z,
    preferredIsland
  );
  const orderedIslands: readonly Story32FloorRectDev[] = [
    preferredIsland,
    ...islands.filter((isl) => isl.id !== preferredIsland.id)
  ];
  const fixedAnchors: readonly { readonly x: number; readonly z: number }[] = [
    ...(lastValidIslandPose ? [{ x: lastValidIslandPose.x, z: lastValidIslandPose.z }] : []),
    clampedFallback,
    { x: -1.9, z: 0 },
    { x: 1.9, z: 0 },
    { x: -4.75, z: 0 },
    { x: 4.75, z: 0 },
    { x: 0, z: -0.35 }
  ];

  const yaw = lastValidIslandPose?.yaw ?? currentPose.yaw;
  for (const anchor of fixedAnchors) {
    for (const [dx, dz] of RETURN_SEARCH_RING_DEV) {
      const cx = Number((anchor.x + dx).toFixed(4));
      const cz = Number((anchor.z + dz).toFixed(4));
      if (isCandidateLegal(cx, cz)) {
        return { x: cx, z: cz, yaw };
      }
    }
  }

  for (const island of orderedIslands) {
    for (
      let cx = Number((island.minX + 0.35).toFixed(4));
      cx <= island.maxX - 0.35 + EPS;
      cx = Number((cx + RESPAWN_GRID_STEP_DEV).toFixed(4))
    ) {
      for (
        let cz = Number((island.minZ + 0.35).toFixed(4));
        cz <= island.maxZ - 0.35 + EPS;
        cz = Number((cz + RESPAWN_GRID_STEP_DEV).toFixed(4))
      ) {
        if (isCandidateLegal(cx, cz)) {
          return { x: cx, z: cz, yaw };
        }
      }
    }
  }

  return null;
}

/**
 * Explicit DEV non-duplicating safe-return for grounded items left on a closing bridge:
 * mutates no new entities; computes a nearby reachable XZ spot on the closest fixed island doorway.
 */
export function resolveStory32SafeFloorItemReturnXZ(
  worldX: number,
  worldZ: number,
  colliders: readonly StaticBoxXZ[],
  islands: readonly Story32FloorRectDev[] = STORY32_ISLAND_RECTS_DEV
): { readonly x: number; readonly z: number } {
  const island = nearestIslandForXZ(worldX, worldZ, islands);
  const base = clampToIslandSafeMargin(worldX, worldZ, island, 0.3);
  for (const [dx, dz] of RETURN_SEARCH_RING_DEV) {
    const cx = Number((base.x + dx).toFixed(4));
    const cz = Number((base.z + dz).toFixed(4));
    if (
      isStory32PointOnFloor(cx, cz, ISLAND_ONLY_WALKABILITY, islands) &&
      !overlapsAnyBox(cx, cz, 0.16, colliders)
    ) {
      return { x: cx, z: cz };
    }
  }
  return base;
}
