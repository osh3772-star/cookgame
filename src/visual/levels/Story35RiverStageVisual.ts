import * as THREE from 'three';
import {
  STORY35_MOVEMENT_BOUNDS_DEV,
  STORY35_RAFT_INITIAL_OFFSETS_DEV,
  STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV,
  STORY35_VIEW_BOUNDS_DEV,
  type Story35RaftId,
  type Story35RaftOffset,
} from './Story35KitchenLayout';
import { loadStory35RaftAsset, type Story35RaftAsset } from './Story35RaftAsset';

export type Story35RiverGlbLoadStatus = 'loading' | 'loaded' | 'failed' | 'disposed';

interface WaterStreakEntry {
  readonly mesh: THREE.Mesh;
  readonly baseX: number;
  readonly speed: number;
  readonly phase: number;
}

interface FoamPulseEntry {
  readonly mesh: THREE.Mesh;
  readonly phase: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly scaleZ: number;
}

const WATER_SURFACE_Y = -0.48;
const DECK_THICKNESS = 0.16;
const PLANK_COUNT = 11;
const PLANK_WIDTH = 0.28;

export class Story35RiverStageVisual {
  public readonly root: THREE.Group;
  public readonly raftRoots: Readonly<Record<Story35RaftId, THREE.Group>>;

  private readonly raftsContainer: THREE.Group;
  private readonly fallbackShells: Record<Story35RaftId, THREE.Group>;
  private readonly foamGroups: Record<Story35RaftId, THREE.Group>;
  private readonly waterGroup: THREE.Group;
  private readonly bankGroup: THREE.Group;
  private readonly waterMaterial: THREE.MeshStandardMaterial;
  private readonly streakMaterial: THREE.MeshStandardMaterial;
  private readonly foamMaterial: THREE.MeshStandardMaterial;
  private readonly waterStreaks: WaterStreakEntry[] = [];
  private readonly foamPulses: FoamPulseEntry[] = [];

  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly ownedTextures = new Set<THREE.Texture>();

  private glbAsset: Story35RaftAsset | null = null;
  private glbLoadStatus: Story35RiverGlbLoadStatus = 'loading';
  private glbLoadError: string | null = null;
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'story35_river_stage_visual_root';

    this.raftsContainer = new THREE.Group();
    this.raftsContainer.name = 'story35_raft_roots';
    this.root.add(this.raftsContainer);

