import * as THREE from 'three';
import type {
  CookingAppliance,
  DlcPropId,
  DlcStationId
} from '../../../contracts/kitchen-contract';
import type { Vec3Tuple } from '../contracts-bridge';
import type { StaticBoxXZ } from '../movement/MovementController';
import type {
  IngredientLook,
  Kitchen34AssetLibrary
} from '../fx/Kitchen34AssetLibrary';
import { KitchenApplianceFx } from '../fx/KitchenApplianceFx';
import type { KitchenDlcAssetLibrary } from '../fx/KitchenDlcAssetLibrary';
import { BASE34_REQUIRED_CONTAINER_ROOT_IDS } from './KitchenFullCatalogSandbox';
import type {
  KitchenVisualEntityDescriptor,
  KitchenVisualSceneSnapshot
} from './KitchenVisualBridge';
import type { ContainerKind, StationKind } from './kitchen-simulation';
import { BASE_22_INGREDIENTS } from './kitchen-catalog-data';

export const DLC_REQUIRED_STATION_IDS: readonly DlcStationId[] = [
  'trash_bin',
  'blender',
  'grill',
  'sauce_dispenser',
  'drink_dispenser'
];
export const DLC_REQUIRED_PROP_IDS: readonly DlcPropId[] = [
  'fire_extinguisher',
  'blender_pitcher',
  'bellows',
  'fuel_bucket',
  'wood_log',
  'coal_bucket'
];
export const DLC_REQUIRED_ASSET_ROOT_IDS: readonly string[] = [
  'anchor_station_trash_bin',
  'anchor_station_blender',
  'anchor_station_grill',
  'anchor_station_sauce_dispenser',
  'anchor_station_drink_dispenser',
  ...DLC_REQUIRED_PROP_IDS
];

type EquipmentKey =
  | 'crate'
  | 'counter'
  | 'chopping_board'
  | 'hob'
  | 'pan_hob'
  | 'deep_fryer'
  | 'oven'
  | 'stand_mixer'
  | 'steamer'
  | 'serving'
  | 'return'
  | 'sink';

export interface Kitchen34StationPlacement {
  readonly stationId: string;
  readonly labelKo: string;
  readonly simKind: StationKind;
  readonly equipmentKey: EquipmentKey;
  readonly position: Vec3Tuple;
  readonly workPoint: Vec3Tuple;
  readonly rotationY?: number;
  readonly initialContainer?: { readonly containerId: string; readonly kind: ContainerKind };
  readonly defaultCrateIngredientId?: string;
}

export interface Kitchen34MountSummary {
  readonly libraryAttached: boolean;
  readonly matchedStationTypes: number;
  readonly matchedVesselTypes: number;
  readonly totalStationsPlaced: number;
  readonly proceduralFallbackCount: number;
  readonly dlcLibraryAttached?: boolean;
  readonly matchedDlcStationTypes?: number;
  readonly matchedDlcPropTypes?: number;
}

const BASE_22_ID_SET = new Set(BASE_22_INGREDIENTS.map((i) => i.id));
const UNIQUE_STATION_TYPES: readonly EquipmentKey[] = [
  'crate',
  'counter',
  'chopping_board',
  'hob',
  'pan_hob',
  'deep_fryer',
  'oven',
  'stand_mixer',
  'steamer',
  'serving',
  'return',
  'sink'
];

