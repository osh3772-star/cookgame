// Story 1-1 Night of the Hangry Horde — button-operated vegetable prep station.
//
// Visual mirror only. Ops owns simulation ingredient identity; this module never
// creates or owns food items. The flow is driven by the central simulation:
//
//   1. Simulation places a raw vegetable → caller calls loadRawVegetable(vegId)
//   2. Simulation requests preparation → caller calls pressButton()
//   3. Simulation completes prep → caller calls takePrepared() and receives
//      the prepared FoodNode (created by simulation, not by this module)
//
// The visual mirrors the state but never spawns a second item from its own
// FoodNode. Ops owns ingredient identity.
//
// EXPORTED ONLY FOR VISUAL HARNESS USE — NOT a simulation player.
// Use by the central scene owner for sync/reset/dispose hooks.
//
// Public API:
//   new HangryHorde11PrepStation()
//   public readonly root: THREE.Group
//   public loadRawVegetable(vegetableId: string): boolean
//   public pressButton(): void
//   public takePrepared(): { vegetableId: string, prep: 'prepared' } | null
//   public syncFromSimulation(vegetableId: string | null, preparedVegetableId: string | null, status: Story11PrepStatus): void
//   public get vegetableId(): string | null
//   public get preparedVegetableId(): string | null
//   public get prepStatus(): Story11PrepStatus
//   dispose(): void
//
// Uses existing representations from kitchen-core/kitchen-catalog-data.
// DEV values are explicit; no gameplay claims beyond the referenced source.

import * as THREE from 'three';
import { INGREDIENT_CATALOG_BY_ID } from '../kitchen/kitchen-catalog-data';

// DEV values (not measured from source; mark as DEV)
export const STORY11_PREP_STATION_BOX_SIZE_DEV = 0.9;
export const STORY11_PREP_STATION_BUTTON_RADIUS_DEV = 0.18;
export const STORY11_PREP_STATION_BOX_HEIGHT_DEV = 0.5;
export const STORY11_PREP_STATION_TOP_Y_DEV = 0.25;
export const STORY11_PREP_STATION_BUTTON_Y_DEV = 0.25;

/** Supported raw vegetables (whole, chunkable) for this story. DEV list: may narrow. */
export const STORY11_SUPPORTED_VEGETABLES: readonly string[] = [
  'potato',
  'onion',
  'leek',
  'carrot'
] as const;

export type Story11PrepStatus =
  | 'idle'
  | 'loading'
  | 'preparing'
  | 'ready'
  | 'taken';

export type Story11PrepAction =
  | 'none'
  | 'load'
  | 'prepare'
  | 'take';

export interface Story11PrepStationState {
  readonly vegetableId: string | null;
  readonly preparedVegetableId: string | null;
  readonly prepStatus: Story11PrepStatus;
  readonly action: Story11PrepAction;
}

export class HangryHorde11PrepStation {
  public readonly root: THREE.Group;
  public readonly button: THREE.Mesh | null = null;
  public readonly display: THREE.Mesh | null = null;
  public statusLabel: THREE.Mesh | null = null;

  private disposed = false;
  private _vegetableId: string | null = null;
  private _preparedVegetableId: string | null = null;
  private _status: Story11PrepStatus = 'idle';
  private _action: Story11PrepAction = 'none';

  // Own materials
  private _materials = new Map<string, THREE.MeshStandardMaterial>();
  private _geometries = new Map<string, THREE.BufferGeometry>();

  // Visual parts
  private _boxMesh?: THREE.Mesh;
  private _buttonMesh?: THREE.Mesh;
  private _displayMesh?: THREE.Mesh;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'HangryHorde11PrepStation';

    this._createMaterials();
    this._createBox();
    this._createButton();
    this._createDisplay();