    this.waterMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x168d9a,
        roughness: 0.48,
        metalness: 0.02,
      })
    );
    this.streakMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x63d5d0,
        roughness: 0.42,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    this.foamMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xc8f4ec,
        roughness: 0.72,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      })
    );

    const raftRoots = {
      fryer: this.createRaftRoot('fryer'),
      prep: this.createRaftRoot('prep'),
    };
    this.raftRoots = {
      fryer: raftRoots.fryer.raftRoot,
      prep: raftRoots.prep.raftRoot,
    };
    this.fallbackShells = {
      fryer: raftRoots.fryer.fallbackShell,
      prep: raftRoots.prep.fallbackShell,
    };
    this.foamGroups = {
      fryer: raftRoots.fryer.foamGroup,
      prep: raftRoots.prep.foamGroup,
    };

    this.waterGroup = this.buildWaterGroup();
    this.root.add(this.waterGroup);
    this.bankGroup = this.buildBanksAndFoliage();
    this.root.add(this.bankGroup);

    this.updateWaterAndFoam(0);
    this.startGlbLoad();
  }

  public setRaftPose(raftId: Story35RaftId, pose: Story35RaftOffset): void {
    if (this.disposed || !Object.prototype.hasOwnProperty.call(this.raftRoots, raftId)) return;
    if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.y) || !Number.isFinite(pose.z)) {
      return;
    }
    this.raftRoots[raftId].position.set(pose.x, pose.y, pose.z);
  }

  public setSimulationTime(seconds: number): void {
    if (this.disposed || !Number.isFinite(seconds)) return;
    this.updateWaterAndFoam(seconds);
  }

  public getGlbLoadStatus(): Story35RiverGlbLoadStatus {
    return this.glbLoadStatus;
  }

  public getGlbLoadError(): string | null {
    return this.glbLoadError;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.glbLoadStatus = 'disposed';

    if (this.glbAsset) {
      this.glbAsset.dispose();
      this.glbAsset = null;
    }

    this.root.removeFromParent();
    this.waterGroup.removeFromParent();
    this.waterGroup.clear();
    this.bankGroup.removeFromParent();
    this.bankGroup.clear();
    for (const raftId of ['fryer', 'prep'] as const) {
      this.fallbackShells[raftId].removeFromParent();
      this.fallbackShells[raftId].clear();
      this.foamGroups[raftId].removeFromParent();
      this.foamGroups[raftId].clear();
    }

    for (const texture of this.ownedTextures) texture.dispose();
    for (const material of this.ownedMaterials) material.dispose();
    for (const geometry of this.ownedGeometries) geometry.dispose();
    this.ownedTextures.clear();
    this.ownedMaterials.clear();
    this.ownedGeometries.clear();
  }

  private trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.ownedGeometries.add(geometry);
    return geometry;
  }

  private trackMaterial<T extends THREE.Material>(material: T): T {
    this.ownedMaterials.add(material);
    return material;
  }

  private createRaftRoot(raftId: Story35RaftId): {
    raftRoot: THREE.Group;
    fallbackShell: THREE.Group;
    foamGroup: THREE.Group;
  } {
    const offset = STORY35_RAFT_INITIAL_OFFSETS_DEV[raftId];
    const floor = STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV[raftId];
    const raftRoot = new THREE.Group();
    raftRoot.name = `story35_raft_root_${raftId}`;
    raftRoot.position.set(offset.x, offset.y, offset.z);
    this.raftsContainer.add(raftRoot);

    const fallbackShell = this.buildFallbackShell(raftId, floor.width, floor.depth);
    raftRoot.add(fallbackShell);
    const foamGroup = this.buildFoamGroup(raftId, floor.width, floor.depth);
    raftRoot.add(foamGroup);
    return { raftRoot, fallbackShell, foamGroup };
  }

  private buildFallbackShell(
    raftId: Story35RaftId,
    width: number,
    depth: number
  ): THREE.Group {
    const shell = new THREE.Group();
    shell.name = `story35_fallback_shell_${raftId}`;

    const plankGeometry = this.trackGeometry(
      new THREE.BoxGeometry(width - 0.06, DECK_THICKNESS, PLANK_WIDTH)
    );
    const plankMaterials = [
      0xb85f32,
      0xc66a38,
      0xd0783d,
      0xc26735,
    ].map((color) =>
      this.trackMaterial(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.88,
          flatShading: true,
        })
      )
    );
    const pitch = depth / PLANK_COUNT;
    for (let index = 0; index < PLANK_COUNT; index += 1) {
      const plank = new THREE.Mesh(plankGeometry, plankMaterials[index % plankMaterials.length]);
      plank.position.set(0, -DECK_THICKNESS / 2, -depth / 2 + pitch * (index + 0.5));
      plank.castShadow = true;
      plank.receiveShadow = true;
      shell.add(plank);
    }

    const ropeGeometry = this.trackGeometry(
      new THREE.CylinderGeometry(0.034, 0.034, width * 0.96, 7)
    );
    const ropeMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x70412b, roughness: 0.95 })
    );
    for (const side of [-1, 1] as const) {
      const rope = new THREE.Mesh(ropeGeometry, ropeMaterial);
      rope.rotation.z = Math.PI / 2;
      rope.position.set(0, -0.13, side * (depth / 2 - 0.06));
      shell.add(rope);
    }
    return shell;
  }

  private buildFoamGroup(raftId: Story35RaftId, width: number, depth: number): THREE.Group {
    const group = new THREE.Group();
    group.name = `story35_foam_${raftId}`;
    const geometry = this.trackGeometry(new THREE.SphereGeometry(1, 8, 5));
    const alongX = [-2.2, -0.8, 0.8, 2.2];
    for (const side of [-1, 1] as const) {
      alongX.forEach((x, index) => {
        const mesh = new THREE.Mesh(geometry, this.foamMaterial);
        const scaleX = 0.22 + (index % 2) * 0.03;
        const scaleY = 0.052;
        const scaleZ = 0.095;
        mesh.position.set(
          x * (width / 6.3),
          WATER_SURFACE_Y + 0.085,
          side * (depth / 2 + 0.07)
        );
        mesh.scale.set(scaleX, scaleY, scaleZ);
        group.add(mesh);
        this.foamPulses.push({
          mesh,
          phase: index * 0.85 + (side < 0 ? 0 : Math.PI),
          scaleX,
          scaleY,
          scaleZ,
        });
      });
    }
    return group;
  }

  private buildWaterGroup(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'story35_turquoise_river';
    const envelopeWidth = STORY35_MOVEMENT_BOUNDS_DEV.maxX - STORY35_MOVEMENT_BOUNDS_DEV.minX;
    const envelopeDepth = STORY35_MOVEMENT_BOUNDS_DEV.maxZ - STORY35_MOVEMENT_BOUNDS_DEV.minZ;
    const centerX = (STORY35_MOVEMENT_BOUNDS_DEV.minX + STORY35_MOVEMENT_BOUNDS_DEV.maxX) / 2;
    const centerZ = (STORY35_MOVEMENT_BOUNDS_DEV.minZ + STORY35_MOVEMENT_BOUNDS_DEV.maxZ) / 2;
    const water = new THREE.Mesh(
      this.trackGeometry(new THREE.PlaneGeometry(envelopeWidth + 3.2, envelopeDepth + 3.2)),
      this.waterMaterial
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(centerX, WATER_SURFACE_Y, centerZ);
    water.receiveShadow = true;
    group.add(water);

    const streakGeometry = this.trackGeometry(new THREE.BoxGeometry(0.72, 0.012, 0.035));
    const streakCount = 28;
    const minX = STORY35_MOVEMENT_BOUNDS_DEV.minX - 1.6;
    const maxX = STORY35_MOVEMENT_BOUNDS_DEV.maxX + 1.6;
    const spanX = maxX - minX;
    const minZ = STORY35_MOVEMENT_BOUNDS_DEV.minZ - 1.6;
    const spanZ = envelopeDepth + 3.2;
    for (let index = 0; index < streakCount; index += 1) {
      const phase = index * 1.731;
      const baseX = minX + ((index * 7.13) % spanX);
      const z = minZ + ((index * 1.91) % spanZ);
      const mesh = new THREE.Mesh(streakGeometry, this.streakMaterial);
      mesh.position.set(baseX, WATER_SURFACE_Y + 0.012 + (index % 5) * 0.002, z);
      mesh.rotation.y = Math.sin(phase) * 0.045;
      mesh.renderOrder = 1;
      group.add(mesh);
      this.waterStreaks.push({
        mesh,
        baseX,
        speed: 0.24 + (index % 5) * 0.035,
        phase,
      });
    }
    return group;
  }

  private buildBanksAndFoliage(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'story35_ochre_banks_and_foliage';

    const rockGeometry = this.trackGeometry(new THREE.DodecahedronGeometry(1, 0));
    const rockMaterials = [
      0x94613c,
      0xa97749,
      0x805337,
      0xb18755,
    ].map((color) =>
      this.trackMaterial(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 1,
          flatShading: true,
        })
      )
    );
    const leafShape = new THREE.Shape();
    leafShape.moveTo(-0.58, 0);
    leafShape.quadraticCurveTo(-0.03, 0.34, 0.62, 0.02);
    leafShape.quadraticCurveTo(0.02, -0.28, -0.58, 0);
    const leafGeometry = this.trackGeometry(new THREE.ShapeGeometry(leafShape, 6));
    const leafMaterials = [
      0x31794a,
      0x3c8d50,
      0x4c9a54,
      0x276d48,
    ].map((color) =>
      this.trackMaterial(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.86,
          side: THREE.DoubleSide,
        })
      )
    );

    const viewWidth = STORY35_VIEW_BOUNDS_DEV.maxX - STORY35_VIEW_BOUNDS_DEV.minX;
    const firstX = STORY35_VIEW_BOUNDS_DEV.minX + 1;
    const rockCount = 18;
    const rockStep = (viewWidth - 2) / (rockCount - 1);
    for (const side of [-1, 1] as const) {
      for (let index = 0; index < rockCount; index += 1) {
        const rock = new THREE.Mesh(rockGeometry, rockMaterials[index % rockMaterials.length]);
        const scaleX = 0.68 + (index % 3) * 0.09;
        const scaleY = 0.48 + (index % 4) * 0.08;
        const scaleZ = 0.36 + (index % 2) * 0.05;
        rock.position.set(
          firstX + rockStep * index,
          -0.12 + (index % 3) * 0.025,
          side * (STORY35_MOVEMENT_BOUNDS_DEV.maxZ + 0.62 + (index % 2) * 0.08)
        );
        rock.scale.set(scaleX, scaleY, scaleZ);
        rock.rotation.set((index % 3) * 0.08, (index % 5) * 0.17, (index % 4) * 0.05);
        rock.castShadow = true;
        rock.receiveShadow = true;
        group.add(rock);
      }

      const leafCount = 15;
      const leafStep = (viewWidth - 1.8) / (leafCount - 1);
      for (let index = 0; index < leafCount; index += 1) {
        const leaf = new THREE.Mesh(leafGeometry, leafMaterials[(index + (side > 0 ? 1 : 0)) % leafMaterials.length]);
        const lengthScale = 0.72 + (index % 4) * 0.12;
        const widthScale = 0.8 + (index % 3) * 0.14;
        leaf.position.set(
          firstX + 0.1 + leafStep * index,
          0.55 + (index % 3) * 0.12,
          side * (STORY35_MOVEMENT_BOUNDS_DEV.maxZ + 1.12 + (index % 2) * 0.12)
        );
        leaf.rotation.set(-Math.PI / 2, (index % 5) * 0.28, 0);
        leaf.scale.set(lengthScale, widthScale, 1);
        group.add(leaf);
      }
    }

    for (const side of [-1, 1] as const) {
      const endX =
        side < 0
          ? STORY35_MOVEMENT_BOUNDS_DEV.minX - 0.62
          : STORY35_MOVEMENT_BOUNDS_DEV.maxX + 0.62;
      for (let index = 0; index < 5; index += 1) {
        const rock = new THREE.Mesh(rockGeometry, rockMaterials[(index + 1) % rockMaterials.length]);
        rock.position.set(endX, -0.08, -3.2 + index * 1.6);
        rock.scale.set(0.3, 0.52 + (index % 2) * 0.08, 0.38);
        rock.rotation.y = index * 0.23;
        rock.castShadow = true;
        rock.receiveShadow = true;
        group.add(rock);
      }
    }
    return group;
  }

  private updateWaterAndFoam(seconds: number): void {
    const minX = STORY35_MOVEMENT_BOUNDS_DEV.minX - 1.6;
    const maxX = STORY35_MOVEMENT_BOUNDS_DEV.maxX + 1.6;
    const span = maxX - minX;
    for (const entry of this.waterStreaks) {
      const unwrapped = entry.baseX + seconds * entry.speed - minX;
      const wrapped = ((unwrapped % span) + span) % span;
      entry.mesh.position.x = minX + wrapped;
      entry.mesh.material = this.streakMaterial;
      entry.mesh.rotation.y = Math.sin(seconds * 0.35 + entry.phase) * 0.045;
    }
    this.streakMaterial.opacity = 0.25 + 0.08 * (0.5 + 0.5 * Math.sin(seconds * 0.7));
    this.foamMaterial.opacity = 0.40 + 0.07 * (0.5 + 0.5 * Math.sin(seconds * 1.4));
    for (const entry of this.foamPulses) {
      const pulse = 1 + 0.055 * Math.sin(seconds * 1.7 + entry.phase);
      entry.mesh.scale.set(
        entry.scaleX * pulse,
        entry.scaleY * pulse,
        entry.scaleZ * pulse
      );
    }
  }

  private startGlbLoad(): void {
    void loadStory35RaftAsset()
      .then((asset) => {
        if (this.disposed) {
          asset.dispose();
          return;
        }
        this.glbAsset = asset;
        this.raftRoots.fryer.add(asset.fryerRaft);
        this.raftRoots.prep.add(asset.prepRaft);
        this.fallbackShells.fryer.visible = false;
        this.fallbackShells.prep.visible = false;
        this.glbLoadStatus = 'loaded';
        this.glbLoadError = null;
      })
      .catch((error: unknown) => {
        if (this.disposed) return;
        this.glbLoadStatus = 'failed';
        this.glbLoadError = error instanceof Error ? error.message : String(error);
      });
  }
}
