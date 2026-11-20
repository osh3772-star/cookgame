import type { StaticBoxXZ } from '../movement/MovementController';
import {
  FLOOR_CONVEYOR_CHEF_BODY_HALF_XZ,
  FLOOR_CONVEYOR_CHEF_RADIUS,
  FLOOR_CONVEYOR_ITEM_RADIUS,
  FloorConveyorMotion,
  type FloorConveyorChefPose,
  type FloorConveyorFloorItemPose
} from './FloorConveyorMotion';
import {
  STORY46_COURSE_ID,
  STORY46_CENTRAL_CHANNEL_BOUNDS_DEV,
  STORY46_FLOOR_RECTS_DEV,
  STORY46_MOVEMENT_BOUNDS_DEV,
  STORY46_WALKABLE_FLOOR_RECTS_DEV
} from './Story46KitchenLayout';

/**
 * Story 4-6 conveyor runtime: reuses FloorConveyorMotion for the cross-channel
 * transporter surfaces observed in the local gameplay stills.
 *
 * Evidence status (substantive): the two cross-spans (north/south) are visible in
 * all three local stills, but no frame proves a change of position. The conveyor
 * is a runtime container; its belt definitions are DEV placeholders until the
 * visual comparison with the refs lands.
 */
export type Story46ConveyorChefPose = FloorConveyorChefPose;
export type Story46ConveyorFloorItemPose = FloorConveyorFloorItemPose;

export interface Story46ConveyorStepResult {
  readonly elapsedSeconds: number;
  readonly paused: boolean;
  readonly travel: Readonly<Record<string, number>>;
  readonly movedChefs: readonly Story46ConveyorChefPose[];
  readonly movedFloorItems: readonly Story46ConveyorFloorItemPose[];
}

/** Cross-channel belt definitions for the Story 4-6 visual blocker. */
export interface Story46ConveyorSegmentDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly velocityX: number;
  readonly velocityZ: number;
}

export interface Story46ConveyorRuntimeOptions {
  readonly maxSubstepDist?: number;
  readonly chefRadius?: number;
  readonly otherChefHalfXZ?: number;
  readonly itemRadius?: number;
}

/**
 * DEV placeholder: the visual blocker for Story 4-6 currently has no confirmed
 * belt sweeps; the two cross-spans are the transport surfaces. Swap these in
 * once the visual render vs refs comparison settles the axis and endpoints.
 */
export const STORY46_CONVEYOR_BELT_SPEED_DEV = 0;
export const STORY46_CONVEYOR_SEGMENTS_DEV: readonly Story46ConveyorSegmentDev[] = [
  {
    id: 's46_cross_north_dev',
    minX: -0.7,
    maxX: 0.7,
    minZ: 2.35,
    maxZ: 2.55,
    velocityX: 0,
    velocityZ: STORY46_CONVEYOR_BELT_SPEED_DEV
  },
  {
    id: 's46_cross_south_dev',
    minX: -0.7,
    maxX: 0.7,
    minZ: -2.55,
    maxZ: -2.35,
    velocityX: 0,
    velocityZ: -STORY46_CONVEYOR_BELT_SPEED_DEV
  }
];
export const STORY46_CONVEYOR_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = STORY46_FLOOR_RECTS_DEV.map(
  (r) => ({ id: r.id, minX: r.minX, maxX: r.maxX, minZ: r.minZ, maxZ: r.maxZ })
);
export const STORY46_CONVEYOR_MOVEMENT_BOUNDS_DEV =
  STORY46_MOVEMENT_BOUNDS_DEV;
export const STORY46_CONVEYOR_CENTRAL_CHANNEL_BOUNDS_DEV =
  STORY46_CENTRAL_CHANNEL_BOUNDS_DEV;

export const STORY46_CONVEYOR_SPEED_STATUS_DEV =
  'Unmeasured DEV speed: 0 until the Story 4-6 visual blocker belt sweep is confirmed' as const;
export const STORY46_CONVEYOR_RUNTIME_STATUS_DEV =
  'implemented_dev_unverified' as const;

function positiveOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

