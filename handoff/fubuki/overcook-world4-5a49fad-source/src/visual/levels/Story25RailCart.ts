/**
 * Story 2-5 cart rows (pure, no renderer/timers). Final observation (stage26
 * story25-reference-notes, transition_110/112): the long centre plank and the rails are fixed; two
 * independent 5-cell rows (4 crates + 1 empty worktop, mirrored order) slide along X on one track.
 * While the right row exits through the right wall, the left row enters through the left wall
 * (both move +X), and the reverse on the next change. No rotation, no riding.
 *
 * Model: one train offset `t ∈ [-shift, 0]`; left cells at `homeX + t`, right cells at
 * `homeX + shift + t`. `t = 0` is READY (left row home, right row offstage). Cells outside the
 * kitchen walls are offstage: not interactable and not colliding. Hold/transition times are DEV.
 */
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY25_CART_CELL_STATIONS_HOME,
  STORY25_CART_ROWS_DEV,
  STORY25_CART_SHIFT_DEV,
  STORY25_CART_TRACK_Z_DEV
} from './Story25KitchenCourse';
import { STORY25_LEFT_LEDGE_DEV, STORY25_RIGHT_LEDGE_DEV } from './Story25KitchenLayout';

/** DEV timing policy: hold with one row home, then one transition (not measured). */
export const STORY25_CART_TIMING_DEV = { holdSeconds: 20, transitionSeconds: 3 } as const;

const HALF_CELL = 0.35;
/** A cell is on stage while its centre is inside the outer kitchen walls. */
const STAGE_MIN_X = STORY25_LEFT_LEDGE_DEV.x - STORY25_LEFT_LEDGE_DEV.width / 2;
const STAGE_MAX_X = STORY25_RIGHT_LEDGE_DEV.x + STORY25_RIGHT_LEDGE_DEV.width / 2;

const CELL_ROW = new Map<string, 'left' | 'right'>(
  STORY25_CART_ROWS_DEV.flatMap((row) => row.cells.map((cell) => [cell.stationId, row.rowId] as const))
);

export function isStory25RailCartStation(stationId: string): boolean {
  return CELL_ROW.has(stationId);
}

export function isStory25LeftCartStation(stationId: string): boolean {
  return CELL_ROW.get(stationId) === 'left';
}

/** X shift applied to a row at train offset `t`. */
export function story25RowShiftX(rowId: 'left' | 'right', t: number): number {
  return rowId === 'left' ? t : STORY25_CART_SHIFT_DEV + t;
}

/** Row centre X at train offset `t` (what `Story25MineVisual.setCartRowsX` takes). */
export function story25RowCenterX(rowId: 'left' | 'right', t: number): number {
  const row = STORY25_CART_ROWS_DEV.find((r) => r.rowId === rowId);
  return (row?.homeCenterX ?? 0) + story25RowShiftX(rowId, t);
}

export interface Story25RailCartSnapshot {
  readonly trainOffsetX: number;
  /** Which row is home: `left` (READY) or `right`. */
  readonly homeRow: 'left' | 'right';
  readonly phase: 'hold' | 'transition';
  readonly phaseSeconds: number;
  readonly leftCenterX: number;
  readonly rightCenterX: number;
}

export class Story25RailCartMotion {
  private homeRow: 'left' | 'right' = 'left';
  private phase: 'hold' | 'transition' = 'hold';
  private phaseSec = 0;
  private t = 0;

  constructor(
    private readonly timing: { readonly holdSeconds: number; readonly transitionSeconds: number } = STORY25_CART_TIMING_DEV
  ) {}

  public reset(): void {
    this.homeRow = 'left';
    this.phase = 'hold';
    this.phaseSec = 0;
    this.t = 0;
  }

  /** Advances by simulation time only. */
  public update(dtSec: number): Story25RailCartSnapshot {
    if (!Number.isFinite(dtSec) || dtSec <= 0) return this.getSnapshot();
    const hold = Math.max(0, this.timing.holdSeconds);
    const travel = Math.max(1e-3, this.timing.transitionSeconds);
    let remaining = dtSec;
    for (let guard = 0; guard < 16 && remaining > 0; guard += 1) {
      const left = (this.phase === 'hold' ? hold : travel) - this.phaseSec;
      if (remaining < left) {
        this.phaseSec += remaining;
        remaining = 0;
      } else {
        remaining -= Math.max(0, left);
        this.phaseSec = 0;
        if (this.phase === 'hold') {
          this.phase = 'transition';
        } else {
          this.phase = 'hold';
          this.homeRow = this.homeRow === 'left' ? 'right' : 'left';
        }
      }
    }
    const from = this.homeRow === 'left' ? 0 : -STORY25_CART_SHIFT_DEV;
    const to = this.homeRow === 'left' ? -STORY25_CART_SHIFT_DEV : 0;
    const k = this.phase === 'transition' ? Math.min(1, this.phaseSec / travel) : 0;
    const eased = k * k * (3 - 2 * k);
    this.t = from + (to - from) * eased;
    return this.getSnapshot();
  }

  public getTrainOffsetX(): number {
    return this.t;
  }

  public getSnapshot(): Story25RailCartSnapshot {
    return {
      trainOffsetX: this.t,
      homeRow: this.homeRow,
      phase: this.phase,
      phaseSeconds: this.phaseSec,
      leftCenterX: story25RowCenterX('left', this.t),
      rightCenterX: story25RowCenterX('right', this.t)
    };
  }
}

function moveCell(st: Kitchen34StationPlacement, t: number): Kitchen34StationPlacement {
  const dx = story25RowShiftX(CELL_ROW.get(st.stationId) ?? 'left', t);
  return {
    ...st,
    position: [st.position[0] + dx, st.position[1], st.position[2]],
    workPoint: [st.workPoint[0] + dx, st.workPoint[1], st.workPoint[2]]
  };
}

function isOnStage(st: Kitchen34StationPlacement): boolean {
  return st.position[0] > STAGE_MIN_X && st.position[0] < STAGE_MAX_X;
}

/** Every cart cell at train offset `t` (on- and offstage; the simulation keeps all of them). */
export function story25CartCellsAt(t: number): Kitchen34StationPlacement[] {
  return STORY25_CART_CELL_STATIONS_HOME.map((st) => moveCell(st, t));
}

/** Cart cells a chef can reach at `t` (offstage cells are excluded). */
export function story25OnStageCartCellsAt(t: number): Kitchen34StationPlacement[] {
  return story25CartCellsAt(t).filter(isOnStage);
}

/** Collider boxes for on-stage cart cells (one 0.7 tile each on the track row). */
export function story25CartCollidersAt(t: number): StaticBoxXZ[] {
  return story25OnStageCartCellsAt(t).map((st) => ({
    id: st.stationId,
    minX: st.position[0] - HALF_CELL,
    maxX: st.position[0] + HALF_CELL,
    minZ: STORY25_CART_TRACK_Z_DEV - HALF_CELL,
    maxZ: STORY25_CART_TRACK_Z_DEV + HALF_CELL
  }));
}
