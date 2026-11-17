/**
 * Story 3-1 moving chopping-board bank (pure, no renderer/timers). Observed (initial-notes 후속 1,
 * 05/06/07): only the vertical counter carrying the three boards slides horizontally along X;
 * the floor, ovens, sink, stairs and crates stay put. It is not a floor platform: chefs are not
 * carried, but a chef in its way is pushed out along the motion direction.
 *
 * Positions come from the shared course data (`homeX` / `otherX` per the observation); hold and
 * travel times are DEV policy. Advances by simulation time only.
 */
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';

export interface Story31BoardBankConfig {
  /** Station ids riding the bank (the three boards). */
  readonly stationIds: readonly string[];
  /** Bank X at READY and at the other end (world). */
  readonly homeX: number;
  readonly otherX: number;
  readonly holdSeconds: number;
  readonly travelSeconds: number;
}

export interface Story31BoardBankSnapshot {
  readonly offsetX: number;
  readonly atHome: boolean;
  readonly phase: 'hold' | 'travel';
  readonly phaseSeconds: number;
}

export class Story31BoardBankMotion {
  private atHome = true;
  private phase: 'hold' | 'travel' = 'hold';
  private phaseSec = 0;
  private offsetX = 0;

  constructor(private readonly config: Story31BoardBankConfig) {}

  public reset(): void {
    this.atHome = true;
    this.phase = 'hold';
    this.phaseSec = 0;
    this.offsetX = 0;
  }

  public update(dtSec: number): Story31BoardBankSnapshot {
    if (!Number.isFinite(dtSec) || dtSec <= 0) return this.getSnapshot();
    const span = this.config.otherX - this.config.homeX;
    const hold = Math.max(0, this.config.holdSeconds);
    const travel = Math.max(1e-3, this.config.travelSeconds);
    let remaining = dtSec;
    for (let guard = 0; guard < 16 && remaining > 0; guard += 1) {
      const left = (this.phase === 'hold' ? hold : travel) - this.phaseSec;
      if (remaining < left) {
        this.phaseSec += remaining;
        remaining = 0;
      } else {
        remaining -= Math.max(0, left);
        this.phaseSec = 0;
        if (this.phase === 'hold') this.phase = 'travel';
        else {
          this.phase = 'hold';
          this.atHome = !this.atHome;
        }
      }
    }
    const from = this.atHome ? 0 : span;
    const to = this.atHome ? span : 0;
    const k = this.phase === 'travel' ? Math.min(1, this.phaseSec / travel) : 0;
    this.offsetX = from + (to - from) * (k * k * (3 - 2 * k));
    return this.getSnapshot();
  }

  public getOffsetX(): number {
    return this.offsetX;
  }

  public getSnapshot(): Story31BoardBankSnapshot {
    return { offsetX: this.offsetX, atHome: this.atHome, phase: this.phase, phaseSeconds: this.phaseSec };
  }
}

/** Every station with the bank stations shifted by `offsetX` (others unchanged). */
export function story31StationsWithBank(
  stations: readonly Kitchen34StationPlacement[],
  bankIds: ReadonlySet<string>,
  offsetX: number
): Kitchen34StationPlacement[] {
  return stations.map((st) =>
    bankIds.has(st.stationId)
      ? {
          ...st,
          position: [st.position[0] + offsetX, st.position[1], st.position[2]],
          workPoint: [st.workPoint[0] + offsetX, st.workPoint[1], st.workPoint[2]]
        }
      : st
  );
}

/** Collider boxes with the bank boxes shifted by `offsetX`. */
export function story31CollidersWithBank(
  boxes: readonly StaticBoxXZ[],
  bankIds: ReadonlySet<string>,
  offsetX: number
): StaticBoxXZ[] {
  return boxes.map((b) => (bankIds.has(b.id) ? { ...b, minX: b.minX + offsetX, maxX: b.maxX + offsetX } : b));
}

/**
 * Pushes a chef disc out of the moving bank boxes along the motion direction (sign of `deltaX`).
 * Returns the new X, or `null` when the chef is not touched.
 */
export function story31PushFromBank(
  x: number,
  z: number,
  radius: number,
  bankBoxes: readonly StaticBoxXZ[],
  deltaX: number
): number | null {
  if (Math.abs(deltaX) <= 1e-9) return null;
  let pushedX: number | null = null;
  for (const b of bankBoxes) {
    const px = pushedX ?? x;
    if (z + radius <= b.minZ || z - radius >= b.maxZ) continue;
    if (px + radius <= b.minX || px - radius >= b.maxX) continue;
    pushedX = deltaX > 0 ? b.maxX + radius : b.minX - radius;
  }
  return pushedX;
}
