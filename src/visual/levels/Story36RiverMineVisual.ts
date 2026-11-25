import * as THREE from 'three';
import {
  STORY36_INITIAL_WORLD_OFFSETS_DEV,
  STORY36_LOCAL_FLOOR_RECTS_DEV,
  STORY36_MOVEMENT_BOUNDS_DEV,
  type Story36FloorRectDev,
  type Story36GroupId,
  type Story36GroupOffset,
} from './Story36KitchenLayout';
import { loadStory35RaftAsset, type Story35RaftAsset } from './Story35RaftAsset';
import {
  loadStory36SupplyRaftAsset,
  type Story36SupplyRaftAsset,
} from './Story36SupplyRaftAsset';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';

export type Story36EnvironmentPhase = 'mine' | 'waterfall' | 'river';
export type Story36GlbLoadStatus = 'loading' | 'loaded' | 'failed' | 'disposed' | 'disabled';

export interface Story36RiverMineVisualOptions {
  readonly loadRaftGlb?: boolean;
  readonly raftGlbUrl?: string;
  readonly loadSupplyRaftGlb?: boolean;
  readonly supplyRaftGlbUrl?: string;
}

const STORY36_GROUP_ORDER: readonly Story36GroupId[] = [
  'northKitchen',
  'southKitchen',
  'supplyPlatform',
];

const BOUNDS_CLEARANCE = 0.9;
const SAFE_WEST_X = STORY36_MOVEMENT_BOUNDS_DEV.minX - BOUNDS_CLEARANCE;
const SAFE_EAST_X = STORY36_MOVEMENT_BOUNDS_DEV.maxX + BOUNDS_CLEARANCE;
const SAFE_NORTH_Z = STORY36_MOVEMENT_BOUNDS_DEV.minZ - BOUNDS_CLEARANCE;
const SAFE_SOUTH_Z = STORY36_MOVEMENT_BOUNDS_DEV.maxZ + BOUNDS_CLEARANCE;

const WATER_Y = -0.26;
const WATER_SPAN_X = 32;
const WATER_MIN_X = -15.5;
const CURRENT_STREAK_COUNT = 56;
const WATERFALL_STREAK_COUNT = 64;
const WATERFALL_MIST_COUNT = 44;

const MINE_WATER_BASE = new THREE.Color(0x107398);
const WATERFALL_WATER_BASE = new THREE.Color(0x23b2d6);
const RIVER_WATER_BASE = new THREE.Color(0x1ca3c7);
const MINE_WATER_EMISSIVE = new THREE.Color(0x094a63);
const WATERFALL_WATER_EMISSIVE = new THREE.Color(0x177c96);
const RIVER_WATER_EMISSIVE = new THREE.Color(0x0c627c);

interface CurrentStreakSeed {
  readonly baseX: number;
  readonly z: number;
  readonly length: number;
  readonly thickness: number;
  readonly speed: number;
  readonly phase: number;
}

interface WaterfallStreakSeed {
  readonly x: number;
  readonly zOffset: number;
  readonly length: number;
  readonly width: number;
  readonly speed: number;
  readonly phase: number;
}

interface WaterfallMistSeed {
  readonly x: number;
  readonly baseY: number;
  readonly baseZ: number;
  readonly radius: number;
  readonly driftSpeed: number;
  readonly phase: number;
}

