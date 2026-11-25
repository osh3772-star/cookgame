import * as THREE from 'three';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';
import {
  STORY46_CENTRAL_CHANNEL_BOUNDS_DEV,
  STORY46_FLOOR_RECTS_DEV,
  STORY46_MOVING_SURFACES_DEV,
  STORY46_SURFACE_IDS,
  STORY46_STATIONS_DEV,
  STORY46_WALL_COLLISION_BOXES_DEV
} from './Story46KitchenCourse';

/**
 * Corner edge blocks sit this far in from each deck edge (block half-size 0.08 + 0.03 gap) so the
 * block's outer faces never coincide with the deck's side faces at `rect.minX/maxX/minZ/maxZ`.
 * Those coplanar quads shared the same normal and produced z-fighting along the deck border.
 */
const DECK_TRIM_INSET_U = 0.11;

/**
 * Trim centre Y for a 0.12-thick block on a deck whose walking surface is Y=0: the block spans
 * -0.116..0.004, so it is buried in the deck and only 4 mm stands proud instead of 80 mm.
 */
const DECK_TRIM_CENTER_Y_U = -0.056;

export class Story46MineKitchenVisual {
  public readonly root: THREE.Group;
  public readonly westBankGroup: THREE.Group;
  public readonly eastBankGroup: THREE.Group;
  public readonly northSpanGroup: THREE.Group;
  public readonly southSpanGroup: THREE.Group;
  public readonly channelGroup: THREE.Group;
  public readonly stationAnchorRoot: THREE.Group;

  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly stationAnchors = new Map<string, THREE.Group>();
  private stationPlinthGeo: THREE.BufferGeometry | null = null;
  private stationTopGeo: THREE.BufferGeometry | null = null;
  private stationPlinthMat: THREE.MeshStandardMaterial | null = null;
  private stationTopMats: {
    readonly serving: THREE.MeshStandardMaterial;
    readonly board: THREE.MeshStandardMaterial;
    readonly sink: THREE.MeshStandardMaterial;
    readonly crate: THREE.MeshStandardMaterial;
    readonly standard: THREE.MeshStandardMaterial;
  } | null = null;
  private lampMaterial: THREE.MeshStandardMaterial | null = null;
  private lampLight: THREE.PointLight | null = null;
  private chasmRopeAsset: LoadedOc2Glb25Asset | null = null;
  private blueCrystalAsset: LoadedOc2Glb25Asset | null = null;
  private greenCrystalAsset: LoadedOc2Glb25Asset | null = null;
  private readonly chasmRopeInstances: THREE.Group[] = [];
  private readonly chasmCrystalInstances: THREE.Group[] = [];
  private readonly useExternalStations: boolean;
  private courseActive = false;
  private disposed = false;

  constructor(options: { readonly useExternalStations?: boolean } = {}) {
    this.useExternalStations = options.useExternalStations === true;
    this.root = new THREE.Group();
    this.root.name = 'Story46MineKitchenVisual';

    this.westBankGroup = new THREE.Group();
    this.westBankGroup.name = STORY46_SURFACE_IDS.westBank;
    this.eastBankGroup = new THREE.Group();
    this.eastBankGroup.name = STORY46_SURFACE_IDS.eastBank;
    this.northSpanGroup = new THREE.Group();
    this.northSpanGroup.name = STORY46_SURFACE_IDS.northCrossing;
    this.southSpanGroup = new THREE.Group();
    this.southSpanGroup.name = STORY46_SURFACE_IDS.southCrossing;
    this.channelGroup = new THREE.Group();
    this.channelGroup.name = STORY46_SURFACE_IDS.centralChannel;
    this.stationAnchorRoot = new THREE.Group();
    this.stationAnchorRoot.name = 'Story46SharedStationAnchors';

    this.createEnvironment();
    this.createSpans();
    if (!this.useExternalStations) {
      this.mountStations(STORY46_STATIONS_DEV);
    }

    this.root.add(
      this.westBankGroup,
      this.eastBankGroup,
      this.channelGroup,
      this.northSpanGroup,
      this.southSpanGroup,
      this.stationAnchorRoot
    );
    void this.loadChasmRopesAsync();
  }

  public mount(parent: THREE.Object3D): void {
    if (this.disposed) return;
    parent.add(this.root);
  }

  public activate(active = true): void {
    if (this.disposed) return;
    this.courseActive = active;
    this.root.visible = active;
  }

  public setStory46CourseActive(active: boolean): void {
    this.activate(active);
  }

