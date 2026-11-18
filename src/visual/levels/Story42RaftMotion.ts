/**
 * Story 4-2 two-raft motion (pure; no timers/RAF). Observed only two states (story42 preview pack):
 * separated with a water gap at 03:48 (preview-1) and docked with touching rims at 01:57 (preview-2).
 * Rafts translate along Z between `STORY42_RAFT_INITIAL_OFFSETS_DEV` (separated) and
 * `STORY42_RAFT_DOCKED_OFFSETS_DEV` (docked). Hold/travel durations, easing and the cycle itself are
 * DEV choices: the drift schedule, period, amplitude and any lateral sway were not measured.
 */
import {
  STORY42_RAFT_DOCKED_OFFSETS_DEV,
  STORY42_RAFT_INITIAL_OFFSETS_DEV,
  type Story42RaftId,
  type Story42RaftOffset
} from './Story42KitchenLayout';

export type Story42RaftPhase = 'separated' | 'closing' | 'docked' | 'opening';

export interface Story42RaftMotionConfig {
  readonly separatedHoldSeconds: number;
  readonly closingSeconds: number;
  readonly dockedHoldSeconds: number;
  readonly openingSeconds: number;
}

/** DEV schedule (unmeasured): starts separated like the 03:48 frame. */
export const STORY42_RAFT_MOTION_CONFIG_DEV: Story42RaftMotionConfig = {
  separatedHoldSeconds: 25,
  closingSeconds: 4,
  dockedHoldSeconds: 20,
  openingSeconds: 4
};

export interface Story42RaftMotionSnapshot {
  readonly offsets: Readonly<Record<Story42RaftId, Story42RaftOffset>>;
  readonly phase: Story42RaftPhase;
  /** 0 = separated pose, 1 = docked pose. */
  readonly closure: number;
  /** True only while fully docked (rims touch, crossing allowed by the floor geometry). */
  readonly docked: boolean;
  readonly cycleIndex: number;
  readonly phaseSeconds: number;
}

const RAFTS: readonly Story42RaftId[] = ['northRaft', 'southRaft'];

function lerpOffsets(k: number): Record<Story42RaftId, Story42RaftOffset> {
  const out = {} as Record<Story42RaftId, Story42RaftOffset>;
  for (const id of RAFTS) {
    const a = STORY42_RAFT_INITIAL_OFFSETS_DEV[id];
    const b = STORY42_RAFT_DOCKED_OFFSETS_DEV[id];
    out[id] = {
      x: Number((a.x + (b.x - a.x) * k).toFixed(5)),
      y: Number((a.y + (b.y - a.y) * k).toFixed(5)),
      z: Number((a.z + (b.z - a.z) * k).toFixed(5))
    };
  }
  return out;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Raft offsets at `simulationSeconds` (negative/non-finite → 0). Continuous across phases. */
export function getStory42RaftMotionSnapshot(
  simulationSeconds: number,
  config: Story42RaftMotionConfig = STORY42_RAFT_MOTION_CONFIG_DEV
): Story42RaftMotionSnapshot {
  const t = Number.isFinite(simulationSeconds) && simulationSeconds > 0 ? simulationSeconds : 0;
  const s = Math.max(0, config.separatedHoldSeconds);
  const c = Math.max(1e-3, config.closingSeconds);
  const d = Math.max(0, config.dockedHoldSeconds);
  const o = Math.max(1e-3, config.openingSeconds);
  const period = s + c + d + o;
  const cycleIndex = Math.floor(t / period);
  const u = t - cycleIndex * period;
  let phase: Story42RaftPhase;
  let closure: number;
  let phaseSeconds: number;
  if (u < s) {
    phase = 'separated';
    closure = 0;
    phaseSeconds = u;
  } else if (u < s + c) {
    phase = 'closing';
    phaseSeconds = u - s;
    closure = smooth(phaseSeconds / c);
  } else if (u < s + c + d) {
    phase = 'docked';
    closure = 1;
    phaseSeconds = u - s - c;
  } else {
    phase = 'opening';
    phaseSeconds = u - s - c - d;
    closure = 1 - smooth(phaseSeconds / o);
  }
  return { offsets: lerpOffsets(closure), phase, closure, docked: phase === 'docked', cycleIndex, phaseSeconds };
}