/** Ch. D-Stage 3: 18-station perimeter layout leaving center `[-2.3..2.3, -2.0..2.0]` clear for movement. */
export const KITCHEN34_INTERACTIVE_STATIONS: readonly Kitchen34StationPlacement[] = [
  // North wall (service pass, plates, return, sink)
  {
    stationId: 'k34_counter_plate_2',
    labelKo: '접시 작업대 2',
    simKind: 'counter',
    equipmentKey: 'counter',
    position: [-2.4, 0, -3.0],
    workPoint: [-2.4, 0.8, -3.0],
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  },
  {
    stationId: 'k34_counter_plate_1',
    labelKo: '접시 작업대 1',
    simKind: 'counter',
    equipmentKey: 'counter',
    position: [-1.2, 0, -3.0],
    workPoint: [-1.2, 0.8, -3.0],
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  },
  {
    stationId: 'k34_serving',
    labelKo: '배식대',
    simKind: 'serving_station',
    equipmentKey: 'serving',
    position: [0.0, 0, -3.0],
    workPoint: [0.0, 0.869, -3.0]
  },
  {
    stationId: 'k34_return',
    labelKo: '접시 반납대',
    simKind: 'return_station',
    equipmentKey: 'return',
    position: [1.2, 0, -3.0],
    workPoint: [1.2, 0.84, -3.0]
  },
  {
    stationId: 'k34_sink',
    labelKo: '싱크대 (C 설거지)',
    simKind: 'sink',
    equipmentKey: 'sink',
    position: [2.4, 0, -3.0],
    workPoint: [2.4, 0.82, -2.964]
  },

  // West wall (6 customizable ingredient crates -> all 22 base ingredients selectable via panel)
  {
    stationId: 'k34_crate_1',
    labelKo: '재료 상자 1',
    simKind: 'ingredient_crate',
    equipmentKey: 'crate',
    position: [-3.4, 0, -2.0],
    workPoint: [-3.4, 0.8, -2.0],
    rotationY: Math.PI / 2,
    defaultCrateIngredientId: 'fish'
  },
  {
    stationId: 'k34_crate_2',
    labelKo: '재료 상자 2',
    simKind: 'ingredient_crate',
    equipmentKey: 'crate',
    position: [-3.4, 0, -1.15],
    workPoint: [-3.4, 0.8, -1.15],
    rotationY: Math.PI / 2,
    defaultCrateIngredientId: 'shrimp'
  },
  {
    stationId: 'k34_crate_3',
    labelKo: '재료 상자 3',
    simKind: 'ingredient_crate',
    equipmentKey: 'crate',
    position: [-3.4, 0, -0.3],
    workPoint: [-3.4, 0.8, -0.3],
    rotationY: Math.PI / 2,
    defaultCrateIngredientId: 'rice'
  },
  {
    stationId: 'k34_crate_4',
    labelKo: '재료 상자 4',
    simKind: 'ingredient_crate',
    equipmentKey: 'crate',
    position: [-3.4, 0, 0.55],
    workPoint: [-3.4, 0.8, 0.55],
    rotationY: Math.PI / 2,
    defaultCrateIngredientId: 'nori'
  },
  {
    stationId: 'k34_crate_5',
    labelKo: '재료 상자 5',
    simKind: 'ingredient_crate',
    equipmentKey: 'crate',
    position: [-3.4, 0, 1.4],
    workPoint: [-3.4, 0.8, 1.4],
    rotationY: Math.PI / 2,
    defaultCrateIngredientId: 'cucumber'
  },
  {
    stationId: 'k34_crate_6',
    labelKo: '재료 상자 6',
    simKind: 'ingredient_crate',
    equipmentKey: 'crate',
    position: [-3.4, 0, 2.25],
    workPoint: [-3.4, 0.8, 2.25],
    rotationY: Math.PI / 2,
    defaultCrateIngredientId: 'lettuce'
  },

  // East wall (6 cooking appliances matching all 34 base recipes)
  {
    stationId: 'k34_hob',
    labelKo: '냄비 화구 (끓이기)',
    simKind: 'hob',
    equipmentKey: 'hob',
    position: [3.4, 0, -2.0],
    workPoint: [3.4, 0.864, -2.0],
    rotationY: -Math.PI / 2,
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  },
  {
    stationId: 'k34_pan_hob',
    labelKo: '프라이팬 화구 (굽기)',
    simKind: 'hob',
    equipmentKey: 'pan_hob',
    position: [3.4, 0, -1.1],
    workPoint: [3.4, 0.864, -1.1],
    rotationY: -Math.PI / 2,
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  },
  {
    stationId: 'k34_deep_fryer',
    labelKo: '튀김기 (튀김)',
    simKind: 'deep_fryer',
    equipmentKey: 'deep_fryer',
    position: [3.4, 0, -0.2],
    workPoint: [3.4, 0.827, -0.24],
    rotationY: -Math.PI / 2,
    initialContainer: { containerId: 'fry_basket_1', kind: 'fry_basket' }
  },
  {
    stationId: 'k34_oven',
    labelKo: '오븐 (굽기·케이크·피자)',
    simKind: 'oven',
    equipmentKey: 'oven',
    position: [3.4, 0, 0.7],
    workPoint: [3.4, 0.82, 0.7],
    rotationY: -Math.PI / 2
  },
  {
    stationId: 'k34_stand_mixer',
    labelKo: '스탠드 믹서 (반죽·혼합)',
    simKind: 'stand_mixer',
    equipmentKey: 'stand_mixer',
    position: [3.4, 0, 1.6],
    workPoint: [3.4, 0.86, 1.6],
    rotationY: -Math.PI / 2,
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  },
  {
    stationId: 'k34_steamer',
    labelKo: '찜기 (찌기·만두·생선찜)',
    simKind: 'steamer',
    equipmentKey: 'steamer',
    position: [3.4, 0, 2.5],
    workPoint: [3.4, 0.93, 2.5],
    rotationY: -Math.PI / 2,
    initialContainer: { containerId: 'bamboo_steamer_1', kind: 'bamboo_steamer' }
  },

  // South wall (2 chopping boards, prep counter, trash)
  {
    stationId: 'k34_board_1',
    labelKo: '도마 1 (C 썰기)',
    simKind: 'chopping_board',
    equipmentKey: 'chopping_board',
    position: [-1.4, 0, 2.9],
    workPoint: [-1.4, 0.84, 2.9]
  },
  {
    stationId: 'k34_board_2',
    labelKo: '도마 2 (C 썰기)',
    simKind: 'chopping_board',
    equipmentKey: 'chopping_board',
    position: [-0.2, 0, 2.9],
    workPoint: [-0.2, 0.84, 2.9]
  },
  {
    stationId: 'k34_counter_prep',
    labelKo: '보조 조리대',
    simKind: 'counter',
    equipmentKey: 'counter',
    position: [1.0, 0, 2.9],
    workPoint: [1.0, 0.8, 2.9],
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  },
  {
    stationId: 'k34_trash',
    labelKo: '쓰레기통 (폐기)',
    simKind: 'trash_bin',
    equipmentKey: 'counter',
    position: [2.2, 0, 2.9],
    workPoint: [2.2, 0.8, 2.9]
  }
];

