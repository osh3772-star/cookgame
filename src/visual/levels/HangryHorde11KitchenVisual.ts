// Story 1-1 Night of the Hangry Horde — soup kitchen scene visual.
//
// Public API:
//   new HangryHorde11KitchenVisual()
//   public readonly root: THREE.Group
//   public readonly prepStationGroup: THREE.Group
//   public update(layout: HangryHorde11KitchenLayout): void
//   public syncPrepStation(vegetableId: string | null, preparedVegetableId: string | null, status: string): void
//   public syncPrepVisual(stationId: string, state: { ingredientId: string | null; prepared: boolean }): void
//   public syncPotVisual(stationId: string, state: { ingredientCount: number; cooked: boolean; present: boolean }): void
//   public reset(): void
//   public getStationAnchor(stationId: string): THREE.Object3D | undefined
//   dispose(): void
//
// Builds a mountable Three.js scene from the shared layout data
// (HangryHorde11KitchenCourse), using the prep station module
// (HangryHorde11PrepStation) and existing station+prop rendering conventions.
// No shared-scene edits; the caller owns the central scene.

import * as THREE from 'three';
import {
  HANGRY_HORDE11_FLOOR_RECTS_DEV,
  HANGRY_HORDE11_PREP_STATION_ID,
  HANGRY_HORDE11_PREP_STATION_PLACEMENT_DEV,
  HANGRY_HORDE11_STATIONS,
  HANGRY_HORDE11_STATION_IDS
} from './HangryHorde11KitchenCourse';
import { HangryHorde11PrepStation, type Story11PrepStatus } from './HangryHorde11PrepStation';
import {
  loadStory12WatersideLanternAsset,
  type Story12WatersideLanternAsset
} from './Story12WatersideLanternAssetLoader';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';

export interface HangryHorde11KitchenVisualOptions {
  /**
   * When true, the central scene mounts GLB station models via `Kitchen34AssetLibrary`, so this
   * visual skips its procedural 8cm station stubs (keeping only the courtyard floor, lighting,
   * corner lanterns, and the unique `HangryHorde11PrepStation`). Defaults to false (fallback).
   */
  readonly useExternalStations?: boolean;
}

const COURTYARD_FLOOR_COLOR = 0x6a5f7a;
const COURTYARD_SIDE_COLOR = 0x453c56;
const COURTYARD_APRON_COLOR = 0x2f283d;
const HOB_GLOW_COLOR = 0xff9a3c;
const LANTERN_GLOW_COLOR = 0xffb35c;

export class HangryHorde11KitchenVisual {
  public readonly root: THREE.Group;

  // Rendered sub-groups (for central-scene rebind).
  public readonly prepStationGroup: THREE.Group;

  private readonly useExternalStations: boolean;
  private disposed = false;
  private _materials = new Map<string, THREE.MeshStandardMaterial>();
  private _geometries = new Map<string, THREE.BufferGeometry>();
  private _prepStation: HangryHorde11PrepStation | null = null;
  private _lights: THREE.PointLight[] = [];
  private _lanternAsset: Story12WatersideLanternAsset | null = null;
  private _lanternInstances: THREE.Group[] = [];
  private _mossCobblesAsset: LoadedOc2Glb25Asset | null = null;
  private _mossCobblesInstances: THREE.Group[] = [];
  // One material per hob pot: syncPotVisual recolors per station, and the shared
  // 'pot' material would recolor every hob at once.
  private _potMaterials = new Set<THREE.Material>();

  /** Internal station anchors (for central-scene placement). */
  private _stationAnchors = new Map<string, THREE.Group>();

  constructor(options: HangryHorde11KitchenVisualOptions = {}) {
    this.useExternalStations = options.useExternalStations === true;
    this.root = new THREE.Group();
    this.root.name = 'HangryHorde11KitchenVisual';
    this.prepStationGroup = new THREE.Group();
    this.prepStationGroup.name = 'PrepStationGroup';

    this._createMaterials();
    this._buildFloor();
    this._buildLighting();
    // Stations must exist right after construction: the central scene
    // (Kitchen34InteractiveScene.buildHangryHorde11Layout) reads anchors via
    // getStationAnchor() immediately after `new` + update() (which is a no-op),
    // and throws when any anchor is missing. Only reset() placed them before.
    this._placeStations();
    this._placePrepStation();
    void this._mountCornerLanterns();
    void this._mountMossCobbles();
  }

  /**
   * Accept layout data via caller or import the course data once OpenCode writes it.
   * Re-binds all station anchors to the layout positions.
   */
  public update(_layout: { stations: typeof HANGRY_HORDE11_STATIONS }): void {
    // Layout is accepted but the module uses the imported constants for authored positions.
    // This hook exists for the central scene owner to re-bind anchors if needed.
  }

