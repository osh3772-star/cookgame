import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY35_MOVEMENT_BOUNDS_DEV,
  STORY35_RAFT_INITIAL_OFFSETS_DEV,
  STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV,
  type Story35RaftId,
  type Story35RaftOffset
} from './Story35KitchenLayout';
import { story35CourseCollidersAt, story35CourseStationsAt } from './Story35KitchenCourse';

export interface Story35RaftMotionDurations {
  readonly sideHoldSeconds: number;
  readonly spreadSeconds: number;
  readonly alignSeconds: number;
  readonly closeSeconds: number;
  readonly joinedSeconds: number;
  readonly openSeconds: number;
  readonly swapSeconds: number;
  readonly settleSeconds: number;
}

/** X is the aligned floor-center coordinate; left/right endpoints come from shared Layout poses. */
export interface Story35RaftMotionWaypoints {
  readonly alignmentX: number;
  readonly northRaftId: Story35RaftId;
  readonly separatedZByRaft: Readonly<Record<Story35RaftId, number>>;
  readonly joinedZByRaft: Readonly<Record<Story35RaftId, number>>;
}

export interface Story35RaftMotionConfig {
  readonly durations: Story35RaftMotionDurations;
  readonly waypoints: Story35RaftMotionWaypoints;
}

export type Story35RaftMotionPhase =
  | 'side_hold'
  | 'spread'
  | 'align'
  | 'close'
  | 'joined'
  | 'open'
  | 'swap'
  | 'settle';

export type Story35RaftSide = 'left' | 'center' | 'right';
export type Story35RaftExchangeDirection = 'left_to_right' | 'right_to_left';

export interface Story35RaftMotionSnapshot {
  readonly offsets: Readonly<Record<Story35RaftId, Story35RaftOffset>>;
  readonly phase: Story35RaftMotionPhase;
  /** Linear elapsed fraction through the current phase; position easing is smoothstep. */
  readonly phaseProgress: number;
  /** Time within the full left-to-right-and-back cycle. */
  readonly cycleTimeSeconds: number;
  /** Count of completed full exchange pairs. */
  readonly cycleIndex: number;
  readonly cycleDurationSeconds: number;
  readonly exchangeDirection: Story35RaftExchangeDirection;
  readonly fryerSide: Story35RaftSide;
  readonly centralJoinOpen: boolean;
}

export const STORY35_RAFT_MOTION_DEV_CONFIG: Story35RaftMotionConfig = Object.freeze({
  durations: Object.freeze({
    sideHoldSeconds: 12,
    spreadSeconds: 4,
    alignSeconds: 6,
    closeSeconds: 2,
    joinedSeconds: 8,
    openSeconds: 2,
    swapSeconds: 6,
    settleSeconds: 4
  }),
  waypoints: Object.freeze({
    alignmentX:
      (STORY35_RAFT_INITIAL_OFFSETS_DEV.fryer.x +
        STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.fryer.x +
        STORY35_RAFT_INITIAL_OFFSETS_DEV.prep.x +
        STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.prep.x) /
      2,
    northRaftId: 'fryer' as const,
    separatedZByRaft: Object.freeze({
      fryer:
        -STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.fryer.z -
        STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.fryer.depth / 2 -
        0.35,
      prep:
        -STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.prep.z +
        STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.prep.depth / 2 +
        0.35
    }),
    joinedZByRaft: Object.freeze({
      fryer:
        -STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.fryer.z -
        STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.fryer.depth / 2,
      prep:
        -STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.prep.z +
        STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.prep.depth / 2
    })
  })
});

