import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry
} from 'three';

interface TimedSlot {
  alive: boolean;
  age: number;
  lifetime: number;
}

interface WindStreakSlot extends TimedSlot {
  cosAngle: number;
  sinAngle: number;
  startRadius: number;
  radialSpread: number;
  travel: number;
  lift: number;
  streakSpan: number;
}

interface AirMoteSlot extends TimedSlot {
  cosAngle: number;
  sinAngle: number;
  startRadius: number;
  radialSpread: number;
  travel: number;
  lift: number;
  baseRadius: number;
  rollPhase: number;
  rollSpeed: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

// Authored presentation parameters (not original retail game measurements).
const STREAK_POOL_SIZE = 12;
const MOTE_POOL_SIZE = 8;
const STREAK_EMIT_INTERVAL_SEC = 0.032;
const MOTE_EMIT_INTERVAL_SEC = 0.048;
const STREAK_MAX_LIFETIME_SEC = 0.32;
const MOTE_MAX_LIFETIME_SEC = 0.36;
const NOZZLE_START_Z = 0.015;
const STREAK_COLOR_HEX = 0xcbd5e1;
const MOTE_COLOR_HEX = 0xd8e0e6;
const STREAK_OPACITY = 0.36;
const MOTE_OPACITY = 0.22;

function unitHash(seq: number, salt: number): number {
  const x = Math.sin((seq + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function advancePool(pool: readonly TimedSlot[], deltaSeconds: number): boolean {
  let anyAlive = false;
  for (let i = 0; i < pool.length; i++) {
    const slot = pool[i];
    if (!slot.alive) continue;
    slot.age += deltaSeconds;
    if (slot.age >= slot.lifetime) {
      slot.alive = false;
    } else {
      anyAlive = true;
    }
  }
  return anyAlive;
}

function pickPoolSlot<T extends TimedSlot>(pool: readonly T[]): T {
  let oldest = pool[0];
  let oldestProgress = -1;
  for (let i = 0; i < pool.length; i++) {
    const slot = pool[i];
    if (!slot.alive) return slot;
    const progress = slot.lifetime > 0 ? slot.age / slot.lifetime : 1;
    if (progress > oldestProgress) {
      oldestProgress = progress;
      oldest = slot;
    }
  }
  return oldest;
}

function stepEmitter(
  accumulator: number,
  deltaSeconds: number,
  intervalSec: number,
  maxLifetimeSec: number,
  spawn: (initialAge: number) => void
): number {
  let next = accumulator + deltaSeconds;
  const skipThreshold = maxLifetimeSec + intervalSec;
  if (next > skipThreshold) {
    const skipped = Math.floor((next - skipThreshold) / intervalSec);
    next -= skipped * intervalSec;
  }
  while (next >= intervalSec) {
    next -= intervalSec;
    if (next < maxLifetimeSec) {
      spawn(next);
    }
  }
  return next;
}

/**
 * Presentation-only wind gust effect attached below a `bellows_nozzle` anchor.
 * All geometry, materials, and particle slots are pre-allocated once and driven solely by
 * caller-supplied `update(deltaSeconds)` steps.
 */
export class KitchenBellowsFx {
  private readonly group: Group;
  private readonly streakCoordinates: Float32Array;
  private readonly streakPositionAttr: BufferAttribute;
  private readonly streakGeometry: BufferGeometry;
  private readonly streakMaterial: LineBasicMaterial;
  private readonly streakLines: LineSegments;
  private readonly moteGeometry: OctahedronGeometry;
  private readonly moteMaterial: MeshBasicMaterial;
  private readonly moteMesh: InstancedMesh;
  private readonly streaks: WindStreakSlot[];
  private readonly motes: AirMoteSlot[];
  private readonly tempPose = new Object3D();

  private active = false;
  private disposed = false;
  private streakAccumulator = 0;
  private moteAccumulator = 0;
  private spawnSeq = 0;
  private hadAliveParticles = false;

  constructor(anchor: Object3D) {
    this.group = new Group();
    this.group.name = 'KitchenBellowsFx';
    this.group.visible = false;

    this.streakCoordinates = new Float32Array(STREAK_POOL_SIZE * 2 * 3);
    this.streakPositionAttr = new BufferAttribute(this.streakCoordinates, 3).setUsage(
      DynamicDrawUsage
    );
    this.streakGeometry = new BufferGeometry();
    this.streakGeometry.setAttribute('position', this.streakPositionAttr);
    this.streakMaterial = new LineBasicMaterial({
      color: STREAK_COLOR_HEX,
      transparent: true,
      opacity: STREAK_OPACITY,
      depthWrite: false,
      toneMapped: false
    });
    this.streakLines = new LineSegments(this.streakGeometry, this.streakMaterial);
    this.streakLines.name = 'KitchenBellowsWindStreaks';
    this.streakLines.frustumCulled = false;

    this.moteGeometry = new OctahedronGeometry(1, 0);
    this.moteMaterial = new MeshBasicMaterial({
      color: MOTE_COLOR_HEX,
      transparent: true,
      opacity: MOTE_OPACITY,
      depthWrite: false,
      toneMapped: false
    });
    this.moteMesh = new InstancedMesh(this.moteGeometry, this.moteMaterial, MOTE_POOL_SIZE);
    this.moteMesh.name = 'KitchenBellowsAirMotes';
    this.moteMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.moteMesh.frustumCulled = false;

    this.streaks = Array.from({ length: STREAK_POOL_SIZE }, () => ({
      alive: false,
      age: 0,
      lifetime: 0,
      cosAngle: 1,
      sinAngle: 0,
      startRadius: 0,
      radialSpread: 0,
      travel: 0,
      lift: 0,
      streakSpan: 0
    }));
    this.motes = Array.from({ length: MOTE_POOL_SIZE }, () => ({
      alive: false,
      age: 0,
      lifetime: 0,
      cosAngle: 1,
      sinAngle: 0,
      startRadius: 0,
      radialSpread: 0,
      travel: 0,
      lift: 0,
      baseRadius: 0,
      rollPhase: 0,
      rollSpeed: 0
    }));

    this.clearAllBuffers();
    this.group.add(this.streakLines, this.moteMesh);
    anchor.add(this.group);
  }

  /** Enables or disables new wind particle emission without restarting or reallocating on repeat calls. */
  setActive(active: boolean): void {
    if (this.disposed || this.active === active) return;
    this.active = active;
    if (active) {
      // Prime one interval on false -> true so the next update(dt) emits immediately.
      this.streakAccumulator = STREAK_EMIT_INTERVAL_SEC;
      this.moteAccumulator = MOTE_EMIT_INTERVAL_SEC;
    } else {
      this.streakAccumulator = 0;
      this.moteAccumulator = 0;
    }
  }

  /** Advances wind particles along nozzle-local +Z using caller-supplied frame delta in seconds. */
  update(deltaSeconds: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;

    let anyAlive = advancePool(this.streaks, deltaSeconds);
    if (advancePool(this.motes, deltaSeconds)) {
      anyAlive = true;
    }

    if (this.active) {
      this.streakAccumulator = stepEmitter(
        this.streakAccumulator,
        deltaSeconds,
        STREAK_EMIT_INTERVAL_SEC,
        STREAK_MAX_LIFETIME_SEC,
        (initialAge) => {
          if (this.spawnStreak(initialAge)) anyAlive = true;
        }
      );
      this.moteAccumulator = stepEmitter(
        this.moteAccumulator,
        deltaSeconds,
        MOTE_EMIT_INTERVAL_SEC,
        MOTE_MAX_LIFETIME_SEC,
        (initialAge) => {
          if (this.spawnMote(initialAge)) anyAlive = true;
        }
      );
    }

    if (anyAlive || this.hadAliveParticles) {
      this.syncBuffers();
    }
    this.hadAliveParticles = anyAlive;
    this.group.visible = anyAlive;
  }

  /** Removes only the FX group and disposes self-owned resources; external anchors stay intact. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.active = false;
    this.streakAccumulator = 0;
    this.moteAccumulator = 0;
    this.hadAliveParticles = false;

    for (let i = 0; i < STREAK_POOL_SIZE; i++) {
      this.streaks[i].alive = false;
    }
    for (let i = 0; i < MOTE_POOL_SIZE; i++) {
      this.motes[i].alive = false;
    }

    this.group.removeFromParent();
    this.moteMesh.dispose();
    this.streakGeometry.dispose();
    this.streakMaterial.dispose();
    this.moteGeometry.dispose();
    this.moteMaterial.dispose();
  }

  private spawnStreak(initialAge: number): boolean {
    const seq = this.spawnSeq++;
    const h0 = unitHash(seq, 1);
    const h1 = unitHash(seq, 2);
    const h2 = unitHash(seq, 3);
    const lifetime = 0.24 + 0.08 * h0;
    if (initialAge >= lifetime) return false;

    const slot = pickPoolSlot(this.streaks);
    const angle = seq * GOLDEN_ANGLE + h1 * 0.45;
    slot.alive = true;
    slot.age = initialAge;
    slot.lifetime = lifetime;
    slot.cosAngle = Math.cos(angle);
    slot.sinAngle = Math.sin(angle);
    slot.startRadius = 0.008 + 0.012 * h1;
    slot.radialSpread = 0.055 + 0.045 * h2;
    slot.travel = 0.46 + 0.16 * h0;
    slot.lift = 0.015 + 0.025 * h2;
    slot.streakSpan = 0.16 + 0.06 * h1;
    return true;
  }

  private spawnMote(initialAge: number): boolean {
    const seq = this.spawnSeq++;
    const h0 = unitHash(seq, 4);
    const h1 = unitHash(seq, 5);
    const h2 = unitHash(seq, 6);
    const lifetime = 0.26 + 0.10 * h0;
    if (initialAge >= lifetime) return false;

    const slot = pickPoolSlot(this.motes);
    const angle = seq * GOLDEN_ANGLE + h2 * 0.6;
    slot.alive = true;
    slot.age = initialAge;
    slot.lifetime = lifetime;
    slot.cosAngle = Math.cos(angle);
    slot.sinAngle = Math.sin(angle);
    slot.startRadius = 0.006 + 0.008 * h1;
    slot.radialSpread = 0.045 + 0.050 * h2;
    slot.travel = 0.42 + 0.16 * h0;
    slot.lift = 0.018 + 0.024 * h1;
    slot.baseRadius = 0.006 + 0.004 * h2;
    slot.rollPhase = angle;
    slot.rollSpeed = (h1 - 0.5) * 6.0;
    return true;
  }

  private clearAllBuffers(): void {
    this.streakCoordinates.fill(0);
    this.streakPositionAttr.needsUpdate = true;
    this.tempPose.position.set(0, 0, 0);
    this.tempPose.rotation.set(0, 0, 0);
    this.tempPose.scale.set(0, 0, 0);
    this.tempPose.updateMatrix();
    for (let i = 0; i < MOTE_POOL_SIZE; i++) {
      this.moteMesh.setMatrixAt(i, this.tempPose.matrix);
    }
    this.moteMesh.instanceMatrix.needsUpdate = true;
  }

  private syncBuffers(): void {
    for (let i = 0; i < STREAK_POOL_SIZE; i++) {
      const slot = this.streaks[i];
      const base = i * 6;
      if (!slot.alive || slot.lifetime <= 0) {
        this.streakCoordinates[base] = 0;
        this.streakCoordinates[base + 1] = 0;
        this.streakCoordinates[base + 2] = 0;
        this.streakCoordinates[base + 3] = 0;
        this.streakCoordinates[base + 4] = 0;
        this.streakCoordinates[base + 5] = 0;
        continue;
      }

      const u = Math.min(1, Math.max(0, slot.age / slot.lifetime));
      const tailU = Math.max(0, u - slot.streakSpan * Math.sin(Math.PI * u));

      const tailR = slot.startRadius + slot.radialSpread * tailU;
      const headR = slot.startRadius + slot.radialSpread * u;

      this.streakCoordinates[base] = slot.cosAngle * tailR;
      this.streakCoordinates[base + 1] = slot.sinAngle * tailR + slot.lift * tailU * tailU;
      this.streakCoordinates[base + 2] = NOZZLE_START_Z + slot.travel * tailU;

      this.streakCoordinates[base + 3] = slot.cosAngle * headR;
      this.streakCoordinates[base + 4] = slot.sinAngle * headR + slot.lift * u * u;
      this.streakCoordinates[base + 5] = NOZZLE_START_Z + slot.travel * u;
    }
    this.streakPositionAttr.needsUpdate = true;

    for (let i = 0; i < MOTE_POOL_SIZE; i++) {
      const slot = this.motes[i];
      if (!slot.alive || slot.lifetime <= 0) {
        this.tempPose.position.set(0, 0, 0);
        this.tempPose.rotation.set(0, 0, 0);
        this.tempPose.scale.set(0, 0, 0);
      } else {
        const u = Math.min(1, Math.max(0, slot.age / slot.lifetime));
        const r = slot.baseRadius * Math.sin(Math.PI * u);
        const radial = slot.startRadius + slot.radialSpread * u;
        this.tempPose.position.set(
          slot.cosAngle * radial,
          slot.sinAngle * radial + slot.lift * u * u,
          NOZZLE_START_Z + slot.travel * u
        );
        this.tempPose.rotation.set(0, 0, slot.rollPhase + slot.rollSpeed * slot.age);
        this.tempPose.scale.set(r, r, r * 2.4);
      }
      this.tempPose.updateMatrix();
      this.moteMesh.setMatrixAt(i, this.tempPose.matrix);
    }
    this.moteMesh.instanceMatrix.needsUpdate = true;
  }
}
