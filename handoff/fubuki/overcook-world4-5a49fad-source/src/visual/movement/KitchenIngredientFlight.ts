import type { Vec3Tuple } from '../contracts-bridge';

// Authored development throw physics constants (unmeasured; NOT retail timings or distances).
export const THROW_HORIZONTAL_SPEED_DEV = 5.6;
export const THROW_VERTICAL_SPEED_DEV = 2.1;
export const THROW_GRAVITY_DEV = 13.5;
export const THROW_LAUNCH_HEIGHT_DEV = 0.88;
export const THROW_LAUNCH_FORWARD_OFFSET_DEV = 0.28;
export const THROW_SELF_ESCAPE_RADIUS_DEV = 0.44;
export const THROW_SELF_GRACE_SEC_DEV = 0.16;
export const THROW_CATCH_RADIUS_DEV = 0.44;
export const THROW_CHEF_HIT_MAX_Y_DEV = 1.45;
export const THROW_STATION_HIT_HALF_XZ_DEV = 0.27;
export const THROW_FLOOR_REST_Y_DEV = 0.06;
export const THROW_ABYSS_CLEANUP_Y_DEV = -1.65;
export const FLOOR_PICKUP_REACH_DEV = 1.2;

const MAX_SUBSTEP_DT_DEV = 0.015;
const MAX_STEP_DIST_DEV = 0.08;
const MAX_TOTAL_SUBSTEPS_DEV = 512;
const REBOUND_COOLDOWN_SEC_DEV = 0.14;
const VOID_FALL_MIN_SPEED_DEV = 2.8;

export interface FlightPlatformPose {
  readonly platformId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface FlightChefTarget {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
  readonly handFull: boolean;
}

export interface FlightBoxObstacle {
  readonly id: string;
  readonly stationId: string | null;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly topY: number;
  readonly allowTopLanding: boolean;
}

export type FloorSurfaceSample =
  | {
      readonly walkable: true;
      readonly platform: FlightPlatformPose | null;
    }
  | {
      readonly walkable: false;
      readonly hazardKind: 'water' | 'abyss';
    };

export interface FlightLaunchParams {
  readonly entityId: string;
  readonly ingredientId: string;
  readonly prep: 'ready' | 'prepared';
  readonly revision: number;
  readonly throwerActorId: string;
  readonly originX: number;
  readonly originZ: number;
  readonly yawRad: number;
}

export interface ActiveIngredientFlight {
  readonly entityId: string;
  readonly ingredientId: string;
  readonly prep: 'ready' | 'prepared';
  revision: number;
  readonly throwerActorId: string;
  readonly launchX: number;
  readonly launchZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  elapsedSec: number;
  escapedThrower: boolean;
  fallingThroughVoid: boolean;
  voidHazardKind: 'water' | 'abyss' | null;
  lastDeflectedActorId: string | null;
  deflectActorCooldownSec: number;
  rejectedStationId: string | null;
  rejectedStationCooldownSec: number;
}

export interface FloorWorldIngredient {
  readonly entityId: string;
  readonly ingredientId: string;
  readonly prep: 'ready' | 'prepared';
  readonly revision: number;
  platformId: string | null;
  localX: number;
  localZ: number;
  worldX: number;
  worldY: number;
  worldZ: number;
}

export interface FlightAdvanceContext {
  readonly chefs: readonly FlightChefTarget[];
  readonly obstacles: readonly FlightBoxObstacle[];
  readonly sampleFloor: (x: number, z: number) => FloorSurfaceSample;
  readonly roomClampXZ?: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  } | null;
  readonly tryCatchChef: (
    actorId: string,
    entityId: string,
    revision: number
  ) => { readonly ok: boolean };
  readonly tryLandStation: (
    entityId: string,
    stationId: string,
    revision: number
  ) => { readonly ok: boolean; readonly insertedIntoContainer?: boolean; readonly reason?: string };
}