export const STORY35_RAFT_MOTION_DEV_METADATA = Object.freeze({
  routeStatus:
    'Source-observed fryer-north/prep-south passage in both exchange directions; exact trajectory and trigger unmeasured.',
  timingStatus: 'Suggested per-exchange DEV tuning, not measured source timing.',
  sideHoldSeconds: 12,
  spreadSeconds: 4,
  alignSeconds: 6,
  closeSeconds: 2,
  joinedSeconds: 8,
  openSeconds: 2,
  swapSeconds: 6,
  settleSeconds: 4,
  waterClearancePerSideDev: 0.35,
  orientationStatus: 'No rotation or internal station movement is authored.'
});

const RAFT_IDS: readonly Story35RaftId[] = ['fryer', 'prep'];
const POSITION_EPSILON_DEV = 1e-4;

interface NormalizedConfig {
  readonly durations: Story35RaftMotionDurations;
  readonly waypoints: Story35RaftMotionWaypoints;
  readonly exchangeDurationSeconds: number;
  readonly cycleDurationSeconds: number;
  readonly initialYByRaft: Readonly<Record<Story35RaftId, number>>;
  readonly initialZByRaft: Readonly<Record<Story35RaftId, number>>;
  readonly leftSideOffsets: Readonly<Record<Story35RaftId, Story35RaftOffset>>;
  readonly rightSideOffsets: Readonly<Record<Story35RaftId, Story35RaftOffset>>;
}

function assertFinite(value: number, label: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`${label} must be finite`);
}

