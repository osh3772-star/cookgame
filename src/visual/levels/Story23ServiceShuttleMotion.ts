/**
 * Simulation-dt X-axis motion & sky-drift state for Story 2-3 ("스토리 2-3 · 움직이는 전달 바구니").
 * Uses `PeriodicAxisMotion` with `STORY23_SERVICE_X_MOTION_DEV` to oscillate the service basket
 * horizontally between left and right fixed kitchens while accumulating signed `skyTravel` on `dt > 0`.
 */
import {
  PeriodicAxisMotion,
  type PeriodicAxisMotionConfig,
  type PeriodicAxisMotionSnapshot
} from './PeriodicAxisMotion';
import {
  STORY23_SERVICE_BASKET_DEV,
  STORY23_SERVICE_X_MOTION_DEV
} from './Story23KitchenLayout';

export const STORY23_SKY_TRAVEL_SPEED_DEV = 0.55;

export interface Story23ServiceShuttleSnapshot {
  readonly shuttleX: PeriodicAxisMotionSnapshot;
  readonly x: number;
  readonly z: number;
  readonly skyTravel: number;
  readonly skySpeedDev: number;
}

export class Story23ServiceShuttleMotion {
  private readonly shuttleXMotion: PeriodicAxisMotion;
  private skyTravel = 0;

  constructor(shuttleXConfig: PeriodicAxisMotionConfig = STORY23_SERVICE_X_MOTION_DEV) {
    this.shuttleXMotion = new PeriodicAxisMotion(shuttleXConfig);
  }

  public update(dtSec: number): Story23ServiceShuttleSnapshot {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return this.getSnapshot();
    }
    const shuttleX = this.shuttleXMotion.update(dtSec);
    this.skyTravel += STORY23_SKY_TRAVEL_SPEED_DEV * dtSec;
    return {
      shuttleX,
      x: shuttleX.value,
      z: STORY23_SERVICE_BASKET_DEV.z,
      skyTravel: Number(this.skyTravel.toFixed(6)),
      skySpeedDev: STORY23_SKY_TRAVEL_SPEED_DEV
    };
  }

  public getShuttleX(): number {
    return this.shuttleXMotion.getSnapshot().value;
  }

  public getSnapshot(): Story23ServiceShuttleSnapshot {
    const shuttleX = this.shuttleXMotion.getSnapshot();
    return {
      shuttleX,
      x: shuttleX.value,
      z: STORY23_SERVICE_BASKET_DEV.z,
      skyTravel: Number(this.skyTravel.toFixed(6)),
      skySpeedDev: STORY23_SKY_TRAVEL_SPEED_DEV
    };
  }

  public reset(): void {
    this.shuttleXMotion.reset();
    this.skyTravel = 0;
  }
}
