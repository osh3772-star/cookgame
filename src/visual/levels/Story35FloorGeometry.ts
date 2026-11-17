import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY35_GRID_STEP_DEV,
  STORY35_RAFT_INITIAL_OFFSETS_DEV,
  STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV,
  story35RaftFloorRectAt,
  type Story35RaftFloorRectDev,
  type Story35RaftId,
  type Story35RaftOffset
} from './Story35KitchenLayout';
import { story35CourseCollidersAt } from './Story35KitchenCourse';

export type Story35RaftPoses = Readonly<Record<Story35RaftId, Story35RaftOffset>>;

export interface Story35PositionXZ {
  readonly x: number;
  readonly z: number;
}

export interface Story35WorldPosition {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Story35RiderPose extends Story35WorldPosition {
  readonly raftId: Story35RaftId;
  readonly kind: 'chef' | 'ground-item';
}

export interface Story35RiderCarryProposal {
  readonly raftId: Story35RaftId;
  readonly pose: Story35RiderPose;
  readonly delta: Story35WorldPosition;
}

export interface Story35MovementOptions {
  readonly radius?: number;
  readonly preferredRaft?: Story35RaftId;
  readonly stationBoxes?: readonly StaticBoxXZ[];
}

export type Story35OccupiedChefPosition = Story35PositionXZ;

export interface Story35SafeSpawnOptions {
  readonly preferredRaft?: Story35RaftId;
  readonly occupiedChefPositions?: readonly Story35OccupiedChefPosition[];
  readonly radius?: number;
  readonly stationBoxes?: readonly StaticBoxXZ[];
}

export interface Story35SafeSpawnPose extends Story35WorldPosition {
  readonly raftId: Story35RaftId;
}

/** All geometry values below are explicit DEV tolerances, not source measurements. */
export const STORY35_WALK_FOOTPRINT_RADIUS_DEV = 0.16;
export const STORY35_CHEF_COLLIDER_RADIUS_DEV = 0.3;
export const STORY35_STEP_HEIGHT_TOLERANCE_DEV = 0.25;
export const STORY35_RIDER_HEIGHT_TOLERANCE_DEV = 0.25;
export const STORY35_GROUND_ITEM_HEIGHT_TOLERANCE_DEV = 0.18;
export const STORY35_MOVEMENT_MAX_SUBSTEP_DEV = 0.12;
export const STORY35_SAFE_SPAWN_SEARCH_STEP_DEV = STORY35_GRID_STEP_DEV * 0.5;
export const STORY35_SAFE_SPAWN_OCCUPANCY_CLEARANCE_DEV = 0.65;

const EPS = 1e-9;
const FOOTPRINT_SAMPLES = 16;
const MAX_MOVEMENT_SUBSTEPS = 512;

interface FloorCandidate {
  readonly raftId: Story35RaftId;
  readonly y: number;
}

function isStory35RaftId(value: unknown): value is Story35RaftId {
  return value === 'fryer' || value === 'prep';
}

const RAFT_IDS: readonly Story35RaftId[] = Object.keys(STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV)
  .filter(isStory35RaftId);

export function isValidStory35RaftPoses(poses: Story35RaftPoses): boolean {
  if (!poses) return false;
  return RAFT_IDS.every((raftId) => {
    const offset = poses[raftId];
    return (
      Number.isFinite(offset?.x) &&
      Number.isFinite(offset?.y) &&
      Number.isFinite(offset?.z)
    );
  });
}

function isValidFloorRect(rect: Story35RaftFloorRectDev): boolean {
  return (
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

/** Current translated floor rectangles, keyed by stable functional raft ID. */
export function story35WorldFloorRectsAt(
  poses: Story35RaftPoses = STORY35_RAFT_INITIAL_OFFSETS_DEV
): Readonly<Record<Story35RaftId, Story35RaftFloorRectDev>> | null {
  if (!isValidStory35RaftPoses(poses)) return null;
  const floors = {
    fryer: story35RaftFloorRectAt('fryer', poses.fryer),
    prep: story35RaftFloorRectAt('prep', poses.prep)
  };
  return isValidFloorRect(floors.fryer) && isValidFloorRect(floors.prep) ? floors : null;
}

function candidatesAt(
  x: number,
  z: number,
  floors: Readonly<Record<Story35RaftId, Story35RaftFloorRectDev>>
): FloorCandidate[] {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return [];
  return RAFT_IDS.flatMap((raftId) => {
    const floor = floors[raftId];
    if (
      x < floor.minX - EPS ||
      x > floor.maxX + EPS ||
      z < floor.minZ - EPS ||
      z > floor.maxZ + EPS
    ) {
      return [];
    }
    return [{ raftId, y: floor.y }];
  });
}

function selectFloorCandidate(
  candidates: readonly FloorCandidate[],
  preferredRaft?: Story35RaftId
): FloorCandidate | null {
  if (preferredRaft) {
    const preferred = candidates.find((candidate) => candidate.raftId === preferredRaft);
    if (preferred) return preferred;
  }
  let highest: FloorCandidate | null = null;
  for (const candidate of candidates) {
    if (!highest || candidate.y > highest.y) highest = candidate;
  }
  return highest;
}

function floorAt(
  x: number,
  z: number,
  floors: Readonly<Record<Story35RaftId, Story35RaftFloorRectDev>>,
  preferredRaft?: Story35RaftId
): FloorCandidate | null {
  return selectFloorCandidate(candidatesAt(x, z, floors), preferredRaft);
}

/** Preferred raft wins where current floor footprints overlap; otherwise the higher floor wins. */
export function story35RaftAt(
  x: number,
  z: number,
  poses: Story35RaftPoses = STORY35_RAFT_INITIAL_OFFSETS_DEV,
  preferredRaft?: Story35RaftId
): Story35RaftId | null {
  const floors = story35WorldFloorRectsAt(poses);
  if (!floors || (preferredRaft !== undefined && !isStory35RaftId(preferredRaft))) return null;
  return floorAt(x, z, floors, preferredRaft)?.raftId ?? null;
}

/** Floor height at XZ, optionally preferring a chef's currently committed raft at a seam. */
export function story35FloorHeightAt(
  x: number,
  z: number,
  poses: Story35RaftPoses = STORY35_RAFT_INITIAL_OFFSETS_DEV,
  preferredRaft?: Story35RaftId
): number | null {
  const floors = story35WorldFloorRectsAt(poses);
  if (!floors || (preferredRaft !== undefined && !isStory35RaftId(preferredRaft))) return null;
  return floorAt(x, z, floors, preferredRaft)?.y ?? null;
}

export function isStory35PointOnFloor(
  x: number,
  z: number,
  poses: Story35RaftPoses = STORY35_RAFT_INITIAL_OFFSETS_DEV,
  preferredRaft?: Story35RaftId
): boolean {
  return story35FloorHeightAt(x, z, poses, preferredRaft) !== null;
}

function isPositionWalkableOnRaft(
  x: number,
  z: number,
  radius: number,
  raftId: Story35RaftId,
  floor: Story35RaftFloorRectDev
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0) {
    return false;
  }
  const isOnRaft = (sampleX: number, sampleZ: number): boolean =>
    sampleX >= floor.minX - EPS &&
    sampleX <= floor.maxX + EPS &&
    sampleZ >= floor.minZ - EPS &&
    sampleZ <= floor.maxZ + EPS;
  if (!isOnRaft(x, z)) return false;
  for (let i = 0; i < FOOTPRINT_SAMPLES && radius > 0; i += 1) {
    const angle = (i / FOOTPRINT_SAMPLES) * Math.PI * 2;
    if (!isOnRaft(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius)) {
      return false;
    }
  }
  return floor.raftId === raftId;
}

function isPositionWalkableOnUnion(
  x: number,
  z: number,
  radius: number,
  floors: Readonly<Record<Story35RaftId, Story35RaftFloorRectDev>>,
  preferredRaft?: Story35RaftId
): boolean {
  if (!Number.isFinite(radius) || radius < 0) return false;
  const center = floorAt(x, z, floors, preferredRaft);
  if (!center) return false;
  for (let i = 0; i < FOOTPRINT_SAMPLES && radius > 0; i += 1) {
    const angle = (i / FOOTPRINT_SAMPLES) * Math.PI * 2;
    const sample = floorAt(
      x + Math.cos(angle) * radius,
      z + Math.sin(angle) * radius,
      floors,
      preferredRaft
    );
    if (!sample || Math.abs(sample.y - center.y) > STORY35_STEP_HEIGHT_TOLERANCE_DEV) {
      return false;
    }
  }
  return true;
}

/** Disc support is tested against the union, with no snapping or support through water gaps. */
export function isStory35PositionWalkable(
  x: number,
  z: number,
  poses: Story35RaftPoses = STORY35_RAFT_INITIAL_OFFSETS_DEV,
  radius = STORY35_WALK_FOOTPRINT_RADIUS_DEV,
  preferredRaft?: Story35RaftId
): boolean {
  const floors = story35WorldFloorRectsAt(poses);
  if (!floors || (preferredRaft !== undefined && !isStory35RaftId(preferredRaft))) return false;
  return isPositionWalkableOnUnion(x, z, radius, floors, preferredRaft);
}

function supportHeightNearReference(
  x: number,
  z: number,
  referenceY: number,
  floors: Readonly<Record<Story35RaftId, Story35RaftFloorRectDev>>,
  preferredRaft: Story35RaftId | undefined,
  tolerance: number
): number | null {
  if (
    !Number.isFinite(referenceY) ||
    !Number.isFinite(tolerance) ||
    tolerance < 0
  ) {
    return null;
  }
  let bestHeight: number | null = null;
  let bestDifference = Infinity;
  for (const candidate of candidatesAt(x, z, floors)) {
    const difference = Math.abs(candidate.y - referenceY);
    if (difference < bestDifference) {
      bestDifference = difference;
      bestHeight = candidate.y;
    } else if (
      difference === bestDifference &&
      preferredRaft !== undefined &&
      candidate.raftId === preferredRaft
    ) {
      bestHeight = candidate.y;
    }
  }
  return bestDifference <= tolerance ? bestHeight : null;
}

/** `referenceY` prevents an item on one raft from snapping onto a different-height raft. */
export function story35GroundItemSupportHeightAt(
  x: number,
  z: number,
  referenceY: number,
  poses: Story35RaftPoses = STORY35_RAFT_INITIAL_OFFSETS_DEV,
  preferredRaft?: Story35RaftId,
  heightTolerance = STORY35_GROUND_ITEM_HEIGHT_TOLERANCE_DEV
): number | null {
  const floors = story35WorldFloorRectsAt(poses);
  if (!floors || (preferredRaft !== undefined && !isStory35RaftId(preferredRaft))) return null;
  return supportHeightNearReference(x, z, referenceY, floors, preferredRaft, heightTolerance);
}

export function isStory35GroundItemSupported(
  x: number,
  y: number,
  z: number,
  poses: Story35RaftPoses = STORY35_RAFT_INITIAL_OFFSETS_DEV,
  preferredRaft?: Story35RaftId
): boolean {
  return story35GroundItemSupportHeightAt(x, z, y, poses, preferredRaft) !== null;
}

/** Current station obstacles use the same local-to-world transform as the course data. */
export function story35WorldStationCollidersAt(
  poses: Story35RaftPoses = STORY35_RAFT_INITIAL_OFFSETS_DEV
): readonly StaticBoxXZ[] | null {
  return isValidStory35RaftPoses(poses) ? story35CourseCollidersAt(poses) : null;
}

function isValidBox(box: StaticBoxXZ): boolean {
  return (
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
  return dx * dx + dz * dz < radius * radius - EPS;
}

function isUsableMovementPoint(
  x: number,
  z: number,
  radius: number,
  floors: Readonly<Record<Story35RaftId, Story35RaftFloorRectDev>>,
  stationBoxes: readonly StaticBoxXZ[],
  preferredRaft?: Story35RaftId
): boolean {
  if (!isPositionWalkableOnUnion(x, z, radius, floors, preferredRaft)) return false;
  return !stationBoxes.some((box) => overlapsCircleBox(x, z, radius, box));
}

/** Small axis-separated steps stop at unsupported gaps; touching same-height rafts have no seam. */
export function resolveStory35Movement(
  current: Story35PositionXZ,
  desired: Story35PositionXZ,
  poses: Story35RaftPoses = STORY35_RAFT_INITIAL_OFFSETS_DEV,
  options: Story35MovementOptions = {}
): Story35PositionXZ {
  const unchanged = { x: current.x, z: current.z };
  const floors = story35WorldFloorRectsAt(poses);
  const radius = options.radius ?? STORY35_CHEF_COLLIDER_RADIUS_DEV;
  const stationBoxes = options.stationBoxes ?? story35WorldStationCollidersAt(poses);
  if (
    !floors ||
    !stationBoxes ||
    !boxesAreValid(stationBoxes) ||
    (options.preferredRaft !== undefined && !isStory35RaftId(options.preferredRaft)) ||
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
      options.preferredRaft
    )
  ) {
    return unchanged;
  }

  const dx = desired.x - current.x;
  const dz = desired.z - current.z;
  const stepCount = Math.max(1, Math.ceil(Math.hypot(dx, dz) / STORY35_MOVEMENT_MAX_SUBSTEP_DEV));
  if (stepCount > MAX_MOVEMENT_SUBSTEPS) return unchanged;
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
        options.preferredRaft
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
        options.preferredRaft
      )
    ) {
      z = nextZ;
    }
  }
  return { x, z };
}

