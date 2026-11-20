/**
 * Pure simulation-dt floor conveyor belt stepper for Story 1-4.
 * Accumulates signed belt visual travel and advances both chefs (without altering yaw) and
 * `WORLD`-owned floor ingredients in <= 0.12-unit substeps against room bounds, static level
 * colliders, and other chef bodies. Freezes cleanly when `dtSec <= 0` and resets travel on demand.
 */
import type { StaticBoxXZ } from '../movement/MovementController';
import type { Story14FloorBeltDefinition } from './Story14KitchenLayout';

export const FLOOR_CONVEYOR_MAX_SUBSTEP_DIST = 0.12;
export const FLOOR_CONVEYOR_CHEF_RADIUS = 0.3;
export const FLOOR_CONVEYOR_CHEF_BODY_HALF_XZ = 0.28;
export const FLOOR_CONVEYOR_ITEM_RADIUS = 0.14;

export interface FloorConveyorBoundsXZ {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface FloorConveyorChefPose {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface FloorConveyorFloorItemPose {
  readonly entityId: string;
  readonly x: number;
  readonly z: number;
}

interface BoxXZ {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function clampToBounds(pos: { x: number; z: number }, bounds: FloorConveyorBoundsXZ): void {
  pos.x = Math.max(bounds.minX, Math.min(bounds.maxX, pos.x));
  pos.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, pos.z));
}

function resolveCircleAgainstBox(pos: { x: number; z: number }, box: BoxXZ, radius: number): void {
  const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    pos.x += (dx / dist) * push;
    pos.z += (dz / dist) * push;
    return;
  }

  const penLeft = Math.abs(pos.x - box.minX);
  const penRight = Math.abs(box.maxX - pos.x);
  const penNorth = Math.abs(pos.z - box.minZ);
  const penSouth = Math.abs(box.maxZ - pos.z);
  const minPen = Math.min(penLeft, penRight, penNorth, penSouth);
  if (minPen === penLeft) pos.x = box.minX - radius;
  else if (minPen === penRight) pos.x = box.maxX + radius;
  else if (minPen === penNorth) pos.z = box.minZ - radius;
  else pos.z = box.maxZ + radius;
}

function resolveStaticAndBounds(
  pos: { x: number; z: number },
  obstacles: readonly StaticBoxXZ[],
  bounds: FloorConveyorBoundsXZ,
  radius: number
): void {
  for (let pass = 0; pass < 2; pass += 1) {
    for (const box of obstacles) {
      resolveCircleAgainstBox(pos, box, radius);
    }
    clampToBounds(pos, bounds);
  }
}

export class FloorConveyorMotion {
  private readonly belts: readonly Story14FloorBeltDefinition[];
  private readonly travelByBelt = new Map<string, number>();
  private readonly maxBeltSpeed: number;
  private readonly maxSubstepDist: number;

  constructor(
    belts: readonly Story14FloorBeltDefinition[],
    options?: { readonly maxSubstepDist?: number }
  ) {
    this.belts = belts;
    const requestedSubstep = options?.maxSubstepDist ?? FLOOR_CONVEYOR_MAX_SUBSTEP_DIST;
    this.maxSubstepDist =
      Number.isFinite(requestedSubstep) && requestedSubstep > 0
        ? Math.min(FLOOR_CONVEYOR_MAX_SUBSTEP_DIST, requestedSubstep)
        : FLOOR_CONVEYOR_MAX_SUBSTEP_DIST;

    let maxSpeed = 0;
    for (const belt of belts) {
      this.travelByBelt.set(belt.id, 0);
      const speed = Math.hypot(belt.velocityX, belt.velocityZ);
      if (speed > maxSpeed) maxSpeed = speed;
    }
    this.maxBeltSpeed = maxSpeed;
  }

  public getBelts(): readonly Story14FloorBeltDefinition[] {
    return this.belts;
  }

  public reset(): void {
    for (const belt of this.belts) {
      this.travelByBelt.set(belt.id, 0);
    }
  }

  public getTravelRecord(): Readonly<Record<string, number>> {
    const out: Record<string, number> = {};
    for (const [id, distance] of this.travelByBelt.entries()) {
      out[id] = Number(distance.toFixed(6));
    }
    return out;
  }

  public sampleBeltAt(x: number, z: number): Story14FloorBeltDefinition | null {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    for (const belt of this.belts) {
      if (x >= belt.minX && x <= belt.maxX && z >= belt.minZ && z <= belt.maxZ) {
        return belt;
      }
    }
    return null;
  }