export type FlightStepEvent =
  | {
      readonly kind: 'caught';
      readonly entityId: string;
      readonly ingredientId: string;
      readonly actorId: string;
    }
  | {
      readonly kind: 'landed_station';
      readonly entityId: string;
      readonly ingredientId: string;
      readonly stationId: string;
      readonly insertedIntoContainer: boolean;
    }
  | {
      readonly kind: 'landed_floor';
      readonly entityId: string;
      readonly ingredientId: string;
      readonly x: number;
      readonly z: number;
    }
  | {
      readonly kind: 'lost';
      readonly entityId: string;
      readonly ingredientId: string;
      readonly hazardKind: 'water' | 'abyss';
    };

function worldToPlatformLocal(
  x: number,
  z: number,
  pose: FlightPlatformPose
): readonly [number, number] {
  const cos = Math.cos(pose.yaw);
  const sin = Math.sin(pose.yaw);
  const dx = x - pose.x;
  const dz = z - pose.z;
  return [dx * cos - dz * sin, dx * sin + dz * cos];
}

function platformLocalToWorld(
  localX: number,
  localZ: number,
  pose: FlightPlatformPose
): readonly [number, number] {
  const cos = Math.cos(pose.yaw);
  const sin = Math.sin(pose.yaw);
  return [
    pose.x + localX * cos + localZ * sin,
    pose.z - localX * sin + localZ * cos,
  ];
}

function segmentCircleHitT2D(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  cx: number,
  cz: number,
  radius: number
): number | null {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const fx = x0 - cx;
  const fz = z0 - cz;
  const c = fx * fx + fz * fz - radius * radius;
  if (c <= 0) {
    return 0;
  }
  const a = dx * dx + dz * dz;
  if (a <= 1e-12) {
    return null;
  }
  const b = 2 * (fx * dx + fz * dz);
  const disc = b * b - 4 * a * c;
  if (disc < 0) {
    return null;
  }
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

interface SlabHit {
  readonly t: number;
  readonly axis: 'x' | 'y' | 'z';
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
}

function segmentBoxHit3D(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  box: FlightBoxObstacle,
  padXZ = 0.04,
  padTopY = 0.06
): SlabHit | null {
  const minX = box.minX - padXZ;
  const maxX = box.maxX + padXZ;
  const minY = -0.05;
  const maxY = box.topY + padTopY;
  const minZ = box.minZ - padXZ;
  const maxZ = box.maxZ + padXZ;

  let tMin = 0;
  let tMax = 1;
  let hitAxis: 'x' | 'y' | 'z' = 'y';
  let nx = 0;
  let ny = 1;
  let nz = 0;

  const slabs: ReadonlyArray<{
    readonly axis: 'x' | 'y' | 'z';
    readonly p0: number;
    readonly p1: number;
    readonly bMin: number;
    readonly bMax: number;
  }> = [
    { axis: 'x', p0: x0, p1: x1, bMin: minX, bMax: maxX },
    { axis: 'y', p0: y0, p1: y1, bMin: minY, bMax: maxY },
    { axis: 'z', p0: z0, p1: z1, bMin: minZ, bMax: maxZ },
  ];

  for (const s of slabs) {
    const d = s.p1 - s.p0;
    if (Math.abs(d) < 1e-9) {
      if (s.p0 < s.bMin || s.p0 > s.bMax) {
        return null;
      }
      continue;
    }
    const inv = 1 / d;
    let t1 = (s.bMin - s.p0) * inv;
    let t2 = (s.bMax - s.p0) * inv;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      hitAxis = s.axis;
      nx = s.axis === 'x' ? sign : 0;
      ny = s.axis === 'y' ? sign : 0;
      nz = s.axis === 'z' ? sign : 0;
    }
    if (t2 < tMax) {
      tMax = t2;
    }
    if (tMin > tMax) {
      return null;
    }
  }

  return tMin >= 0 && tMin <= 1 ? { t: tMin, axis: hitAxis, nx, ny, nz } : null;
}

/**
 * Manages active thrown ingredient flights and persistent floor-dropped ingredients in WORLD space.
 * Pure kinematics + swept collision queries; entity ownership mutations happen only via caller
 * callbacks into `KitchenSimulation`.
 */