/** Returns null if the identified raft did not support the complete rider footprint previously. */
export function carryStory35RiderPose(
  rider: Story35RiderPose,
  previousPoses: Story35RaftPoses,
  currentPoses: Story35RaftPoses
): Story35RiderCarryProposal | null {
  if (
    !isStory35RaftId(rider.raftId) ||
    (rider.kind !== 'chef' && rider.kind !== 'ground-item') ||
    !Number.isFinite(rider.x) ||
    !Number.isFinite(rider.y) ||
    !Number.isFinite(rider.z)
  ) {
    return null;
  }
  const previousFloors = story35WorldFloorRectsAt(previousPoses);
  if (!previousFloors || !isValidStory35RaftPoses(currentPoses)) return null;
  const previousFloor = previousFloors[rider.raftId];
  const heightTolerance =
    rider.kind === 'chef'
      ? STORY35_RIDER_HEIGHT_TOLERANCE_DEV
      : STORY35_GROUND_ITEM_HEIGHT_TOLERANCE_DEV;
  if (Math.abs(rider.y - previousFloor.y) > heightTolerance) return null;
  const footprintRadius =
    rider.kind === 'chef' ? STORY35_WALK_FOOTPRINT_RADIUS_DEV : 0;
  if (
    !isPositionWalkableOnRaft(
      rider.x,
      rider.z,
      footprintRadius,
      rider.raftId,
      previousFloor
    )
  ) {
    return null;
  }

  const previousOffset = previousPoses[rider.raftId];
  const currentOffset = currentPoses[rider.raftId];
  const pose: Story35RiderPose = {
    raftId: rider.raftId,
    kind: rider.kind,
    x: currentOffset.x + (rider.x - previousOffset.x),
    y: currentOffset.y + (rider.y - previousOffset.y),
    z: currentOffset.z + (rider.z - previousOffset.z)
  };
  if (!Number.isFinite(pose.x) || !Number.isFinite(pose.y) || !Number.isFinite(pose.z)) {
    return null;
  }
  return {
    raftId: rider.raftId,
    pose,
    delta: { x: pose.x - rider.x, y: pose.y - rider.y, z: pose.z - rider.z }
  };
}