interface FoamCollarEntry {
  readonly group: THREE.Group;
  readonly phaseOffset: number;
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function addScaledBoxMesh(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  ry = 0
): void {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.rotation.y = ry;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

/**
 * Story 3-6 river, amber crystal mine, waterfall transition, and outdoor river visual host.
 * Initializes group roots at shared layout offsets and renders externally supplied poses and time.
 */
export class Story36RiverMineVisual {
  public readonly root: THREE.Group;
  public readonly raftRoots: Readonly<Record<Story36GroupId, THREE.Group>>;

  private readonly raftsContainer: THREE.Group;
  private readonly fallbackGroups: Record<Story36GroupId, THREE.Group>;
  private readonly foamCollars: FoamCollarEntry[] = [];

  private readonly waterGroup: THREE.Group;
  private readonly waterSurfaceMat: THREE.MeshStandardMaterial;
  private readonly currentStreakMat: THREE.MeshStandardMaterial;
  private readonly currentStreakMesh: THREE.InstancedMesh;
  private readonly currentSeeds: CurrentStreakSeed[] = [];
  private readonly foamMat: THREE.MeshStandardMaterial;

  private readonly mineSceneryGroup: THREE.Group;
  private readonly mineNorthSection: THREE.Group;
  private readonly mineWestSection: THREE.Group;
  private readonly mineEastSection: THREE.Group;
  private readonly mineSouthWall: THREE.Group;
  private readonly mineFadeMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly proceduralTimberMeshes: THREE.Mesh[] = [];
  private readonly timberFramePlacements: Array<{
    readonly parent: THREE.Group;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly height: number;
    readonly spanX: number;
    readonly ry?: number;
  }> = [];
  private timberLatticeAsset: LoadedOc2Glb25Asset | null = null;
  private readonly timberLatticeInstances: THREE.Group[] = [];

  private readonly waterfallGroup: THREE.Group;
  private readonly waterfallCurtainMats: THREE.MeshStandardMaterial[] = [];
  private readonly waterfallStreakMat: THREE.MeshStandardMaterial;
  private readonly waterfallStreakMesh: THREE.InstancedMesh;
  private readonly waterfallStreakSeeds: WaterfallStreakSeed[] = [];
  private readonly waterfallMistMat: THREE.MeshStandardMaterial;
  private readonly waterfallMistMesh: THREE.InstancedMesh;
  private readonly waterfallMistSeeds: WaterfallMistSeed[] = [];

  private readonly outdoorSceneryGroup: THREE.Group;
  private readonly outdoorFadeMaterials: THREE.MeshStandardMaterial[] = [];

  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedInstancedMeshes: THREE.InstancedMesh[] = [];

  private readonly scratchDummy = new THREE.Object3D();
  private readonly scratchColorA = new THREE.Color();
  private readonly scratchColorB = new THREE.Color();

  private glbAsset: Story35RaftAsset | null = null;
  private glbLoadStatus: Story36GlbLoadStatus;
  private glbLoadError: string | null = null;
  private supplyGlbAsset: Story36SupplyRaftAsset | null = null;
  private supplyGlbLoadStatus: Story36GlbLoadStatus;
  private supplyGlbLoadError: string | null = null;

  private simTime = 0;
  private transitionProgress = 0;
  private disposed = false;

  constructor(options?: Story36RiverMineVisualOptions) {
    this.root = new THREE.Group();
    this.root.name = 'story36_river_mine_visual_root';

    this.raftsContainer = new THREE.Group();
    this.raftsContainer.name = 'story36_raft_roots';
    this.root.add(this.raftsContainer);

    this.foamMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0xbae6fd,
        emissiveIntensity: 0.25,
        roughness: 0.45,
        metalness: 0.0,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    const northGroup = this.createRaftRoot('northKitchen');
    const southGroup = this.createRaftRoot('southKitchen');
    const supplyGroup = this.createRaftRoot('supplyPlatform');

    this.raftRoots = {
      northKitchen: northGroup.raftRoot,
      southKitchen: southGroup.raftRoot,
      supplyPlatform: supplyGroup.raftRoot,
    };

    this.fallbackGroups = {
      northKitchen: northGroup.fallbackGroup,
      southKitchen: southGroup.fallbackGroup,
      supplyPlatform: supplyGroup.fallbackGroup,
    };

    const waterBuilt = this.buildWaterGroup();
    this.waterGroup = waterBuilt.group;
    this.waterSurfaceMat = waterBuilt.surfaceMat;
    this.currentStreakMat = waterBuilt.streakMat;
    this.currentStreakMesh = waterBuilt.streakMesh;
    this.root.add(this.waterGroup);

    const mineBuilt = this.buildMineSceneryGroup();
    this.mineSceneryGroup = mineBuilt.group;
    this.mineNorthSection = mineBuilt.northSection;
    this.mineWestSection = mineBuilt.westSection;
    this.mineEastSection = mineBuilt.eastSection;
    this.mineSouthWall = mineBuilt.southWall;
    this.root.add(this.mineSceneryGroup);

    const waterfallBuilt = this.buildWaterfallGroup();
    this.waterfallGroup = waterfallBuilt.group;
    this.waterfallStreakMat = waterfallBuilt.streakMat;
    this.waterfallStreakMesh = waterfallBuilt.streakMesh;
    this.waterfallMistMat = waterfallBuilt.mistMat;
    this.waterfallMistMesh = waterfallBuilt.mistMesh;
    this.root.add(this.waterfallGroup);

    this.outdoorSceneryGroup = this.buildOutdoorSceneryGroup();
    this.root.add(this.outdoorSceneryGroup);

    if (options?.loadRaftGlb === false) {
      this.glbLoadStatus = 'disabled';
    } else {
      this.glbLoadStatus = 'loading';
      this.startGlbLoad(options?.raftGlbUrl);
    }

    if (options?.loadSupplyRaftGlb === false) {
      this.supplyGlbLoadStatus = 'disabled';
    } else {
      this.supplyGlbLoadStatus = 'loading';
      this.startSupplyGlbLoad(options?.supplyRaftGlbUrl);
    }

    void this.loadTimberLatticeGlbs();
    this.updateVisualState();
  }

  public setGroupPose(groupId: Story36GroupId, pose: Story36GroupOffset): void {
    if (this.disposed) return;
    if (!Object.prototype.hasOwnProperty.call(this.raftRoots, groupId)) return;
    if (
      !pose ||
      !Number.isFinite(pose.x) ||
      !Number.isFinite(pose.y) ||
      !Number.isFinite(pose.z)
    ) {
      return;
    }
    this.raftRoots[groupId].position.set(pose.x, pose.y, pose.z);
  }

  public setSimulationTime(seconds: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(seconds)) return;
    this.simTime = seconds;
    this.updateVisualState();
  }

  public setEnvironmentState(phase: Story36EnvironmentPhase, progress: number): void {
    if (this.disposed) return;
    if (phase !== 'mine' && phase !== 'waterfall' && phase !== 'river') return;
    if (!Number.isFinite(progress)) return;

    if (phase === 'mine') {
      this.transitionProgress = 0;
    } else if (phase === 'river') {
      this.transitionProgress = 1;
    } else {
      this.transitionProgress = clamp01(progress);
    }
    this.updateVisualState();
  }

  public getGlbLoadStatus(): Story36GlbLoadStatus {
    return this.glbLoadStatus;
  }

  public getGlbLoadError(): string | null {
    return this.glbLoadError;
  }

  public getSupplyGlbLoadStatus(): Story36GlbLoadStatus {
    return this.supplyGlbLoadStatus;
  }

  public getSupplyGlbLoadError(): string | null {
    return this.supplyGlbLoadError;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.glbLoadStatus = 'disposed';
    this.supplyGlbLoadStatus = 'disposed';

    if (this.glbAsset) {
      this.glbAsset.dispose();
      this.glbAsset = null;
    }
    if (this.supplyGlbAsset) {
      this.supplyGlbAsset.dispose();
      this.supplyGlbAsset = null;
    }
    for (const inst of this.timberLatticeInstances) inst.removeFromParent();
    this.timberLatticeInstances.length = 0;
    this.timberLatticeAsset?.dispose();
    this.timberLatticeAsset = null;
    this.proceduralTimberMeshes.length = 0;
    this.timberFramePlacements.length = 0;

    for (const groupId of STORY36_GROUP_ORDER) {
      this.fallbackGroups[groupId].removeFromParent();
      this.fallbackGroups[groupId].clear();
    }
    for (const entry of this.foamCollars) {
      entry.group.removeFromParent();
      entry.group.clear();
    }

    this.waterGroup.removeFromParent();
    this.waterGroup.clear();
    this.mineSceneryGroup.removeFromParent();
    this.mineSceneryGroup.clear();
    this.waterfallGroup.removeFromParent();
    this.waterfallGroup.clear();
    this.outdoorSceneryGroup.removeFromParent();
    this.outdoorSceneryGroup.clear();

    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;

    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.length = 0;

    for (const mesh of this.ownedInstancedMeshes) {
      mesh.dispose();
    }
    this.ownedInstancedMeshes.length = 0;
  }

  private trackGeometry<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private trackMaterial<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }

  private trackInstancedMesh<T extends THREE.InstancedMesh>(mesh: T): T {
    this.ownedInstancedMeshes.push(mesh);
    return mesh;
  }