export class Story46ConveyorRuntime {
  private readonly motion: FloorConveyorMotion;
  private readonly chefRadius: number;
  private readonly otherChefHalfXZ: number;
  private readonly itemRadius: number;
  private elapsedClockSeconds = 0;
  private paused = false;

  public constructor(options: Story46ConveyorRuntimeOptions = {}) {
    this.motion = new FloorConveyorMotion(
      STORY46_CONVEYOR_SEGMENTS_DEV,
      { maxSubstepDist: options.maxSubstepDist }
    );
    this.chefRadius = positiveOr(options.chefRadius, FLOOR_CONVEYOR_CHEF_RADIUS);
    this.otherChefHalfXZ = positiveOr(options.otherChefHalfXZ, FLOOR_CONVEYOR_CHEF_BODY_HALF_XZ);
    this.itemRadius = positiveOr(options.itemRadius, FLOOR_CONVEYOR_ITEM_RADIUS);
  }

  public get courseId(): string {
    return STORY46_COURSE_ID;
  }

  public get elapsedSeconds(): number {
    return this.elapsedClockSeconds;
  }

  public get isPaused(): boolean {
    return this.paused;
  }

  public getBelts(): readonly Story46ConveyorSegmentDev[] {
    return STORY46_CONVEYOR_SEGMENTS_DEV;
  }

  public getColliders(): readonly StaticBoxXZ[] {
    return STORY46_CONVEYOR_COLLISION_BOXES_DEV;
  }

  public getMovementBounds(): typeof STORY46_MOVEMENT_BOUNDS_DEV {
    return STORY46_MOVEMENT_BOUNDS_DEV;
  }

  public getTravelRecord(): Readonly<Record<string, number>> {
    return this.motion.getTravelRecord();
  }

  public sampleBeltAt(x: number, z: number): Story46ConveyorSegmentDev | null {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    for (const belt of STORY46_CONVEYOR_SEGMENTS_DEV) {
      if (x >= belt.minX && x <= belt.maxX && z >= belt.minZ && z <= belt.maxZ) {
        return belt;
      }
    }
    return null;
  }

  public sampleVelocityAt(x: number, z: number): { readonly velocityX: number; readonly velocityZ: number } | null {
    const belt = this.sampleBeltAt(x, z);
    return belt ? { velocityX: belt.velocityX, velocityZ: belt.velocityZ } : null;
  }

  public isWalkable(x: number, z: number): boolean {
    return STORY46_WALKABLE_FLOOR_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
  }

  public pause(): void {
    this.paused = true;
  }

  public resume(): void {
    this.paused = false;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused === true;
  }

  public reset(): void {
    this.motion.reset();
    this.elapsedClockSeconds = 0;
    this.paused = false;
  }

  public step(
    dtSec: number,
    chefs: readonly Story46ConveyorChefPose[],
    floorItems: readonly Story46ConveyorFloorItemPose[] = []
  ): Story46ConveyorStepResult {
    if (this.paused || !Number.isFinite(dtSec) || dtSec <= 0) {
      return {
        elapsedSeconds: this.elapsedClockSeconds,
        paused: this.paused,
        travel: this.motion.getTravelRecord(),
        movedChefs: [],
        movedFloorItems: []
      };
    }

    this.elapsedClockSeconds += dtSec;
    const travel = this.motion.advanceTravel(dtSec);
    const chefStep = this.motion.stepChefs(
      chefs,
      dtSec,
      STORY46_CONVEYOR_COLLISION_BOXES_DEV,
      STORY46_CONVEYOR_MOVEMENT_BOUNDS_DEV,
      this.chefRadius,
      this.otherChefHalfXZ
    );
    const movedFloorItems = this.motion.stepFloorItems(
      floorItems,
      dtSec,
      STORY46_CONVEYOR_COLLISION_BOXES_DEV,
      STORY46_CONVEYOR_MOVEMENT_BOUNDS_DEV,
      this.itemRadius
    );

    return {
      elapsedSeconds: this.elapsedClockSeconds,
      paused: false,
      travel,
      movedChefs: chefStep.movedPoses,
      movedFloorItems
    };
  }
}
