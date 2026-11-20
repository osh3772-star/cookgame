import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY36_INITIAL_WORLD_OFFSETS_DEV,
  STORY36_LOCAL_FLOOR_RECTS_DEV,
  type Story36GroupId,
  type Story36GroupOffset
} from './Story36KitchenLayout';
import { story36CourseCollidersAt, story36CourseStationsAt } from './Story36KitchenCourse';

export type Story36EnvironmentPhase = 'mine' | 'waterfall' | 'river';
export type Story36ShuttlePhase = 'right_hold' | 'travel_left' | 'left_hold' | 'travel_right';

export interface Story36RaftMotionConfig {
  readonly supplyLeftX: number;
  readonly supplyRightX: number;
  readonly supplyHoldSeconds: number;
  readonly supplyTravelSeconds: number;
  readonly waterfallStartSeconds: number;
  readonly waterfallDurationSeconds: number;
  readonly riverSupplyX: number;
  readonly northRiverRightX: number;
  readonly northRiverHoldSeconds: number;
  readonly northRiverTravelSeconds: number;
  readonly southRiverLeftX: number;
  readonly southRiverHoldSeconds: number;
  readonly southRiverTravelSeconds: number;
}

/** Geometry and timings are authored tuning, not measurements of the original game. */
export const STORY36_RAFT_MOTION_DEV_CONFIG: Story36RaftMotionConfig = Object.freeze({
  supplyLeftX:
    STORY36_INITIAL_WORLD_OFFSETS_DEV.northKitchen.x -
    STORY36_LOCAL_FLOOR_RECTS_DEV.northKitchen.width / 2 +
    STORY36_LOCAL_FLOOR_RECTS_DEV.supplyPlatform.width / 2,
  supplyRightX: STORY36_INITIAL_WORLD_OFFSETS_DEV.supplyPlatform.x,
  supplyHoldSeconds: 2,
  supplyTravelSeconds: 8,
  waterfallStartSeconds: 120,
  waterfallDurationSeconds: 8,
  riverSupplyX: 0,
  northRiverRightX: STORY36_INITIAL_WORLD_OFFSETS_DEV.northKitchen.x + 4.2,
  northRiverHoldSeconds: 4,
  northRiverTravelSeconds: 8,
  southRiverLeftX: STORY36_INITIAL_WORLD_OFFSETS_DEV.northKitchen.x,
  southRiverHoldSeconds: 8,
  southRiverTravelSeconds: 12
});

export const STORY36_RAFT_MOTION_DEV_METADATA = Object.freeze({
  sourceUrl: 'https://www.youtube.com/watch?v=mFHdVzD2lFs',
  sourcePolicy: 'Mine supply shuttle and outdoor changes of both kitchen positions around the middle supply raft observed; exact paths and periods unmeasured.',
  timerPolicy: 'One continuous simulation clock; transition does not reset or pause the round.',
  routePolicy: 'DEV horizontal translation in the shared inter-kitchen lane; no rotation or independent counter motion.',
  waterfallPolicy: 'DEV elapsed-time environment transition, not an observed activation trigger.',
  verticalPolicy: 'Gameplay deck heights remain shared; waterfall presentation is driven by snapshot progress.',
  riverPolicy: 'DEV stationary middle supply with independently timed horizontal kitchen translations; no raft is replaced at the transition.'
});

export interface Story36RaftMotionSnapshot {
  readonly elapsedSeconds: number;
  readonly offsets: Readonly<Record<Story36GroupId, Story36GroupOffset>>;
  readonly environmentPhase: Story36EnvironmentPhase;
  /** Linear 0..1 progress during the waterfall; remains 1 in the river phase. */
  readonly waterfallProgress: number;
  /** Smooth material/backdrop blend, driven by the same shared simulation clock. */
  readonly riverBlend: number;
  readonly supplyPhase: Story36ShuttlePhase | 'waterfall_recenter' | 'river_hold';
  readonly supplyPhaseProgress: number;
  readonly supplyCycleIndex: number;
  readonly supplyCycleSeconds: number;
  readonly northRiverPhase: 'inactive' | Story36ShuttlePhase;
  readonly northRiverPhaseProgress: number;
  readonly northRiverCycleIndex: number;
  readonly southRiverPhase: 'inactive' | Story36ShuttlePhase;
  readonly southRiverPhaseProgress: number;
  readonly southRiverCycleIndex: number;
}

