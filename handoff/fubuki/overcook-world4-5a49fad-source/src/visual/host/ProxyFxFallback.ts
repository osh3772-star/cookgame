import * as THREE from 'three';
import type {
  FxDeterministicSnapshot,
  FxEmitRequest,
  FxKind,
  IFxSystem,
  QualityTier
} from '../contracts-bridge';

interface ParticleSlot {
  active: boolean;
  kind: FxKind;
  mesh: THREE.Mesh;
  ageSec: number;
  lifetimeSec: number;
  startPos: THREE.Vector3;
  vel: THREE.Vector3;
  startScale: number;
  endScale: number;
  maxOpacity: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * W-owned proxy fallback FX adapter implementing `IFxSystem` inside `src/visual/host/`.
 *
 * BOUNDARY NOTE: Per v0.3.md Section A7.3, `src/visual/fx/` is owned exclusively by Lead M.
 * W leaves `src/visual/fx/` completely untouched and uses this bounded, fixed-pool fallback
 * (128 high / 64 low cap, zero per-emit heap/GPU allocations, deterministic `reconstructForSeek`)
 * until Lead M supplies the final `IFxSystem` implementation.
 */
export class ProxyFxFallback implements IFxSystem {
  public readonly root = new THREE.Group();

  private readonly pool: ParticleSlot[] = [];
  private readonly sharedSphereGeom: THREE.SphereGeometry;
  private readonly sharedRingGeom: THREE.RingGeometry;
  private readonly sharedChipGeom: THREE.BoxGeometry;
  private readonly materials: THREE.MeshBasicMaterial[] = [];

  private enabled = true;
  private maxBudget = 128;
  private rng = mulberry32(20261116);
  private ambientSteamAccumulator = 0;
  private ambientSteamPosition: readonly [number, number, number] | null = [-2.5, 1.08, -3.5];
  private isDisposed = false;