export class KitchenIngredientFlightManager {
  private readonly flights = new Map<string, ActiveIngredientFlight>();
  private readonly floorItems = new Map<string, FloorWorldIngredient>();

  clear(): void {
    this.flights.clear();
    this.floorItems.clear();
  }

  hasFlight(entityId: string): boolean {
    return this.flights.has(entityId);
  }

  hasFloorItem(entityId: string): boolean {
    return this.floorItems.has(entityId);
  }

  getActiveFlightCount(): number {
    return this.flights.size;
  }

  getFloorItems(): readonly FloorWorldIngredient[] {
    return [...this.floorItems.values()];
  }

  getWorldPositions(): Readonly<Record<string, Vec3Tuple>> {
    const out: Record<string, Vec3Tuple> = {};
    for (const f of this.flights.values()) {
      out[f.entityId] = [f.x, f.y, f.z];
    }
    for (const item of this.floorItems.values()) {
      out[item.entityId] = [item.worldX, item.worldY, item.worldZ];
    }
    return out;
  }

  launch(params: FlightLaunchParams): ActiveIngredientFlight | null {
    if (
      !Number.isFinite(params.originX) ||
      !Number.isFinite(params.originZ) ||
      !Number.isFinite(params.yawRad)
    ) {
      return null;
    }
    if (this.flights.has(params.entityId) || this.floorItems.has(params.entityId)) {
      return null;
    }

    const fwdX = Math.sin(params.yawRad);
    const fwdZ = Math.cos(params.yawRad);
    const x = params.originX + fwdX * THROW_LAUNCH_FORWARD_OFFSET_DEV;
    const z = params.originZ + fwdZ * THROW_LAUNCH_FORWARD_OFFSET_DEV;

    const flight: ActiveIngredientFlight = {
      entityId: params.entityId,
      ingredientId: params.ingredientId,
      prep: params.prep,
      revision: params.revision,
      throwerActorId: params.throwerActorId,
      launchX: params.originX,
      launchZ: params.originZ,
      x,
      y: THROW_LAUNCH_HEIGHT_DEV,
      z,
      vx: fwdX * THROW_HORIZONTAL_SPEED_DEV,
      vy: THROW_VERTICAL_SPEED_DEV,
      vz: fwdZ * THROW_HORIZONTAL_SPEED_DEV,
      elapsedSec: 0,
      escapedThrower: false,
      fallingThroughVoid: false,
      voidHazardKind: null,
      lastDeflectedActorId: null,
      deflectActorCooldownSec: 0,
      rejectedStationId: null,
      rejectedStationCooldownSec: 0,
    };
    this.flights.set(flight.entityId, flight);
    return flight;
  }

  findNearestFloorItem(
    chefX: number,
    chefZ: number,
    yawRad: number,
    maxReach = FLOOR_PICKUP_REACH_DEV
  ): { readonly item: FloorWorldIngredient; readonly distance: number; readonly score: number } | null {
    if (this.floorItems.size === 0) {
      return null;
    }
    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    let best: { item: FloorWorldIngredient; distance: number; score: number } | null = null;

    for (const item of this.floorItems.values()) {
      const dx = item.worldX - chefX;
      const dz = item.worldZ - chefZ;
      const dist = Math.hypot(dx, dz);
      if (dist > maxReach) {
        continue;
      }
      const dot = dist > 1e-4 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      const score = dist + (1 - dot) * 0.14;
      if (!best || score < best.score) {
        best = { item, distance: dist, score };
      }
    }
    return best;
  }

  removeFloorItem(entityId: string): boolean {
    return this.floorItems.delete(entityId);
  }

