import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY36_GRID_STEP_DEV,
  STORY36_INITIAL_WORLD_OFFSETS_DEV,
  STORY36_LOCAL_FLOOR_RECTS_DEV,
  story36FloorRectAt,
  type Story36FloorRectDev,
  type Story36GroupId,
  type Story36GroupOffset
} from './Story36KitchenLayout';
import { story36CourseCollidersAt } from './Story36KitchenCourse';

export type Story36GroupPoses = Readonly<Record<Story36GroupId, Story36GroupOffset>>;

export interface Story36PositionXZ {
  readonly x: number;
  readonly z: number;
}

export interface Story36WorldPosition extends Story36PositionXZ {
  readonly y: number;
}

export interface Story36RiderPose extends Story36WorldPosition {
  readonly groupId: Story36GroupId;
  readonly kind: 'chef' | 'ground-item';
}

export interface Story36RiderCarryProposal {
  readonly groupId: Story36GroupId;
  readonly pose: Story36RiderPose;
  readonly delta: Story36WorldPosition;
}

export interface Story36MovementOptions {
  readonly radius?: number;
  readonly preferredGroup?: Story36GroupId;
  readonly stationBoxes?: readonly StaticBoxXZ[];
}

export type Story36OccupiedActorPosition = Story36WorldPosition;

export interface Story36SafeSpawnOptions {
  readonly preferredGroup?: Story36GroupId;
  readonly occupiedActorPositions?: readonly Story36OccupiedActorPosition[];
  readonly radius?: number;
  readonly stationBoxes?: readonly StaticBoxXZ[];
}

export interface Story36SafeSpawnPose extends Story36WorldPosition {
  readonly groupId: Story36GroupId;
}

/** Contact and search dimensions are authored DEV tolerances, not source measurements. */
export const STORY36_WALK_FOOTPRINT_RADIUS_DEV = 0.16;
export const STORY36_CHEF_COLLIDER_RADIUS_DEV = 0.3;
export const STORY36_SAME_FLOOR_HEIGHT_EPSILON_DEV = 1e-6;
export const STORY36_RIDER_HEIGHT_TOLERANCE_DEV = 0.25;
export const STORY36_GROUND_ITEM_HEIGHT_TOLERANCE_DEV = 0.18;
export const STORY36_MOVEMENT_MAX_SUBSTEP_DEV = 0.12;
export const STORY36_MOVEMENT_MAX_SUBSTEPS_DEV = 512;
export const STORY36_SAFE_SPAWN_SEARCH_STEP_DEV = STORY36_GRID_STEP_DEV * 0.5;
export const STORY36_SAFE_SPAWN_OCCUPANCY_CLEARANCE_DEV = 0.65;
export const STORY36_SAFE_SPAWN_OCCUPANCY_HEIGHT_TOLERANCE_DEV = 1.2;

const EPS = 1e-9;
const GROUP_ORDER: readonly Story36GroupId[] = [
  'northKitchen',
  'southKitchen',
  'supplyPlatform'
];

interface FloorCandidate {
  readonly groupId: Story36GroupId;
  readonly floor: Story36FloorRectDev;
}

function isStory36GroupId(value: unknown): value is Story36GroupId {
  return value === 'northKitchen' || value === 'southKitchen' || value === 'supplyPlatform';
}

function isValidPreferredGroup(groupId: Story36GroupId | undefined): boolean {
  return groupId === undefined || isStory36GroupId(groupId);
}

export function isValidStory36GroupPoses(poses: Story36GroupPoses): boolean {
  if (!poses || typeof poses !== 'object') return false;
  return GROUP_ORDER.every((groupId) => {
    const offset = poses[groupId];
    return (
      offset !== undefined &&
      offset !== null &&
      typeof offset === 'object' &&
      Number.isFinite(offset.x) &&
      Number.isFinite(offset.y) &&
      Number.isFinite(offset.z)
    );
  });
}