function normalizeConfig(config: Story35RaftMotionConfig): NormalizedConfig {
  if (!config || !config.durations || !config.waypoints) {
    throw new RangeError('Story35 raft motion config is required');
  }

  const durations: Story35RaftMotionDurations = {
    sideHoldSeconds: config.durations.sideHoldSeconds,
    spreadSeconds: config.durations.spreadSeconds,
    alignSeconds: config.durations.alignSeconds,
    closeSeconds: config.durations.closeSeconds,
    joinedSeconds: config.durations.joinedSeconds,
    openSeconds: config.durations.openSeconds,
    swapSeconds: config.durations.swapSeconds,
    settleSeconds: config.durations.settleSeconds
  };
  for (const [name, value] of Object.entries(durations)) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(`config.durations.${name} must be finite and > 0`);
    }
  }

  const separatedZ = config.waypoints.separatedZByRaft;
  const joinedZ = config.waypoints.joinedZByRaft;
  if (!separatedZ || !joinedZ) {
    throw new RangeError('config.waypoints must define both raft Z positions');
  }
  const waypoints: Story35RaftMotionWaypoints = {
    alignmentX: config.waypoints.alignmentX,
    northRaftId: config.waypoints.northRaftId,
    separatedZByRaft: {
      fryer: separatedZ.fryer,
      prep: separatedZ.prep
    },
    joinedZByRaft: {
      fryer: joinedZ.fryer,
      prep: joinedZ.prep
    }
  };
  assertFinite(waypoints.alignmentX, 'config.waypoints.alignmentX');
  if (!RAFT_IDS.includes(waypoints.northRaftId)) {
    throw new RangeError('config.waypoints.northRaftId must identify a Story35 raft');
  }
  for (const raftId of RAFT_IDS) {
    assertFinite(
      waypoints.separatedZByRaft[raftId],
      `config.waypoints.separatedZByRaft.${raftId}`
    );
    assertFinite(waypoints.joinedZByRaft[raftId], `config.waypoints.joinedZByRaft.${raftId}`);
  }

  const fryerFloor = STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.fryer;
  const prepFloor = STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.prep;
  const fryerInitial = STORY35_RAFT_INITIAL_OFFSETS_DEV.fryer;
  const prepInitial = STORY35_RAFT_INITIAL_OFFSETS_DEV.prep;
  if (
    !Number.isFinite(fryerFloor.x) ||
    !Number.isFinite(fryerFloor.y) ||
    !Number.isFinite(fryerFloor.z) ||
    !Number.isFinite(prepFloor.x) ||
    !Number.isFinite(prepFloor.y) ||
    !Number.isFinite(prepFloor.z) ||
    !Number.isFinite(fryerFloor.width) ||
    !Number.isFinite(prepFloor.width) ||
    !Number.isFinite(fryerFloor.depth) ||
    !Number.isFinite(prepFloor.depth) ||
    fryerFloor.width <= 0 ||
    prepFloor.width <= 0 ||
    fryerFloor.depth <= 0 ||
    prepFloor.depth <= 0
  ) {
    throw new RangeError('Story35 local raft floor dimensions must be finite and positive');
  }
  if (
    !Number.isFinite(fryerInitial.x) ||
    !Number.isFinite(prepInitial.x) ||
    !Number.isFinite(fryerInitial.y) ||
    !Number.isFinite(prepInitial.y) ||
    !Number.isFinite(fryerInitial.z) ||
    !Number.isFinite(prepInitial.z) ||
    Math.abs(fryerInitial.y + fryerFloor.y - (prepInitial.y + prepFloor.y)) >
      POSITION_EPSILON_DEV
  ) {
    throw new RangeError('Story35 initial rafts must have finite poses and a shared deck Y');
  }
  const fryerInitialCenterX = fryerInitial.x + fryerFloor.x;
  const prepInitialCenterX = prepInitial.x + prepFloor.x;
  if (
    Math.abs(fryerInitialCenterX - prepInitialCenterX) <=
    (fryerFloor.width + prepFloor.width) / 2
  ) {
    throw new RangeError('Story35 initial side positions must be separated in X');
  }
  const minSideX = Math.min(fryerInitialCenterX, prepInitialCenterX);
  const maxSideX = Math.max(fryerInitialCenterX, prepInitialCenterX);
  if (waypoints.alignmentX <= minSideX || waypoints.alignmentX >= maxSideX) {
    throw new RangeError('config.waypoints.alignmentX must lie between the side positions');
  }

  const southRaftId = waypoints.northRaftId === 'fryer' ? 'prep' : 'fryer';
  const northFloor = STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV[waypoints.northRaftId];
  const southFloor = STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV[southRaftId];
  const separatedGap =
    waypoints.separatedZByRaft[southRaftId] +
    southFloor.z -
    southFloor.depth / 2 -
    (waypoints.separatedZByRaft[waypoints.northRaftId] +
      northFloor.z +
      northFloor.depth / 2);
  const joinedGap =
    waypoints.joinedZByRaft[southRaftId] +
    southFloor.z -
    southFloor.depth / 2 -
    (waypoints.joinedZByRaft[waypoints.northRaftId] +
      northFloor.z +
      northFloor.depth / 2);
  if (!Number.isFinite(separatedGap) || !Number.isFinite(joinedGap)) {
    throw new RangeError('Crossing waypoints must produce finite floor gaps');
  }
  if (separatedGap <= POSITION_EPSILON_DEV) {
    throw new RangeError('Separated crossing waypoints must leave a positive water clearance');
  }
  if (Math.abs(joinedGap) > POSITION_EPSILON_DEV) {
    throw new RangeError('Joined crossing waypoints must place the open floor edges in contact');
  }
  if (
    waypoints.separatedZByRaft[waypoints.northRaftId] + northFloor.z >=
      waypoints.separatedZByRaft[southRaftId] + southFloor.z ||
    waypoints.joinedZByRaft[waypoints.northRaftId] + northFloor.z >=
      waypoints.joinedZByRaft[southRaftId] + southFloor.z
  ) {
    throw new RangeError('Crossing waypoints must keep the configured north raft above the south raft');
  }

  const exchangeDurationSeconds = Object.values(durations).reduce(
    (sum, duration) => sum + duration,
    0
  );
  const cycleDurationSeconds = exchangeDurationSeconds * 2;
  if (!Number.isFinite(exchangeDurationSeconds) || !Number.isFinite(cycleDurationSeconds)) {
    throw new RangeError('Story35 raft motion duration totals must be finite');
  }

  const leftSideOffsets: Readonly<Record<Story35RaftId, Story35RaftOffset>> = {
    fryer: { ...fryerInitial },
    prep: { ...prepInitial }
  };
  const rightSideOffsets: Readonly<Record<Story35RaftId, Story35RaftOffset>> = {
    fryer: {
      x: prepInitial.x + prepFloor.x - fryerFloor.x,
      y: fryerInitial.y,
      z: fryerInitial.z
    },
    prep: {
      x: fryerInitial.x + fryerFloor.x - prepFloor.x,
      y: prepInitial.y,
      z: prepInitial.z
    }
  };
  const positionsToCheck = [
    ...RAFT_IDS.flatMap((raftId) => [
      { raftId, x: leftSideOffsets[raftId].x, z: leftSideOffsets[raftId].z },
      { raftId, x: rightSideOffsets[raftId].x, z: rightSideOffsets[raftId].z },
      {
        raftId,
        x: waypoints.alignmentX - STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV[raftId].x,
        z: waypoints.separatedZByRaft[raftId]
      },
      {
        raftId,
        x: waypoints.alignmentX - STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV[raftId].x,
        z: waypoints.joinedZByRaft[raftId]
      }
    ])
  ];
  for (const position of positionsToCheck) {
    const floor = STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV[position.raftId];
    const minX = position.x + floor.x - floor.width / 2;
    const maxX = position.x + floor.x + floor.width / 2;
    const minZ = position.z + floor.z - floor.depth / 2;
    const maxZ = position.z + floor.z + floor.depth / 2;
    if (
      minX < STORY35_MOVEMENT_BOUNDS_DEV.minX ||
      maxX > STORY35_MOVEMENT_BOUNDS_DEV.maxX ||
      minZ < STORY35_MOVEMENT_BOUNDS_DEV.minZ ||
      maxZ > STORY35_MOVEMENT_BOUNDS_DEV.maxZ
    ) {
      throw new RangeError('Story35 raft motion waypoints must remain within shared movement bounds');
    }
  }
  return {
    durations,
    waypoints,
    exchangeDurationSeconds,
    cycleDurationSeconds,
    initialYByRaft: { fryer: fryerInitial.y, prep: prepInitial.y },
    initialZByRaft: { fryer: fryerInitial.z, prep: prepInitial.z },
    leftSideOffsets,
    rightSideOffsets
  };
}