export const KITCHEN34_COLLIDERS: readonly StaticBoxXZ[] = KITCHEN34_INTERACTIVE_STATIONS.map((s) => ({
  id: s.stationId,
  minX: s.position[0] - 0.45,
  maxX: s.position[0] + 0.45,
  minZ: s.position[2] - 0.45,
  maxZ: s.position[2] + 0.45
}));

export const KITCHEN34_BOUNDS = {
  boundsMinXZ: [-3.9, -3.5] as readonly [number, number],
  boundsMaxXZ: [3.9, 3.5] as readonly [number, number],
  initialSpawnXZ: [0.0, 0.0] as readonly [number, number],
  obstacles: KITCHEN34_COLLIDERS
};

/**
 * W-Stage 3A: Builds and synchronizes the live 3D interactive Base-34 kitchen backed by
 * `Kitchen34AssetLibrary` (with automatic procedural fallbacks when loaded headless).
 */
export class Kitchen34InteractiveScene {
  public readonly rootGroup = new THREE.Group();
  public readonly applianceFx = new KitchenApplianceFx();
  private readonly floorGroup = new THREE.Group();
  private readonly stationsGroup = new THREE.Group();
  private readonly dlcDisplayGroup = new THREE.Group();
  private readonly entitiesGroup = new THREE.Group();
  private readonly stationAnchors = new Map<string, THREE.Group>();
  private readonly stationObjects = new Map<string, THREE.Object3D>();
  private readonly selectionRing: THREE.Mesh;
  private readonly crateBadgeMaterials = new Map<string, THREE.MeshStandardMaterial>();
  private library: Kitchen34AssetLibrary | null = null;
  private dlcLibrary: KitchenDlcAssetLibrary | null = null;
  private mountedStationTypes = 0;
  private matchedVesselTypes = 0;
  private matchedDlcStationTypes = 0;
  private matchedDlcPropTypes = 0;
  private entityMeshes = new Map<string, { sig: string; obj: THREE.Object3D }>();
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpOffsetVec = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();