  public isCourseActive(): boolean {
    return this.courseActive;
  }

  public mountStations(
    stations: readonly Kitchen34StationPlacement[] = STORY46_STATIONS_DEV
  ): void {
    if (this.disposed) return;
    for (const anchor of this.stationAnchors.values()) {
      anchor.removeFromParent();
    }
    this.stationAnchors.clear();

    if (!this.stationPlinthGeo) {
      this.stationPlinthGeo = this.geometry(new THREE.BoxGeometry(0.66, 0.78, 0.66));
      this.stationPlinthMat = this.material(
        new THREE.MeshStandardMaterial({
          color: 0x452a15,
          roughness: 0.82
        })
      );
      this.stationTopGeo = this.geometry(new THREE.BoxGeometry(0.68, 0.04, 0.68));
      this.stationTopMats = {
        serving: this.material(
          new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            roughness: 0.3,
            metalness: 0.1
          })
        ),
        board: this.material(
          new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            roughness: 0.45
          })
        ),
        sink: this.material(
          new THREE.MeshStandardMaterial({
            color: 0x7dd3fc,
            roughness: 0.25
          })
        ),
        crate: this.material(
          new THREE.MeshStandardMaterial({
            color: 0xd97706,
            roughness: 0.55
          })
        ),
        standard: this.material(
          new THREE.MeshStandardMaterial({
            color: 0xf5efe6,
            roughness: 0.35
          })
        )
      };
    }

    // Station geometry and materials are lazily created in mountStations() on first use.
    const plinthGeo = this.stationPlinthGeo!;
    const plinthMat = this.stationPlinthMat!;
    const topGeo = this.stationTopGeo!;
    const topMats = this.stationTopMats!;

    for (const station of stations) {
      const anchor = new THREE.Group();
      anchor.name = station.stationId;
      anchor.userData.stationId = station.stationId;
      anchor.userData.workPoint = [...station.workPoint];
      anchor.position.set(station.position[0], 0, station.position[2]);

      // Base cabinet plinth
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = 0.39;
      plinth.receiveShadow = true;
      anchor.add(plinth);

      // High-contrast countertop slab
      const isServing = station.equipmentKey === 'serving' || station.simKind === 'serving_station';
      const isBoard = station.equipmentKey === 'chopping_board' || station.simKind === 'chopping_board';
      const isSink = station.equipmentKey === 'sink' || station.simKind === 'sink';
      const isCrate = station.equipmentKey === 'crate' || station.simKind === 'ingredient_crate';

      const topMat = isServing
        ? topMats.serving
        : isBoard
        ? topMats.board
        : isSink
        ? topMats.sink
        : isCrate
        ? topMats.crate
        : topMats.standard;

      const top = new THREE.Mesh(topGeo, topMat);
      top.position.y = 0.79;
      top.receiveShadow = true;
      anchor.add(top);

      this.stationAnchors.set(station.stationId, anchor);
      this.stationAnchorRoot.add(anchor);
    }
  }

  public getStationAnchor(stationId: string): THREE.Group | null {
    return this.stationAnchors.get(stationId) ?? null;
  }

  public update(elapsedSeconds: number): void {
    if (this.disposed) return;
    const safeTime = Number.isFinite(elapsedSeconds) ? Math.max(0, elapsedSeconds) : 0;
    if (this.lampMaterial) {
      this.lampMaterial.emissiveIntensity = 0.45 + 0.12 * Math.sin(safeTime * 0.35);
    }
    if (this.lampLight) {
      this.lampLight.intensity = 0.45 + 0.08 * Math.sin(safeTime * 0.35);
    }

    // The still pack proves only one apparent span position. Keep both spans fixed
    // at the observed rect poses; do not invent travel, endpoints, or a motion cycle.
    for (const surface of STORY46_MOVING_SURFACES_DEV) {
      const pose = surface.observedPoseDev;
      const target =
        surface.surfaceId === 's46_north_crossing_span'
          ? this.northSpanGroup
          : this.southSpanGroup;
      target.position.set(pose.x, pose.y, pose.z);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const rope of this.chasmRopeInstances) rope.removeFromParent();
    this.chasmRopeInstances.length = 0;
    for (const crystal of this.chasmCrystalInstances) crystal.removeFromParent();
    this.chasmCrystalInstances.length = 0;
    this.chasmRopeAsset?.dispose();
    this.chasmRopeAsset = null;
    this.blueCrystalAsset?.dispose();
    this.blueCrystalAsset = null;
    this.greenCrystalAsset?.dispose();
    this.greenCrystalAsset = null;
    this.stationAnchors.clear();
    this.stationAnchorRoot.clear();
    this.root.removeFromParent();
    this.root.clear();

    this.stationPlinthGeo = null;
    this.stationTopGeo = null;
    this.stationPlinthMat = null;
    this.stationTopMats = null;

    for (const material of this.ownedMaterials) material.dispose();
    for (const geometry of this.ownedGeometries) geometry.dispose();
    this.ownedMaterials.clear();
    this.ownedGeometries.clear();
  }

  private geometry<T extends THREE.BufferGeometry>(value: T): T {
    this.ownedGeometries.add(value);
    return value;
  }

  private material<T extends THREE.Material>(value: T): T {
    this.ownedMaterials.add(value);
    return value;
  }

  private createEnvironment(): void {
    const floorRects = STORY46_FLOOR_RECTS_DEV.filter(
      (rect) => rect.supportStatus === 'observed_floor_candidate'
    );

    const deckMaterial = this.material(
      new THREE.MeshStandardMaterial({
        color: 0x946435,
        roughness: 0.88,
        metalness: 0
      })
    );
    const edgeMaterial = this.material(
      new THREE.MeshStandardMaterial({
        color: 0x513820,
        roughness: 0.92
      })
    );
    const rockMaterial = this.material(
      new THREE.MeshStandardMaterial({
        color: 0x424348,
        roughness: 0.95,
        metalness: 0.05
      })
    );

    // One shared corner block geometry for both banks (was rebuilt 8 times).
    const trimGeometry = this.geometry(new THREE.BoxGeometry(0.16, 0.12, 0.16));

    for (const rect of floorRects) {
      const target =
        rect.surfaceId === 's46_west_bank_floor'
          ? this.westBankGroup
          : this.eastBankGroup;
      const deck = new THREE.Mesh(
        this.geometry(new THREE.BoxGeometry(rect.width, 0.12, rect.depth)),
        deckMaterial
      );
      deck.position.set(rect.x, -0.06, rect.z);
      deck.receiveShadow = true;
      target.add(deck);

      for (const [x, z] of [
        [rect.minX + DECK_TRIM_INSET_U, rect.minZ + DECK_TRIM_INSET_U],
        [rect.maxX - DECK_TRIM_INSET_U, rect.minZ + DECK_TRIM_INSET_U],
        [rect.minX + DECK_TRIM_INSET_U, rect.maxZ - DECK_TRIM_INSET_U],
        [rect.maxX - DECK_TRIM_INSET_U, rect.maxZ - DECK_TRIM_INSET_U]
      ] as const) {
        const trim = new THREE.Mesh(trimGeometry, edgeMaterial);
        trim.position.set(x, DECK_TRIM_CENTER_Y_U, z);
        target.add(trim);
      }
    }

    const channelMaterial = this.material(
      new THREE.MeshStandardMaterial({
        color: 0x0c121b,
        emissive: 0x050c15,
        emissiveIntensity: 0.22,
        roughness: 0.78,
        metalness: 0.12
      })
    );
    const channel = new THREE.Mesh(
      this.geometry(
        new THREE.BoxGeometry(
          STORY46_CENTRAL_CHANNEL_BOUNDS_DEV.maxX -
            STORY46_CENTRAL_CHANNEL_BOUNDS_DEV.minX,
          0.08,
          STORY46_CENTRAL_CHANNEL_BOUNDS_DEV.maxZ -
            STORY46_CENTRAL_CHANNEL_BOUNDS_DEV.minZ
        )
      ),
      channelMaterial
    );
    channel.position.set(
      (STORY46_CENTRAL_CHANNEL_BOUNDS_DEV.minX +
        STORY46_CENTRAL_CHANNEL_BOUNDS_DEV.maxX) /
        2,
      -0.45,
      (STORY46_CENTRAL_CHANNEL_BOUNDS_DEV.minZ +
        STORY46_CENTRAL_CHANNEL_BOUNDS_DEV.maxZ) /
        2
    );
    channel.receiveShadow = true;
    this.channelGroup.add(channel);

    const rockGeometry = this.geometry(new THREE.CylinderGeometry(0.18, 0.28, 0.36, 6));
    for (const [x, z] of [
      [-5.95, -3.1],
      [5.95, -3.1],
      [-5.95, 3.1],
      [5.95, 3.1]
    ] as const) {
      const rock = new THREE.Mesh(rockGeometry, rockMaterial);
      rock.position.set(x, 0.18, z);
      rock.rotation.y = (x + z) * 0.07;
      this.root.add(rock);
    }

    const lampMat = this.material(
      new THREE.MeshStandardMaterial({
        color: 0xff8a32,
        emissive: 0xff5a1a,
        emissiveIntensity: 0.45,
        roughness: 0.72
      })
    );
    this.lampMaterial = lampMat;
    const lamp = new THREE.Mesh(this.geometry(new THREE.SphereGeometry(0.16, 10, 8)), lampMat);
    lamp.position.set(0, 1.7, -2.55);
    this.root.add(lamp);
    this.lampLight = new THREE.PointLight(0xff7b32, 0.45, 4.5, 2);
    this.lampLight.position.set(0, 2.0, -2.55);
    this.root.add(this.lampLight);

    for (const wall of STORY46_WALL_COLLISION_BOXES_DEV) {
      const marker = new THREE.Group();
      marker.name = `story46_wall_marker_${wall.id}`;
      marker.visible = false;
      this.root.add(marker);
    }
  }

  private createSpans(): void {
    const spanMaterial = this.material(
      new THREE.MeshStandardMaterial({
        color: 0x585c64,
        roughness: 0.82,
        metalness: 0.15
      })
    );
    const insetMaterial = this.material(
      new THREE.MeshStandardMaterial({
        color: 0x2c2e33,
        roughness: 0.88
      })
    );
    const spanRects = STORY46_FLOOR_RECTS_DEV.filter(
      (rect) => rect.supportStatus === 'observed_crossing_span'
    );

    for (const rect of spanRects) {
      const target =
        rect.surfaceId === 's46_north_crossing_span'
          ? this.northSpanGroup
          : this.southSpanGroup;
      target.position.set(rect.x, rect.y, rect.z);

      const span = new THREE.Mesh(
        this.geometry(new THREE.BoxGeometry(rect.width, 0.14, rect.depth)),
        spanMaterial
      );
      span.position.set(0, 0.02, 0);
      span.receiveShadow = true;
      target.add(span);

      for (let index = -2; index <= 2; index += 1) {
        const plate = new THREE.Mesh(
          this.geometry(new THREE.BoxGeometry(0.74, 0.035, 0.56)),
          insetMaterial
        );
        plate.position.set(index * 0.78, 0.11, 0);
        target.add(plate);
      }
    }

    // Explicit fixed observed poses: no motion is implemented for the spans.
    this.update(0);
  }

  private async loadChasmRopesAsync(): Promise<void> {
    const [ropeAsset, blueAsset, greenAsset] = await Promise.all([
      loadOc2Glb25Asset('s46-chasm-rope-v01.glb'),
      loadOc2Glb25Asset('s25-crystal-cluster-blue-v01.glb'),
      loadOc2Glb25Asset('s25-crystal-cluster-green-v01.glb')
    ]);
    if (this.disposed) {
      ropeAsset?.dispose();
      blueAsset?.dispose();
      greenAsset?.dispose();
      return;
    }
    this.chasmRopeAsset = ropeAsset;
    this.blueCrystalAsset = blueAsset;
    this.greenCrystalAsset = greenAsset;
    const zPositions = [-2.2, -0.7, 0.7, 2.2] as const;
    for (let i = 0; i < zPositions.length; i += 1) {
      const zPos = zPositions[i];
      if (ropeAsset) {
        const rope = ropeAsset.create();
        if (rope) {
          rope.name = `s46_chasm_rope_${zPos}`;
          rope.position.set(0, 0.06, zPos);
          rope.scale.set(1.22, 1.45, 2.2);
          this.channelGroup.add(rope);
          this.chasmRopeInstances.push(rope);
        }
      }
      const leftCrystal = (i % 2 === 0 ? blueAsset : greenAsset)?.create();
      if (leftCrystal) {
        leftCrystal.name = `s46_chasm_crystal_l_${i}`;
        leftCrystal.position.set(-0.52, -0.18, zPos);
        leftCrystal.scale.setScalar(0.68);
        this.channelGroup.add(leftCrystal);
        this.chasmCrystalInstances.push(leftCrystal);
      }
      const rightCrystal = (i % 2 === 0 ? greenAsset : blueAsset)?.create();
      if (rightCrystal) {
        rightCrystal.name = `s46_chasm_crystal_r_${i}`;
        rightCrystal.position.set(0.52, -0.18, zPos);
        rightCrystal.scale.setScalar(0.68);
        this.channelGroup.add(rightCrystal);
        this.chasmCrystalInstances.push(rightCrystal);
      }
    }
  }
}
