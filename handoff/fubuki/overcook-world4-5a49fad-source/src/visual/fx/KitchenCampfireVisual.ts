import * as THREE from 'three';

export interface CampfireVisualState {
  fuelUnits: number;
  capacityUnits: number;
  heatEnabled: boolean;
}

interface CampfireParticleSlot {
  alive: boolean;
  age: number;
  lifetime: number;
  angle: number;
  startRadius: number;
  radialDrift: number;
  riseHeight: number;
  baseScale: number;
  spinPhase: number;
  spinSpeed: number;
}

interface ParticleLayerSpec {
  readonly baseY: number;
  readonly angleDrift: number;
  readonly scaleYFactor: number;
  readonly expandWithAge: boolean;
  readonly zTiltFactor: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const WORK_ANCHOR_Y = 0.8;
const SPARK_POOL_SIZE = 14;
const SMOKE_POOL_SIZE = 10;
const SPARK_INTERVAL_SEC = 0.055;
const SMOKE_INTERVAL_SEC = 0.14;
const SPARK_MAX_LIFETIME_SEC = 0.72;
const SMOKE_MAX_LIFETIME_SEC = 1.25;

const SPARK_LAYER: ParticleLayerSpec = {
  baseY: 0.14,
  angleDrift: 1.4,
  scaleYFactor: 1.8,
  expandWithAge: false,
  zTiltFactor: 0
};

const SMOKE_LAYER: ParticleLayerSpec = {
  baseY: 0.44,
  angleDrift: 0.9,
  scaleYFactor: 1.25,
  expandWithAge: true,
  zTiltFactor: 0.5
};

function unitHash(seq: number, salt: number): number {
  const x = Math.sin((seq + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function advancePool(pool: readonly CampfireParticleSlot[], dt: number): boolean {
  let anyAlive = false;
  for (let i = 0; i < pool.length; i += 1) {
    const slot = pool[i];
    if (!slot.alive) continue;
    slot.age += dt;
    if (slot.age >= slot.lifetime) {
      slot.alive = false;
    } else {
      anyAlive = true;
    }
  }
  return anyAlive;
}

function pickSlot(pool: readonly CampfireParticleSlot[]): CampfireParticleSlot {
  let oldest = pool[0];
  let maxProgress = -1;
  for (let i = 0; i < pool.length; i += 1) {
    const slot = pool[i];
    if (!slot.alive) return slot;
    const progress = slot.lifetime > 0 ? slot.age / slot.lifetime : 1;
    if (progress > maxProgress) {
      maxProgress = progress;
      oldest = slot;
    }
  }
  return oldest;
}

function stepEmitter(
  accumulator: number,
  dt: number,
  interval: number,
  maxLifetime: number,
  spawn: (initialAge: number) => void
): number {
  let next = accumulator + dt;
  const skipThreshold = maxLifetime + interval;
  if (next > skipThreshold) {
    const skipped = Math.floor((next - skipThreshold) / interval);
    next -= skipped * interval;
  }
  while (next >= interval) {
    next -= interval;
    if (next < maxLifetime) {
      spawn(next);
    }
  }
  return next;
}

/**
 * Stylized low-poly 3D campfire visual with stone ring, crossed firewood, glowing charcoal bed,
 * wrought-iron vessel support stand (`workAnchor` at y = 0.80m), animated flames, and fixed-pool
 * sparks/smoke. All dimensions and timings are authored development values.
 */
export class KitchenCampfireVisual {
  readonly root: THREE.Group;
  readonly workAnchor: THREE.Object3D;

  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedInstancedMeshes: THREE.InstancedMesh[] = [];

  private readonly emberMaterial: THREE.MeshStandardMaterial;
  private readonly fuelBillets: THREE.Mesh[] = [];
  private readonly flameGroup: THREE.Group;
  private readonly flameTongues: THREE.Mesh[] = [];
  private readonly fireLight: THREE.PointLight;
  private readonly sparkMesh: THREE.InstancedMesh;
  private readonly smokeMesh: THREE.InstancedMesh;
  private readonly sparkPool: CampfireParticleSlot[];
  private readonly smokePool: CampfireParticleSlot[];
  private readonly tempPose = new THREE.Object3D();

  private burning = false;
  private fuelRatio = 0;
  private elapsedSec = 0;
  private sparkAccumulator = 0;
  private smokeAccumulator = 0;
  private spawnSeq = 0;
  private hadAliveSparks = false;
  private hadAliveSmoke = false;
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'KitchenCampfireVisual';

    this.workAnchor = new THREE.Object3D();
    this.workAnchor.name = 'campfire_workAnchor';
    this.workAnchor.position.set(0, WORK_ANCHOR_Y, 0);
    this.root.add(this.workAnchor);

    const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
      this.ownedGeometries.push(geo);
      return geo;
    };
    const trackMat = <T extends THREE.Material>(mat: T): T => {
      this.ownedMaterials.push(mat);
      return mat;
    };

    const ashMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#383330', roughness: 0.96, metalness: 0.0 })
    );
    const stoneLightMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#8e8478', roughness: 0.88, metalness: 0.0 })
    );
    const stoneDarkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#7a7267', roughness: 0.90, metalness: 0.0 })
    );
    const barkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#8f6543', roughness: 0.84, metalness: 0.0 })
    );
    const billetMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#9e6b40', roughness: 0.78, metalness: 0.0 })
    );
    const ironMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#334750', roughness: 0.52, metalness: 0.55 })
    );
    const steelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#c4cbd0', roughness: 0.32, metalness: 0.80 })
    );
    this.emberMaterial = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#342b29',
        emissive: new THREE.Color('#ff5a1f'),
        emissiveIntensity: 0,
        roughness: 0.85,
        metalness: 0.0
      })
    );

    const structureGroup = new THREE.Group();
    structureGroup.name = 'campfire_hearth';
    this.root.add(structureGroup);

    const ashBed = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.255, 0.03, 14)),
      ashMat
    );
    ashBed.position.y = 0.015;
    ashBed.receiveShadow = true;
    structureGroup.add(ashBed);

    const stoneGeo = trackGeo(new THREE.DodecahedronGeometry(0.068, 0));
    const stoneCount = 10;
    for (let i = 0; i < stoneCount; i += 1) {
      const a = (i / stoneCount) * Math.PI * 2;
      const stone = new THREE.Mesh(stoneGeo, i % 2 === 0 ? stoneLightMat : stoneDarkMat);
      const radius = 0.268 + (i % 3) * 0.008;
      stone.position.set(Math.cos(a) * radius, 0.04, Math.sin(a) * radius);
      stone.rotation.set(0.18 * Math.sin(i * 1.7), -a + 0.3 * (i % 2), 0.14 * Math.cos(i * 2.1));
      stone.scale.set(1.18, 0.72 + (i % 2) * 0.12, 0.96);
      stone.castShadow = true;
      stone.receiveShadow = true;
      structureGroup.add(stone);
    }

    const emberDisc = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.195, 0.036, 10)),
      this.emberMaterial
    );
    emberDisc.position.y = 0.032;
    structureGroup.add(emberDisc);

    const coalGeo = trackGeo(new THREE.IcosahedronGeometry(0.042, 0));
    for (let i = 0; i < 7; i += 1) {
      const a = i * GOLDEN_ANGLE;
      const r = i === 0 ? 0.015 : 0.08 + 0.05 * ((i % 3) / 2);
      const coal = new THREE.Mesh(coalGeo, this.emberMaterial);
      coal.position.set(Math.cos(a) * r, 0.056 + (i % 2) * 0.008, Math.sin(a) * r);
      coal.rotation.set(i * 0.7, a, i * 0.4);
      coal.scale.set(1.2, 0.65, 0.95);
      structureGroup.add(coal);
    }

    const hearthLogGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.044, 0.35, 7));
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const log = new THREE.Mesh(hearthLogGeo, barkMat);
      log.position.set(Math.cos(a) * 0.095, 0.105, Math.sin(a) * 0.095);
      log.rotation.order = 'YXZ';
      log.rotation.y = -a + Math.PI / 2;
      log.rotation.x = 1.06;
      log.castShadow = true;
      structureGroup.add(log);
    }

    const billetGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.029, 0.24, 6));
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      const billet = new THREE.Mesh(billetGeo, billetMat);
      billet.position.set(Math.cos(a) * 0.055, 0.108 + (i % 2) * 0.018, Math.sin(a) * 0.055);
      billet.rotation.order = 'YXZ';
      billet.rotation.y = -a + 0.35;
      billet.rotation.x = 1.32;
      billet.visible = false;
      billet.castShadow = true;
      this.fuelBillets.push(billet);
      structureGroup.add(billet);
    }

    const standTopY = WORK_ANCHOR_Y - 0.015;
    const ringRadius = 0.205;
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.017, 0.022, 1, 6));
    const up = new THREE.Vector3(0, 1, 0);
    const startVec = new THREE.Vector3();
    const endVec = new THREE.Vector3();
    const dirVec = new THREE.Vector3();
    for (let i = 0; i < 3; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      startVec.set(Math.cos(a) * 0.305, 0, Math.sin(a) * 0.305);
      endVec.set(Math.cos(a) * ringRadius, standTopY, Math.sin(a) * ringRadius);
      dirVec.subVectors(endVec, startVec);
      const len = dirVec.length();
      const leg = new THREE.Mesh(legGeo, ironMat);
      leg.position.addVectors(startVec, endVec).multiplyScalar(0.5);
      leg.scale.set(1, len, 1);
      leg.quaternion.setFromUnitVectors(up, dirVec.normalize());
      leg.castShadow = true;
      structureGroup.add(leg);
    }

    const supportRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(ringRadius, 0.015, 6, 18)),
      ironMat
    );
    supportRing.rotation.x = Math.PI / 2;
    supportRing.position.y = standTopY;
    supportRing.castShadow = true;
    structureGroup.add(supportRing);

    const crossBarGeo = trackGeo(new THREE.BoxGeometry(ringRadius * 1.88, 0.014, 0.022));
    for (let i = 0; i < 2; i += 1) {
      const bar = new THREE.Mesh(crossBarGeo, steelMat);
      bar.position.y = WORK_ANCHOR_Y - 0.007;
      bar.rotation.y = i === 0 ? 0 : Math.PI / 2;
      structureGroup.add(bar);
    }

    this.flameGroup = new THREE.Group();
    this.flameGroup.name = 'campfire_flames';
    this.flameGroup.position.y = 0.08;
    this.flameGroup.visible = false;
    this.root.add(this.flameGroup);

    const flameProfile: [number, number][] = [
      [0.002, 0.0],
      [0.085, 0.03],
      [0.11, 0.14],
      [0.075, 0.28],
      [0.038, 0.39],
      [0.002, 0.50]
    ];
    const flameGeo = trackGeo(
      new THREE.LatheGeometry(
        flameProfile.map(([r, y]) => new THREE.Vector2(r, y)),
        9
      )
    );
    const flamePos = flameGeo.getAttribute('position');
    for (let i = 0; i < flamePos.count; i += 1) {
      const y = flamePos.getY(i);
      flamePos.setX(i, flamePos.getX(i) + 0.32 * y * y);
    }
    flameGeo.computeVertexNormals();

    const outerFlameMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf66531, toneMapped: false })
    );
    const innerFlameMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffcb50, toneMapped: false })
    );

    for (let i = 0; i < 5; i += 1) {
      const tongue = new THREE.Mesh(flameGeo, i % 2 === 0 ? outerFlameMat : innerFlameMat);
      this.flameTongues.push(tongue);
      this.flameGroup.add(tongue);
    }

    this.fireLight = new THREE.PointLight(0xff7e2e, 0, 2.2, 2);
    this.fireLight.position.set(0, 0.24, 0);
    this.root.add(this.fireLight);

    const sparkGeo = trackGeo(new THREE.OctahedronGeometry(1, 0));
    const sparkMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffb951, toneMapped: false })
    );
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_POOL_SIZE);
    this.sparkMesh.name = 'campfire_sparks';
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.visible = false;
    this.ownedInstancedMeshes.push(this.sparkMesh);
    this.root.add(this.sparkMesh);

    const smokeGeo = trackGeo(new THREE.IcosahedronGeometry(1, 1));
    const smokeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xa1a1aa,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        toneMapped: false
      })
    );
    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_POOL_SIZE);
    this.smokeMesh.name = 'campfire_smoke';
    this.smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.smokeMesh.frustumCulled = false;
    this.smokeMesh.visible = false;
    this.ownedInstancedMeshes.push(this.smokeMesh);
    this.root.add(this.smokeMesh);

    this.sparkPool = this.createPool(SPARK_POOL_SIZE);
    this.smokePool = this.createPool(SMOKE_POOL_SIZE);
    this.syncParticleMesh(this.sparkMesh, this.sparkPool, SPARK_LAYER);
    this.syncParticleMesh(this.smokeMesh, this.smokePool, SMOKE_LAYER);
  }

  /** Updates fire intensity, charcoal glow, and fuel log visibility without allocating resources. */
  setState(state: CampfireVisualState): void {
    if (this.disposed) return;
    const cap =
      Number.isFinite(state.capacityUnits) && state.capacityUnits > 0 ? state.capacityUnits : 0;
    const fuel = Number.isFinite(state.fuelUnits) && state.fuelUnits > 0 ? state.fuelUnits : 0;
    const nextRatio = cap > 0 ? Math.min(1, fuel / cap) : 0;
    const nextBurning = Boolean(state.heatEnabled) && fuel > 0;

    if (nextBurning && !this.burning) {
      this.sparkAccumulator = SPARK_INTERVAL_SEC;
      this.smokeAccumulator = SMOKE_INTERVAL_SEC;
    } else if (!nextBurning) {
      this.sparkAccumulator = 0;
      this.smokeAccumulator = 0;
    }

    this.fuelRatio = nextRatio;
    this.burning = nextBurning;

    const litBillets = fuel > 0 ? Math.max(1, Math.ceil(nextRatio * this.fuelBillets.length)) : 0;
    for (let i = 0; i < this.fuelBillets.length; i += 1) {
      this.fuelBillets[i].visible = i < litBillets;
    }

    this.flameGroup.visible = this.burning;
    if (!this.burning) {
      this.emberMaterial.emissiveIntensity = 0;
      this.fireLight.intensity = 0;
    } else {
      this.applyLitVisuals();
    }
  }

  /** Advances flame flicker, ember pulse, sparks, and smoke solely via caller-supplied deltaSeconds. */
  update(deltaSeconds: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;

    this.elapsedSec += deltaSeconds;

    if (this.burning) {
      this.applyLitVisuals();
    }

    let anySparks = advancePool(this.sparkPool, deltaSeconds);
    let anySmoke = advancePool(this.smokePool, deltaSeconds);

    if (this.burning) {
      this.sparkAccumulator = stepEmitter(
        this.sparkAccumulator,
        deltaSeconds,
        SPARK_INTERVAL_SEC,
        SPARK_MAX_LIFETIME_SEC,
        (age) => {
          if (this.spawnParticle(this.sparkPool, age, 0.45, 0.27, 0.02, 0.06, 0.04, 0.06, 0.38, 0.24, 0.008, 0.006, 4.0, 1)) {
            anySparks = true;
          }
        }
      );
      this.smokeAccumulator = stepEmitter(
        this.smokeAccumulator,
        deltaSeconds,
        SMOKE_INTERVAL_SEC,
        SMOKE_MAX_LIFETIME_SEC,
        (age) => {
          if (this.spawnParticle(this.smokePool, age, 0.85, 0.40, 0.025, 0.03, 0.05, 0.06, 0.48, 0.28, 0.028, 0.036, 1.6, 4)) {
            anySmoke = true;
          }
        }
      );
    }

    if (anySparks || this.hadAliveSparks) {
      this.syncParticleMesh(this.sparkMesh, this.sparkPool, SPARK_LAYER);
    }
    if (anySmoke || this.hadAliveSmoke) {
      this.syncParticleMesh(this.smokeMesh, this.smokePool, SMOKE_LAYER);
    }
    this.hadAliveSparks = anySparks;
    this.hadAliveSmoke = anySmoke;
    this.sparkMesh.visible = anySparks;
    this.smokeMesh.visible = anySmoke;
  }

  /** Detaches `root` and disposes only self-owned GPU resources; idempotent and safe for external children. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.burning = false;
    this.fuelRatio = 0;

    for (let i = 0; i < this.sparkPool.length; i += 1) {
      this.sparkPool[i].alive = false;
    }
    for (let i = 0; i < this.smokePool.length; i += 1) {
      this.smokePool[i].alive = false;
    }

    this.root.removeFromParent();
    this.fireLight.dispose();
    for (let i = 0; i < this.ownedInstancedMeshes.length; i += 1) {
      this.ownedInstancedMeshes[i].dispose();
    }
    for (let i = 0; i < this.ownedMaterials.length; i += 1) {
      this.ownedMaterials[i].dispose();
    }
    for (let i = 0; i < this.ownedGeometries.length; i += 1) {
      this.ownedGeometries[i].dispose();
    }
  }

  private applyLitVisuals(): void {
    const t = this.elapsedSec;
    const fuelScale = 0.45 + 0.55 * this.fuelRatio;
    const pulse = 0.5 + 0.5 * Math.sin(t * 7.2);

    this.emberMaterial.emissiveIntensity = (0.45 + 1.15 * this.fuelRatio) * (0.88 + 0.24 * pulse);
    this.fireLight.intensity = (0.35 + 0.95 * this.fuelRatio) * (0.85 + 0.22 * Math.sin(t * 11.4));

    for (let i = 0; i < this.flameTongues.length; i += 1) {
      const tongue = this.flameTongues[i];
      const a = i * GOLDEN_ANGLE;
      const radial = i === 0 ? 0.0 : 0.068 * fuelScale;
      const base = (i % 2 === 0 ? 0.92 : 0.68) * fuelScale;
      tongue.position.set(Math.cos(a) * radial, 0, Math.sin(a) * radial);
      tongue.rotation.set(
        0.09 * Math.sin(8 * t + i),
        a + 0.35 * Math.cos(5.5 * t + i),
        0.10 * Math.cos(7 * t + i)
      );
      tongue.scale.set(
        base,
        base * (0.84 + 0.24 * Math.sin(t * 9.5 + i * 1.7)),
        base
      );
    }
  }

  private createPool(size: number): CampfireParticleSlot[] {
    return Array.from({ length: size }, () => ({
      alive: false,
      age: 0,
      lifetime: 0,
      angle: 0,
      startRadius: 0,
      radialDrift: 0,
      riseHeight: 0,
      baseScale: 0,
      spinPhase: 0,
      spinSpeed: 0
    }));
  }

  private spawnParticle(
    pool: readonly CampfireParticleSlot[],
    initialAge: number,
    minLife: number,
    lifeSpan: number,
    minRadius: number,
    radiusSpan: number,
    minDrift: number,
    driftSpan: number,
    minRise: number,
    riseSpan: number,
    minScale: number,
    scaleSpan: number,
    maxSpinSpeed: number,
    saltBase: number
  ): boolean {
    const seq = this.spawnSeq++;
    const h0 = unitHash(seq, saltBase);
    const h1 = unitHash(seq, saltBase + 1);
    const h2 = unitHash(seq, saltBase + 2);
    const lifetime = minLife + lifeSpan * h0;
    if (initialAge >= lifetime) return false;

    const slot = pickSlot(pool);
    const fuelFactor = 0.5 + 0.5 * this.fuelRatio;
    slot.alive = true;
    slot.age = initialAge;
    slot.lifetime = lifetime;
    slot.angle = seq * GOLDEN_ANGLE + h1 * 0.65;
    slot.startRadius = minRadius + radiusSpan * h1;
    slot.radialDrift = minDrift + driftSpan * h2;
    slot.riseHeight = (minRise + riseSpan * h0) * (saltBase === 1 ? fuelFactor : 1);
    slot.baseScale = (minScale + scaleSpan * h2) * fuelFactor;
    slot.spinPhase = h0 * Math.PI;
    slot.spinSpeed = (h1 - 0.5) * maxSpinSpeed;
    return true;
  }

  private syncParticleMesh(
    mesh: THREE.InstancedMesh,
    pool: readonly CampfireParticleSlot[],
    spec: ParticleLayerSpec
  ): void {
    for (let i = 0; i < pool.length; i += 1) {
      const slot = pool[i];
      if (!slot.alive || slot.lifetime <= 0) {
        this.tempPose.position.set(0, 0, 0);
        this.tempPose.rotation.set(0, 0, 0);
        this.tempPose.scale.set(0, 0, 0);
      } else {
        const u = Math.min(1, Math.max(0, slot.age / slot.lifetime));
        const r = slot.startRadius + slot.radialDrift * u;
        const a = slot.angle + u * spec.angleDrift;
        const growth = spec.expandWithAge ? 0.7 + 0.6 * u : 1;
        const s = slot.baseScale * Math.sin(Math.PI * u) * growth;
        this.tempPose.position.set(
          Math.cos(a) * r,
          spec.baseY + slot.riseHeight * u,
          Math.sin(a) * r
        );
        this.tempPose.rotation.set(
          0,
          slot.spinPhase + slot.spinSpeed * slot.age,
          u * spec.zTiltFactor
        );
        this.tempPose.scale.set(s, s * spec.scaleYFactor, s);
      }
      this.tempPose.updateMatrix();
      mesh.setMatrixAt(i, this.tempPose.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