/** Searches only supported, unoccupied, obstacle-free raft interiors; the host reserves the result. */
export function findStory35SafeSpawnPose(
  poses: Story35RaftPoses = STORY35_RAFT_INITIAL_OFFSETS_DEV,
  options: Story35SafeSpawnOptions = {}
): Story35SafeSpawnPose | null {
  const floors = story35WorldFloorRectsAt(poses);
  const stationBoxes = options.stationBoxes ?? story35WorldStationCollidersAt(poses);
  const radius = options.radius ?? STORY35_CHEF_COLLIDER_RADIUS_DEV;
  const occupied = options.occupiedChefPositions ?? [];
  const preferredRaft = options.preferredRaft;
  if (
    !floors ||
    !stationBoxes ||
    !boxesAreValid(stationBoxes) ||
    !Number.isFinite(radius) ||
    radius < 0 ||
    (preferredRaft !== undefined && !isStory35RaftId(preferredRaft)) ||
    occupied.some(
      (position) => !Number.isFinite(position.x) || !Number.isFinite(position.z)
    )
  ) {
    return null;
  }

  const raftOrder = preferredRaft
    ? [preferredRaft, ...RAFT_IDS.filter((raftId) => raftId !== preferredRaft)]
    : RAFT_IDS;
  const searchStep = STORY35_SAFE_SPAWN_SEARCH_STEP_DEV;
  const edgeMargin = radius + searchStep * 0.5;
  for (const raftId of raftOrder) {
    const floor = floors[raftId];
    const localFloor = STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV[raftId];
    const minGridX = Math.ceil((localFloor.minX + edgeMargin - localFloor.x) / searchStep);
    const maxGridX = Math.floor((localFloor.maxX - edgeMargin - localFloor.x) / searchStep);
    const minGridZ = Math.ceil((localFloor.minZ + edgeMargin - localFloor.z) / searchStep);
    const maxGridZ = Math.floor((localFloor.maxZ - edgeMargin - localFloor.z) / searchStep);
    const candidates: Story35PositionXZ[] = [];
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
        !isPositionWalkableOnRaft(candidate.x, candidate.z, radius, raftId, floor) ||
        !isUsableMovementPoint(
          candidate.x,
          candidate.z,
          radius,
          floors,
          stationBoxes,
          raftId
        )
      ) {
        continue;
      }
      const occupiedTooClose = occupied.some(
        (other) =>
          Math.hypot(candidate.x - other.x, candidate.z - other.z) <
          STORY35_SAFE_SPAWN_OCCUPANCY_CLEARANCE_DEV
      );
      if (!occupiedTooClose) {
        return { raftId, x: candidate.x, y: floor.y, z: candidate.z };
      }
    }
  }
  return null;
}