function smoothstep(progress: number): number {
  return progress * progress * (3 - 2 * progress);
}

function lerp(from: number, to: number, progress: number): number {
  return from + (to - from) * smoothstep(progress);
}

function offsetAt(
  raftId: Story35RaftId,
  x: number,
  z: number,
  config: NormalizedConfig
): Story35RaftOffset {
  return { x, y: config.initialYByRaft[raftId], z };
}

function sideOffsets(
  direction: Story35RaftExchangeDirection,
  config: NormalizedConfig
): Readonly<Record<Story35RaftId, Story35RaftOffset>> {
  return direction === 'left_to_right' ? config.leftSideOffsets : config.rightSideOffsets;
}

function oppositeSideOffsets(
  direction: Story35RaftExchangeDirection,
  config: NormalizedConfig
): Readonly<Record<Story35RaftId, Story35RaftOffset>> {
  return direction === 'left_to_right' ? config.rightSideOffsets : config.leftSideOffsets;
}

interface ActivePhase {
  readonly phase: Story35RaftMotionPhase;
  readonly progress: number;
}

function phaseAt(exchangeTime: number, durations: Story35RaftMotionDurations): ActivePhase {
  const phases: readonly {
    readonly phase: Story35RaftMotionPhase;
    readonly duration: number;
  }[] = [
    { phase: 'side_hold', duration: durations.sideHoldSeconds },
    { phase: 'spread', duration: durations.spreadSeconds },
    { phase: 'align', duration: durations.alignSeconds },
    { phase: 'close', duration: durations.closeSeconds },
    { phase: 'joined', duration: durations.joinedSeconds },
    { phase: 'open', duration: durations.openSeconds },
    { phase: 'swap', duration: durations.swapSeconds },
    { phase: 'settle', duration: durations.settleSeconds }
  ];
  let startTime = 0;
  for (const item of phases) {
    const endTime = startTime + item.duration;
    if (exchangeTime < endTime) {
      return {
        phase: item.phase,
        progress: Math.max(0, Math.min(1, (exchangeTime - startTime) / item.duration))
      };
    }
    startTime = endTime;
  }
  return { phase: 'settle', progress: 1 };
}