  updateFloorPlatforms(
    resolvePlatformPose: (platformId: string) => FlightPlatformPose | null,
    mainDeckObstacles?: readonly FlightBoxObstacle[]
  ): void {
    for (const item of this.floorItems.values()) {
      if (item.platformId) {
        const pose = resolvePlatformPose(item.platformId);
        if (pose) {
          const [wx, wz] = platformLocalToWorld(item.localX, item.localZ, pose);
          item.worldX = wx;
          item.worldZ = wz;
        }
      } else if (mainDeckObstacles && mainDeckObstacles.length > 0) {
        for (const box of mainDeckObstacles) {
          if (box.id !== 'k15_prep_bench') continue;
          if (
            item.worldX >= box.minX - 0.12 &&
            item.worldX <= box.maxX + 0.12 &&
            item.worldZ >= box.minZ - 0.14 &&
            item.worldZ <= box.maxZ + 0.14
          ) {
            const distNorth = Math.abs(item.worldZ - (box.minZ - 0.16));
            const distSouth = Math.abs(box.maxZ + 0.16 - item.worldZ);
            item.worldZ = distNorth <= distSouth ? box.minZ - 0.16 : box.maxZ + 0.16;
            item.localZ = item.worldZ;
          }
        }
      }
    }
  }

  advance(dtSec: number, ctx: FlightAdvanceContext): readonly FlightStepEvent[] {
    if (!Number.isFinite(dtSec) || dtSec <= 0 || this.flights.size === 0) {
      return [];
    }

    const totalDt = Math.min(dtSec, 10);
    const events: FlightStepEvent[] = [];

    for (const flight of [...this.flights.values()]) {
      if (
        !Number.isFinite(flight.x) ||
        !Number.isFinite(flight.y) ||
        !Number.isFinite(flight.z) ||
        !Number.isFinite(flight.vx) ||
        !Number.isFinite(flight.vy) ||
        !Number.isFinite(flight.vz)
      ) {
        this.flights.delete(flight.entityId);
        events.push({
          kind: 'lost',
          entityId: flight.entityId,
          ingredientId: flight.ingredientId,
          hazardKind: 'abyss',
        });
        continue;
      }

      const speed = Math.hypot(flight.vx, flight.vy, flight.vz) + THROW_GRAVITY_DEV * 0.1;
      const stepsByDist = Math.ceil((speed * totalDt) / MAX_STEP_DIST_DEV);
      const stepsByDt = Math.ceil(totalDt / MAX_SUBSTEP_DT_DEV);
      const steps = Math.max(1, Math.min(MAX_TOTAL_SUBSTEPS_DEV, Math.max(stepsByDist, stepsByDt)));
      const subDt = totalDt / steps;

      for (let stepIdx = 0; stepIdx < steps; stepIdx += 1) {
        if (!this.flights.has(flight.entityId)) {
          break;
        }
        const resolved = this.stepSingleSubstep(flight, subDt, ctx, events);
        if (resolved) {
          break;
        }
      }
    }

    return events;
  }