function isValidFloorRect(rect: Story36FloorRectDev): boolean {
  return (
    isStory36GroupId(rect.groupId) &&
    Number.isFinite(rect.x) &&
    Number.isFinite(rect.y) &&
    Number.isFinite(rect.z) &&
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.depth) &&
    Number.isFinite(rect.minX) &&
    Number.isFinite(rect.maxX) &&
    Number.isFinite(rect.minZ) &&
    Number.isFinite(rect.maxZ) &&
    rect.width > 0 &&
    rect.depth > 0 &&
    rect.minX <= rect.maxX &&
    rect.minZ <= rect.maxZ
  );
}

/** Current translated floor rectangles, keyed by stable functional group ID. */
export function story36WorldFloorRectsAt(
  poses: Story36GroupPoses = STORY36_INITIAL_WORLD_OFFSETS_DEV
): Readonly<Record<Story36GroupId, Story36FloorRectDev>> | null {
  if (!isValidStory36GroupPoses(poses)) return null;
  const floors = {
    northKitchen: story36FloorRectAt('northKitchen', poses.northKitchen),
    southKitchen: story36FloorRectAt('southKitchen', poses.southKitchen),
    supplyPlatform: story36FloorRectAt('supplyPlatform', poses.supplyPlatform)
  };
  return GROUP_ORDER.every((groupId) => isValidFloorRect(floors[groupId])) ? floors : null;
}

function pointInFloor(x: number, z: number, floor: Story36FloorRectDev): boolean {
  return (
    x >= floor.minX &&
    x <= floor.maxX &&
    z >= floor.minZ &&
    z <= floor.maxZ
  );
}

function candidatesAt(
  x: number,
  z: number,
  floors: Readonly<Record<Story36GroupId, Story36FloorRectDev>>
): FloorCandidate[] {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return [];
  return GROUP_ORDER.flatMap((groupId) => {
    const floor = floors[groupId];
    return pointInFloor(x, z, floor) ? [{ groupId, floor }] : [];
  });
}

function selectFloorCandidate(
  candidates: readonly FloorCandidate[],
  preferredGroup?: Story36GroupId
): FloorCandidate | null {
  if (preferredGroup !== undefined) {
    const preferred = candidates.find((candidate) => candidate.groupId === preferredGroup);
    if (preferred) return preferred;
  }
  let highest: FloorCandidate | null = null;
  for (const candidate of candidates) {
    if (!highest || candidate.floor.y > highest.floor.y) highest = candidate;
  }
  return highest;
}

function floorAt(
  x: number,
  z: number,
  floors: Readonly<Record<Story36GroupId, Story36FloorRectDev>>,
  preferredGroup?: Story36GroupId
): FloorCandidate | null {
  return selectFloorCandidate(candidatesAt(x, z, floors), preferredGroup);
}

/** A preferred functional group wins at a seam; otherwise the highest floor wins ties stably. */
export function story36GroupAt(
  x: number,
  z: number,
  poses: Story36GroupPoses = STORY36_INITIAL_WORLD_OFFSETS_DEV,
  preferredGroup?: Story36GroupId
): Story36GroupId | null {
  const floors = story36WorldFloorRectsAt(poses);
  if (!floors || !isValidPreferredGroup(preferredGroup)) return null;
  return floorAt(x, z, floors, preferredGroup)?.groupId ?? null;
}

/** Current floor height at XZ; null means that point is over unsupported space. */
export function story36FloorHeightAt(
  x: number,
  z: number,
  poses: Story36GroupPoses = STORY36_INITIAL_WORLD_OFFSETS_DEV,
  preferredGroup?: Story36GroupId
): number | null {
  const floors = story36WorldFloorRectsAt(poses);
  if (!floors || !isValidPreferredGroup(preferredGroup)) return null;
  return floorAt(x, z, floors, preferredGroup)?.floor.y ?? null;
}

export function isStory36PointOnFloor(
  x: number,
  z: number,
  poses: Story36GroupPoses = STORY36_INITIAL_WORLD_OFFSETS_DEV,
  preferredGroup?: Story36GroupId
): boolean {
  return story36FloorHeightAt(x, z, poses, preferredGroup) !== null;
}

function uniqueSortedEdges(values: readonly number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.filter((value, index) => index === 0 || value !== sorted[index - 1]);
}

