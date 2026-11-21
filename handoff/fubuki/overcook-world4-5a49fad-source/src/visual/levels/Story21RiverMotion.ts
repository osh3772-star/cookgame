/**
 * Independent two-axis simulation-dt motion state for Story 2-1's upper prep raft and river
 * background current. Uses `PeriodicAxisMotion` on both X and Z with zero wall-clock timers so
 * `READY` / `PAUSED` / `ENDED` (`dt <= 0`) freeze raft position and river flow identically.
 */
import {
  PeriodicAxisMotion,
  type PeriodicAxisMotionConfig,
  type PeriodicAxisMotionSnapshot
} from './PeriodicAxisMotion';
import {
  STORY21_PREP_X_MOTION_DEV,
  STORY21_PREP_Z_MOTION_DEV
} from './Story21KitchenLayout';

export const STORY21_RIVER_FLOW_SPEED_DEV = 0.45;

export interface Story21RaftPoseXZ {
  readonly x: number;
  readonly z: number;
}

export interface Story21RiverMotionSnapshot {
  readonly prepX: PeriodicAxisMotionSnapshot;
  readonly prepZ: PeriodicAxisMotionSnapshot;
  readonly prepPose: Story21RaftPoseXZ;
  readonly flowDistance: number;
  readonly flowSpeedDev: number;
}

export class Story21RiverMotion {
  private readonly xMotion: PeriodicAxisMotion;
  private readonly zMotion: PeriodicAxisMotion;
  private flowDistance = 0;

  constructor(
    xConfig: PeriodicAxisMotionConfig = STORY21_PREP_X_MOTION_DEV,
    zConfig: PeriodicAxisMotionConfig = STORY21_PREP_Z_MOTION_DEV
  ) {
    this.xMotion = new PeriodicAxisMotion(xConfig);
    this.zMotion = new PeriodicAxisMotion(zConfig);
  }

  public update(dtSec: number): Story21RiverMotionSnapshot {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return this.getSnapshot();
    }
    const prepX = this.xMotion.update(dtSec);
    const prepZ = this.zMotion.update(dtSec);
    this.flowDistance += STORY21_RIVER_FLOW_SPEED_DEV * dtSec;
    return {
      prepX,
      prepZ,
      prepPose: { x: prepX.value, z: prepZ.value },
      flowDistance: Number(this.flowDistance.toFixed(6)),
      flowSpeedDev: STORY21_RIVER_FLOW_SPEED_DEV
    };
  }

  public getPose(): Story21RaftPoseXZ {
    return {
      x: this.xMotion.getSnapshot().value,
      z: this.zMotion.getSnapshot().value
    };
  }

  public getSnapshot(): Story21RiverMotionSnapshot {
    const prepX = this.xMotion.getSnapshot();
    const prepZ = this.zMotion.getSnapshot();
    return {
      prepX,
      prepZ,
      prepPose: { x: prepX.value, z: prepZ.value },
      flowDistance: Number(this.flowDistance.toFixed(6)),
      flowSpeedDev: STORY21_RIVER_FLOW_SPEED_DEV
    };
  }

  public reset(): void {
    this.xMotion.reset();
    this.zMotion.reset();
    this.flowDistance = 0;
  }
}