  /**
   * Sync the prep station visual with simulation state.
   * Ops owns simulation ingredient identity; the visual mirrors state only.
   */
  public syncPrepStation(vegetableId: string | null, preparedVegetableId: string | null, status: string): void {
    if (this._prepStation) {
      const statusMap: Record<string, Story11PrepStatus> = {
        idle: 'idle',
        loading: 'loading',
        preparing: 'preparing',
        ready: 'ready',
        taken: 'taken'
      };
      const enumStatus = status in statusMap ? statusMap[status] : 'idle';
      this._prepStation.syncFromSimulation(vegetableId, preparedVegetableId, enumStatus);
    }
  }

  /** Reset: clear and rebuild the visual tree while retaining materials and geometries for reuse. */
  public reset(): void {
    // Dispose geometries before clearing: _createStationModel builds inline
    // geometries that are not registered in _geometries, so clear() alone
    // would orphan them. Materials are shared in _materials and are kept.
    for (const anchor of this._stationAnchors.values()) {
      anchor.traverse((child) => {
        if (child instanceof THREE.Mesh) child.geometry.dispose();
      });
      anchor.clear();
    }
    this._stationAnchors.clear();
    // Clear existing scene hierarchy but retain materials and geometries
    this.root.clear();
    this.prepStationGroup.clear();
    for (const mat of this._potMaterials) mat.dispose();
    this._potMaterials.clear();
    // The constructor now builds the prep station too; dispose the old one
    // before _placePrepStation() creates a replacement.
    this._prepStation?.dispose();
    this._prepStation = null;

    this._buildFloor();
    this._buildLighting();
    this._placeStations();
    this._placePrepStation();
    for (const inst of this._lanternInstances) this.root.add(inst);
    for (const inst of this._mossCobblesInstances) this.root.add(inst);
  }

  /** Get a stable anchor group for a station by stationId. */
  public getStationAnchor(stationId: string): THREE.Object3D | undefined {
    return this._stationAnchors.get(stationId) ?? undefined;
  }

  /** Sync the prep station visual for a given station with simulation state. */
  public syncPrepVisual(stationId: string, state: { ingredientId: string | null; prepared: boolean }): void {
    const anchor = this._stationAnchors.get(stationId);
    if (!anchor) return;
    const prepGroup = anchor.children.find(
      (child) => child instanceof THREE.Group && child.name === 'PrepStationGroup'
    ) as THREE.Group | undefined;
    if (!prepGroup) return;
    if (this._prepStation) {
      this._prepStation.syncFromSimulation(
        state.ingredientId,
        state.prepared ? state.ingredientId : null,
        state.prepared ? 'ready' : 'idle'
      );
    }
  }

  /** Sync a pot visual (hob station) with simulation state. */
  public syncPotVisual(stationId: string, state: { ingredientCount: number; cooked: boolean; present: boolean }): void {
    const anchor = this._stationAnchors.get(stationId);
    if (!anchor) return;
    const stationGroup = anchor.children.find(
      (child) => child instanceof THREE.Group && child.name.startsWith('station_')
    ) as THREE.Group | undefined;
    if (!stationGroup) return;

    // Handle hob stations (soup pots): update pot visibility and state
    const potMesh = stationGroup.children.find(
      (child) => child instanceof THREE.Mesh && (child as THREE.Mesh).geometry instanceof THREE.CylinderGeometry
    ) as THREE.Mesh | undefined;
    if (potMesh) {
      potMesh.visible = state.present;
      if (state.present && state.cooked) {
        (potMesh.material as THREE.MeshStandardMaterial).color.setHex(0xCC8844); // browned
      } else if (state.present && !state.cooked) {
        (potMesh.material as THREE.MeshStandardMaterial).color.setHex(0x2A2A2A); // raw
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._disposeAll();
    this.root.clear();
    this.root.removeFromParent();
  }

  // ---------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------

  private _createMaterials(): void {
    const floorMat = new THREE.MeshStandardMaterial({
      color: COURTYARD_FLOOR_COLOR,
      roughness: 0.9,
      metalness: 0.04,
      // The courtyard plane is the only surface at Y=0 for this course; bias it toward the camera
      // so a station/prop base coplanar at the same height can never z-fight it.
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const floorSideMat = new THREE.MeshStandardMaterial({
      color: COURTYARD_SIDE_COLOR,
      roughness: 0.94,
      metalness: 0.05,
    });
    const apronMat = new THREE.MeshStandardMaterial({
      color: COURTYARD_APRON_COLOR,
      roughness: 0.96,
      metalness: 0.02,
    });
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0x9E9E9E,
      roughness: 0.9,
      metalness: 0,
    });
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0x8B7350,
      roughness: 0.85,
      metalness: 0,
    });
    const potMat = new THREE.MeshStandardMaterial({
      color: 0x2A2A2A,
      roughness: 0.7,
      metalness: 0.05,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x555555,
      roughness: 0.8,
      metalness: 0.1,
    });
    const counterMat = new THREE.MeshStandardMaterial({
      color: 0x6B4226,
      roughness: 0.9,
      metalness: 0,
    });
    const ledgeMat = new THREE.MeshStandardMaterial({
      color: 0x4A4A4A,
      roughness: 0.8,
      metalness: 0.05,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x8B7350,
      roughness: 0.7,
      metalness: 0.05,
    });

    this._materials.set('floor', floorMat);
    this._materials.set('floor_side', floorSideMat);
    this._materials.set('apron', apronMat);
    this._materials.set('crate', crateMat);
    this._materials.set('box', boxMat);
    this._materials.set('pot', potMat);
    this._materials.set('rim', rimMat);
    this._materials.set('counter', counterMat);
    this._materials.set('ledge', ledgeMat);
    this._materials.set('rail', railMat);
  }

