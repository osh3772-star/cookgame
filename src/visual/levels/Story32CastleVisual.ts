import * as THREE from 'three';
import {
  getStory32BridgeSnapshot,
  STORY32_BRIDGE_MOTION_CONFIG_DEV,
  type Story32BridgeSnapshot
} from './Story32BridgeMotion';
import { Story32CastleAssetLoader } from './Story32CastleAssetLoader';
import { story32BridgeStoneStates } from './Story32FloorGeometry';
import {
  STORY32_GRID_STEP_DEV,
  STORY32_ISLANDS_DEV,
  STORY32_LEFT_BRIDGE_DEV,
  STORY32_PORTALS_DEV,
  STORY32_RIGHT_BRIDGE_DEV,
  type Story32BridgeRectDev,
  type Story32FloorRectDev
} from './Story32KitchenLayout';
import { Story32PortalVisual } from './Story32PortalVisual';

/**
 * Contract for Hermes's reserved `Story32PortalVisual` component (`src/visual/levels/Story32PortalVisual.ts`).
 * Once landed, attach left/right instances via `attachPortalVisuals(left, right)` at the north-wall anchors.
 */
export interface Story32PortalVisualLike {
  readonly root: THREE.Group;
  setSimulationTime(seconds: number): void;
  flashTransit(seconds: number): void;
  dispose(): void;
}

const FLOOR_TILE_THICKNESS = 0.1;
const FLOOR_GROUT_GAP = 0.03;
const ABYSS_DEPTH_Y = -1.9;

interface StoneBankMeshes {
  readonly bridge: Story32BridgeRectDev;
  readonly meshes: THREE.Mesh[];
}

/**
 * Story 3-2 castle visual (no RAF/timers):
 * - Three fixed stone islands shaped from `Story32KitchenLayout.ts`
 * - Open emerald-teal magical abyss below the two `1.4` chasms
 * - Two banks of 4 stepping stones updated from `Story32BridgeSnapshot` via `Story32FloorGeometry.ts`
 * - Procedural fallback castle walls, arched stained-glass windows, upper dining hall (hidden once
 *   `Story32CastleAssetLoader` loads `S32_CastleLibraryBackdrop`, while gameplay floors/bridges/portals remain)
 * - North-wall portal mount anchors (+Z facing, floor y = 0) ready for Hermes's `Story32PortalVisual`
 */
export class Story32CastleVisual {
  public readonly root = new THREE.Group();
  public readonly islandsGroup = new THREE.Group();
  public readonly bridgesGroup = new THREE.Group();
  public readonly backdropGroup = new THREE.Group();
  public readonly fallbackBackdropGroup = new THREE.Group();
  public readonly leftPortalAnchor = new THREE.Group();
  public readonly rightPortalAnchor = new THREE.Group();

  private readonly assetLoader: Story32CastleAssetLoader;
  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly chasmGlowMaterials: THREE.MeshBasicMaterial[] = [];
  private readonly torchFlameMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly torchLights: THREE.PointLight[] = [];
  private readonly placeholderPortalDiscs: Record<'left' | 'right', THREE.MeshBasicMaterial | null> = {
    left: null,
    right: null
  };
  private readonly fallbackPortalObjects: THREE.Object3D[] = [];
  private readonly placeholderFlashUntilSec: Record<'left' | 'right', number> = {
    left: -1,
    right: -1
  };
  private readonly stoneBanks: StoneBankMeshes[] = [];
  private attachedPortals: {
    readonly left: Story32PortalVisualLike;
    readonly right: Story32PortalVisualLike;
  } | null = null;
  private disposed = false;

