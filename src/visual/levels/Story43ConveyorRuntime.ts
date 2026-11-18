import type { StaticBoxXZ } from '../movement/MovementController';
import {
  FLOOR_CONVEYOR_CHEF_BODY_HALF_XZ,
  FLOOR_CONVEYOR_CHEF_RADIUS,
  FLOOR_CONVEYOR_ITEM_RADIUS,
  FLOOR_CONVEYOR_MAX_SUBSTEP_DIST,
  FloorConveyorMotion,
  type FloorConveyorChefPose,
  type FloorConveyorFloorItemPose
} from './FloorConveyorMotion';
import {
  STORY43_BELT_SPEED_DEV,
  STORY43_CONVEYOR_SEGMENTS_DEV,
  STORY43_COURSE_ID,
  STORY43_FLOOR_BELTS_DEV,
  STORY43_MOVEMENT_BOUNDS_DEV,
  type Story43ConveyorSegmentDev
} from './Story43KitchenLayout';
import {
  STORY43_COLLISION_BOXES_DEV,
  isStory43CourseWalkable
} from './Story43KitchenCourse';

export type Story43ConveyorChefPose = FloorConveyorChefPose;
export type Story43ConveyorFloorItemPose = FloorConveyorFloorItemPose;

export interface Story43ConveyorStepResult {
  readonly elapsedSeconds: number;
  readonly paused: boolean;
  readonly travel: Readonly<Record<string, number>>;
  readonly movedChefs: readonly Story43ConveyorChefPose[];
  readonly movedFloorItems: readonly Story43ConveyorFloorItemPose[];
}

export interface Story43ConveyorRuntimeOptions {
  readonly maxSubstepDist?: number;
  readonly chefRadius?: number;
  readonly otherChefHalfXZ?: number;
  readonly itemRadius?: number;
}

export const STORY43_CONVEYOR_SPEED_DEV = STORY43_BELT_SPEED_DEV;
export const STORY43_CONVEYOR_RUNTIME_SPEED_STATUS_DEV =
  'Unmeasured DEV speed: uses STORY43_BELT_SPEED_DEV from the Story 4-3 course data; retail speed and transport behavior are not verified.' as const;
export const STORY43_CONVEYOR_RUNTIME_STATUS_DEV = 'implemented_dev_unverified' as const;
export const STORY43_CONVEYOR_RUNTIME_CONFIG_DEV = {
  beltCount: STORY43_CONVEYOR_SEGMENTS_DEV.length,
  speedUnitsPerSecondDev: STORY43_CONVEYOR_SPEED_DEV,
  speedStatusDev: STORY43_CONVEYOR_RUNTIME_SPEED_STATUS_DEV,
  maxSubstepDist: FLOOR_CONVEYOR_MAX_SUBSTEP_DIST,
  chefRadius: FLOOR_CONVEYOR_CHEF_RADIUS,
  otherChefHalfXZ: FLOOR_CONVEYOR_CHEF_BODY_HALF_XZ,
  itemRadius: FLOOR_CONVEYOR_ITEM_RADIUS
} as const;

function positiveOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

export class Story43ConveyorRuntime {
  private readonly motion: FloorConveyorMotion;
  private readonly chefRadius: number;
  private readonly otherChefHalfXZ: number;
  private readonly itemRadius: number;
  private elapsedClockSeconds = 0;
  private paused = false;

  public constructor(options: Story43ConveyorRuntimeOptions = {}) {
    this.motion = new FloorConveyorMotion(STORY43_FLOOR_BELTS_DEV, {
      maxSubstepDist: options.maxSubstepDist
    });
    this.chefRadius = positiveOr(options.chefRadius, FLOOR_CONVEYOR_CHEF_RADIUS);
    this.otherChefHalfXZ = positiveOr(options.otherChefHalfXZ, FLOOR_CONVEYOR_CHEF_BODY_HALF_XZ);
    this.itemRadius = positiveOr(options.itemRadius, FLOOR_CONVEYOR_ITEM_RADIUS);
  }

  public get courseId(): string {
    return STORY43_COURSE_ID;
  }

  public get elapsedSeconds(): number {
    return this.elapsedClockSeconds;
  }

  public get isPaused(): boolean {
    return this.paused;
  }

  public getBelts(): readonly Story43ConveyorSegmentDev[] {
    return STORY43_CONVEYOR_SEGMENTS_DEV;
  }

  public getColliders(): readonly StaticBoxXZ[] {
    return STORY43_COLLISION_BOXES_DEV;
  }

  public getMovementBounds(): typeof STORY43_MOVEMENT_BOUNDS_DEV {
    return STORY43_MOVEMENT_BOUNDS_DEV;
  }

  public getTravelRecord(): Readonly<Record<string, number>> {
    return this.motion.getTravelRecord();
  }

  public sampleBeltAt(x: number, z: number): Story43ConveyorSegmentDev | null {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    for (const belt of STORY43_CONVEYOR_SEGMENTS_DEV) {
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
    return isStory43CourseWalkable(x, z);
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
    chefs: readonly Story43ConveyorChefPose[],
    floorItems: readonly Story43ConveyorFloorItemPose[] = []
  ): Story43ConveyorStepResult {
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
      STORY43_COLLISION_BOXES_DEV,
      STORY43_MOVEMENT_BOUNDS_DEV,
      this.chefRadius,
      this.otherChefHalfXZ
    );
    const movedFloorItems = this.motion.stepFloorItems(
      floorItems,
      dtSec,
      STORY43_COLLISION_BOXES_DEV,
      STORY43_MOVEMENT_BOUNDS_DEV,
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