  private trackMineMaterial(
    params: THREE.MeshStandardMaterialParameters
  ): THREE.MeshStandardMaterial {
    const mat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        ...params,
        transparent: true,
        opacity: 1,
        depthWrite: true,
      })
    );
    this.mineFadeMaterials.push(mat);
    return mat;
  }

  private trackOutdoorMaterial(
    params: THREE.MeshStandardMaterialParameters
  ): THREE.MeshStandardMaterial {
    const mat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        ...params,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.outdoorFadeMaterials.push(mat);
    return mat;
  }

  private async loadTimberLatticeGlbs(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s36-timber-lattice-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this.timberLatticeAsset = asset;
    // GLB world bounds are 2.56m wide (X) by 3.38m tall (Y) with base at y=0.
    for (const placement of this.timberFramePlacements) {
      const inst = asset.create();
      if (!inst) continue;
      inst.position.set(placement.x, placement.y, placement.z);
      inst.rotation.y = placement.ry ?? 0;
      inst.scale.set(placement.spanX / 2.56, placement.height / 3.38, 1);
      placement.parent.add(inst);
      this.timberLatticeInstances.push(inst);
    }
    if (this.timberLatticeInstances.length > 0) {
      for (const mesh of this.proceduralTimberMeshes) {
        mesh.visible = false;
      }
    }
  }

  private startGlbLoad(raftGlbUrl?: string): void {
    const loaderPromise =
      typeof raftGlbUrl === 'string' && raftGlbUrl.length > 0
        ? loadStory35RaftAsset(raftGlbUrl)
        : loadStory35RaftAsset();

    void loaderPromise
      .then((asset) => {
        if (this.disposed) {
          asset.dispose();
          return;
        }
        this.glbAsset = asset;
        this.raftRoots.northKitchen.add(asset.fryerRaft);
        this.raftRoots.southKitchen.add(asset.prepRaft);
        this.fallbackGroups.northKitchen.visible = false;
        this.fallbackGroups.southKitchen.visible = false;
        this.glbLoadStatus = 'loaded';
        this.glbLoadError = null;
      })
      .catch((error: unknown) => {
        if (this.disposed) return;
        this.glbLoadStatus = 'failed';
        this.glbLoadError = error instanceof Error ? error.message : String(error);
      });
  }

  private startSupplyGlbLoad(supplyRaftGlbUrl?: string): void {
    const loaderPromise =
      typeof supplyRaftGlbUrl === 'string' && supplyRaftGlbUrl.length > 0
        ? loadStory36SupplyRaftAsset(supplyRaftGlbUrl)
        : loadStory36SupplyRaftAsset();

    void loaderPromise
      .then((asset) => {
        if (this.disposed) {
          asset.dispose();
          return;
        }
        this.supplyGlbAsset = asset;
        this.raftRoots.supplyPlatform.add(asset.supplyRaft);
        this.fallbackGroups.supplyPlatform.visible = false;
        this.supplyGlbLoadStatus = 'loaded';
        this.supplyGlbLoadError = null;
      })
      .catch((error: unknown) => {
        if (this.disposed) return;
        this.supplyGlbLoadStatus = 'failed';
        this.supplyGlbLoadError = error instanceof Error ? error.message : String(error);
      });
  }

  private createRaftRoot(groupId: Story36GroupId): {
    raftRoot: THREE.Group;
    fallbackGroup: THREE.Group;
  } {
    const initialOffset = STORY36_INITIAL_WORLD_OFFSETS_DEV[groupId];
    const rect = STORY36_LOCAL_FLOOR_RECTS_DEV[groupId];

    const raftRoot = new THREE.Group();
    raftRoot.name = `story36_raft_root_${groupId}`;
    raftRoot.position.set(initialOffset.x, initialOffset.y, initialOffset.z);
    this.raftsContainer.add(raftRoot);

    const fallbackGroup = this.buildProceduralBambooShell(groupId, rect);
    raftRoot.add(fallbackGroup);

    const foamGroup = this.buildRaftFoamCollar(groupId, rect);
    raftRoot.add(foamGroup);
    this.foamCollars.push({
      group: foamGroup,
      phaseOffset: groupId === 'northKitchen' ? 0.4 : groupId === 'southKitchen' ? 1.9 : 3.2,
    });

    return { raftRoot, fallbackGroup };
  }

  /** Builds a procedural bamboo raft shell whose walkable top surface rests exactly at y = 0. */
  private buildProceduralBambooShell(
    groupId: Story36GroupId,
    rect: Story36FloorRectDev
  ): THREE.Group {
    const shell = new THREE.Group();
    shell.name = `story36_fallback_bamboo_shell_${groupId}`;

    const logMatA = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x9e5f2a,
        roughness: 0.76,
        metalness: 0.04,
      })
    );
    const logMatB = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x8c5020,
        roughness: 0.78,
        metalness: 0.04,
      })
    );
    const crossTieMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x582e14,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    const ropeMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xbfa070,
        roughness: 0.9,
        metalness: 0.0,
      })
    );

    const logRadius = 0.088;
    const pitch = 0.175;
    const count = Math.max(4, Math.floor((rect.width - 0.06) / pitch));
    const usableSpan = (count - 1) * pitch;
    const startX = -usableSpan / 2;

    const logGeo = this.trackGeometry(
      new THREE.CylinderGeometry(logRadius, logRadius, rect.depth, 10)
    );
    logGeo.rotateX(Math.PI / 2);

    const logCenterY = -logRadius;
    const countA = Math.ceil(count / 2);
    const countB = count - countA;

    const meshA = this.trackInstancedMesh(new THREE.InstancedMesh(logGeo, logMatA, countA));
    const meshB = this.trackInstancedMesh(new THREE.InstancedMesh(logGeo, logMatB, countB));
    meshA.castShadow = true;
    meshA.receiveShadow = true;
    meshB.castShadow = true;
    meshB.receiveShadow = true;

    let idxA = 0;
    let idxB = 0;
    for (let i = 0; i < count; i++) {
      this.scratchDummy.position.set(startX + i * pitch, logCenterY, 0);
      this.scratchDummy.rotation.set(0, 0, 0);
      this.scratchDummy.scale.set(1, 1, 1);
      this.scratchDummy.updateMatrix();
      if (i % 2 === 0) {
        meshA.setMatrixAt(idxA++, this.scratchDummy.matrix);
      } else {
        meshB.setMatrixAt(idxB++, this.scratchDummy.matrix);
      }
    }
    meshA.instanceMatrix.needsUpdate = true;
    meshB.instanceMatrix.needsUpdate = true;
    shell.add(meshA, meshB);

    // Flush dark-brown under-frame cross-beams below the logs (never above y = 0).
    const beamWidth = Math.max(0.4, rect.width - 0.16);
    const beamGeo = this.trackGeometry(new THREE.BoxGeometry(beamWidth, 0.09, 0.18));
    const beamZOffsets = [-rect.depth * 0.34, 0, rect.depth * 0.34];
    for (const zPos of beamZOffsets) {
      const beam = new THREE.Mesh(beamGeo, crossTieMat);
      beam.position.set(0, -0.195, zPos);
      beam.castShadow = true;
      beam.receiveShadow = true;
      shell.add(beam);
    }

    // Low perimeter rope lashing straps flush with top edges so walking lanes remain completely open.
    const ropeWidth = Math.max(0.5, rect.width - 0.06);
    const ropeGeo = this.trackGeometry(new THREE.BoxGeometry(ropeWidth, 0.045, 0.075));
    const ropeInsetZ = rect.depth / 2 - 0.22;
    for (const zSign of [-1, 1] as const) {
      const ropeBand = new THREE.Mesh(ropeGeo, ropeMat);
      ropeBand.position.set(0, -0.022, zSign * ropeInsetZ);
      ropeBand.receiveShadow = true;
      shell.add(ropeBand);
    }

    // Side binding trim rods sitting just under the east/west edge logs.
    const sideTieGeo = this.trackGeometry(new THREE.BoxGeometry(0.11, 0.08, rect.depth - 0.08));
    for (const xSign of [-1, 1] as const) {
      const sideTie = new THREE.Mesh(sideTieGeo, crossTieMat);
      sideTie.position.set(xSign * (rect.width / 2 - 0.08), -0.125, 0);
      sideTie.receiveShadow = true;
      shell.add(sideTie);
    }

    return shell;
  }

  private buildRaftFoamCollar(
    groupId: Story36GroupId,
    rect: Story36FloorRectDev
  ): THREE.Group {
    const foamGroup = new THREE.Group();
    foamGroup.name = `story36_raft_foam_${groupId}`;

    const pad = 0.16;
    const barThick = 0.14;
    const h = 0.025;
    const barCenterZOffset = rect.depth / 2 + pad * 0.55;
    const innerSpanZ = Math.max(0.2, (barCenterZOffset - barThick * 0.5) * 2);

    const northSouthGeo = this.trackGeometry(
      new THREE.BoxGeometry(rect.width + pad * 2, h, barThick)
    );
    const eastWestGeo = this.trackGeometry(
      new THREE.BoxGeometry(barThick, h, innerSpanZ)
    );

    const northBar = new THREE.Mesh(northSouthGeo, this.foamMat);
    northBar.position.set(0, WATER_Y + 0.035, -barCenterZOffset);
    const southBar = new THREE.Mesh(northSouthGeo, this.foamMat);
    southBar.position.set(0, WATER_Y + 0.035, barCenterZOffset);

    const westBar = new THREE.Mesh(eastWestGeo, this.foamMat);
    westBar.position.set(-(rect.width / 2 + pad * 0.55), WATER_Y + 0.035, 0);
    const eastBar = new THREE.Mesh(eastWestGeo, this.foamMat);
    eastBar.position.set(rect.width / 2 + pad * 0.55, WATER_Y + 0.035, 0);

    for (const bar of [northBar, southBar, westBar, eastBar]) {
      bar.renderOrder = 1;
    }
    foamGroup.add(northBar, southBar, westBar, eastBar);
    return foamGroup;
  }

  private buildWaterGroup(): {
    group: THREE.Group;
    surfaceMat: THREE.MeshStandardMaterial;
    streakMat: THREE.MeshStandardMaterial;
    streakMesh: THREE.InstancedMesh;
  } {
    const group = new THREE.Group();
    group.name = 'story36_water_group';

    const bedMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x0b394d,
        roughness: 0.95,
        metalness: 0.0,
      })
    );
    const bedGeo = this.trackGeometry(new THREE.PlaneGeometry(36, 26));
    bedGeo.rotateX(-Math.PI / 2);
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.position.set(1.5, -1.65, 0);
    bed.receiveShadow = true;
    group.add(bed);

    const surfaceMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: MINE_WATER_BASE.clone(),
        emissive: MINE_WATER_EMISSIVE.clone(),
        emissiveIntensity: 0.24,
        roughness: 0.26,
        metalness: 0.08,
        transparent: true,
        opacity: 0.92,
      })
    );
    const surfaceGeo = this.trackGeometry(new THREE.PlaneGeometry(36, 24));
    surfaceGeo.rotateX(-Math.PI / 2);
    const surface = new THREE.Mesh(surfaceGeo, surfaceMat);
    surface.position.set(1.5, WATER_Y, 0);
    surface.receiveShadow = true;
    group.add(surface);

    const streakMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x99f6ff,
        emissive: 0x67e8f9,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.0,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const streakGeo = this.trackGeometry(new THREE.PlaneGeometry(1, 1));
    streakGeo.rotateX(-Math.PI / 2);

    const streakMesh = this.trackInstancedMesh(new THREE.InstancedMesh(streakGeo, streakMat, CURRENT_STREAK_COUNT));
    streakMesh.name = 'story36_water_current_streaks';
    streakMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    streakMesh.renderOrder = 1;

    for (let i = 0; i < CURRENT_STREAK_COUNT; i++) {
      const zBand = -6.0 + ((i * 1.37) % 12.6);
      this.currentSeeds.push({
        baseX: WATER_MIN_X + ((i * 3.91) % WATER_SPAN_X),
        z: zBand,
        length: 1.3 + (i % 4) * 0.45,
        thickness: 0.07 + (i % 3) * 0.025,
        speed: 1.35 + (i % 5) * 0.22,
        phase: (i * 0.73) % (Math.PI * 2),
      });
    }

    group.add(streakMesh);
    return { group, surfaceMat, streakMat, streakMesh };
  }

  private buildMineSceneryGroup(): {
    group: THREE.Group;
    northSection: THREE.Group;
    westSection: THREE.Group;
    eastSection: THREE.Group;
    southWall: THREE.Group;
  } {
    const group = new THREE.Group();
    group.name = 'story36_mine_scenery_group';

    const amberCliffA = this.trackMineMaterial({
      color: 0x6e4420,
      roughness: 0.92,
      metalness: 0.03,
    });
    const amberCliffB = this.trackMineMaterial({
      color: 0x583416,
      roughness: 0.94,
      metalness: 0.03,
    });
    const stoneWallMat = this.trackMineMaterial({
      color: 0x3a3532,
      roughness: 0.9,
      metalness: 0.04,
    });
    const stoneTrimMat = this.trackMineMaterial({
      color: 0x4a443e,
      roughness: 0.88,
      metalness: 0.04,
    });
    const timberMat = this.trackMineMaterial({
      color: 0x522e14,
      roughness: 0.86,
      metalness: 0.02,
    });
    const ropeMat = this.trackMineMaterial({
      color: 0xa88452,
      roughness: 0.92,
      metalness: 0.0,
    });
    const crystalBlueMat = this.trackMineMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.44,
      roughness: 0.22,
      metalness: 0.16,
    });
    const crystalCyanMat = this.trackMineMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.48,
      roughness: 0.2,
      metalness: 0.18,
    });
    const crystalVioletMat = this.trackMineMaterial({
      color: 0x7c3aed,
      emissive: 0x5b21b6,
      emissiveIntensity: 0.36,
      roughness: 0.25,
      metalness: 0.14,
    });
    const propGreenMat = this.trackMineMaterial({
      color: 0x587d32,
      roughness: 0.82,
    });
    const lifebuoyMat = this.trackMineMaterial({
      color: 0xdc2626,
      roughness: 0.65,
    });
    const torchEmberMat = this.trackMineMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      roughness: 0.4,
    });

    const northSection = new THREE.Group();
    northSection.name = 'story36_mine_north_cliffs';
    const westSection = new THREE.Group();
    westSection.name = 'story36_mine_west_cliffs';
    const eastSection = new THREE.Group();
    eastSection.name = 'story36_mine_east_cliffs';
    const southWall = new THREE.Group();
    southWall.name = 'story36_mine_south_retaining_wall';

    group.add(northSection, westSection, eastSection, southWall);

    const blockGeo = this.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
    const prismGeo = this.trackGeometry(new THREE.CylinderGeometry(0.18, 0.28, 1.35, 6));
    const spireGeo = this.trackGeometry(new THREE.ConeGeometry(0.22, 0.85, 6));
    const beamGeo = this.trackGeometry(new THREE.CylinderGeometry(0.11, 0.12, 1, 8));
    const torusGeo = this.trackGeometry(new THREE.TorusGeometry(0.28, 0.08, 8, 16));
    const stoolGeo = this.trackGeometry(new THREE.CylinderGeometry(0.2, 0.18, 0.36, 10));
    const tableGeo = this.trackGeometry(new THREE.CylinderGeometry(0.55, 0.5, 0.14, 12));

    const addBox = (
      parent: THREE.Group,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      ry = 0
    ): void => addScaledBoxMesh(parent, blockGeo, mat, x, y, z, sx, sy, sz, ry);

    const addCrystalCluster = (
      parent: THREE.Group,
      baseX: number,
      baseY: number,
      baseZ: number,
      scaleFactor: number,
      primaryMat: THREE.Material,
      accentMat: THREE.Material
    ): void => {
      const cluster = new THREE.Group();
      cluster.position.set(baseX, baseY, baseZ);

      const offsets: readonly [number, number, number, number, number, number, boolean][] = [
        [0, 0.55, 0, 0.12, 0.2, -0.08, true],
        [-0.28, 0.38, 0.16, 0.34, 0.7, 0.25, false],
        [0.26, 0.42, -0.14, -0.28, -0.5, -0.32, true],
        [0.05, 0.32, 0.28, 0.42, 0.1, 0.12, false],
      ];

      for (const [ox, oy, oz, rx, ry, rz, usePrimary] of offsets) {
        const shaft = new THREE.Mesh(prismGeo, usePrimary ? primaryMat : accentMat);
        shaft.position.set(ox * scaleFactor, oy * scaleFactor, oz * scaleFactor);
        shaft.rotation.set(rx, ry, rz);
        shaft.scale.setScalar(scaleFactor);
        cluster.add(shaft);

        const tip = new THREE.Mesh(spireGeo, usePrimary ? accentMat : primaryMat);
        tip.position.set(0, 0.92, 0);
        shaft.add(tip);
      }

      parent.add(cluster);
    };

    const addTimberFrame = (
      parent: THREE.Group,
      x: number,
      y: number,
      z: number,
      height: number,
      spanX: number,
      ry = 0
    ): void => {
      this.timberFramePlacements.push({ parent, x, y, z, height, spanX, ry });
      for (const dx of [-spanX / 2, spanX / 2]) {
        const post = new THREE.Mesh(beamGeo, timberMat);
        post.position.set(x + dx, y + height / 2, z);
        post.scale.set(1, height, 1);
        post.castShadow = true;
        this.proceduralTimberMeshes.push(post);
        parent.add(post);
      }
      const header = new THREE.Mesh(beamGeo, timberMat);
      header.position.set(x, y + height, z);
      header.rotation.z = Math.PI / 2;
      header.scale.set(1, spanX + 0.5, 1);
      header.castShadow = true;
      this.proceduralTimberMeshes.push(header);
      parent.add(header);

      const braceLen = Math.hypot(spanX * 0.48, height * 0.45);
      const diagAngle = Math.atan2(height * 0.45, spanX * 0.48);
      for (const sign of [-1, 1] as const) {
        const brace = new THREE.Mesh(beamGeo, ropeMat);
        brace.position.set(x + sign * (spanX * 0.25), y + height * 0.72, z);
        brace.rotation.z = sign * (Math.PI / 2 - diagAngle);
        brace.scale.set(0.55, braceLen, 0.55);
        this.proceduralTimberMeshes.push(brace);
        parent.add(brace);
      }
    };

    // North canyon stone curb + stepped amber cliffs (strictly north of z = -6.15).
    addBox(northSection, stoneWallMat, 1.5, 0.1, SAFE_NORTH_Z - 0.75, 19.5, 1.8, 1.1);
    addBox(northSection, stoneTrimMat, 1.5, 1.05, SAFE_NORTH_Z - 0.75, 19.6, 0.22, 1.24);
    addBox(northSection, amberCliffA, -5.8, 1.15, SAFE_NORTH_Z - 2.35, 6.2, 3.8, 2.8, 0.08);
    addBox(northSection, amberCliffB, 0.8, 1.4, SAFE_NORTH_Z - 2.65, 6.8, 4.4, 3.0, -0.04);
    addBox(northSection, amberCliffA, 7.6, 1.2, SAFE_NORTH_Z - 2.35, 6.4, 3.9, 2.8, -0.09);

    addTimberFrame(northSection, -5.4, 0.95, SAFE_NORTH_Z - 0.88, 2.4, 2.8, 0);
    addTimberFrame(northSection, 1.5, 1.0, SAFE_NORTH_Z - 0.9, 2.6, 3.4, 0);
    addTimberFrame(northSection, 7.6, 0.95, SAFE_NORTH_Z - 0.88, 2.4, 2.8, 0);

    addCrystalCluster(northSection, -3.4, 1.15, SAFE_NORTH_Z - 1.25, 0.92, crystalBlueMat, crystalCyanMat);
    addCrystalCluster(northSection, 4.8, 1.2, SAFE_NORTH_Z - 1.3, 1.05, crystalBlueMat, crystalVioletMat);
    addCrystalCluster(northSection, 9.2, 1.15, SAFE_NORTH_Z - 1.25, 0.85, crystalCyanMat, crystalBlueMat);

    // West bank mine cliffs + decorative non-walkable dining alcove + crystals (x <= SAFE_WEST_X).
    addBox(westSection, stoneWallMat, SAFE_WEST_X - 1.2, -0.1, -0.4, 2.0, 1.5, 10.2);
    addBox(westSection, amberCliffA, SAFE_WEST_X - 2.9, 1.05, -2.5, 3.2, 3.5, 5.4, 0.12);
    addBox(westSection, amberCliffB, SAFE_WEST_X - 3.1, 1.15, 3.2, 3.5, 3.7, 5.0, -0.1);
    addTimberFrame(westSection, SAFE_WEST_X - 1.15, 0.65, -2.6, 2.3, 2.1, Math.PI / 2);
    addCrystalCluster(westSection, SAFE_WEST_X - 1.45, 0.65, -4.4, 1.15, crystalBlueMat, crystalCyanMat);
    addCrystalCluster(westSection, SAFE_WEST_X - 1.35, 0.65, 1.8, 0.95, crystalVioletMat, crystalCyanMat);

    // Decorative west dining island alcove on stone terrace (strictly outside movement envelope).
    addBox(westSection, stoneTrimMat, SAFE_WEST_X - 1.55, 0.02, 4.6, 2.4, 0.25, 2.5);
    const westTable = new THREE.Mesh(tableGeo, propGreenMat);
    westTable.position.set(SAFE_WEST_X - 1.55, 0.56, 4.6);
    westSection.add(westTable);
    const westStool = new THREE.Mesh(stoolGeo, timberMat);
    westStool.position.set(SAFE_WEST_X - 1.55, 0.34, 3.75);
    westSection.add(westStool);
    const torchPost = new THREE.Mesh(beamGeo, timberMat);
    torchPost.position.set(SAFE_WEST_X - 0.72, 0.56, 3.6);
    torchPost.scale.set(0.7, 0.92, 0.7);
    westSection.add(torchPost);
    const torchCone = new THREE.Mesh(spireGeo, torchEmberMat);
    torchCone.position.set(SAFE_WEST_X - 0.72, 1.12, 3.6);
    torchCone.scale.set(0.55, 0.45, 0.55);
    westSection.add(torchCone);

    // East bank mine cliffs + crystals + lifebuoy alcove (x >= SAFE_EAST_X).
    addBox(eastSection, stoneWallMat, SAFE_EAST_X + 1.2, -0.1, -0.2, 2.0, 1.5, 10.6);
    addBox(eastSection, amberCliffA, SAFE_EAST_X + 2.9, 1.05, -2.8, 3.2, 3.5, 5.2, -0.1);
    addBox(eastSection, amberCliffB, SAFE_EAST_X + 3.0, 1.15, 3.0, 3.4, 3.6, 5.4, 0.08);
    addTimberFrame(eastSection, SAFE_EAST_X + 1.15, 0.65, 2.6, 2.2, 2.0, -Math.PI / 2);
    addCrystalCluster(eastSection, SAFE_EAST_X + 1.35, 0.65, -3.1, 1.05, crystalBlueMat, crystalCyanMat);
    addCrystalCluster(eastSection, SAFE_EAST_X + 1.45, 0.65, 0.8, 0.85, crystalCyanMat, crystalVioletMat);

    const lifebuoy = new THREE.Mesh(torusGeo, lifebuoyMat);
    lifebuoy.position.set(SAFE_EAST_X + 0.12, 0.45, -1.3);
    lifebuoy.rotation.y = Math.PI / 2;
    eastSection.add(lifebuoy);

    // Low foreground dark-stone retaining wall along bottom of frame (z >= SAFE_SOUTH_Z).
    addBox(southWall, stoneWallMat, 1.5, -0.35, SAFE_SOUTH_Z + 0.85, 21.0, 1.25, 1.3);
    addBox(southWall, stoneTrimMat, 1.5, 0.3, SAFE_SOUTH_Z + 0.85, 21.2, 0.16, 1.42);
    for (let x = -5.5; x <= 8.5; x += 3.5) {
      const bollard = new THREE.Mesh(beamGeo, timberMat);
      bollard.position.set(x, 0.46, SAFE_SOUTH_Z + 0.35);
      bollard.scale.set(0.85, 0.48, 0.85);
      southWall.add(bollard);
    }

    return { group, northSection, westSection, eastSection, southWall };
  }

  private buildWaterfallGroup(): {
    group: THREE.Group;
    streakMat: THREE.MeshStandardMaterial;
    streakMesh: THREE.InstancedMesh;
    mistMat: THREE.MeshStandardMaterial;
    mistMesh: THREE.InstancedMesh;
  } {
    const group = new THREE.Group();
    group.name = 'story36_waterfall_transition_group';

    const mainCurtainMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.36,
        roughness: 0.25,
        metalness: 0.0,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const veilCurtainMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0xbae6fd,
        emissiveIntensity: 0.3,
        roughness: 0.3,
        metalness: 0.0,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    this.waterfallCurtainMats.push(mainCurtainMat, veilCurtainMat);

    const curtainGeo = this.trackGeometry(new THREE.PlaneGeometry(24, 5.2));
    const mainCurtain = new THREE.Mesh(curtainGeo, mainCurtainMat);
    mainCurtain.position.set(1.5, 2.05, SAFE_NORTH_Z - 0.32);
    mainCurtain.rotation.x = 0.16;
    mainCurtain.renderOrder = 2;

    const veilCurtain = new THREE.Mesh(curtainGeo, veilCurtainMat);
    veilCurtain.position.set(1.5, 1.85, SAFE_NORTH_Z - 0.14);
    veilCurtain.rotation.x = 0.22;
    veilCurtain.renderOrder = 3;
    group.add(mainCurtain, veilCurtain);

    const streakMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf0f9ff,
        emissive: 0xe0f2fe,
        emissiveIntensity: 0.42,
        roughness: 0.25,
        metalness: 0.0,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const streakGeo = this.trackGeometry(new THREE.PlaneGeometry(1, 1));
    const streakMesh = this.trackInstancedMesh(new THREE.InstancedMesh(streakGeo, streakMat, WATERFALL_STREAK_COUNT));
    streakMesh.name = 'story36_waterfall_streaks';
    streakMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    streakMesh.renderOrder = 4;

    for (let i = 0; i < WATERFALL_STREAK_COUNT; i++) {
      const tX = i / Math.max(1, WATERFALL_STREAK_COUNT - 1);
      this.waterfallStreakSeeds.push({
        x: -9.5 + tX * 22.0 + ((i % 3) - 1) * 0.18,
        zOffset: (i % 4) * 0.08,
        length: 0.95 + (i % 4) * 0.45,
        width: 0.12 + (i % 3) * 0.06,
        speed: 4.8 + (i % 5) * 0.55,
        phase: (i * 0.61) % 1,
      });
    }
    group.add(streakMesh);

    const mistMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xbaf0ff,
        emissiveIntensity: 0.28,
        roughness: 0.5,
        metalness: 0.0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const mistGeo = this.trackGeometry(new THREE.DodecahedronGeometry(1, 0));
    const mistMesh = this.trackInstancedMesh(new THREE.InstancedMesh(mistGeo, mistMat, WATERFALL_MIST_COUNT));
    mistMesh.name = 'story36_waterfall_splash_mist';
    mistMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mistMesh.renderOrder = 5;

    for (let i = 0; i < WATERFALL_MIST_COUNT; i++) {
      const tX = i / Math.max(1, WATERFALL_MIST_COUNT - 1);
      this.waterfallMistSeeds.push({
        x: -9.2 + tX * 21.4,
        baseY: -0.14 + (i % 3) * 0.2,
        baseZ: SAFE_NORTH_Z - 0.04 - (i % 4) * 0.22,
        radius: 0.42 + (i % 4) * 0.18,
        driftSpeed: 1.9 + (i % 3) * 0.55,
        phase: (i * 0.89) % (Math.PI * 2),
      });
    }
    group.add(mistMesh);

    group.visible = false;
    return { group, streakMat, streakMesh, mistMat, mistMesh };
  }

  private buildOutdoorSceneryGroup(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'story36_outdoor_scenery_group';

    const ochreCliffA = this.trackOutdoorMaterial({
      color: 0x9a6234,
      roughness: 0.9,
      metalness: 0.02,
    });
    const ochreCliffB = this.trackOutdoorMaterial({
      color: 0xb4763e,
      roughness: 0.88,
      metalness: 0.02,
    });
    const mossTopMat = this.trackOutdoorMaterial({
      color: 0x65a30d,
      roughness: 0.85,
    });
    const leafMatA = this.trackOutdoorMaterial({
      color: 0x4d9a34,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    const leafMatB = this.trackOutdoorMaterial({
      color: 0x65a30d,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    const lilyMatA = this.trackOutdoorMaterial({
      color: 0x7bc043,
      roughness: 0.6,
    });
    const lilyMatB = this.trackOutdoorMaterial({
      color: 0x5c992d,
      roughness: 0.64,
    });
    const flowerPinkMat = this.trackOutdoorMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 0.22,
      roughness: 0.48,
    });
    const flowerGoldMat = this.trackOutdoorMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.2,
      roughness: 0.45,
    });
    const picnicWoodMat = this.trackOutdoorMaterial({
      color: 0x854d0e,
      roughness: 0.82,
    });

    const bankBlockGeo = this.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
    const addBankTerrace = (
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      ry = 0
    ): void => addScaledBoxMesh(group, bankBlockGeo, mat, x, y, z, sx, sy, sz, ry);

    // North outdoor ochre riverbank ledges (strictly z <= SAFE_NORTH_Z - 0.5).
    addBankTerrace(ochreCliffA, -6.2, 0.35, SAFE_NORTH_Z - 1.8, 6.4, 1.8, 2.6, 0.06);
    addBankTerrace(ochreCliffB, 0.6, 0.65, SAFE_NORTH_Z - 2.05, 7.6, 2.3, 2.8, -0.04);
    addBankTerrace(ochreCliffA, 7.6, 0.45, SAFE_NORTH_Z - 1.8, 6.8, 1.9, 2.6, -0.08);
    addBankTerrace(mossTopMat, -5.8, 1.28, SAFE_NORTH_Z - 1.8, 5.6, 0.24, 2.1, 0.06);
    addBankTerrace(mossTopMat, 0.6, 1.82, SAFE_NORTH_Z - 2.05, 6.8, 0.26, 2.3, -0.04);
    addBankTerrace(mossTopMat, 7.4, 1.42, SAFE_NORTH_Z - 1.8, 6.0, 0.24, 2.1, -0.08);

    // Outer flanking shore outcrops well outside movement envelope.
    addBankTerrace(ochreCliffB, SAFE_WEST_X - 2.35, 0.4, -2.1, 2.8, 1.9, 4.8, 0.14);
    addBankTerrace(mossTopMat, SAFE_WEST_X - 2.35, 1.38, -2.1, 2.3, 0.22, 4.1, 0.14);
    addBankTerrace(ochreCliffA, SAFE_EAST_X + 2.4, 0.4, 1.8, 2.8, 1.9, 5.2, -0.1);
    addBankTerrace(mossTopMat, SAFE_EAST_X + 2.4, 1.38, 1.8, 2.3, 0.22, 4.4, -0.1);

    // Decorative scenic picnic bench on the upper-left north bank terrace (non-walkable scenery).
    addBankTerrace(picnicWoodMat, -4.4, 1.52, SAFE_NORTH_Z - 1.75, 1.3, 0.1, 0.72, 0.12);
    addBankTerrace(picnicWoodMat, -4.4, 1.42, SAFE_NORTH_Z - 2.25, 1.3, 0.08, 0.26, 0.12);
    addBankTerrace(picnicWoodMat, -4.4, 1.42, SAFE_NORTH_Z - 1.25, 1.3, 0.08, 0.26, 0.12);

    // Broad tropical leaf frond blades arrayed across cliff crowns.
    const leafGeo = this.trackGeometry(new THREE.PlaneGeometry(0.62, 1.75, 1, 3));
    const leafPos = leafGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < leafPos.count; i++) {
      const y = leafPos.getY(i);
      const t = (y + 0.875) / 1.75;
      const taper = Math.sin(t * Math.PI) * 1.15;
      leafPos.setX(i, leafPos.getX(i) * taper);
      leafPos.setY(i, y + 0.875);
      leafPos.setZ(i, t * t * 0.58);
    }
    leafGeo.computeVertexNormals();

    const frondCenters: readonly [number, number, number][] = [
      [-7.6, 1.35, SAFE_NORTH_Z - 1.25],
      [-2.2, 1.75, SAFE_NORTH_Z - 1.45],
      [2.8, 1.82, SAFE_NORTH_Z - 1.5],
      [6.4, 1.42, SAFE_NORTH_Z - 1.25],
      [9.4, 1.36, SAFE_NORTH_Z - 1.4],
      [SAFE_WEST_X - 1.65, 1.36, -3.3],
      [SAFE_WEST_X - 1.85, 1.32, 0.2],
      [SAFE_EAST_X + 1.7, 1.36, 0.4],
      [SAFE_EAST_X + 1.85, 1.32, 3.6],
    ];
    const bladesPerCluster = 6;
    const totalBlades = frondCenters.length * bladesPerCluster;
    const bladesA = this.trackInstancedMesh(new THREE.InstancedMesh(leafGeo, leafMatA, Math.ceil(totalBlades / 2)));
    const bladesB = this.trackInstancedMesh(new THREE.InstancedMesh(leafGeo, leafMatB, Math.floor(totalBlades / 2)));

    let bladeIdxA = 0;
    let bladeIdxB = 0;
    for (let c = 0; c < frondCenters.length; c++) {
      const [cx, cy, cz] = frondCenters[c];
      for (let b = 0; b < bladesPerCluster; b++) {
        const yaw = (b / bladesPerCluster) * Math.PI * 2 + c * 0.4;
        const pitch = 0.52 + (b % 2) * 0.24;
        const scale = 0.82 + ((c + b) % 3) * 0.18;
        this.scratchDummy.position.set(cx, cy, cz);
        this.scratchDummy.rotation.set(pitch, yaw, 0, 'YXZ');
        this.scratchDummy.scale.setScalar(scale);
        this.scratchDummy.updateMatrix();
        if ((c + b) % 2 === 0) {
          bladesA.setMatrixAt(bladeIdxA++, this.scratchDummy.matrix);
        } else {
          bladesB.setMatrixAt(bladeIdxB++, this.scratchDummy.matrix);
        }
      }
    }
    bladesA.instanceMatrix.needsUpdate = true;
    bladesB.instanceMatrix.needsUpdate = true;
    group.add(bladesA, bladesB);

    // Floating notched green lily pads & lotus blossoms along outer shores (outside movement bounds).
    const padGeo = this.trackGeometry(
      new THREE.CylinderGeometry(0.46, 0.44, 0.045, 14, 1, false, 0.25, Math.PI * 1.8)
    );
    const petalGeo = this.trackGeometry(new THREE.ConeGeometry(0.14, 0.22, 6));
    petalGeo.rotateX(Math.PI);

    const lilyPlacements: readonly [number, number, number, boolean][] = [
      [-5.1, SAFE_NORTH_Z - 0.15, 0.9, true],
      [-0.8, SAFE_NORTH_Z - 0.22, 1.05, false],
      [4.5, SAFE_NORTH_Z - 0.12, 0.95, true],
      [8.4, SAFE_NORTH_Z - 0.25, 0.85, false],
      [SAFE_WEST_X - 0.45, -1.6, 1.0, true],
      [SAFE_WEST_X - 0.6, 2.9, 0.88, false],
      [SAFE_EAST_X + 0.45, -2.5, 0.92, false],
      [SAFE_EAST_X + 0.55, 2.2, 1.04, true],
    ];

    for (let i = 0; i < lilyPlacements.length; i++) {
      const [lx, lz, lScale, withFlower] = lilyPlacements[i];
      const pad = new THREE.Mesh(padGeo, i % 2 === 0 ? lilyMatA : lilyMatB);
      pad.position.set(lx, WATER_Y + 0.03, lz);
      pad.rotation.y = i * 1.15;
      pad.scale.setScalar(lScale);
      pad.receiveShadow = true;
      group.add(pad);

      if (withFlower) {
        const outerFlower = new THREE.Mesh(petalGeo, flowerPinkMat);
        outerFlower.position.set(lx, WATER_Y + 0.12, lz);
        outerFlower.scale.set(lScale * 1.25, lScale, lScale * 1.25);
        group.add(outerFlower);

        const stamen = new THREE.Mesh(petalGeo, flowerGoldMat);
        stamen.position.set(lx, WATER_Y + 0.15, lz);
        stamen.scale.set(lScale * 0.55, lScale * 0.65, lScale * 0.55);
        group.add(stamen);
      }
    }

    group.visible = false;
    return group;
  }

  private updateVisualState(): void {
    const p = this.transitionProgress;
    const t = this.simTime;

    const mineWeight = 1 - smoothstep(0.18, 0.82, p);
    const riverWeight = smoothstep(0.22, 0.88, p);
    const waterfallIntensity = p <= 0 || p >= 1 ? 0 : Math.pow(Math.sin(p * Math.PI), 0.75);

    // Smoothly morph water base & emissive tint across mine -> waterfall rapids -> sunlit river.
    if (p < 0.5) {
      const k = smoothstep(0, 0.5, p);
      this.scratchColorA.copy(MINE_WATER_BASE).lerp(WATERFALL_WATER_BASE, k);
      this.scratchColorB.copy(MINE_WATER_EMISSIVE).lerp(WATERFALL_WATER_EMISSIVE, k);
    } else {
      const k = smoothstep(0.5, 1, p);
      this.scratchColorA.copy(WATERFALL_WATER_BASE).lerp(RIVER_WATER_BASE, k);
      this.scratchColorB.copy(WATERFALL_WATER_EMISSIVE).lerp(RIVER_WATER_EMISSIVE, k);
    }
    this.waterSurfaceMat.color.copy(this.scratchColorA);
    this.waterSurfaceMat.emissive.copy(this.scratchColorB);

    // Horizontal water current streaks driven strictly by external simulation seconds.
    const speedBoost = 1 + waterfallIntensity * 1.45;
    this.currentStreakMat.opacity = 0.36 + riverWeight * 0.1 + waterfallIntensity * 0.28;
    for (let i = 0; i < this.currentSeeds.length; i++) {
      const seed = this.currentSeeds[i];
      const wrappedOffset =
        (((seed.baseX - WATER_MIN_X + t * seed.speed * speedBoost) % WATER_SPAN_X) +
          WATER_SPAN_X) %
        WATER_SPAN_X;
      const xPos = WATER_MIN_X + wrappedOffset;
      const zSway = seed.z + Math.sin(t * 1.1 + seed.phase) * 0.14;
      const pulse = 0.85 + Math.sin(t * 2.1 + seed.phase) * 0.15;

      this.scratchDummy.position.set(xPos, WATER_Y + 0.016 + (i % 4) * 0.002, zSway);
      this.scratchDummy.rotation.set(0, 0, 0);
      this.scratchDummy.scale.set(
        seed.length * (1 + waterfallIntensity * 0.45),
        1,
        seed.thickness * pulse
      );
      this.scratchDummy.updateMatrix();
      this.currentStreakMesh.setMatrixAt(i, this.scratchDummy.matrix);
    }
    this.currentStreakMesh.instanceMatrix.needsUpdate = true;

    // Gentle foam shimmer around raft waterlines only (never moving raft roots or local deck Y).
    this.foamMat.opacity = 0.62 + waterfallIntensity * 0.25;
    for (const collar of this.foamCollars) {
      const scaleX = 1 + Math.sin(t * 2.4 + collar.phaseOffset) * 0.015;
      const scaleZ = 1 + Math.cos(t * 2.1 + collar.phaseOffset) * 0.018;
      collar.group.scale.set(scaleX, 1, scaleZ);
    }

    // Mine scenery fade & gentle bank parting during waterfall exit.
    this.mineSceneryGroup.visible = mineWeight > 0.005;
    if (this.mineSceneryGroup.visible) {
      const mineDepthWrite = mineWeight > 0.85;
      for (const mat of this.mineFadeMaterials) {
        mat.opacity = mineWeight;
        if (mat.depthWrite !== mineDepthWrite) {
          mat.depthWrite = mineDepthWrite;
        }
      }
      const retreat = 1 - mineWeight;
      this.mineNorthSection.position.set(0, -retreat * 0.9, -retreat * 1.15);
      this.mineWestSection.position.set(-retreat * 1.3, -retreat * 0.95, 0);
      this.mineEastSection.position.set(retreat * 1.3, -retreat * 0.95, 0);
      this.mineSouthWall.position.set(0, -retreat * 0.8, retreat * 0.9);
    }

    // Waterfall transition curtain, falling streaks, and splash mist driven by progress & simTime.
    this.waterfallGroup.visible = waterfallIntensity > 0.005;
    if (this.waterfallGroup.visible) {
      this.waterfallCurtainMats[0].opacity = waterfallIntensity * 0.62;
      this.waterfallCurtainMats[1].opacity = waterfallIntensity * 0.44;
      this.waterfallStreakMat.opacity = waterfallIntensity * 0.82;
      // Cap mist opacity at <= 0.28 so overlapping particles never obstruct ingredient icons on counters
      this.waterfallMistMat.opacity = waterfallIntensity * 0.28;

      const fallHeight = 4.6;
      const baseTopY = 4.35;
      for (let i = 0; i < this.waterfallStreakSeeds.length; i++) {
        const s = this.waterfallStreakSeeds[i];
        const fallFraction = (((s.phase + t * s.speed * 0.22) % 1) + 1) % 1;
        const yPos = baseTopY - fallFraction * fallHeight;
        const zPos = SAFE_NORTH_Z - 0.28 + fallFraction * 0.44 + s.zOffset;

        this.scratchDummy.position.set(s.x, yPos, zPos);
        this.scratchDummy.rotation.set(0.18, 0, 0);
        this.scratchDummy.scale.set(
          s.width,
          s.length * (0.65 + waterfallIntensity * 0.45),
          1
        );
        this.scratchDummy.updateMatrix();
        this.waterfallStreakMesh.setMatrixAt(i, this.scratchDummy.matrix);
      }
      this.waterfallStreakMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < this.waterfallMistSeeds.length; i++) {
        const m = this.waterfallMistSeeds[i];
        const cycle = (((t * m.driftSpeed * 0.35 + m.phase) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const swell = 0.72 + Math.sin(cycle) * 0.28;
        const zPulse = Math.cos(cycle) * 0.24;

        this.scratchDummy.position.set(
          m.x + Math.sin(cycle * 0.5) * 0.22,
          m.baseY + Math.abs(Math.sin(cycle)) * 0.32,
          m.baseZ + zPulse
        );
        this.scratchDummy.rotation.set(cycle * 0.4, cycle * 0.6, 0);
        const r = m.radius * swell * (0.6 + waterfallIntensity * 0.55);
        this.scratchDummy.scale.set(r * 1.35, r * 0.75, r * 1.15);
        this.scratchDummy.updateMatrix();
        this.waterfallMistMesh.setMatrixAt(i, this.scratchDummy.matrix);
      }
      this.waterfallMistMesh.instanceMatrix.needsUpdate = true;
    }

    // Outdoor river bank fade-in & subtle emergence into resting level.
    this.outdoorSceneryGroup.visible = riverWeight > 0.005;
    if (this.outdoorSceneryGroup.visible) {
      const outdoorDepthWrite = riverWeight > 0.85;
      for (const mat of this.outdoorFadeMaterials) {
        mat.opacity = riverWeight;
        if (mat.depthWrite !== outdoorDepthWrite) {
          mat.depthWrite = outdoorDepthWrite;
        }
      }
      this.outdoorSceneryGroup.position.set(0, -(1 - riverWeight) * 0.65, 0);
    }
  }
}