  constructor() {
    this.root.name = 'Story32CastleVisual';
    this.islandsGroup.name = 'Story32FixedIslands';
    this.bridgesGroup.name = 'Story32SteppingBridges';
    this.backdropGroup.name = 'Story32CastleBackdrop';
    this.fallbackBackdropGroup.name = 'Story32CastleFallbackDecor';
    this.leftPortalAnchor.name = 'Story32LeftPortalAnchor';
    this.rightPortalAnchor.name = 'Story32RightPortalAnchor';
    this.backdropGroup.add(this.fallbackBackdropGroup);

    this.leftPortalAnchor.position.set(
      STORY32_PORTALS_DEV.left.center.x,
      STORY32_PORTALS_DEV.left.center.y,
      STORY32_PORTALS_DEV.left.center.z
    );
    this.leftPortalAnchor.rotation.set(0, 0, 0);
    this.rightPortalAnchor.position.set(
      STORY32_PORTALS_DEV.right.center.x,
      STORY32_PORTALS_DEV.right.center.y,
      STORY32_PORTALS_DEV.right.center.z
    );
    this.rightPortalAnchor.rotation.set(0, 0, 0);

    this.root.add(
      this.islandsGroup,
      this.bridgesGroup,
      this.backdropGroup,
      this.leftPortalAnchor,
      this.rightPortalAnchor
    );

    this.createAbyssAndChasmGlow();
    this.createFixedIslands();
    this.createBridgeBanks();
    this.createCastleWallsAndDecor();
    this.createPlaceholderPortals();
    this.attachPortalVisuals(new Story32PortalVisual(), new Story32PortalVisual());
    this.applyBridgeSnapshot(getStory32BridgeSnapshot(0, STORY32_BRIDGE_MOTION_CONFIG_DEV));

    this.assetLoader = new Story32CastleAssetLoader({
      onLoaded: () => {
        if (this.disposed) return;
        this.fallbackBackdropGroup.visible = false;
      },
      onError: () => {
        // Keep procedural castle fallback decor visible when GLB backdrop is unavailable.
      }
    });
    this.backdropGroup.add(this.assetLoader.root);
    void this.assetLoader.load();
  }

  /**
   * Attaches Hermes's `Story32PortalVisual` instances (one per north-wall portal, +Z facing, floor y = 0).
   * Once attached, the temporary placeholder portal swirls are hidden and cleaned up with the scene.
   */
  public attachPortalVisuals(
    left: Story32PortalVisualLike,
    right: Story32PortalVisualLike
  ): void {
    if (this.disposed) {
      left.dispose();
      right.dispose();
      return;
    }
    if (this.attachedPortals) {
      this.attachedPortals.left.root.removeFromParent();
      this.attachedPortals.right.root.removeFromParent();
      this.attachedPortals.left.dispose();
      this.attachedPortals.right.dispose();
    }
    this.attachedPortals = { left, right };
    left.root.position.set(0, 0, 0);
    left.root.rotation.set(0, 0, 0);
    right.root.position.set(0, 0, 0);
    right.root.rotation.set(0, 0, 0);
    this.leftPortalAnchor.add(left.root);
    this.rightPortalAnchor.add(right.root);
    for (const obj of this.fallbackPortalObjects) {
      obj.visible = false;
    }
  }

  public applyBridgeSnapshot(snapshot: Story32BridgeSnapshot): void {
    if (this.disposed) return;
    for (const bank of this.stoneBanks) {
      const state = bank.bridge.id === 'left_bridge' ? snapshot.left : snapshot.right;
      const poses = story32BridgeStoneStates(bank.bridge, state);
      for (let i = 0; i < poses.length && i < bank.meshes.length; i += 1) {
        const pose = poses[i];
        const mesh = bank.meshes[i];
        mesh.position.set(pose.x, pose.topY - pose.thickness * 0.5, pose.z);
        mesh.visible = pose.visible;
      }
    }
  }

  public setSimulationTime(simulationSeconds: number): void {
    if (this.disposed || !Number.isFinite(simulationSeconds)) return;

    const abyssPulse = 0.5 + 0.5 * Math.sin(simulationSeconds * 1.4);
    for (let i = 0; i < this.chasmGlowMaterials.length; i += 1) {
      this.chasmGlowMaterials[i].opacity = (i === 0 ? 0.42 : 0.22) + abyssPulse * 0.08;
    }

    const warmPulse = 0.5 + 0.5 * Math.sin(simulationSeconds * 3.1);
    for (const mat of this.torchFlameMaterials) {
      mat.emissiveIntensity = 0.85 + warmPulse * 0.25;
    }
    for (const light of this.torchLights) {
      light.intensity = 1.05 + warmPulse * 0.18;
    }

    if (this.attachedPortals) {
      this.attachedPortals.left.setSimulationTime(simulationSeconds);
      this.attachedPortals.right.setSimulationTime(simulationSeconds);
    } else {
      for (const side of ['left', 'right'] as const) {
        const mat = this.placeholderPortalDiscs[side];
        if (!mat) continue;
        const flashRemaining = this.placeholderFlashUntilSec[side] - simulationSeconds;
        const flashing = flashRemaining > 0 && flashRemaining <= 0.45;
        mat.opacity = flashing ? 0.92 : 0.52 + 0.14 * abyssPulse;
      }
    }
  }