function axisEdges(
  min: number,
  max: number,
  floors: readonly Story36FloorRectDev[],
  axis: 'x' | 'z'
): number[] {
  const edges = [min, max];
  for (const floor of floors) {
    const floorMin = axis === 'x' ? floor.minX : floor.minZ;
    const floorMax = axis === 'x' ? floor.maxX : floor.maxZ;
    if (floorMin > min && floorMin < max) edges.push(floorMin);
    if (floorMax > min && floorMax < max) edges.push(floorMax);
  }
  return uniqueSortedEdges(edges);
}

function isDiskSupportedAtHeight(
  x: number,
  z: number,
  radius: number,
  height: number,
  floors: Readonly<Record<Story36GroupId, Story36FloorRectDev>>
): boolean {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    !Number.isFinite(radius) ||
    radius < 0 ||
    !Number.isFinite(height)
  ) {
    return false;
  }
  const sameHeightFloors = GROUP_ORDER.map((groupId) => floors[groupId]).filter(
    (floor) => Math.abs(floor.y - height) <= STORY36_SAME_FLOOR_HEIGHT_EPSILON_DEV
  );
  if (!sameHeightFloors.some((floor) => pointInFloor(x, z, floor))) return false;
  if (radius === 0) return true;

  const minX = x - radius;
  const maxX = x + radius;
  const minZ = z - radius;
  const maxZ = z + radius;
  if (![minX, maxX, minZ, maxZ].every(Number.isFinite)) return false;
  const xEdges = axisEdges(minX, maxX, sameHeightFloors, 'x');
  const zEdges = axisEdges(minZ, maxZ, sameHeightFloors, 'z');
  const radiusSquared = radius * radius;
  if (!Number.isFinite(radiusSquared)) return false;

  for (let xIndex = 0; xIndex + 1 < xEdges.length; xIndex += 1) {
    const cellMinX = xEdges[xIndex];
    const cellMaxX = xEdges[xIndex + 1];
    if (cellMaxX <= cellMinX) continue;
    for (let zIndex = 0; zIndex + 1 < zEdges.length; zIndex += 1) {
      const cellMinZ = zEdges[zIndex];
      const cellMaxZ = zEdges[zIndex + 1];
      if (cellMaxZ <= cellMinZ) continue;
      const covered = sameHeightFloors.some(
        (floor) =>
          floor.minX <= cellMinX &&
          floor.maxX >= cellMaxX &&
          floor.minZ <= cellMinZ &&
          floor.maxZ >= cellMaxZ
      );
      if (covered) continue;

      const gapX = Math.max(cellMinX - x, 0, x - cellMaxX);
      const gapZ = Math.max(cellMinZ - z, 0, z - cellMaxZ);
      if (gapX * gapX + gapZ * gapZ < radiusSquared - EPS * EPS) return false;
    }
  }
  return true;
}

function isPositionWalkableOnUnion(
  x: number,
  z: number,
  radius: number,
  floors: Readonly<Record<Story36GroupId, Story36FloorRectDev>>,
  preferredGroup?: Story36GroupId
): boolean {
  const center = floorAt(x, z, floors, preferredGroup);
  return center
    ? isDiskSupportedAtHeight(x, z, radius, center.floor.y, floors)
    : false;
}

function isPositionSupportedByGroup(
  x: number,
  z: number,
  radius: number,
  groupId: Story36GroupId,
  floors: Readonly<Record<Story36GroupId, Story36FloorRectDev>>
): boolean {
  const floor = floors[groupId];
  return pointInFloor(x, z, floor) && isDiskSupportedAtHeight(x, z, radius, floor.y, floors);
}

/** The whole disc must be covered by the union of same-height current floor rectangles. */
export function isStory36PositionWalkable(
  x: number,
  z: number,
  poses: Story36GroupPoses = STORY36_INITIAL_WORLD_OFFSETS_DEV,
  radius = STORY36_WALK_FOOTPRINT_RADIUS_DEV,
  preferredGroup?: Story36GroupId
): boolean {
  const floors = story36WorldFloorRectsAt(poses);
  if (!floors || !isValidPreferredGroup(preferredGroup)) return false;
  return isPositionWalkableOnUnion(x, z, radius, floors, preferredGroup);
}