  private stepSingleSubstep(
    flight: ActiveIngredientFlight,
    dt: number,
    ctx: FlightAdvanceContext,
    events: FlightStepEvent[]
  ): boolean {
    flight.elapsedSec += dt;
    if (flight.deflectActorCooldownSec > 0) {
      flight.deflectActorCooldownSec = Math.max(0, flight.deflectActorCooldownSec - dt);
      if (flight.deflectActorCooldownSec === 0) {
        flight.lastDeflectedActorId = null;
      }
    }
    if (flight.rejectedStationCooldownSec > 0) {
      flight.rejectedStationCooldownSec = Math.max(0, flight.rejectedStationCooldownSec - dt);
      if (flight.rejectedStationCooldownSec === 0) {
        flight.rejectedStationId = null;
      }
    }

    const x0 = flight.x;
    const y0 = flight.y;
    const z0 = flight.z;

    flight.vy -= THROW_GRAVITY_DEV * dt;
    const x1 = x0 + flight.vx * dt;
    const y1 = y0 + flight.vy * dt;
    const z1 = z0 + flight.vz * dt;

    // 1. If already falling below floor over hazard water/abyss, finish drop animation cleanly.
    if (flight.fallingThroughVoid) {
      flight.x = x1;
      flight.y = y1;
      flight.z = z1;
      if (flight.y <= THROW_ABYSS_CLEANUP_Y_DEV) {
        this.flights.delete(flight.entityId);
        events.push({
          kind: 'lost',
          entityId: flight.entityId,
          ingredientId: flight.ingredientId,
          hazardKind: flight.voidHazardKind ?? 'abyss',
        });
        return true;
      }
      return false;
    }

    // Track thrower escape boundary once projectile clears thrower personal bubble.
    if (!flight.escapedThrower) {
      const thrower = ctx.chefs.find((c) => c.actorId === flight.throwerActorId);
      const distFromThrower = thrower ? Math.hypot(x1 - thrower.x, z1 - thrower.z) : Infinity;
      const distFromLaunch = Math.hypot(x1 - flight.launchX, z1 - flight.launchZ);
      if (
        flight.elapsedSec >= THROW_SELF_GRACE_SEC_DEV &&
        distFromThrower > THROW_SELF_ESCAPE_RADIUS_DEV + 0.08 &&
        distFromLaunch > THROW_SELF_ESCAPE_RADIUS_DEV + 0.08
      ) {
        flight.escapedThrower = true;
      }
    }

    // 2. Gather earliest swept hit across chefs, stations/obstacles, and ground plane (smallest t wins).
    type CandidateHit =
      | { readonly kind: 'chef'; readonly t: number; readonly chef: FlightChefTarget }
      | { readonly kind: 'box'; readonly t: number; readonly box: FlightBoxObstacle; readonly slab: SlabHit }
      | { readonly kind: 'floor'; readonly t: number };

    let earliest: CandidateHit | null = null;
    const consider = (cand: CandidateHit): void => {
      if (!earliest || cand.t < earliest.t) {
        earliest = cand;
      }
    };

    for (const chef of ctx.chefs) {
      if (chef.actorId === flight.throwerActorId && !flight.escapedThrower) {
        continue;
      }
      if (chef.actorId === flight.lastDeflectedActorId && flight.deflectActorCooldownSec > 0) {
        continue;
      }
      const hitT = segmentCircleHitT2D(x0, z0, x1, z1, chef.x, chef.z, THROW_CATCH_RADIUS_DEV);
      if (hitT === null) {
        continue;
      }
      const yAtHit = y0 + (y1 - y0) * hitT;
      if (yAtHit >= 0.05 && yAtHit <= THROW_CHEF_HIT_MAX_Y_DEV) {
        consider({ kind: 'chef', t: hitT, chef });
      }
    }

    for (const box of ctx.obstacles) {
      if (
        box.stationId &&
        box.stationId === flight.rejectedStationId &&
        flight.rejectedStationCooldownSec > 0
      ) {
        continue;
      }
      const slab = segmentBoxHit3D(x0, y0, z0, x1, y1, z1, box);
      if (!slab) {
        continue;
      }
      consider({ kind: 'box', t: slab.t, box, slab });
    }

    if (y0 > 0 && y1 <= 0) {
      const tFloor = y0 / (y0 - y1);
      consider({ kind: 'floor', t: Math.max(0, Math.min(1, tFloor)) });
    }

    if (earliest) {
      return this.resolveEarliestHit(flight, earliest, x0, y0, z0, x1, y1, z1, ctx, events);
    }

    // Check indoor room wall bounce when fixed kitchen bounds apply.
    if (ctx.roomClampXZ) {
      const b = ctx.roomClampXZ;
      if (x1 < b.minX || x1 > b.maxX) {
        flight.x = Math.max(b.minX, Math.min(b.maxX, x1));
        flight.vx = -flight.vx * 0.45;
      } else {
        flight.x = x1;
      }
      if (z1 < b.minZ || z1 > b.maxZ) {
        flight.z = Math.max(b.minZ, Math.min(b.maxZ, z1));
        flight.vz = -flight.vz * 0.45;
      } else {
        flight.z = z1;
      }
      flight.y = y1;
      return false;
    }

    flight.x = x1;
    flight.y = y1;
    flight.z = z1;
    return false;
  }