  public setAtmosphereTime(simulationSeconds: number): void {
    this.setSimulationTime(simulationSeconds);
  }

  public flashPortalTransit(side: 'left' | 'right', simulationSeconds: number): void {
    if (this.disposed || !Number.isFinite(simulationSeconds)) return;
    if (this.attachedPortals) {
      this.attachedPortals[side].flashTransit(simulationSeconds);
      return;
    }
    this.placeholderFlashUntilSec[side] = simulationSeconds + 0.4;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.assetLoader.dispose();
    if (this.attachedPortals) {
      this.attachedPortals.left.root.removeFromParent();
      this.attachedPortals.right.root.removeFromParent();
      this.attachedPortals.left.dispose();
      this.attachedPortals.right.dispose();
      this.attachedPortals = null;
    }
    this.root.removeFromParent();
    for (const geo of this.ownedGeometries) geo.dispose();
    this.ownedGeometries.clear();
    for (const mat of this.ownedMaterials) mat.dispose();
    this.ownedMaterials.clear();
    this.stoneBanks.length = 0;
    this.chasmGlowMaterials.length = 0;
    this.torchFlameMaterials.length = 0;
    this.torchLights.length = 0;
    this.fallbackPortalObjects.length = 0;
  }

  private ownGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.add(geo);
    return geo;
  }

  private ownMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.add(mat);
    return mat;
  }

  private addBox(
    parent: THREE.Object3D,
    size: readonly [number, number, number],
    mat: THREE.Material,
    pos: readonly [number, number, number],
    options?: { readonly castShadow?: boolean; readonly receiveShadow?: boolean }
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(this.ownGeo(new THREE.BoxGeometry(size[0], size[1], size[2])), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.castShadow = options?.castShadow === true;
    mesh.receiveShadow = options?.receiveShadow === true;
    parent.add(mesh);
    return mesh;
  }

  private createAbyssAndChasmGlow(): void {
    const deepVoidMat = this.ownMat(
      new THREE.MeshBasicMaterial({
        color: 0x091f24
      })
    );
    const abyssPlane = new THREE.Mesh(this.ownGeo(new THREE.PlaneGeometry(24, 14)), deepVoidMat);
    abyssPlane.rotation.x = -Math.PI / 2;
    abyssPlane.position.set(0, ABYSS_DEPTH_Y - 0.08, -0.4);
    this.backdropGroup.add(abyssPlane);

    const glowMat = this.ownMat(
      new THREE.MeshBasicMaterial({
        color: 0x14b8a6,
        transparent: true,
        opacity: 0.52,
        depthWrite: false
      })
    );
    this.chasmGlowMaterials.push(glowMat);

    for (const gapX of [STORY32_LEFT_BRIDGE_DEV.x, STORY32_RIGHT_BRIDGE_DEV.x]) {
      const chasmGlow = new THREE.Mesh(this.ownGeo(new THREE.PlaneGeometry(1.36, 5.4)), glowMat);
      chasmGlow.rotation.x = -Math.PI / 2;
      chasmGlow.position.set(gapX, ABYSS_DEPTH_Y + 0.05, -0.4);
      this.backdropGroup.add(chasmGlow);
    }
  }

  private createFixedIslands(): void {
    const groutMat = this.ownMat(
      new THREE.MeshStandardMaterial({
        color: 0x28303d,
        roughness: 0.95
      })
    );
    const tileMatA = this.ownMat(
      new THREE.MeshStandardMaterial({
        color: 0x4a5568,
        roughness: 0.88
      })
    );
    const tileMatB = this.ownMat(
      new THREE.MeshStandardMaterial({
        color: 0x3d4757,
        roughness: 0.9
      })
    );
    const stonePlinthMat = this.ownMat(
      new THREE.MeshStandardMaterial({
        color: 0x1f2633,
        roughness: 0.95
      })
    );
    const trimCurbMat = this.ownMat(
      new THREE.MeshStandardMaterial({
        color: 0x222a36,
        roughness: 0.85
      })
    );

    const islands: readonly Story32FloorRectDev[] = [
      STORY32_ISLANDS_DEV.left,
      STORY32_ISLANDS_DEV.center,
      STORY32_ISLANDS_DEV.right
    ];
    const sharedTileGeo = this.ownGeo(
      new THREE.BoxGeometry(
        STORY32_GRID_STEP_DEV - FLOOR_GROUT_GAP,
        FLOOR_TILE_THICKNESS,
        STORY32_GRID_STEP_DEV - FLOOR_GROUT_GAP
      )
    );

    for (const island of islands) {
      // Grout slab sitting cleanly with top at y = 0 (slightly inset under top tiles) and stone plinth down to the abyss.
      this.addBox(
        this.islandsGroup,
        [island.width, 0.1, island.depth],
        groutMat,
        [island.x, island.y - 0.06, island.z],
        { receiveShadow: true }
      );
      const plinthHeight = island.y - ABYSS_DEPTH_Y - 0.1;
      this.addBox(
        this.islandsGroup,
        [island.width - 0.08, plinthHeight, island.depth - 0.08],
        stonePlinthMat,
        [island.x, island.y - 0.1 - plinthHeight * 0.5, island.z]
      );

      const cols = Math.round(island.width / STORY32_GRID_STEP_DEV);
      const rows = Math.round(island.depth / STORY32_GRID_STEP_DEV);
      for (let col = 0; col < cols; col += 1) {
        for (let row = 0; row < rows; row += 1) {
          const x = island.minX + (col + 0.5) * STORY32_GRID_STEP_DEV;
          const z = island.minZ + (row + 0.5) * STORY32_GRID_STEP_DEV;
          const tile = new THREE.Mesh(sharedTileGeo, (col + row) % 2 === 0 ? tileMatA : tileMatB);
          tile.position.set(x, island.y - FLOOR_TILE_THICKNESS * 0.5, z);
          tile.receiveShadow = true;
          this.islandsGroup.add(tile);
        }
      }

      // Thin decorative chasm curbs outside the walkable [-0.7, 0.7] bridge doorway lips.
      if (island.id === 'left' || island.id === 'right') {
        const curbX = island.id === 'left' ? island.maxX + 0.05 : island.minX - 0.05;
        this.addBox(this.islandsGroup, [0.1, 0.34, 2.05], trimCurbMat, [curbX, 0.17, -1.75]);
        this.addBox(this.islandsGroup, [0.1, 0.34, 0.65], trimCurbMat, [curbX, 0.17, 1.075]);
      }
    }
  }

  private createBridgeBanks(): void {
    const stoneMat = this.ownMat(
      new THREE.MeshStandardMaterial({
        color: 0x486581,
        roughness: 0.72,
        metalness: 0.12
      })
    );
    const bridgeConfigs: readonly Story32BridgeRectDev[] = [
      STORY32_LEFT_BRIDGE_DEV,
      STORY32_RIGHT_BRIDGE_DEV
    ];
    for (const bridge of bridgeConfigs) {
      const initialPoses = story32BridgeStoneStates(bridge, getStory32BridgeSnapshot(0).left);
      const meshes: THREE.Mesh[] = [];
      for (const pose of initialPoses) {
        const mesh = new THREE.Mesh(
          this.ownGeo(new THREE.BoxGeometry(pose.width, pose.thickness, pose.depth)),
          stoneMat
        );
        mesh.name = `${bridge.id}_stone_${pose.index + 1}`;
        mesh.position.set(pose.x, pose.topY - pose.thickness * 0.5, pose.z);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        this.bridgesGroup.add(mesh);
        meshes.push(mesh);
      }
      this.stoneBanks.push({ bridge, meshes });
    }
  }

  private createCastleWallsAndDecor(): void {
    const wallMat = this.ownMat(new THREE.MeshStandardMaterial({ color: 0x484f60, roughness: 0.94 }));
    const trimMat = this.ownMat(new THREE.MeshStandardMaterial({ color: 0x6f7588, roughness: 0.86 }));
    const woodMat = this.ownMat(new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.85 }));
    const glassMat = this.ownMat(
      new THREE.MeshStandardMaterial({
        color: 0x5076a5,
        emissive: 0x1d3b66,
        emissiveIntensity: 0.34,
        roughness: 0.45
      })
    );
    const torchFlameMat = this.ownMat(
      new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff6a1a,
        emissiveIntensity: 0.9,
        roughness: 0.3
      })
    );
    this.torchFlameMaterials.push(torchFlameMat);

    // North castle backdrop wall strictly behind playable z >= -2.8
    this.addBox(this.fallbackBackdropGroup, [16.4, 3.6, 0.35], wallMat, [0, 1.5, -3.15]);

    // Upper non-walkable dining balcony ledge (background only)
    this.addBox(this.fallbackBackdropGroup, [5.6, 1.35, 2.0], wallMat, [0, 0.55, -3.9]);
    this.addBox(this.fallbackBackdropGroup, [3.0, 0.14, 0.85], woodMat, [0, 1.38, -3.95]);
    for (const px of [-2.85, 2.85]) {
      this.addBox(this.fallbackBackdropGroup, [0.28, 3.8, 0.32], trimMat, [px, 1.85, -2.96]);
    }

    // Flank exterior walls outside playable [-7.0, 7.0]
    this.addBox(this.fallbackBackdropGroup, [0.38, 3.5, 5.2], wallMat, [-7.35, 1.65, -0.6]);
    this.addBox(this.fallbackBackdropGroup, [0.38, 3.5, 5.2], wallMat, [7.35, 1.65, -0.6]);

    // Arched stained-glass windows above Left & Right outer islands
    for (const wx of [-5.6, 5.6]) {
      const winMesh = new THREE.Mesh(this.ownGeo(new THREE.PlaneGeometry(0.95, 1.45)), glassMat);
      winMesh.position.set(wx, 2.0, -2.96);
      this.fallbackBackdropGroup.add(winMesh);
      this.addBox(this.fallbackBackdropGroup, [1.14, 0.12, 0.14], trimMat, [wx, 1.25, -2.96]);
    }

    // Wall sconces & low-cost warm torch glow (sconce meshes hide cleanly on GLB load; lights stay active)
    for (const tx of [-3.3, 3.3]) {
      this.addBox(this.fallbackBackdropGroup, [0.1, 0.32, 0.1], trimMat, [tx, 1.75, -2.9]);
      this.addBox(this.fallbackBackdropGroup, [0.14, 0.18, 0.14], torchFlameMat, [tx, 1.98, -2.9]);
      const light = new THREE.PointLight(0xffb454, 1.1, 8, 1.6);
      light.castShadow = false;
      light.position.set(tx, 2.15, -2.7);
      this.backdropGroup.add(light);
      this.torchLights.push(light);
    }
  }

  private createPlaceholderPortals(): void {
    const frameMat = this.ownMat(
      new THREE.MeshStandardMaterial({
        color: 0xd4a438,
        roughness: 0.48,
        metalness: 0.45
      })
    );
    const sides: readonly ('left' | 'right')[] = ['left', 'right'];
    for (const side of sides) {
      const anchor = side === 'left' ? this.leftPortalAnchor : this.rightPortalAnchor;
      const frame = new THREE.Group();
      frame.name = `Story32PortalArchFallback_${side}`;
      this.addBox(frame, [0.1, 1.05, 0.14], frameMat, [-0.34, 0.525, 0]);
      this.addBox(frame, [0.1, 1.05, 0.14], frameMat, [0.34, 0.525, 0]);
      this.addBox(frame, [0.78, 0.12, 0.16], frameMat, [0, 1.06, 0]);

      const discMat = this.ownMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.58,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      this.placeholderPortalDiscs[side] = discMat;
      const disc = new THREE.Mesh(this.ownGeo(new THREE.CircleGeometry(0.28, 24)), discMat);
      disc.position.set(0, 0.54, 0.02);
      frame.add(disc);
      anchor.add(frame);
      this.fallbackPortalObjects.push(frame);
    }
  }
}