function supportNearReference(
  x: number,
  z: number,
  referenceY: number,
  tolerance: number,
  floors: Readonly<Record<Story36GroupId, Story36FloorRectDev>>,
  preferredGroup?: Story36GroupId
): FloorCandidate | null {
  if (
    !Number.isFinite(referenceY) ||
    !Number.isFinite(tolerance) ||
    tolerance < 0
  ) {
    return null;
  }
  let best: FloorCandidate | null = null;
  let bestDifference = Infinity;
  for (const candidate of candidatesAt(x, z, floors)) {
    const difference = Math.abs(candidate.floor.y - referenceY);
    if (
      difference < bestDifference ||
      (difference === bestDifference && candidate.groupId === preferredGroup)
    ) {
      best = candidate;
      bestDifference = difference;
    }
  }
  return bestDifference <= tolerance ? best : null;
}

/** Selects support near an item's reference Y; it never snaps an airborne item to a new level. */
export function story36GroundItemSupportHeightAt(
  x: number,
  z: number,
  referenceY: number,
  poses: Story36GroupPoses = STORY36_INITIAL_WORLD_OFFSETS_DEV,
  preferredGroup?: Story36GroupId,
  heightTolerance = STORY36_GROUND_ITEM_HEIGHT_TOLERANCE_DEV
): number | null {
  const floors = story36WorldFloorRectsAt(poses);
  if (!floors || !isValidPreferredGroup(preferredGroup)) return null;
  return (
    supportNearReference(x, z, referenceY, heightTolerance, floors, preferredGroup)?.floor.y ??
    null
  );
}

export function isStory36GroundItemSupported(
  x: number,
  y: number,
  z: number,
  poses: Story36GroupPoses = STORY36_INITIAL_WORLD_OFFSETS_DEV,
  preferredGroup?: Story36GroupId
): boolean {
  return story36GroundItemSupportHeightAt(x, z, y, poses, preferredGroup) !== null;
}

/** Uses the course's local-to-world station transforms rather than duplicating their layout. */
export function story36WorldStationCollidersAt(
  poses: Story36GroupPoses = STORY36_INITIAL_WORLD_OFFSETS_DEV
): readonly StaticBoxXZ[] | null {
  if (!isValidStory36GroupPoses(poses)) return null;
  const boxes = story36CourseCollidersAt(poses);
  return boxesAreValid(boxes) ? boxes : null;
}

function isValidBox(box: StaticBoxXZ): boolean {
  if (!box || typeof box !== 'object') return false;
  return (
    typeof box.id === 'string' &&
    Number.isFinite(box.minX) &&
    Number.isFinite(box.maxX) &&
    Number.isFinite(box.minZ) &&
    Number.isFinite(box.maxZ) &&
    box.minX <= box.maxX &&
    box.minZ <= box.maxZ
  );
}

function boxesAreValid(boxes: readonly StaticBoxXZ[]): boolean {
  return boxes.every(isValidBox);
}

function overlapsCircleBox(x: number, z: number, radius: number, box: StaticBoxXZ): boolean {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  if (radius === 0) return dx === 0 && dz === 0;
  return dx * dx + dz * dz < radius * radius - EPS * EPS;
}

function isUsableMovementPoint(
  x: number,
  z: number,
  radius: number,
  floors: Readonly<Record<Story36GroupId, Story36FloorRectDev>>,
  stationBoxes: readonly StaticBoxXZ[],
  preferredGroup?: Story36GroupId,
  requiredFloorHeight?: number
): boolean {
  const floor = floorAt(x, z, floors, preferredGroup);
  if (
    !floor ||
    (requiredFloorHeight !== undefined &&
      Math.abs(floor.floor.y - requiredFloorHeight) > STORY36_SAME_FLOOR_HEIGHT_EPSILON_DEV)
  ) {
    return false;
  }
  if (!isPositionWalkableOnUnion(x, z, radius, floors, preferredGroup)) return false;
  return !stationBoxes.some((box) => overlapsCircleBox(x, z, radius, box));
}