  private _buildFloor(): void {
    // reset() rebuilds the floor; release the previous geometries first.
    this._geometries.get('floor')?.dispose();
    this._geometries.get('apron')?.dispose();
    this._geometries.get('perimeter_north')?.dispose();
    this._geometries.get('perimeter_side')?.dispose();
    const rect = HANGRY_HORDE11_FLOOR_RECTS_DEV.courtyard;
    const slabHeight = 0.28;
    const geo = new THREE.BoxGeometry(rect.width, slabHeight, rect.depth);
    this._geometries.set('floor', geo);
    const sideMat = this._materials.get('floor_side')!;
    const topMat = this._materials.get('floor')!;
    const mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
    mesh.name = 'horde11_courtyard_floor_visual';
    mesh.position.set(rect.x, rect.topY - slabHeight / 2, rect.z);
    mesh.receiveShadow = true;
    this.root.add(mesh);

    const apronGeo = new THREE.PlaneGeometry(rect.width + 10, rect.depth + 8);
    this._geometries.set('apron', apronGeo);
    const apron = new THREE.Mesh(apronGeo, this._materials.get('apron')!);
    apron.name = 'horde11_courtyard_outer_apron';
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(rect.x, rect.topY - slabHeight - 0.02, rect.z);
    apron.receiveShadow = true;
    this.root.add(apron);

    // Add gothic perimeter castle parapet walls strictly outside the 12.6x7.0m walkable courtyard (x=+-6.3, z=+-3.5).
    const stoneWallMat = new THREE.MeshStandardMaterial({
      color: 0x3b354a,
      roughness: 0.92,
      metalness: 0.05
    });
    this._materials.set('perimeter_stone', stoneWallMat);
    const northWallGeo = new THREE.BoxGeometry(rect.width + 2.4, 0.9, 0.65);
    const sideWallGeo = new THREE.BoxGeometry(0.65, 0.9, rect.depth + 2.0);
    this._geometries.set('perimeter_north', northWallGeo);
    this._geometries.set('perimeter_side', sideWallGeo);

    const northWall = new THREE.Mesh(northWallGeo, stoneWallMat);
    northWall.name = 'horde11_perimeter_north_wall';
    northWall.position.set(rect.x, rect.topY + 0.35, rect.z - rect.depth / 2 - 0.85);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(northWallGeo, stoneWallMat);
    southWall.name = 'horde11_perimeter_south_wall';
    southWall.position.set(rect.x, rect.topY + 0.12, rect.z + rect.depth / 2 + 0.92);
    southWall.scale.set(1, 0.45, 1);

    const westWall = new THREE.Mesh(sideWallGeo, stoneWallMat);
    westWall.name = 'horde11_perimeter_west_wall';
    westWall.position.set(rect.x - rect.width / 2 - 0.88, rect.topY + 0.35, rect.z);
    westWall.receiveShadow = true;

    const eastWall = new THREE.Mesh(sideWallGeo, stoneWallMat);
    eastWall.name = 'horde11_perimeter_east_wall';
    eastWall.position.set(rect.x + rect.width / 2 + 0.88, rect.topY + 0.35, rect.z);
    eastWall.receiveShadow = true;

    this.root.add(northWall, southWall, westWall, eastWall);
  }