interface ShuttleSample {
  readonly x: number;
  readonly phase: Story36ShuttlePhase;
  readonly progress: number;
  readonly cycleIndex: number;
  readonly cycleSeconds: number;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * smoothstep(t);
}

function cloneConfig(config: Story36RaftMotionConfig): Story36RaftMotionConfig {
  const copy = { ...config };
  for (const [key, value] of Object.entries(copy)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new RangeError(`Story36 motion ${key} must be finite`);
    }
  }
  for (const key of [
    'supplyHoldSeconds', 'supplyTravelSeconds', 'waterfallDurationSeconds',
    'northRiverHoldSeconds', 'northRiverTravelSeconds',
    'southRiverHoldSeconds', 'southRiverTravelSeconds'
  ] as const) {
    if (!(copy[key] > 0)) throw new RangeError(`Story36 motion ${key} must be positive`);
  }
  if (!(copy.waterfallStartSeconds >= 0)) {
    throw new RangeError('Story36 waterfall start must be nonnegative');
  }
  if (!(copy.supplyLeftX < copy.supplyRightX)) {
    throw new RangeError('Story36 supply endpoints must be ordered left to right');
  }
  if (!(copy.northRiverRightX >= STORY36_INITIAL_WORLD_OFFSETS_DEV.northKitchen.x)) {
    throw new RangeError('Story36 upper-kitchen river endpoint must be right of its initial pose');
  }
  if (!(copy.southRiverLeftX <= STORY36_INITIAL_WORLD_OFFSETS_DEV.southKitchen.x)) {
    throw new RangeError('Story36 lower-kitchen river endpoint must be left of its initial pose');
  }
  if (!Number.isFinite(copy.riverSupplyX)) {
    throw new RangeError('Story36 river supply position must be finite');
  }
  const durations = [
    2 * (copy.supplyHoldSeconds + copy.supplyTravelSeconds),
    2 * (copy.northRiverHoldSeconds + copy.northRiverTravelSeconds),
    2 * (copy.southRiverHoldSeconds + copy.southRiverTravelSeconds),
    copy.waterfallStartSeconds + copy.waterfallDurationSeconds
  ];
  if (durations.some((duration) => !Number.isFinite(duration))) {
    throw new RangeError('Story36 motion durations exceed finite simulation time');
  }
  return Object.freeze(copy);
}

/** Starts at the right endpoint; exact phase boundaries preserve continuous positions. */
function sampleShuttle(time: number, left: number, right: number, hold: number, travel: number): ShuttleSample {
  const cycleDuration = 2 * (hold + travel);
  const cycleIndex = Math.floor(time / cycleDuration);
  const cycleSeconds = time % cycleDuration;
  if (cycleSeconds < hold) {
    return { x: right, phase: 'right_hold', progress: cycleSeconds / hold, cycleIndex, cycleSeconds };
  }
  if (cycleSeconds < hold + travel) {
    const progress = (cycleSeconds - hold) / travel;
    return { x: lerp(right, left, progress), phase: 'travel_left', progress, cycleIndex, cycleSeconds };
  }
  if (cycleSeconds < 2 * hold + travel) {
    return { x: left, phase: 'left_hold', progress: (cycleSeconds - hold - travel) / hold, cycleIndex, cycleSeconds };
  }
  const progress = (cycleSeconds - 2 * hold - travel) / travel;
  return { x: lerp(left, right, progress), phase: 'travel_right', progress, cycleIndex, cycleSeconds };
}