  /** Advances signed belt travel in world units along each belt's primary axis; frozen at `dtSec <= 0`. */
  public advanceTravel(dtSec: number): Readonly<Record<string, number>> {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return this.getTravelRecord();
    }
    for (const belt of this.belts) {
      const signedSpeed =
        Math.abs(belt.velocityX) >= Math.abs(belt.velocityZ) ? belt.velocityX : belt.velocityZ;
      const prev = this.travelByBelt.get(belt.id) ?? 0;
      this.travelByBelt.set(belt.id, prev + signedSpeed * dtSec);
    }
    return this.getTravelRecord();
  }

  private computeSubsteps(dtSec: number): { readonly steps: number; readonly subDt: number } {
    if (this.maxBeltSpeed <= 0) return { steps: 1, subDt: dtSec };
    const totalDist = this.maxBeltSpeed * dtSec;
    const steps = Math.max(1, Math.ceil(totalDist / this.maxSubstepDist));
    return { steps, subDt: dtSec / steps };
  }

  /**
   * Advances both active and inactive chefs standing on belts using `<= 0.12` substeps.
   * Preserves chef yaw and resolves against static colliders, bounds, and other chef bodies.
   */
  public stepChefs(
    poses: readonly FloorConveyorChefPose[],
    dtSec: number,
    obstacles: readonly StaticBoxXZ[],
    bounds: FloorConveyorBoundsXZ,
    chefRadius = FLOOR_CONVEYOR_CHEF_RADIUS,
    otherChefHalfXZ = FLOOR_CONVEYOR_CHEF_BODY_HALF_XZ
  ): { readonly poses: readonly FloorConveyorChefPose[]; readonly movedPoses: readonly FloorConveyorChefPose[] } {
    if (!Number.isFinite(dtSec) || dtSec <= 0 || poses.length === 0) {
      return { poses, movedPoses: [] };
    }

    const work = poses.map((p) => ({ actorId: p.actorId, x: p.x, z: p.z, yaw: p.yaw, movedOnBelt: false }));
    const { steps, subDt } = this.computeSubsteps(dtSec);

    for (let stepIdx = 0; stepIdx < steps; stepIdx += 1) {
      const anyActiveThisStep = work.map((c) => {
        const belt = this.sampleBeltAt(c.x, c.z);
        if (!belt) return false;
        c.x += belt.velocityX * subDt;
        c.z += belt.velocityZ * subDt;
        c.movedOnBelt = true;
        return true;
      });
      if (!anyActiveThisStep.some(Boolean)) continue;

      for (let pass = 0; pass < 2; pass += 1) {
        for (let i = 0; i < work.length; i += 1) {
          if (!work[i].movedOnBelt) continue;
          resolveStaticAndBounds(work[i], obstacles, bounds, chefRadius);
          for (let j = 0; j < work.length; j += 1) {
            if (i === j) continue;
            const other = work[j];
            resolveCircleAgainstBox(
              work[i],
              {
                minX: other.x - otherChefHalfXZ,
                maxX: other.x + otherChefHalfXZ,
                minZ: other.z - otherChefHalfXZ,
                maxZ: other.z + otherChefHalfXZ
              },
              chefRadius
            );
          }
          resolveStaticAndBounds(work[i], obstacles, bounds, chefRadius);
        }
      }
    }

    const nextPoses: FloorConveyorChefPose[] = [];
    const movedPoses: FloorConveyorChefPose[] = [];
    for (let i = 0; i < work.length; i += 1) {
      const orig = poses[i];
      const next: FloorConveyorChefPose = {
        actorId: work[i].actorId,
        x: work[i].x,
        z: work[i].z,
        yaw: orig.yaw
      };
      nextPoses.push(next);
      if (Math.hypot(next.x - orig.x, next.z - orig.z) > 1e-6) {
        movedPoses.push(next);
      }
    }
    return { poses: nextPoses, movedPoses };
  }

  /**
   * Advances `WORLD`-owned floor ingredients riding on belts in `<= 0.12` substeps.
   * Items stop or slide cleanly along obstacles and rest on the floor past belt ends without removal.
   */
  public stepFloorItems(
    items: readonly FloorConveyorFloorItemPose[],
    dtSec: number,
    obstacles: readonly StaticBoxXZ[],
    bounds: FloorConveyorBoundsXZ,
    itemRadius = FLOOR_CONVEYOR_ITEM_RADIUS
  ): readonly FloorConveyorFloorItemPose[] {
    if (!Number.isFinite(dtSec) || dtSec <= 0 || items.length === 0) {
      return [];
    }

    const { steps, subDt } = this.computeSubsteps(dtSec);
    const moved: FloorConveyorFloorItemPose[] = [];

    for (const item of items) {
      const pos = { x: item.x, z: item.z };
      let touchedBelt = false;

      for (let stepIdx = 0; stepIdx < steps; stepIdx += 1) {
        const belt = this.sampleBeltAt(pos.x, pos.z);
        if (!belt) break;
        touchedBelt = true;
        pos.x += belt.velocityX * subDt;
        pos.z += belt.velocityZ * subDt;
        resolveStaticAndBounds(pos, obstacles, bounds, itemRadius);
      }

      if (touchedBelt && Math.hypot(pos.x - item.x, pos.z - item.z) > 1e-6) {
        moved.push({ entityId: item.entityId, x: pos.x, z: pos.z });
      }
    }

    return moved;
  }
}
