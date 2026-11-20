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
  HANGRY_HORDE11_STATIONS
} from './HangryHorde11KitchenCourse';
import { HangryHorde11PrepStation, type Story11PrepStatus } from './HangryHorde11PrepStation';

export class HangryHorde11KitchenVisual {
  public readonly root: THREE.Group;

  // Rendered sub-groups (for central-scene rebind).
  public readonly prepStationGroup: THREE.Group;

  private disposed = false;
  private _materials = new Map<string, THREE.MeshStandardMaterial>();
  private _geometries = new Map<string, THREE.BufferGeometry>();
  private _prepStation: HangryHorde11PrepStation | null = null;
  // One material per hob pot: syncPotVisual recolors per station, and the shared
  // 'pot' material would recolor every hob at once.
  private _potMaterials = new Set<THREE.Material>();

  /** Internal station anchors (for central-scene placement). */
  private _stationAnchors = new Map<string, THREE.Group>();

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'HangryHorde11KitchenVisual';
    this.prepStationGroup = new THREE.Group();
    this.prepStationGroup.name = 'PrepStationGroup';

    this._createMaterials();
    this._buildFloor();
    // Stations must exist right after construction: the central scene
    // (Kitchen34InteractiveScene.buildHangryHorde11Layout) reads anchors via
    // getStationAnchor() immediately after `new` + update() (which is a no-op),
    // and throws when any anchor is missing. Only reset() placed them before.
    this._placeStations();
    this._placePrepStation();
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
    this._placeStations();
    this._placePrepStation();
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
      color: 0x8B7350,
      roughness: 0.85,
      metalness: 0,
      // The courtyard plane is the only surface at Y=0 for this course; bias it toward the camera
      // so a station/prop base coplanar at the same height can never z-fight it.
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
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
    this._materials.set('crate', crateMat);
    this._materials.set('box', boxMat);
    this._materials.set('pot', potMat);
    this._materials.set('rim', rimMat);
    this._materials.set('counter', counterMat);
    this._materials.set('ledge', ledgeMat);
    this._materials.set('rail', railMat);
  }

  private _buildFloor(): void {
    // reset() rebuilds the floor; release the previous geometry first.
    this._geometries.get('floor')?.dispose();
    // Build from the authored courtyard rect (12.6 x 7 at 0,0). The previous hardcoded 14 x 8
    // plane overhung the walkable floor by 0.7u in X and 0.5u in Z on every side.
    const rect = HANGRY_HORDE11_FLOOR_RECTS_DEV.courtyard;
    const geo = new THREE.PlaneGeometry(rect.width, rect.depth);
    this._geometries.set('floor', geo);
    const mesh = new THREE.Mesh(geo, this._materials.get('floor')!);
    mesh.name = 'horde11_courtyard_floor_visual';
    mesh.position.set(rect.x, rect.topY, rect.z);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  private _placeStations(): void {
    for (const spec of HANGRY_HORDE11_STATIONS) {
      const anchor = new THREE.Group();
      anchor.name = `${spec.stationId}_visual`;
      anchor.position.set(spec.position[0], 0, spec.position[2]);

      const model = this._createStationModel(spec);
      anchor.add(model);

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
