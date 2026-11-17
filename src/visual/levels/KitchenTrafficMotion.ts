/** Configured road traffic for fixed kitchens. Timing/geometry are supplied by each course. */
export interface KitchenTrafficPoint {
  readonly x: number;
  readonly z: number;
}

export interface KitchenTrafficLane {
  readonly id: string;
  readonly start: KitchenTrafficPoint;
  readonly end: KitchenTrafficPoint;
  readonly floorY: number;
  readonly travelSeconds: number;
  readonly spawnEverySeconds: number;
  /** Advances this lane's schedule at round start; it does not advance the global clock. */
  readonly initialPhaseSeconds?: number;
  readonly vehicleLength: number;
  readonly vehicleWidth: number;
  readonly modelKey: string;
}

export interface KitchenTrafficVehiclePose extends KitchenTrafficPoint {
  readonly id: string;
  readonly laneId: string;
  readonly cycleIndex: number;
  readonly y: number;
  readonly yaw: number;
  readonly progress: number;
  readonly modelKey: string;
  readonly halfLength: number;
  readonly halfWidth: number;
}

export interface KitchenTrafficHit {
  readonly vehicleId: string;
  readonly laneId: string;
  readonly cycleIndex: number;
  readonly timeSeconds: number;
  readonly vehiclePosition: KitchenTrafficPoint;
  readonly direction: KitchenTrafficPoint;
}

interface LaneRuntime {
  readonly lane: KitchenTrafficLane;
  readonly dx: number;
  readonly dz: number;
  readonly distance: number;
  readonly phase: number;
}

function finite(value: number): boolean { return Number.isFinite(value); }
function validPoint(point: KitchenTrafficPoint): boolean { return finite(point.x) && finite(point.z); }

function prepareLane(input: KitchenTrafficLane): LaneRuntime {
  const phase = input.initialPhaseSeconds ?? 0;
  if (!input.id || !input.modelKey || !validPoint(input.start) || !validPoint(input.end) ||
      ![input.floorY, input.travelSeconds, input.spawnEverySeconds,
        input.vehicleLength, input.vehicleWidth, phase].every(finite) ||
      input.travelSeconds <= 0 || input.spawnEverySeconds <= 0 ||
      input.vehicleLength <= 0 || input.vehicleWidth <= 0 || phase < 0) {
    throw new RangeError('Traffic lane requires finite geometry and positive timing/dimensions');
  }
  const distance = Math.hypot(input.end.x - input.start.x, input.end.z - input.start.z);
  if (!(distance > 0) || !finite(distance)) throw new RangeError('Traffic lane needs distinct endpoints');
  if (input.travelSeconds / input.spawnEverySeconds > 256 ||
      !Number.isSafeInteger(Math.floor(phase / input.spawnEverySeconds))) {
    throw new RangeError('Traffic schedule exceeds the supported passage range');
  }
  const lane = Object.freeze({ ...input, start: Object.freeze({ ...input.start }), end: Object.freeze({ ...input.end }) });
  return { lane, distance, dx: (lane.end.x - lane.start.x) / distance,
    dz: (lane.end.z - lane.start.z) / distance, phase };
}

function vehicleId(lane: KitchenTrafficLane, cycle: number): string { return `${lane.id}:${cycle}`; }

/** Segment versus an expanded rectangle in vehicle-local coordinates. */
function enteringFraction(
  x0: number, z0: number, x1: number, z1: number, halfX: number, halfZ: number
): number | null {
  let enter = 0;
  let leave = 1;
  for (const [start, end, extent] of [[x0, x1, halfX], [z0, z1, halfZ]]) {
    const delta = end - start;
    if (Math.abs(delta) < 1e-10) {
      if (start < -extent || start > extent) return null;
      continue;
    }
    const a = (-extent - start) / delta;
    const b = (extent - start) / delta;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
    if (enter > leave) return null;
  }
  return enter;
}

/**
 * One externally advanced simulation clock, with stable identities per vehicle passage.
 * Cars enter/leave at their configured endpoints; a wrap never sweeps across the kitchen.
 * This module does not choose impact penalties, respawns, sounds or an original-game period.
 */
export class KitchenTrafficMotion {
  private readonly lanes: readonly LaneRuntime[];
  private seconds = 0;

  public constructor(lanes: readonly KitchenTrafficLane[]) {
    this.lanes = lanes.map(prepareLane);
    if (new Set(this.lanes.map(({ lane }) => lane.id)).size !== lanes.length) {
      throw new RangeError('Traffic lane IDs must be unique');
    }
  }

  public get elapsedSeconds(): number { return this.seconds; }

  public update(dt: number): readonly KitchenTrafficVehiclePose[] {
    if (finite(dt) && dt > 0 && finite(this.seconds + dt)) this.seconds += dt;
    return this.getSnapshot();
  }