  private resolveEarliestHit(
    flight: ActiveIngredientFlight,
    hit:
      | { readonly kind: 'chef'; readonly t: number; readonly chef: FlightChefTarget }
      | { readonly kind: 'box'; readonly t: number; readonly box: FlightBoxObstacle; readonly slab: SlabHit }
      | { readonly kind: 'floor'; readonly t: number },
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    ctx: FlightAdvanceContext,
    events: FlightStepEvent[]
  ): boolean {
    const hx = x0 + (x1 - x0) * hit.t;
    const hy = y0 + (y1 - y0) * hit.t;
    const hz = z0 + (z1 - z0) * hit.t;

    if (hit.kind === 'chef') {
      if (!hit.chef.handFull) {
        const res = ctx.tryCatchChef(hit.chef.actorId, flight.entityId, flight.revision);
        if (res.ok) {
          this.flights.delete(flight.entityId);
          events.push({
            kind: 'caught',
            entityId: flight.entityId,
            ingredientId: flight.ingredientId,
            actorId: hit.chef.actorId,
          });
          return true;
        }
      }

      // Full-handed chef: reflect cleanly and continue flying without deleting the ingredient.
      const nxRaw = hx - hit.chef.x;
      const nzRaw = hz - hit.chef.z;
      const nLen = Math.hypot(nxRaw, nzRaw);
      const nx = nLen > 1e-4 ? nxRaw / nLen : -Math.sign(flight.vx || 1);
      const nz = nLen > 1e-4 ? nzRaw / nLen : 0;
      const horizSpeed = Math.max(1.4, Math.hypot(flight.vx, flight.vz) * 0.5);
      flight.vx = nx * horizSpeed;
      flight.vz = nz * horizSpeed;
      flight.vy = Math.max(flight.vy * 0.35, 1.15);
      flight.x = hit.chef.x + nx * (THROW_CATCH_RADIUS_DEV + 0.05);
      flight.y = Math.max(0.25, hy);
      flight.z = hit.chef.z + nz * (THROW_CATCH_RADIUS_DEV + 0.05);
      flight.lastDeflectedActorId = hit.chef.actorId;
      flight.deflectActorCooldownSec = REBOUND_COOLDOWN_SEC_DEV;
      return false;
    }

    if (hit.kind === 'box') {
      const box = hit.box;
      const slab = hit.slab;
      const isTopDescend =
        box.allowTopLanding &&
        box.stationId !== null &&
        flight.vy <= 0 &&
        (slab.axis === 'y' || hy >= box.topY - 0.14);

      if (isTopDescend && box.stationId) {
        const res = ctx.tryLandStation(flight.entityId, box.stationId, flight.revision);
        if (res.ok) {
          this.flights.delete(flight.entityId);
          events.push({
            kind: 'landed_station',
            entityId: flight.entityId,
            ingredientId: flight.ingredientId,
            stationId: box.stationId,
            insertedIntoContainer: res.insertedIntoContainer === true,
          });
          return true;
        }

        // Rejected by station/container (occupied, wrong prep, full, incompatible):
        // deflect cleanly toward nearest floor outside that box so player can recover it.
        const revVx = -(flight.vx || 0);
        const revVz = -(flight.vz || 0);
        const toLaunchX = flight.launchX - hx;
        const toLaunchZ = flight.launchZ - hz;
        const outDirX = Math.hypot(revVx, revVz) > 1e-4 ? revVx : toLaunchX;
        const outDirZ = Math.hypot(revVx, revVz) > 1e-4 ? revVz : toLaunchZ;
        const outLen = Math.hypot(outDirX, outDirZ);
        const nx = outLen > 1e-4 ? outDirX / outLen : 0;
        const nz = outLen > 1e-4 ? outDirZ / outLen : 1;
        flight.vx = nx * 1.5;
        flight.vz = nz * 1.5;
        flight.vy = 1.1;
        flight.x = hx + nx * 0.22;
        flight.y = Math.max(box.topY + 0.08, hy);
        flight.z = hz + nz * 0.22;
        flight.rejectedStationId = box.stationId;
        flight.rejectedStationCooldownSec = REBOUND_COOLDOWN_SEC_DEV;
        return false;
      }

      // Side impact against solid station/wall/collider: reflect horizontally off hit normal.
      if (slab.axis === 'x') {
        flight.vx = -flight.vx * 0.45;
        flight.x = (slab.nx >= 0 ? box.maxX + 0.06 : box.minX - 0.06);
        flight.y = hy;
        flight.z = hz;
      } else if (slab.axis === 'z') {
        flight.vz = -flight.vz * 0.45;
        flight.x = hx;
        flight.y = hy;
        flight.z = (slab.nz >= 0 ? box.maxZ + 0.06 : box.minZ - 0.06);
      } else {
        const outX = hx - (box.minX + box.maxX) * 0.5;
        const outZ = hz - (box.minZ + box.maxZ) * 0.5;
        const len = Math.hypot(outX, outZ) || 1;
        flight.vx = (outX / len) * 1.4;
        flight.vz = (outZ / len) * 1.4;
        flight.vy = Math.max(0.8, flight.vy * 0.2);
        flight.x = hx + (outX / len) * 0.14;
        flight.y = Math.max(box.topY + 0.08, hy);
        flight.z = hz + (outZ / len) * 0.14;
      }
      if (box.stationId) {
        flight.rejectedStationId = box.stationId;
        flight.rejectedStationCooldownSec = REBOUND_COOLDOWN_SEC_DEV;
      }
      return false;
    }

    // Ground plane crossing y = 0: decide floor rest vs water/abyss void fall.
    const floorSample = ctx.sampleFloor(hx, hz);
    if (!floorSample.walkable) {
      flight.x = hx;
      flight.y = Math.min(-0.02, hy);
      flight.z = hz;
      flight.vx *= 0.35;
      flight.vz *= 0.35;
      flight.vy = Math.min(flight.vy, -VOID_FALL_MIN_SPEED_DEV);
      flight.fallingThroughVoid = true;
      flight.voidHazardKind = floorSample.hazardKind;
      return false;
    }

    // Nudge slightly out if final floor contact landed right over an obstacle box base.
    let landX = hx;
    let landZ = hz;
    for (const box of ctx.obstacles) {
      if (
        landX >= box.minX - 0.12 &&
        landX <= box.maxX + 0.12 &&
        landZ >= box.minZ - 0.12 &&
        landZ <= box.maxZ + 0.12
      ) {
        const pushLeft = Math.abs(landX - (box.minX - 0.16));
        const pushRight = Math.abs(box.maxX + 0.16 - landX);
        const pushNorth = Math.abs(landZ - (box.minZ - 0.16));
        const pushSouth = Math.abs(box.maxZ + 0.16 - landZ);
        const bestPush = Math.min(pushLeft, pushRight, pushNorth, pushSouth);
        if (bestPush === pushLeft) landX = box.minX - 0.16;
        else if (bestPush === pushRight) landX = box.maxX + 0.16;
        else if (bestPush === pushNorth) landZ = box.minZ - 0.16;
        else landZ = box.maxZ + 0.16;
      }
    }

    const postNudgeSample = ctx.sampleFloor(landX, landZ);
    const finalX = postNudgeSample.walkable ? landX : hx;
    const finalZ = postNudgeSample.walkable ? landZ : hz;
    const binding = postNudgeSample.walkable ? postNudgeSample.platform : floorSample.platform;
    const [localX, localZ] = binding
      ? worldToPlatformLocal(finalX, finalZ, binding)
      : [finalX, finalZ];

    this.flights.delete(flight.entityId);
    this.floorItems.set(flight.entityId, {
      entityId: flight.entityId,
      ingredientId: flight.ingredientId,
      prep: flight.prep,
      revision: flight.revision,
      platformId: binding ? binding.platformId : null,
      localX,
      localZ,
      worldX: finalX,
      worldY: THROW_FLOOR_REST_Y_DEV,
      worldZ: finalZ,
    });
    events.push({
      kind: 'landed_floor',
      entityId: flight.entityId,
      ingredientId: flight.ingredientId,
      x: finalX,
      z: finalZ,
    });
    return true;
  }
}
