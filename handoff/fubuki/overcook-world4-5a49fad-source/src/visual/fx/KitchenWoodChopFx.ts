import * as THREE from 'three';

interface WoodChipSlot {
  readonly index: number;
  alive: boolean;
  age: number;
  lifetime: number;
  spawnSeq: number;
  startX: number;
  startY: number;
  startZ: number;
  vx: number;
  vy: number;
  vz: number;
  rotX0: number;
  rotY0: number;
  rotZ0: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

const POOL_SIZE = 18;
const BURST_CHIP_COUNT = 12;
const GRAVITY = 5.4;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const WOOD_PALETTE_HEX = [0x854e27, 0xb4763e, 0xe5be82] as const;

function unitHash(seq: number, salt: number): number {
  const x = Math.sin((seq + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function createEmptySlot(index: number): WoodChipSlot {
  return {
    index,
    alive: false,
    age: 0,
    lifetime: 0,
    spawnSeq: 0,
    startX: 0,
    startY: 0,
    startZ: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rotX0: 0,
    rotY0: 0,
    rotZ0: 0,
    spinX: 0,
    spinY: 0,
    spinZ: 0,
    scaleX: 0,
    scaleY: 0,
    scaleZ: 0,
  };
}

function pickPoolSlot(pool: readonly WoodChipSlot[]): WoodChipSlot {
  let oldest = pool[0];
  let highestProgress = -1;
  let oldestSeq = Infinity;

  for (let i = 0; i < pool.length; i++) {
    const slot = pool[i];
    if (!slot.alive) {
      return slot;
    }
    const progress = slot.lifetime > 0 ? slot.age / slot.lifetime : 1;
    if (progress > highestProgress || (progress === highestProgress && slot.spawnSeq < oldestSeq)) {
      highestProgress = progress;
      oldestSeq = slot.spawnSeq;
      oldest = slot;
    }
  }
  return oldest;
}

/**
 * Fixed-pool Three.js wood-chip and sawdust burst attached to a chopping station `workPoint`.
 * Pre-allocates all instances/geometry/material once and updates solely via caller `update(deltaSeconds)`.
 */
export class KitchenWoodChopFx {
  private readonly group: THREE.Group;
  private readonly chipGeometry: THREE.BoxGeometry;
  private readonly chipMaterial: THREE.MeshStandardMaterial;
  private readonly chipMesh: THREE.InstancedMesh;
  private readonly slots: WoodChipSlot[];
  private readonly tempPose = new THREE.Object3D();

  private burstIndex = 0;
  private spawnCounter = 0;
  private hadAlive = false;
  private disposed = false;

  constructor(anchor: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'KitchenWoodChopFx';
    this.group.visible = false;

    this.chipGeometry = new THREE.BoxGeometry(1, 0.36, 0.64);
    this.chipMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0,
    });
    this.chipMesh = new THREE.InstancedMesh(this.chipGeometry, this.chipMaterial, POOL_SIZE);
    this.chipMesh.name = 'KitchenWoodChopChips';
    this.chipMesh.frustumCulled = false;
    this.chipMesh.castShadow = false;
    this.chipMesh.receiveShadow = false;
    this.chipMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.slots = Array.from({ length: POOL_SIZE }, (_, i) => createEmptySlot(i));

    const color = new THREE.Color();
    this.tempPose.position.set(0, 0, 0);
    this.tempPose.rotation.set(0, 0, 0);
    this.tempPose.scale.set(0, 0, 0);
    this.tempPose.updateMatrix();

    for (let i = 0; i < POOL_SIZE; i++) {
      color.setHex(WOOD_PALETTE_HEX[i % WOOD_PALETTE_HEX.length]);
      this.chipMesh.setColorAt(i, color);
      this.chipMesh.setMatrixAt(i, this.tempPose.matrix);
    }
    this.chipMesh.instanceMatrix.needsUpdate = true;
    if (this.chipMesh.instanceColor) {
      this.chipMesh.instanceColor.needsUpdate = true;
    }

    this.group.add(this.chipMesh);
    anchor.add(this.group);
  }

  /**
   * Emits one wood-chopping burst by reusing empty slots first, then the oldest active slots.
   */
  emit(): void {
    if (this.disposed) {
      return;
    }

    const burstSeed = this.burstIndex++;
    for (let i = 0; i < BURST_CHIP_COUNT; i++) {
      const slot = pickPoolSlot(this.slots);
      const seq = ++this.spawnCounter;
      const h0 = unitHash(seq, 1);
      const h1 = unitHash(seq, 2);
      const h2 = unitHash(seq, 3);
      const h3 = unitHash(seq, 4);
      const h4 = unitHash(seq, 5);

      const angle = (i + burstSeed * 0.37) * GOLDEN_ANGLE + (h0 - 0.5) * 0.45;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const startRadius = 0.008 + h1 * 0.024;
      const radialSpeed = 0.28 + h2 * 0.34;
      const isSawdust = slot.index % 3 === 2;

      slot.alive = true;
      slot.age = 0;
      slot.lifetime = isSawdust ? 0.24 + h3 * 0.14 : 0.28 + h3 * 0.16;
      slot.spawnSeq = seq;

      slot.startX = cosA * startRadius;
      slot.startY = 0.02 + h4 * 0.032;
      slot.startZ = sinA * startRadius;

      slot.vx = cosA * radialSpeed;
      slot.vy = isSawdust ? 0.82 + h4 * 0.44 : 0.94 + h4 * 0.46;
      slot.vz = sinA * radialSpeed;

      slot.rotX0 = h0 * Math.PI * 2;
      slot.rotY0 = h1 * Math.PI * 2;
      slot.rotZ0 = h2 * Math.PI * 2;
      slot.spinX = (h3 - 0.5) * 20;
      slot.spinY = (h1 - 0.5) * 16;
      slot.spinZ = (h4 - 0.5) * 20;

      if (isSawdust) {
        const fleck = 0.018 + h0 * 0.012;
        slot.scaleX = fleck;
        slot.scaleY = fleck * 0.75;
        slot.scaleZ = fleck * (0.8 + h1 * 0.4);
      } else {
        slot.scaleX = 0.036 + h0 * 0.026;
        slot.scaleY = 0.014 + h2 * 0.008;
        slot.scaleZ = 0.02 + h1 * 0.012;
      }
    }

    this.hadAlive = true;
    this.group.visible = true;
    this.syncInstances();
  }

  /**
   * Advances pooled chip arcs under gravity and hides expired chips using caller delta time.
   */
  update(deltaSeconds: number): void {
    if (this.disposed) {
      return;
    }
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
      return;
    }

    let anyAlive = false;
    for (let i = 0; i < POOL_SIZE; i++) {
      const slot = this.slots[i];
      if (!slot.alive) {
        continue;
      }
      slot.age += deltaSeconds;
      if (slot.age >= slot.lifetime) {
        slot.alive = false;
      } else {
        anyAlive = true;
      }
    }

    if (anyAlive || this.hadAlive) {
      this.syncInstances();
    }
    this.hadAlive = anyAlive;
    this.group.visible = anyAlive;
  }

  /**
   * Detaches the FX group and disposes self-owned resources once without affecting the external anchor.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.hadAlive = false;

    for (let i = 0; i < POOL_SIZE; i++) {
      this.slots[i].alive = false;
    }

    this.group.removeFromParent();
    this.chipMesh.dispose();
    this.chipGeometry.dispose();
    this.chipMaterial.dispose();
  }

  private syncInstances(): void {
    for (let i = 0; i < POOL_SIZE; i++) {
      const slot = this.slots[i];
      if (!slot.alive || slot.lifetime <= 0) {
        this.tempPose.position.set(0, 0, 0);
        this.tempPose.rotation.set(0, 0, 0);
        this.tempPose.scale.set(0, 0, 0);
      } else {
        const t = slot.age;
        const u = Math.min(1, Math.max(0, t / slot.lifetime));
        const fade = u <= 0.55 ? 1 : 1 - Math.pow((u - 0.55) / 0.45, 2);

        this.tempPose.position.set(
          slot.startX + slot.vx * t,
          slot.startY + slot.vy * t - 0.5 * GRAVITY * t * t,
          slot.startZ + slot.vz * t,
        );
        this.tempPose.rotation.set(
          slot.rotX0 + slot.spinX * t,
          slot.rotY0 + slot.spinY * t,
          slot.rotZ0 + slot.spinZ * t,
        );
        this.tempPose.scale.set(
          slot.scaleX * fade,
          slot.scaleY * fade,
          slot.scaleZ * fade,
        );
      }
      this.tempPose.updateMatrix();
      this.chipMesh.setMatrixAt(i, this.tempPose.matrix);
    }
    this.chipMesh.instanceMatrix.needsUpdate = true;
  }
}