/** Axis-separated small steps stop at water gaps, height changes and station boxes. */
export function resolveStory36Movement(
  current: Story36PositionXZ,
  desired: Story36PositionXZ,
  poses: Story36GroupPoses = STORY36_INITIAL_WORLD_OFFSETS_DEV,
  options: Story36MovementOptions = {}
): Story36PositionXZ {
  const unchanged = { x: current.x, z: current.z };
  const floors = story36WorldFloorRectsAt(poses);
  const radius = options.radius ?? STORY36_CHEF_COLLIDER_RADIUS_DEV;
  const stationBoxes = options.stationBoxes ?? story36WorldStationCollidersAt(poses);
  const initialFloor = floors
    ? floorAt(current.x, current.z, floors, options.preferredGroup)
    : null;
  if (
    !floors ||
    !stationBoxes ||
    !initialFloor ||
    !boxesAreValid(stationBoxes) ||
    !isValidPreferredGroup(options.preferredGroup) ||
    !Number.isFinite(current.x) ||
    !Number.isFinite(current.z) ||
    !Number.isFinite(desired.x) ||
    !Number.isFinite(desired.z) ||
    !Number.isFinite(radius) ||
    radius < 0 ||
    !isUsableMovementPoint(
      current.x,
      current.z,
      radius,
      floors,
      stationBoxes,
      options.preferredGroup,
      initialFloor.floor.y
    )
  ) {
    return unchanged;
  }

  const dx = desired.x - current.x;
  const dz = desired.z - current.z;
  const stepCount = Math.max(1, Math.ceil(Math.hypot(dx, dz) / STORY36_MOVEMENT_MAX_SUBSTEP_DEV));
  if (!Number.isFinite(stepCount) || stepCount > STORY36_MOVEMENT_MAX_SUBSTEPS_DEV) {
    return unchanged;
  }
  const stepX = dx / stepCount;
  const stepZ = dz / stepCount;
  let x = current.x;
  let z = current.z;
  for (let step = 0; step < stepCount; step += 1) {
    const nextX = x + stepX;
    if (
      isUsableMovementPoint(
        nextX,
        z,
        radius,
        floors,
        stationBoxes,
        options.preferredGroup,
        initialFloor.floor.y
      )
    ) {
      x = nextX;
    }
    const nextZ = z + stepZ;
    if (
      isUsableMovementPoint(
        x,
        nextZ,
        radius,
        floors,
        stationBoxes,
        options.preferredGroup,
        initialFloor.floor.y
      )
    ) {
      z = nextZ;
    }
  }
  return { x, z };
}

/** Carries only an actor/item supported by its identified group in the previous snapshot. */
export function carryStory36RiderPose(
  rider: Story36RiderPose,
  previousPoses: Story36GroupPoses,
  currentPoses: Story36GroupPoses
): Story36RiderCarryProposal | null {
  if (
    !rider ||
    !isStory36GroupId(rider.groupId) ||
    (rider.kind !== 'chef' && rider.kind !== 'ground-item') ||
    !Number.isFinite(rider.x) ||
    !Number.isFinite(rider.y) ||
    !Number.isFinite(rider.z)
  ) {
    return null;
  }
  const previousFloors = story36WorldFloorRectsAt(previousPoses);
  if (!previousFloors || !isValidStory36GroupPoses(currentPoses)) return null;
  const previousFloor = previousFloors[rider.groupId];
  const heightTolerance =
    rider.kind === 'chef'
      ? STORY36_RIDER_HEIGHT_TOLERANCE_DEV
      : STORY36_GROUND_ITEM_HEIGHT_TOLERANCE_DEV;
  const footprintRadius = rider.kind === 'chef' ? STORY36_WALK_FOOTPRINT_RADIUS_DEV : 0;
  if (
    Math.abs(rider.y - previousFloor.y) > heightTolerance ||
    !isPositionSupportedByGroup(
      rider.x,
      rider.z,
      footprintRadius,
      rider.groupId,
      previousFloors
    )
  ) {
    return null;
  }

  const previousOffset = previousPoses[rider.groupId];
  const currentOffset = currentPoses[rider.groupId];
  const pose: Story36RiderPose = {
    groupId: rider.groupId,
    kind: rider.kind,
    x: currentOffset.x + (rider.x - previousOffset.x),
    y: currentOffset.y + (rider.y - previousOffset.y),
    z: currentOffset.z + (rider.z - previousOffset.z)
  };
  if (!Number.isFinite(pose.x) || !Number.isFinite(pose.y) || !Number.isFinite(pose.z)) {
    return null;
  }
  return {
    groupId: rider.groupId,
    pose,
    delta: { x: pose.x - rider.x, y: pose.y - rider.y, z: pose.z - rider.z }
  };
}