  constructor(maxPoolCapacity = 128) {
    this.root.name = 'W_ProxyFxPoolRoot';
    this.sharedSphereGeom = new THREE.SphereGeometry(0.10, 8, 6);
    this.sharedRingGeom = new THREE.RingGeometry(0.10, 0.22, 16);
    this.sharedRingGeom.rotateX(-Math.PI / 2);
    this.sharedChipGeom = new THREE.BoxGeometry(0.045, 0.03, 0.045);

    for (let i = 0; i < maxPoolCapacity; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      this.materials.push(mat);
      const mesh = new THREE.Mesh(this.sharedSphereGeom, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.pool.push({
        active: false,
        kind: 'pot_steam',
        mesh,
        ageSec: 0,
        lifetimeSec: 1,
        startPos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        startScale: 1,
        endScale: 1,
        maxOpacity: 0.5
      });
    }
  }

  public setAmbientPotSteamPosition(pos: readonly [number, number, number] | null): void {
    this.ambientSteamPosition = pos;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.root.visible = enabled;
    if (!enabled) {
      this.reset();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setQualityTier(tier: QualityTier): void {
    this.maxBudget = tier === 'high' ? 128 : 64;
    for (let i = this.maxBudget; i < this.pool.length; i++) {
      this.pool[i].active = false;
      this.pool[i].mesh.visible = false;
    }
  }

  public emit(request: FxEmitRequest): void {
    if (!this.enabled || this.isDisposed) return;

    switch (request.kind) {
      case 'pot_steam': {
        this.spawnSlot('pot_steam', request.worldPosition, [
          (this.rng() - 0.5) * 0.16,
          0.55 + this.rng() * 0.20,
          (this.rng() - 0.5) * 0.16
        ], 0.95, 0.65, 1.85, '#FFFFFF', 0.46, this.sharedSphereGeom);
        break;
      }
      case 'walk_dust': {
        for (let k = 0; k < 2; k++) {
          this.spawnSlot('walk_dust', [
            request.worldPosition[0] + (this.rng() - 0.5) * 0.14,
            0.05,
            request.worldPosition[2] + (this.rng() - 0.5) * 0.14
          ], [
            (this.rng() - 0.5) * 0.35,
            0.28 + this.rng() * 0.15,
            (this.rng() - 0.5) * 0.35
          ], 0.32, 0.55, 1.15, '#E2DBD0', 0.48, this.sharedSphereGeom);
        }
        break;
      }
      case 'chop_chips': {
        for (let k = 0; k < 3; k++) {
          this.spawnSlot('chop_chips', [
            request.worldPosition[0],
            request.worldPosition[1] + 0.04,
            request.worldPosition[2]
          ], [
            (this.rng() - 0.5) * 0.95,
            0.65 + this.rng() * 0.45,
            (this.rng() - 0.5) * 0.95
          ], 0.26, 0.85, 0.35, k % 2 === 0 ? '#F26457' : '#9BE077', 0.88, this.sharedChipGeom);
        }
        break;
      }
      case 'throw_trail': {
        this.spawnSlot('throw_trail', request.worldPosition, [0, 0.05, 0], 0.22, 0.55, 0.15, '#FFFBEB', 0.45, this.sharedSphereGeom);
        break;
      }
      case 'landing_impact': {
        this.spawnSlot('landing_impact', [
          request.worldPosition[0],
          request.worldPosition[1] + 0.02,
          request.worldPosition[2]
        ], [0, 0, 0], 0.28, 0.65, 1.95, '#FFF8E7', 0.62, this.sharedRingGeom);
        break;
      }
    }
  }

  public update(dtSec: number): void {
    if (!this.enabled || dtSec <= 0 || this.isDisposed) return;

    if (this.ambientSteamPosition) {
      this.ambientSteamAccumulator += dtSec;
      while (this.ambientSteamAccumulator >= 0.34) {
        this.ambientSteamAccumulator -= 0.34;
        this.emit({
          kind: 'pot_steam',
          worldPosition: this.ambientSteamPosition
        });
      }
    }

    for (let i = 0; i < this.maxBudget; i++) {
      const slot = this.pool[i];
      if (!slot.active) continue;
      slot.ageSec += dtSec;
      if (slot.ageSec >= slot.lifetimeSec) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }
      this.evaluateSlotTransform(slot);
    }
  }

  public reconstructForSeek(snapshot: FxDeterministicSnapshot): void {
    this.reset();
    if (!this.enabled) return;

    this.rng = mulberry32(snapshot.seed);
    const tNow = snapshot.timeSec;

    // Replay ambient pot steam deterministically from t=0..tNow
    if (this.ambientSteamPosition) {
      for (let tEmit = 0.34; tEmit <= tNow + 1e-7; tEmit += 0.34) {
        const age = tNow - tEmit;
        // Consume RNG identically for every historical emission, keep only alive ones
        const vx = (this.rng() - 0.5) * 0.16;
        const vy = 0.55 + this.rng() * 0.20;
        const vz = (this.rng() - 0.5) * 0.16;
        if (age >= 0 && age < 0.95) {
          const slot = this.spawnSlot(
            'pot_steam',
            this.ambientSteamPosition,
            [vx, vy, vz],
            0.95,
            0.65,
            1.85,
            '#FFFFFF',
            0.46,
            this.sharedSphereGeom
          );
          if (slot) {
            slot.ageSec = age;
            this.evaluateSlotTransform(slot);
          }
        }
      }
      this.ambientSteamAccumulator = tNow % 0.34;
    }

    for (const ev of snapshot.emittedEvents) {
      if (ev.emitTimeSec > tNow + 1e-7) continue;
      const age = tNow - ev.emitTimeSec;
      const beforeSlots = this.pool.map((s) => s.active);
      this.emit(ev);
      for (let i = 0; i < this.maxBudget; i++) {
        if (!beforeSlots[i] && this.pool[i].active) {
          if (age >= this.pool[i].lifetimeSec) {
            this.pool[i].active = false;
            this.pool[i].mesh.visible = false;
          } else {
            this.pool[i].ageSec = age;
            this.evaluateSlotTransform(this.pool[i]);
          }
        }
      }
    }
  }

  public reset(): void {
    this.ambientSteamAccumulator = 0;
    this.rng = mulberry32(20261116);
    for (const slot of this.pool) {
      slot.active = false;
      slot.mesh.visible = false;
    }
  }

  public getActiveParticleCount(): number {
    let count = 0;
    for (let i = 0; i < this.maxBudget; i++) {
      if (this.pool[i].active) count++;
    }
    return count;
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.reset();
    this.sharedSphereGeom.dispose();
    this.sharedRingGeom.dispose();
    this.sharedChipGeom.dispose();
    for (const mat of this.materials) {
      mat.dispose();
    }
    this.materials.length = 0;
  }

  private spawnSlot(
    kind: FxKind,
    pos: readonly [number, number, number],
    vel: readonly [number, number, number],
    lifetimeSec: number,
    startScale: number,
    endScale: number,
    colorHex: string,
    maxOpacity: number,
    geometry: THREE.BufferGeometry
  ): ParticleSlot | null {
    let chosen: ParticleSlot | null = null;
    for (let i = 0; i < this.maxBudget; i++) {
      if (!this.pool[i].active) {
        chosen = this.pool[i];
        break;
      }
    }
    if (!chosen) {
      // Recycle oldest active particle within fixed pool cap (never allocate new Mesh!)
      let maxAgeRatio = -1;
      for (let i = 0; i < this.maxBudget; i++) {
        const r = this.pool[i].ageSec / this.pool[i].lifetimeSec;
        if (r > maxAgeRatio) {
          maxAgeRatio = r;
          chosen = this.pool[i];
        }
      }
    }
    if (!chosen) return null;

    chosen.active = true;
    chosen.kind = kind;
    chosen.ageSec = 0;
    chosen.lifetimeSec = lifetimeSec;
    chosen.startPos.set(pos[0], pos[1], pos[2]);
    chosen.vel.set(vel[0], vel[1], vel[2]);
    chosen.startScale = startScale;
    chosen.endScale = endScale;
    chosen.maxOpacity = maxOpacity;

    chosen.mesh.geometry = geometry;
    const mat = chosen.mesh.material as THREE.MeshBasicMaterial;
    mat.color.set(colorHex);
    chosen.mesh.visible = true;
    this.evaluateSlotTransform(chosen);
    return chosen;
  }

  private evaluateSlotTransform(slot: ParticleSlot): void {
    const u = Math.min(1, Math.max(0, slot.ageSec / slot.lifetimeSec));
    const gravity = slot.kind === 'chop_chips' ? -2.8 : 0;
    const t = slot.ageSec;

    slot.mesh.position.set(
      slot.startPos.x + slot.vel.x * t,
      Math.max(0.015, slot.startPos.y + slot.vel.y * t + 0.5 * gravity * t * t),
      slot.startPos.z + slot.vel.z * t
    );

    const scale = slot.startScale + (slot.endScale - slot.startScale) * u;
    slot.mesh.scale.setScalar(scale);

    const fade = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
    const mat = slot.mesh.material as THREE.MeshBasicMaterial;
    mat.opacity = Math.max(0, slot.maxOpacity * fade);
  }
}