  public reset(): void { this.seconds = 0; }

  public getSnapshot(atSeconds = this.seconds): readonly KitchenTrafficVehiclePose[] {
    if (!finite(atSeconds) || atSeconds < 0) return [];
    const poses: KitchenTrafficVehiclePose[] = [];
    for (const rt of this.lanes) {
      const { lane, phase } = rt;
      const scheduleTime = atSeconds + phase;
      if (!finite(scheduleTime)) continue;
      const first = Math.max(0, Math.floor((scheduleTime - lane.travelSeconds) / lane.spawnEverySeconds) + 1);
      const last = Math.floor(scheduleTime / lane.spawnEverySeconds);
      if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last)) continue;
      for (let cycle = first; cycle <= last; cycle += 1) {
        const progress = (scheduleTime - cycle * lane.spawnEverySeconds) / lane.travelSeconds;
        if (progress < 0 || progress >= 1) continue;
        poses.push({ id: vehicleId(lane, cycle), laneId: lane.id, cycleIndex: cycle,
          x: lane.start.x + rt.dx * rt.distance * progress,
          z: lane.start.z + rt.dz * rt.distance * progress,
          y: lane.floorY, yaw: Math.atan2(rt.dx, rt.dz), progress, modelKey: lane.modelKey,
          halfLength: lane.vehicleLength / 2, halfWidth: lane.vehicleWidth / 2 });
      }
    }
    return poses;
  }

  /**
   * Continuous contact candidates for one actor segment over [fromSeconds,toSeconds].
   * Actor interpolation and vehicle movement share the same interval. Endpoint clipping
   * handles cars that spawn or despawn during the interval, without teleport collisions.
   * Caller owns invulnerability/one-hit consumption; results include stable vehicle IDs.
   */
  public sweepActor(
    previous: KitchenTrafficPoint, current: KitchenTrafficPoint, radius: number,
    floorY: number, fromSeconds: number, toSeconds: number, heightTolerance = 0.25
  ): readonly KitchenTrafficHit[] {
    if (!validPoint(previous) || !validPoint(current) ||
        ![radius, floorY, fromSeconds, toSeconds, heightTolerance].every(finite) ||
        radius < 0 || heightTolerance < 0 || fromSeconds < 0 || toSeconds <= fromSeconds) return [];
    const hits: KitchenTrafficHit[] = [];
    const duration = toSeconds - fromSeconds;
    for (const rt of this.lanes) {
      const { lane, phase } = rt;
      if (Math.abs(floorY - lane.floorY) > heightTolerance) continue;
      const first = Math.max(0, Math.floor((fromSeconds + phase - lane.travelSeconds) / lane.spawnEverySeconds) + 1);
      const last = Math.floor((toSeconds + phase) / lane.spawnEverySeconds);
      if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last)) continue;
      if (last - first > 4096) {
        throw new RangeError('Advance traffic contact queries in bounded simulation steps');
      }
      for (let cycle = first; cycle <= last; cycle += 1) {
        const born = cycle * lane.spawnEverySeconds - phase;
        const start = Math.max(fromSeconds, born);
        const end = Math.min(toSeconds, born + lane.travelSeconds);
        if (end <= start) continue;
        const relativeAt = (time: number): KitchenTrafficPoint => {
          const actorT = (time - fromSeconds) / duration;
          const vehicleT = (time - born) / lane.travelSeconds;
          const rx = previous.x + (current.x - previous.x) * actorT - lane.start.x - rt.dx * rt.distance * vehicleT;
          const rz = previous.z + (current.z - previous.z) * actorT - lane.start.z - rt.dz * rt.distance * vehicleT;
          return { x: rx * rt.dz - rz * rt.dx, z: rx * rt.dx + rz * rt.dz };
        };
        const a = relativeAt(start);
        const b = relativeAt(end);
        // Deliberately conservative authored rectangular footprint with actor-radius expansion.
        const fraction = enteringFraction(a.x, a.z, b.x, b.z,
          lane.vehicleWidth / 2 + radius, lane.vehicleLength / 2 + radius);
        if (fraction === null) continue;
        const timeSeconds = start + (end - start) * fraction;
        const progress = (timeSeconds - born) / lane.travelSeconds;
        hits.push({ vehicleId: vehicleId(lane, cycle), laneId: lane.id, cycleIndex: cycle,
          timeSeconds, direction: { x: rt.dx, z: rt.dz }, vehiclePosition: {
            x: lane.start.x + rt.dx * rt.distance * progress,
            z: lane.start.z + rt.dz * rt.distance * progress } });
      }
    }
    return hits.sort((a, b) => a.timeSeconds - b.timeSeconds || a.vehicleId.localeCompare(b.vehicleId));
  }
}