  constructor() {
    this.rootGroup.name = 'Kitchen34InteractiveSceneRoot';
    this.floorGroup.name = 'Kitchen34Floor';
    this.stationsGroup.name = 'Kitchen34Stations';
    this.dlcDisplayGroup.name = 'Kitchen34DlcAppliances';
    this.entitiesGroup.name = 'Kitchen34DynamicEntities';
    this.selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.56, 32),
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9
      })
    );
    this.selectionRing.userData.proceduralOwned = true;
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.visible = false;

    this.rootGroup.add(
      this.floorGroup,
      this.stationsGroup,
      this.dlcDisplayGroup,
      this.entitiesGroup,
      this.selectionRing
    );
    this.buildFloor();
    this.rebuildStations();
  }

  private buildFloor(): void {
    const floorGeo = new THREE.PlaneGeometry(8.2, 7.2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#374151',
      roughness: 0.85,
      metalness: 0.05
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.userData.proceduralOwned = true;
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    this.floorGroup.add(floorMesh);

    const grid = new THREE.GridHelper(8.0, 16, '#64748b', '#475569');
    grid.position.y = 0.004;
    this.floorGroup.add(grid);
  }

  public attachAssetLibrary(library: Kitchen34AssetLibrary | null): Kitchen34MountSummary {
    this.library = library;
    this.rebuildStations();
    this.clearDynamicEntities();
    return this.getMountSummary();
  }

  public attachDlcAssetLibrary(dlcLibrary: KitchenDlcAssetLibrary | null): Kitchen34MountSummary {
    this.dlcLibrary = dlcLibrary;
    this.rebuildStations();
    this.clearDynamicEntities();
    return this.getMountSummary();
  }

  public getDlcMountSummary(): {
    readonly dlcLibraryAttached: boolean;
    readonly matchedDlcStationTypes: number;
    readonly matchedDlcPropTypes: number;
  } {
    return {
      dlcLibraryAttached: this.dlcLibrary !== null,
      matchedDlcStationTypes: this.matchedDlcStationTypes,
      matchedDlcPropTypes: this.matchedDlcPropTypes
    };
  }

  public getMountSummary(): Kitchen34MountSummary {
    const totalReq = UNIQUE_STATION_TYPES.length + BASE34_REQUIRED_CONTAINER_ROOT_IDS.length;
    const matchedTotal = this.mountedStationTypes + this.matchedVesselTypes;
    const baseSummary: Kitchen34MountSummary = {
      libraryAttached: this.library !== null,
      matchedStationTypes: this.mountedStationTypes,
      matchedVesselTypes: this.matchedVesselTypes,
      totalStationsPlaced: KITCHEN34_INTERACTIVE_STATIONS.length,
      proceduralFallbackCount: this.library ? Math.max(0, totalReq - matchedTotal) : totalReq
    };
    if (this.dlcLibrary !== null) {
      return {
        ...baseSummary,
        dlcLibraryAttached: true,
        matchedDlcStationTypes: this.matchedDlcStationTypes,
        matchedDlcPropTypes: this.matchedDlcPropTypes
      };
    }
    return baseSummary;
  }

  private rebuildStations(): void {
    this.applianceFx.dispose();
    while (this.stationsGroup.children.length > 0) {
      this.disposeObject(this.stationsGroup.children[0]);
      this.stationsGroup.remove(this.stationsGroup.children[0]);
    }
    while (this.dlcDisplayGroup.children.length > 0) {
      this.disposeObject(this.dlcDisplayGroup.children[0]);
      this.dlcDisplayGroup.remove(this.dlcDisplayGroup.children[0]);
    }
    this.stationAnchors.clear();
    this.stationObjects.clear();
    this.crateBadgeMaterials.clear();

    const matchedStationSet = new Set<string>();
    const matchedVesselSet = new Set<string>();
    const matchedDlcStationSet = new Set<DlcStationId>();
    const matchedDlcPropSet = new Set<DlcPropId>();

    if (this.library) {
      for (const vesselId of BASE34_REQUIRED_CONTAINER_ROOT_IDS) {
        try {
          const probe = this.library.createEquipment(vesselId as never);
          if (probe) matchedVesselSet.add(vesselId);
        } catch {
          // fallback keeps vessel count honest
        }
      }
    }

    for (const s of KITCHEN34_INTERACTIVE_STATIONS) {
      const container = new THREE.Group();
      container.name = s.stationId;
      container.position.set(s.position[0], s.position[1], s.position[2]);
      if (s.rotationY) {
        container.rotation.y = s.rotationY;
      }

      let mounted: THREE.Object3D | null = null;
      let usedDlcTrash = false;
      if (s.simKind === 'trash_bin' && this.dlcLibrary) {
        try {
          mounted = this.dlcLibrary.createEquipment('trash_bin');
          usedDlcTrash = true;
          matchedDlcStationSet.add('trash_bin');
        } catch {
          mounted = null;
        }
      }
      if (!mounted && this.library) {
        try {
          mounted = this.library.createEquipment(s.equipmentKey);
          matchedStationSet.add(s.equipmentKey);
        } catch {
          mounted = null;
        }
      }

      if (!mounted) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.86, 0.8, 0.86),
          new THREE.MeshStandardMaterial({
            color: s.simKind === 'trash_bin' ? '#991b1b' : '#8f6543',
            roughness: 0.65
          })
        );
        box.userData.proceduralOwned = true;
        box.position.y = 0.4;
        mounted = box;
      }
      container.add(mounted);

      if (s.simKind === 'trash_bin' && !usedDlcTrash) {
        const rim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.24, 0.14, 14),
          new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 })
        );
        rim.userData.proceduralOwned = true;
        rim.position.y = 0.87;
        container.add(rim);
      }

      if (s.simKind === 'ingredient_crate') {
        const badgeMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.5 });
        const badge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), badgeMat);
        badge.userData.proceduralOwned = true;
        badge.position.set(0, 0.86, 0);
        container.add(badge);
        this.crateBadgeMaterials.set(s.stationId, badgeMat);
      }

      const anchor = new THREE.Group();
      anchor.name = `fx_anchor_${s.stationId}`;
      const localY = s.workPoint[1] - s.position[1];
      anchor.position.set(
        s.workPoint[0] - s.position[0],
        localY,
        s.workPoint[2] - s.position[2]
      );
      if (s.rotationY) {
        anchor.rotation.y = -s.rotationY;
      }
      container.add(anchor);
      this.stationAnchors.set(s.stationId, anchor);
      this.stationObjects.set(s.stationId, container);
      this.stationsGroup.add(container);
    }

    if (this.dlcLibrary) {
      const dlcPlacements: ReadonlyArray<{ id: DlcStationId; pos: Vec3Tuple; rotY: number }> = [
        { id: 'blender', pos: [-2.55, 0, 2.9], rotY: Math.PI },
        { id: 'grill', pos: [3.4, 0, -3.0], rotY: -Math.PI / 2 },
        { id: 'sauce_dispenser', pos: [-3.4, 0, -3.0], rotY: Math.PI / 2 },
        { id: 'drink_dispenser', pos: [-3.4, 0, 3.15], rotY: Math.PI / 2 }
      ];
      const mountedStations = new Map<DlcStationId, THREE.Object3D>();
      for (const spec of dlcPlacements) {
        try {
          const obj = this.dlcLibrary.createEquipment(spec.id);
          obj.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
          obj.rotation.y = spec.rotY;
          this.dlcDisplayGroup.add(obj);
          mountedStations.set(spec.id, obj);
          matchedDlcStationSet.add(spec.id);
        } catch {
          // keep count exact
        }
      }

      // Dock pitcher onto blender and wood log onto grill when attachment frames are present
      const dockProp = (propId: DlcPropId, target: THREE.Object3D): boolean => {
        if (!this.dlcLibrary) return false;
        try {
          const propObj = this.dlcLibrary.createEquipment(propId);
          this.dlcLibrary.rest(propId, propObj, target);
          matchedDlcPropSet.add(propId);
          return true;
        } catch {
          return false;
        }
      };

      const blenderObj = mountedStations.get('blender');
      if (blenderObj) {
        try {
          const pitcherDock = this.dlcLibrary.point('blender', blenderObj, 'pitcher_dock');
          dockProp('blender_pitcher', pitcherDock);
        } catch {
          // ignore if frame missing
        }
      }
      const grillObj = mountedStations.get('grill');
      if (grillObj) {
        try {
          const fuelBed = this.dlcLibrary.point('grill', grillObj, 'fuel_bed');
          dockProp('wood_log', fuelBed);
        } catch {
          // ignore if frame missing
        }
      }

      const floorPropSpots: ReadonlyArray<{ id: DlcPropId; pos: Vec3Tuple }> = [
        { id: 'fire_extinguisher', pos: [2.95, 0, 2.95] },
        { id: 'bellows', pos: [4.15, 0, -2.9] },
        { id: 'fuel_bucket', pos: [4.15, 0, -2.3] },
        { id: 'coal_bucket', pos: [4.15, 0, -1.7] }
      ];
      for (const spot of floorPropSpots) {
        const spotGroup = new THREE.Group();
        spotGroup.name = `dlc_spot_${spot.id}`;
        spotGroup.position.set(spot.pos[0], spot.pos[1], spot.pos[2]);
        this.dlcDisplayGroup.add(spotGroup);
        dockProp(spot.id, spotGroup);
      }
    }

    this.mountedStationTypes = matchedStationSet.size;
    this.matchedVesselTypes = matchedVesselSet.size;
    this.matchedDlcStationTypes = matchedDlcStationSet.size;
    this.matchedDlcPropTypes = matchedDlcPropSet.size;
  }

  public syncApplianceLoops(
    activeAppliances: ReadonlyMap<string, CookingAppliance>,
    burningStationIds: ReadonlySet<string>,
    dtSec: number,
    extinguishingStationIds?: ReadonlySet<string>
  ): void {
    for (const [stationId, anchor] of this.stationAnchors.entries()) {
      const cookingApp = activeAppliances.get(stationId);
      if (cookingApp) {
        this.applianceFx.startLoop(anchor, {
          kind: 'ApplianceCookingLoop',
          appliance: cookingApp
        });
      } else {
        this.applianceFx.stopLoop(anchor, 'ApplianceCookingLoop');
      }

      if (burningStationIds.has(stationId)) {
        this.applianceFx.startLoop(anchor, { kind: 'StationFireLoop' });
      } else {
        this.applianceFx.stopLoop(anchor, 'StationFireLoop');
      }

      if (extinguishingStationIds?.has(stationId)) {
        this.applianceFx.startLoop(anchor, { kind: 'ExtinguisherSpray' });
      } else {
        this.applianceFx.stopLoop(anchor, 'ExtinguisherSpray');
      }
    }
    this.applianceFx.update(dtSec);
  }

  public emitApplianceBurst(
    stationId: string,
    kind: 'TrashDisposePuff' | 'ServeSuccessSparkle'
  ): THREE.Group | null {
    const anchor = this.stationAnchors.get(stationId);
    if (!anchor) return null;
    return this.applianceFx.emit(anchor, kind);
  }

  public getAnchorObject(entityId: string, stationId?: string): THREE.Object3D {
    if (stationId && this.stationAnchors.has(stationId)) {
      return this.stationAnchors.get(stationId)!;
    }
    const ent = this.entityMeshes.get(entityId)?.obj;
    if (ent) return ent;
    return this.entitiesGroup;
  }

  private clearDynamicEntities(): void {
    for (const item of this.entityMeshes.values()) {
      this.disposeObject(item.obj);
      this.entitiesGroup.remove(item.obj);
    }
    this.entityMeshes.clear();
  }

  private createVisualObjectForEntity(ent: KitchenVisualEntityDescriptor): THREE.Object3D {
    if (this.library) {
      if (ent.kind === 'container') {
        try {
          return this.library.createEquipment(ent.itemKey as never);
        } catch {
          // fallback below
        }
      } else if (BASE_22_ID_SET.has(ent.itemKey)) {
        try {
          return this.library.createIngredient(
            ent.itemKey as never,
            ent.visualState5 as IngredientLook
          );
        } catch {
          // fallback below
        }
      }
    }

    const geo =
      ent.kind === 'container'
        ? new THREE.CylinderGeometry(0.2, 0.16, 0.14, 16)
        : new THREE.BoxGeometry(0.24, 0.18, 0.24);
    const mat = new THREE.MeshStandardMaterial({
      color: ent.colorHex,
      roughness: ent.roughness,
      metalness: ent.metalness
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.proceduralOwned = true;
    mesh.position.y = 0.09;
    return mesh;
  }

  public syncFromPlayState(
    snapshot: KitchenVisualSceneSnapshot,
    heldEntity: KitchenVisualEntityDescriptor | null,
    nearestStationId: string | null,
    carrySocket: THREE.Object3D | undefined,
    carrySocketOffsetY: number,
    crateColors: Readonly<Record<string, string>>,
    carrySocketOffsetZ = 0
  ): void {
    for (const [stId, mat] of this.crateBadgeMaterials.entries()) {
      const hex = crateColors[stId];
      if (hex) {
        mat.color.set(hex);
      }
    }

    if (nearestStationId && this.stationObjects.has(nearestStationId)) {
      const stObj = this.stationObjects.get(nearestStationId)!;
      this.selectionRing.position.set(stObj.position.x, 0.03, stObj.position.z);
      this.selectionRing.visible = true;
    } else {
      this.selectionRing.visible = false;
    }

    const activeIds = new Set<string>();
    const toRender = [...snapshot.entities];

    for (const ent of toRender) {
      activeIds.add(ent.entityId);
      const sig = `${ent.kind}:${ent.itemKey}:${ent.visualState5}:${ent.vesselCleanState ?? 'none'}`;
      let entry = this.entityMeshes.get(ent.entityId);
      if (!entry || entry.sig !== sig) {
        if (entry) {
          this.disposeObject(entry.obj);
          this.entitiesGroup.remove(entry.obj);
        }
        const obj = this.createVisualObjectForEntity(ent);
        obj.name = ent.entityId;
        this.entitiesGroup.add(obj);
        entry = { sig, obj };
        this.entityMeshes.set(ent.entityId, entry);
      }

      if (heldEntity && ent.entityId === heldEntity.entityId && carrySocket) {
        carrySocket.getWorldPosition(this.tmpVec);
        if (Math.abs(carrySocketOffsetZ) > 1e-6) {
          carrySocket.getWorldQuaternion(this.tmpQuat);
          this.tmpOffsetVec.set(0, 0, carrySocketOffsetZ).applyQuaternion(this.tmpQuat);
          this.tmpVec.add(this.tmpOffsetVec);
        }
        entry.obj.position.set(
          this.tmpVec.x,
          this.tmpVec.y + carrySocketOffsetY,
          this.tmpVec.z
        );
      } else {
        entry.obj.position.set(ent.worldPosition[0], ent.worldPosition[1], ent.worldPosition[2]);
      }
    }

    for (const [id, entry] of [...this.entityMeshes.entries()]) {
      if (!activeIds.has(id)) {
        this.disposeObject(entry.obj);
        this.entitiesGroup.remove(entry.obj);
        this.entityMeshes.delete(id);
      }
    }
  }

  private disposeObject(obj: THREE.Object3D): void {
    obj.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh && mesh.userData.proceduralOwned === true) {
        mesh.geometry?.dispose?.();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose?.();
        }
      }
    });
  }

  public dispose(): void {
    this.applianceFx.dispose();
    this.clearDynamicEntities();
    this.disposeObject(this.rootGroup);
    this.stationAnchors.clear();
    this.stationObjects.clear();
    this.crateBadgeMaterials.clear();
  }
}