/** Searches supported group interiors; occupancy and current station boxes are never bypassed. */
export function findStory36SafeSpawnPose(
  poses: Story36GroupPoses = STORY36_INITIAL_WORLD_OFFSETS_DEV,
  options: Story36SafeSpawnOptions = {}
): Story36SafeSpawnPose | null {
  const floors = story36WorldFloorRectsAt(poses);
  const stationBoxes = options.stationBoxes ?? story36WorldStationCollidersAt(poses);
  const radius = options.radius ?? STORY36_CHEF_COLLIDER_RADIUS_DEV;
  const occupied = options.occupiedActorPositions ?? [];
  const preferredGroup = options.preferredGroup;
  if (
    !floors ||
    !stationBoxes ||
    !boxesAreValid(stationBoxes) ||
    !Number.isFinite(radius) ||
    radius < 0 ||
    !isValidPreferredGroup(preferredGroup) ||
    occupied.some(
      (actor) =>
        !actor ||
        !Number.isFinite(actor.x) ||
        !Number.isFinite(actor.y) ||
        !Number.isFinite(actor.z)
    )
  ) {
    return null;
  }

  const groupOrder = preferredGroup
    ? [preferredGroup, ...GROUP_ORDER.filter((groupId) => groupId !== preferredGroup)]
    : GROUP_ORDER;
  const searchStep = STORY36_SAFE_SPAWN_SEARCH_STEP_DEV;
  const edgeMargin = radius + searchStep * 0.5;
  for (const groupId of groupOrder) {
    const floor = floors[groupId];
    const localFloor = STORY36_LOCAL_FLOOR_RECTS_DEV[groupId];
    const minGridX = Math.ceil((localFloor.minX + edgeMargin - localFloor.x) / searchStep);
    const maxGridX = Math.floor((localFloor.maxX - edgeMargin - localFloor.x) / searchStep);
    const minGridZ = Math.ceil((localFloor.minZ + edgeMargin - localFloor.z) / searchStep);
    const maxGridZ = Math.floor((localFloor.maxZ - edgeMargin - localFloor.z) / searchStep);
    const candidates: Story36PositionXZ[] = [];
    for (let gridZ = minGridZ; gridZ <= maxGridZ; gridZ += 1) {
      for (let gridX = minGridX; gridX <= maxGridX; gridX += 1) {
        candidates.push({
          x: floor.x + gridX * searchStep,
          z: floor.z + gridZ * searchStep
        });
      }
    }
    candidates.sort((a, b) => {
      const aDistance = (a.x - floor.x) ** 2 + (a.z - floor.z) ** 2;
      const bDistance = (b.x - floor.x) ** 2 + (b.z - floor.z) ** 2;
      return aDistance - bDistance || a.z - b.z || a.x - b.x;
    });

    for (const candidate of candidates) {
      if (
        !isPositionSupportedByGroup(candidate.x, candidate.z, radius, groupId, floors) ||
        !isUsableMovementPoint(
          candidate.x,
          candidate.z,
          radius,
          floors,
          stationBoxes,
          groupId,
          floor.y
        )
      ) {
        continue;
      }
      const occupiedTooClose = occupied.some(
        (actor) =>
          Math.abs(actor.y - floor.y) <=
            STORY36_SAFE_SPAWN_OCCUPANCY_HEIGHT_TOLERANCE_DEV &&
          Math.hypot(candidate.x - actor.x, candidate.z - actor.z) <
            STORY36_SAFE_SPAWN_OCCUPANCY_CLEARANCE_DEV
      );
      if (!occupiedTooClose) {
        return { groupId, x: candidate.x, y: floor.y, z: candidate.z };
      }
    }
  }
  return null;
}