function offsetsAtPhase(
  phase: Story35RaftMotionPhase,
  phaseProgress: number,
  direction: Story35RaftExchangeDirection,
  config: NormalizedConfig
): Readonly<Record<Story35RaftId, Story35RaftOffset>> {
  const starts = sideOffsets(direction, config);
  const ends = oppositeSideOffsets(direction, config);
  const { waypoints } = config;
  const offsets = {} as Record<Story35RaftId, Story35RaftOffset>;

  for (const raftId of RAFT_IDS) {
    const start = starts[raftId];
    const end = ends[raftId];
    const alignedRootX =
      waypoints.alignmentX - STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV[raftId].x;
    const separatedZ = waypoints.separatedZByRaft[raftId];
    const joinedZ = waypoints.joinedZByRaft[raftId];
    let x = start.x;
    let z = start.z;

    switch (phase) {
      case 'side_hold':
        break;
      case 'spread':
        z = lerp(start.z, separatedZ, phaseProgress);
        break;
      case 'align':
        x = lerp(start.x, alignedRootX, phaseProgress);
        z = separatedZ;
        break;
      case 'close':
        x = alignedRootX;
        z = lerp(separatedZ, joinedZ, phaseProgress);
        break;
      case 'joined':
        x = alignedRootX;
        z = joinedZ;
        break;
      case 'open':
        x = alignedRootX;
        z = lerp(joinedZ, separatedZ, phaseProgress);
        break;
      case 'swap':
        x = lerp(alignedRootX, end.x, phaseProgress);
        z = separatedZ;
        break;
      case 'settle':
        x = end.x;
        z = lerp(separatedZ, config.initialZByRaft[raftId], phaseProgress);
        break;
    }
    offsets[raftId] = offsetAt(raftId, x, z, config);
  }
  return offsets;
}

function fryerSideAt(
  x: number,
  alignmentX: number
): Story35RaftSide {
  if (x < alignmentX - POSITION_EPSILON_DEV) return 'left';
  if (x > alignmentX + POSITION_EPSILON_DEV) return 'right';
  return 'center';
}

function isCentralJoinOpen(
  offsets: Readonly<Record<Story35RaftId, Story35RaftOffset>>,
  config: NormalizedConfig
): boolean {
  const northRaftId = config.waypoints.northRaftId;
  const southRaftId = northRaftId === 'fryer' ? 'prep' : 'fryer';
  const northFloor = STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV[northRaftId];
  const southFloor = STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV[southRaftId];
  const zGap =
    offsets[southRaftId].z +
    southFloor.z -
    southFloor.depth / 2 -
    (offsets[northRaftId].z + northFloor.z + northFloor.depth / 2);
  return (
    Math.abs(
      offsets[northRaftId].x +
        northFloor.x -
        (offsets[southRaftId].x + southFloor.x)
    ) <= POSITION_EPSILON_DEV &&
    Math.abs(zGap) <= POSITION_EPSILON_DEV
  );
}