  private _buildLighting(): void {
    for (const light of this._lights) {
      light.removeFromParent();
      light.dispose();
    }
    this._lights.length = 0;

    // Warm firelight above the two soup hobs (matches HangryHorde12KitchenVisual pattern).
    for (const hobId of [HANGRY_HORDE11_STATION_IDS.soupHob1, HANGRY_HORDE11_STATION_IDS.soupHob2]) {
      const spec = HANGRY_HORDE11_STATIONS.find((s) => s.stationId === hobId);
      if (!spec) continue;
      const light = new THREE.PointLight(HOB_GLOW_COLOR, 1.15, 3.6, 2);
      light.name = `horde11_hob_glow_${hobId}`;
      light.position.set(spec.position[0], 1.25, spec.position[2] + 0.35);
      light.castShadow = false;
      this.root.add(light);
      this._lights.push(light);
    }

    const rect = HANGRY_HORDE11_FLOOR_RECTS_DEV.courtyard;
    const cornerOffsets: readonly (readonly [number, number])[] = [
      [rect.minX + 0.4, rect.minZ + 0.4],
      [rect.maxX - 0.4, rect.minZ + 0.4],
      [rect.minX + 0.4, rect.maxZ - 0.4],
      [rect.maxX - 0.4, rect.maxZ - 0.4]
    ];
    cornerOffsets.forEach(([x, z], index) => {
      const light = new THREE.PointLight(LANTERN_GLOW_COLOR, 0.75, 4.4, 2);
      light.name = `horde11_corner_glow_${index}`;
      light.position.set(x, 1.35, z);
      light.castShadow = false;
      this.root.add(light);
      this._lights.push(light);
    });
  }

  private async _mountCornerLanterns(): Promise<void> {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    try {
      const asset = await loadStory12WatersideLanternAsset();
      if (this.disposed) {
        asset.dispose();
        return;
      }
      this._lanternAsset = asset;
      const rect = HANGRY_HORDE11_FLOOR_RECTS_DEV.courtyard;
      const corners: readonly (readonly [number, number, number])[] = [
        [rect.minX - 0.45, rect.minZ - 0.45, Math.PI / 4],
        [rect.maxX + 0.45, rect.minZ - 0.45, -Math.PI / 4],
        [rect.minX - 0.45, rect.maxZ + 0.45, (3 * Math.PI) / 4],
        [rect.maxX + 0.45, rect.maxZ + 0.45, (-3 * Math.PI) / 4]
      ];
      corners.forEach(([x, z, yaw], i) => {
        const inst = asset.create();
        if (!inst) return;
        inst.name = `horde11_corner_lantern_${i}`;
        inst.position.set(x, 0, z);
        inst.rotation.y = yaw;
        this.root.add(inst);
        this._lanternInstances.push(inst);
      });
    } catch {
      // Optional castle lantern GLB unavailable; floor and warm lights stay intact.
    }
  }