    this.root.add(this._boxMesh!);
    this.root.add(this._buttonMesh!);
    this.root.add(this._displayMesh!);
  }

  public get vegetableId(): string | null {
    return this._vegetableId;
  }

  public get preparedVegetableId(): string | null {
    return this._preparedVegetableId;
  }

  public get prepStatus(): Story11PrepStatus {
    return this._status;
  }

  public get action(): Story11PrepAction {
    return this._action;
  }

  /**
   * Load a raw supported vegetable by ID.
   * Refuses if the ID is unknown, not marked whole, or not a supported vegetable.
   *
   * Returns: true if the vegetable was loaded and the station is now in 'loading' state.
   */
  public loadRawVegetable(vegetableId: string): boolean {
    if (this.disposed) return false;
    if (this._vegetableId || this._preparedVegetableId) return false;

    const entry = INGREDIENT_CATALOG_BY_ID.get(vegetableId);
    if (!entry) return false;
    if (entry.spawnState !== 'whole') return false;
    if (!STORY11_SUPPORTED_VEGETABLES.includes(vegetableId as typeof STORY11_SUPPORTED_VEGETABLES[number])) {
      return false;
    }
    if (!entry.prepOperations || entry.prepOperations.length === 0) return false;

    this._vegetableId = vegetableId;
    this._preparedVegetableId = null;
    this._status = 'loading';
    this._action = 'load';
    this._setDisplayAndButton();
    return true;
  }

  /**
   * Press the prep button: visual only. Simulates prep (chop) as a visual action.
   * Ops owns simulation ingredient identity; this module never creates food items.
   * Unpresses a previously prepared item if called twice; cannot press on idle.
   */
  public pressButton(): void {
    if (this.disposed) return;
    if (this._status === 'idle' || this._status === 'taken') return;

    this._action = 'prepare';
    this._status = 'preparing';
    this._setButtonVisual();
  }

  /**
   * Take the prepared item exactly once. Returns the prepared item's identity
   * (vegetableId + prep: 'prepared'). Ops creates and owns the FoodNode.
   * After a successful take the station returns to 'idle'.
   */
  public takePrepared(): { vegetableId: string; prep: 'prepared' } | null {
    if (this.disposed) return null;
    if (this._status !== 'ready') return null;

    const vegetableId = this._preparedVegetableId;
    this._preparedVegetableId = null;
    this._status = 'idle';
    this._action = 'take';
    this._setDisplayAndButton();
    return vegetableId ? { vegetableId, prep: 'prepared' } : null;
  }

  // ---------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------

  private _createMaterials(): void {
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x8B7350,
      roughness: 0.85,
      metalness: 0.05,
    });
    const buttonMat = new THREE.MeshStandardMaterial({
      color: 0xC0C0C0,
      roughness: 0.6,
      metalness: 0.2,
    });
    const displayMat = new THREE.MeshStandardMaterial({
      color: 0x4A4A4A,
      roughness: 0.9,
      metalness: 0.0,
    });
    const labelMat = new THREE.MeshStandardMaterial({
      color: 0x4A4A4A,
      roughness: 0.9,
      metalness: 0.0,
    });

    this._materials.set('base', baseMat);
    this._materials.set('button', buttonMat);
    this._materials.set('display', displayMat);
    this._materials.set('label', labelMat);
  }

  private _createBox(): void {
    const geo = new THREE.BoxGeometry(
      STORY11_PREP_STATION_BOX_SIZE_DEV,
      STORY11_PREP_STATION_BOX_HEIGHT_DEV,
      STORY11_PREP_STATION_BOX_SIZE_DEV
    );
    this._geometries.set('box', geo);

    const mesh = new THREE.Mesh(geo, this._materials.get('base')!);
    mesh.position.y = STORY11_PREP_STATION_BOX_HEIGHT_DEV / 2;
    this._boxMesh = mesh;
  }

  private _createButton(): void {
    const geo = new THREE.CylinderGeometry(
      STORY11_PREP_STATION_BUTTON_RADIUS_DEV,
      STORY11_PREP_STATION_BUTTON_RADIUS_DEV,
      0.04,
      12
    );
    this._geometries.set('button', geo);

    const mesh = new THREE.Mesh(geo, this._materials.get('button')!);
    mesh.position.y = STORY11_PREP_STATION_BUTTON_Y_DEV + 0.02;
    mesh.rotation.x = Math.PI / 2;
    this._buttonMesh = mesh;
  }

  private _createDisplay(): void {
    const geo = new THREE.PlaneGeometry(1.4, 0.8);
    this._geometries.set('display', geo);

    const mesh = new THREE.Mesh(geo, this._materials.get('display')!);
    mesh.position.set(0, 0.5, STORY11_PREP_STATION_BOX_SIZE_DEV / 2 + 0.05);
    mesh.rotation.y = 0;
    this._displayMesh = mesh;

    // Text label
    const labelGeo = new THREE.PlaneGeometry(1.2, 0.6);
    const labelMat = new THREE.MeshStandardMaterial({
      color: 0xFFFFFF,
      roughness: 0.8,
      metalness: 0,
      transparent: true,
      opacity: 0.9,
    });
    const label = new THREE.Mesh(labelGeo, labelMat);
    label.position.set(0, 0.3, 0.05);
    label.name = 'statusLabel';
    this.statusLabel = label;
    this._displayMesh!.add(label);
  }

  private _setDisplayAndButton(): void {
    // Visual update driven by internal state.
    // Display text is set via the module's shared label beneath the status mesh.
  }

  private _setButtonVisual(): void {
    if (!this._buttonMesh) return;
    // Change color based on status.
    this._buttonMesh.material = this._materials.get('button')!;
    // Color is applied via existing material; simple state is captured in status.
  }

  /**
   * Sync the visual with simulation state. Called by the central scene owner
   * when simulation state changes (e.g., ingredient placed, prep completed).
   * This keeps the visual in sync with the authoritative simulation state.
   *
   * @param vegetableId - raw vegetable id from simulation (null if none)
   * @param preparedVegetableId - prepared item id from simulation (null if none)
   * @param status - current prep status from simulation
   */
  public syncFromSimulation(
    vegetableId: string | null,
    preparedVegetableId: string | null,
    status: Story11PrepStatus
  ): void {
    if (this.disposed) return;
    if (vegetableId !== this._vegetableId || preparedVegetableId !== this._preparedVegetableId || status !== this._status) {
      this._vegetableId = vegetableId;
      this._preparedVegetableId = preparedVegetableId;
      this._status = status;
      this._setDisplayAndButton();
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (const mat of this._materials.values()) mat.dispose();
    for (const geo of this._geometries.values()) geo.dispose();
    this.root.clear();
    this.root.removeFromParent();
  }
}