function snapshotAtCycleTime(
  cycleTimeSeconds: number,
  cycleIndex: number,
  config: NormalizedConfig
): Story35RaftMotionSnapshot {
  const exchangeDirection =
    cycleTimeSeconds < config.exchangeDurationSeconds
      ? 'left_to_right'
      : 'right_to_left';
  const exchangeTime =
    exchangeDirection === 'left_to_right'
      ? cycleTimeSeconds
      : cycleTimeSeconds - config.exchangeDurationSeconds;
  const activePhase = phaseAt(exchangeTime, config.durations);
  const offsets = offsetsAtPhase(
    activePhase.phase,
    activePhase.progress,
    exchangeDirection,
    config
  );
  return {
    offsets,
    phase: activePhase.phase,
    phaseProgress: activePhase.progress,
    cycleTimeSeconds,
    cycleIndex,
    cycleDurationSeconds: config.cycleDurationSeconds,
    exchangeDirection,
    fryerSide: fryerSideAt(
      offsets.fryer.x + STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV.fryer.x,
      config.waypoints.alignmentX
    ),
    centralJoinOpen: isCentralJoinOpen(offsets, config)
  };
}

/** Pure arbitrary-time evaluation; time is simulation seconds from the initial left-side pose. */
export function getStory35RaftSnapshot(
  timeSeconds: number,
  config: Story35RaftMotionConfig = STORY35_RAFT_MOTION_DEV_CONFIG
): Story35RaftMotionSnapshot {
  if (!Number.isFinite(timeSeconds) || timeSeconds < 0) {
    throw new RangeError('timeSeconds must be finite and >= 0');
  }
  const normalized = normalizeConfig(config);
  const cycleIndex = Math.floor(timeSeconds / normalized.cycleDurationSeconds);
  const cycleTimeSeconds = timeSeconds % normalized.cycleDurationSeconds;
  if (!Number.isFinite(cycleIndex) || !Number.isFinite(cycleTimeSeconds)) {
    throw new RangeError('timeSeconds is outside the representable motion cycle range');
  }
  return snapshotAtCycleTime(cycleTimeSeconds, cycleIndex, normalized);
}

/** Simulation-time state. Nonpositive dt pauses; reset returns to the authored starting side. */
export class Story35RaftMotion {
  private readonly config: NormalizedConfig;
  private cycleIndex = 0;
  private cycleTimeSeconds = 0;

  constructor(config: Story35RaftMotionConfig = STORY35_RAFT_MOTION_DEV_CONFIG) {
    this.config = normalizeConfig(config);
  }

  public update(dt: number): Story35RaftMotionSnapshot {
    if (!Number.isFinite(dt)) throw new RangeError('dt must be finite');
    if (dt <= 0) return this.getSnapshot();

    const wholeCycles = Math.floor(dt / this.config.cycleDurationSeconds);
    const remainder = dt % this.config.cycleDurationSeconds;
    const combinedCycleTime = this.cycleTimeSeconds + remainder;
    const carry = combinedCycleTime >= this.config.cycleDurationSeconds ? 1 : 0;
    const cycleIndex = this.cycleIndex + wholeCycles + carry;
    if (!Number.isFinite(cycleIndex)) {
      throw new RangeError('dt exceeds the representable motion cycle range');
    }
    this.cycleIndex = cycleIndex;
    this.cycleTimeSeconds = carry
      ? combinedCycleTime - this.config.cycleDurationSeconds
      : combinedCycleTime;
    return this.getSnapshot();
  }

  public getSnapshot(): Story35RaftMotionSnapshot {
    return snapshotAtCycleTime(this.cycleTimeSeconds, this.cycleIndex, this.config);
  }

  public reset(): void {
    this.cycleIndex = 0;
    this.cycleTimeSeconds = 0;
  }
}

/** Station positions and collision boxes reuse the shared course-local transforms. */
export function getStory35RaftStationPoses(
  snapshot: Story35RaftMotionSnapshot
): Kitchen34StationPlacement[] {
  return story35CourseStationsAt(snapshot.offsets);
}

export function getStory35RaftStationColliders(
  snapshot: Story35RaftMotionSnapshot
): StaticBoxXZ[] {
  return story35CourseCollidersAt(snapshot.offsets);
}