  private async _mountMossCobbles(): Promise<void> {
    const asset = await loadOc2Glb25Asset('horde11-moss-cobbles-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this._mossCobblesAsset = asset;
    // Patch size is 2.1 x 1.4m; 6 cols x 5 rows covers the 12.6 x 7.0m courtyard seamlessly.
    const cols = 6;
    const rows = 5;
    const tileW = 2.1;
    const tileD = 1.4;
    const startX = -((cols - 1) * tileW) / 2;
    const startZ = -((rows - 1) * tileD) / 2;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const x = startX + c * tileW;
        const z = startZ + r * tileD;
        const patch = asset.create();
        if (!patch) continue;
        patch.name = `horde11_moss_cobbles_${r}_${c}`;
        // Cobbles span Y[-0.099, 0.0059] locally; raise +0.055 so moss/stone relief rises above courtyard floor without z-fighting.
        patch.position.set(x, 0.055, z);
        this.root.add(patch);
        this._mossCobblesInstances.push(patch);
      }
    }
    const floorMat = this._materials.get('floor');
    if (floorMat) {
      floorMat.polygonOffset = false;
      floorMat.needsUpdate = true;
    }
  }

  private _placeStations(): void {
    for (const spec of HANGRY_HORDE11_STATIONS) {
      const anchor = new THREE.Group();
      anchor.name = `${spec.stationId}_visual`;
      anchor.position.set(spec.position[0], 0, spec.position[2]);

      if (!this.useExternalStations) {
        const model = this._createStationModel(spec);
        anchor.add(model);
      }

      this.root.add(anchor);
      this._stationAnchors.set(spec.stationId, anchor);
    }
  }

  private _createStationModel(spec: typeof HANGRY_HORDE11_STATIONS[0]): THREE.Group {
    const group = new THREE.Group();
    group.name = `station_${spec.stationId}`;

    let mesh: THREE.Mesh | null = null;
    switch (spec.simKind) {
      case 'ingredient_crate':
        mesh = this._createCrate(spec.defaultCrateIngredientId ?? 'potato');
        mesh.position.y = 0.4;
        group.add(mesh);
        break;
      case 'hob': {
        const potMaterial = this._materials.get('pot')!.clone();
        this._potMaterials.add(potMaterial);
        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.5, 0.12, 16),
          potMaterial
        );
        mesh.position.y = 0.06;
        group.add(mesh);
        // Pot handle
        const handle = new THREE.Mesh(
          new THREE.TorusGeometry(0.3, 0.04, 8, 16, Math.PI * 0.6),
          this._materials.get('rim')!
        );
        handle.position.set(0, 0.18, -0.5);
        handle.rotation.x = Math.PI / 2;
        group.add(handle);
        break;
      }
      case 'counter':
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.08, 1.2),
          this._materials.get('counter')!
        );
        mesh.position.y = 0.04;
        group.add(mesh);
        // Ledge
        const ledge = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 1.2, 12),
          this._materials.get('ledge')!
        );
        ledge.position.set(0, 0.08, 0.6);
        // Cylinder axis is Y by default; without this the 1.2-long "ledge" stands
        // vertically through the floor and counter. Lay it flat along the front edge.
        ledge.rotation.z = Math.PI / 2;
        group.add(ledge);
        break;
      case 'serving_station':
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.1, 0.7),
          this._materials.get('counter')!
        );
        mesh.position.y = 0.05;
        group.add(mesh);
        break;
      case 'return_station':
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.1, 0.6),
          this._materials.get('rail')!
        );
        mesh.position.y = 0.05;
        group.add(mesh);
        break;
      case 'sink':
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.08, 0.6),
          this._materials.get('counter')!
        );
        mesh.position.y = 0.04;
        group.add(mesh);
        break;
      default:
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.8, 0.68),
          this._materials.get('box')!
        );
        mesh.position.y = 0.4;
        group.add(mesh);
    }

    return group;
  }

  private _createCrate(ingredientId: string): THREE.Mesh {
    // The same key is reused on reset(); dispose the previous geometry
    // first so the overwritten entry does not orphan it.
    this._geometries.get(`crate_${ingredientId}`)?.dispose();
    const geo = new THREE.BoxGeometry(0.6, 0.6, 0.6);
    this._geometries.set(`crate_${ingredientId}`, geo);
    const mesh = new THREE.Mesh(geo, this._materials.get('crate')!);
    mesh.position.y = 0.3;
    mesh.userData.ingredientId = ingredientId;
    return mesh;
  }

  private _placePrepStation(): void {
    const placement = HANGRY_HORDE11_PREP_STATION_PLACEMENT_DEV;
    const anchor = new THREE.Group();
    anchor.name = 'prep_station_anchor';
    anchor.position.set(placement.position[0], placement.workPoint[1] + 0.25, placement.position[2]);
    this.root.add(anchor);
    this._stationAnchors.set(HANGRY_HORDE11_PREP_STATION_ID, anchor);

    this._prepStation = new HangryHorde11PrepStation();
    this.prepStationGroup.add(this._prepStation.root);
    anchor.add(this.prepStationGroup);
  }

  private _disposeAll(): void {
    this._prepStation?.dispose();
    this._prepStation = null;
    for (const inst of this._lanternInstances) inst.removeFromParent();
    this._lanternInstances.length = 0;
    if (this._lanternAsset) {
      this._lanternAsset.dispose();
      this._lanternAsset = null;
    }
    for (const inst of this._mossCobblesInstances) inst.removeFromParent();
    this._mossCobblesInstances.length = 0;
    if (this._mossCobblesAsset) {
      this._mossCobblesAsset.dispose();
      this._mossCobblesAsset = null;
    }
    for (const light of this._lights) {
      light.removeFromParent();
      light.dispose();
    }
    this._lights.length = 0;
    // Inline geometries from _createStationModel are not in _geometries;
    // sweep the tree so they are released too. Re-disposing an already
    // disposed geometry is harmless.
    this.root.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    for (const geo of this._geometries.values()) {
      geo.dispose();
    }
    this._geometries.clear();
    for (const mat of this._materials.values()) {
      mat.dispose();
    }
    this._materials.clear();
    for (const mat of this._potMaterials) mat.dispose();
    this._potMaterials.clear();
    this._stationAnchors.clear();
  }
}
