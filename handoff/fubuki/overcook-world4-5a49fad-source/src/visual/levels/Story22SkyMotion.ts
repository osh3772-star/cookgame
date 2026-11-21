/**
 * Simulation-dt deck pose & sky-drift state for Story 2-2 ("스토리 2-2 · 하늘 위의 파스타 주방").
 * Uses `PeriodicAxisMotion` on the middle prep basket's Z axis (`STORY22_PREP_Z_MOTION_DEV`) while
 * keeping left serve and right cook baskets fixed. Accumulates signed `skyTravel` only when `dt > 0`.
 */
import {
  PeriodicAxisMotion,
  type PeriodicAxisMotionConfig,
  type PeriodicAxisMotionSnapshot
} from './PeriodicAxisMotion';
import {
  STORY22_COOK_DECK_DEV,
  STORY22_PREP_DECK_DEV,
  STORY22_PREP_Z_MOTION_DEV,
  STORY22_SERVE_DECK_DEV,
  type Story22DeckPoses
} from './Story22KitchenLayout';

export const STORY22_SKY_TRAVEL_SPEED_DEV = 0.55;

export interface Story22SkyMotionSnapshot {
  readonly prepZ: PeriodicAxisMotionSnapshot;
  readonly deckPoses: Story22DeckPoses;
  readonly skyTravel: number;
  readonly skySpeedDev: number;
}

export class Story22SkyMotion {
  private readonly prepZMotion: PeriodicAxisMotion;
  private skyTravel = 0;

  constructor(prepZConfig: PeriodicAxisMotionConfig = STORY22_PREP_Z_MOTION_DEV) {
    this.prepZMotion = new PeriodicAxisMotion(prepZConfig);
  }

  public update(dtSec: number): Story22SkyMotionSnapshot {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return this.getSnapshot();
    }
    const prepZ = this.prepZMotion.update(dtSec);
    this.skyTravel += STORY22_SKY_TRAVEL_SPEED_DEV * dtSec;
    return {
      prepZ,
      deckPoses: this.buildDeckPoses(prepZ.value),
      skyTravel: Number(this.skyTravel.toFixed(6)),
      skySpeedDev: STORY22_SKY_TRAVEL_SPEED_DEV
    };
  }

  public getPoses(): Story22DeckPoses {
    return this.buildDeckPoses(this.prepZMotion.getSnapshot().value);
  }

  public getSnapshot(): Story22SkyMotionSnapshot {
    const prepZ = this.prepZMotion.getSnapshot();
    return {
      prepZ,
      deckPoses: this.buildDeckPoses(prepZ.value),
      skyTravel: Number(this.skyTravel.toFixed(6)),
      skySpeedDev: STORY22_SKY_TRAVEL_SPEED_DEV
    };
  }

  public reset(): void {
    this.prepZMotion.reset();
    this.skyTravel = 0;
  }

  private buildDeckPoses(prepZValue: number): Story22DeckPoses {
    return {
      serve: { x: STORY22_SERVE_DECK_DEV.x, z: STORY22_SERVE_DECK_DEV.z },
      prep: { x: STORY22_PREP_DECK_DEV.x, z: prepZValue },
      cook: { x: STORY22_COOK_DECK_DEV.x, z: STORY22_COOK_DECK_DEV.z }
    };
  }
}