function snapshotAt(time: number, config: Story36RaftMotionConfig): Story36RaftMotionSnapshot {
  const waterfallEnd = config.waterfallStartSeconds + config.waterfallDurationSeconds;
  const environmentPhase: Story36EnvironmentPhase = time < config.waterfallStartSeconds
    ? 'mine'
    : time < waterfallEnd ? 'waterfall' : 'river';
  const waterfallProgress = Math.min(1, Math.max(0,
    (time - config.waterfallStartSeconds) / config.waterfallDurationSeconds));
  const supply = sampleShuttle(Math.min(time, config.waterfallStartSeconds), config.supplyLeftX, config.supplyRightX,
    config.supplyHoldSeconds, config.supplyTravelSeconds);
  const supplyX = environmentPhase === 'mine' ? supply.x
    : lerp(supply.x, config.riverSupplyX, waterfallProgress);
  const initialNorth = STORY36_INITIAL_WORLD_OFFSETS_DEV.northKitchen;
  const initialSouth = STORY36_INITIAL_WORLD_OFFSETS_DEV.southKitchen;
  const initialSupply = STORY36_INITIAL_WORLD_OFFSETS_DEV.supplyPlatform;
  let northX = initialNorth.x;
  let northRiverPhase: Story36RaftMotionSnapshot['northRiverPhase'] = 'inactive';
  let northRiverPhaseProgress = 0;
  let northRiverCycleIndex = 0;
  let southX = initialSouth.x;
  let southRiverPhase: Story36RaftMotionSnapshot['southRiverPhase'] = 'inactive';
  let southRiverPhaseProgress = 0;
  let southRiverCycleIndex = 0;
  if (environmentPhase === 'river') {
    // Mirrored sample starts at the left endpoint, so the environment change never teleports A.
    const north = sampleShuttle(time - waterfallEnd, -config.northRiverRightX, -initialNorth.x,
      config.northRiverHoldSeconds, config.northRiverTravelSeconds);
    northX = -north.x;
    northRiverPhase = north.phase === 'right_hold' ? 'left_hold'
      : north.phase === 'left_hold' ? 'right_hold'
      : north.phase === 'travel_left' ? 'travel_right' : 'travel_left';
    northRiverPhaseProgress = north.progress;
    northRiverCycleIndex = north.cycleIndex;
    const south = sampleShuttle(time - waterfallEnd, config.southRiverLeftX, initialSouth.x,
      config.southRiverHoldSeconds, config.southRiverTravelSeconds);
    southX = south.x;
    southRiverPhase = south.phase;
    southRiverPhaseProgress = south.progress;
    southRiverCycleIndex = south.cycleIndex;
  }
  return {
    elapsedSeconds: time,
    offsets: {
      northKitchen: { ...initialNorth, x: northX },
      southKitchen: { ...initialSouth, x: southX },
      supplyPlatform: { ...initialSupply, x: supplyX }
    },
    environmentPhase,
    waterfallProgress,
    riverBlend: smoothstep(waterfallProgress),
    supplyPhase: environmentPhase === 'mine' ? supply.phase
      : environmentPhase === 'waterfall' ? 'waterfall_recenter' : 'river_hold',
    supplyPhaseProgress: environmentPhase === 'mine' ? supply.progress : waterfallProgress,
    supplyCycleIndex: supply.cycleIndex,
    supplyCycleSeconds: supply.cycleSeconds,
    northRiverPhase,
    northRiverPhaseProgress,
    northRiverCycleIndex,
    southRiverPhase,
    southRiverPhaseProgress,
    southRiverCycleIndex
  };
}

export function getStory36RaftSnapshot(
  timeSeconds: number,
  config: Story36RaftMotionConfig = STORY36_RAFT_MOTION_DEV_CONFIG
): Story36RaftMotionSnapshot {
  if (!Number.isFinite(timeSeconds) || timeSeconds < 0) {
    throw new RangeError('Story36 simulation time must be finite and nonnegative');
  }
  return snapshotAt(timeSeconds, cloneConfig(config));
}

/** No timers or per-actor state. Pause via dt<=0; reset restores the opening poses. */
export class Story36RaftMotion {
  private elapsedSeconds = 0;
  private readonly config: Story36RaftMotionConfig;

  constructor(config: Story36RaftMotionConfig = STORY36_RAFT_MOTION_DEV_CONFIG) {
    this.config = cloneConfig(config);
  }

  public update(dt: number): Story36RaftMotionSnapshot {
    if (!Number.isFinite(dt)) throw new RangeError('Story36 dt must be finite');
    if (dt > 0) {
      const next = this.elapsedSeconds + dt;
      if (!Number.isFinite(next)) throw new RangeError('Story36 elapsed time overflow');
      this.elapsedSeconds = next;
    }
    return this.getSnapshot();
  }

  public getSnapshot(): Story36RaftMotionSnapshot {
    return snapshotAt(this.elapsedSeconds, this.config);
  }

  public reset(): void {
    this.elapsedSeconds = 0;
  }
}

export function getStory36RaftStationPoses(snapshot: Story36RaftMotionSnapshot): Kitchen34StationPlacement[] {
  return story36CourseStationsAt(snapshot.offsets);
}

export function getStory36RaftStationColliders(snapshot: Story36RaftMotionSnapshot): StaticBoxXZ[] {
  return story36CourseCollidersAt(snapshot.offsets);
}
