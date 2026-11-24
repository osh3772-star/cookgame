import * as THREE from 'three';
import type {
  CookingAppliance,
  DlcPropId,
  DlcStationId,
  IngredientLook as ContractIngredientLook
} from '../../../contracts/kitchen-contract';
import dlcApplianceManifestJson from '../../../build/submissions/kitchen-dlc/1/manifest.json';
import type { Vec3Tuple } from '../contracts-bridge';
import type { StaticBoxXZ } from '../movement/MovementController';
import type {
  IngredientLook,
  Kitchen34AssetLibrary
} from '../fx/Kitchen34AssetLibrary';
import { KitchenApplianceFx } from '../fx/KitchenApplianceFx';
import { KitchenBellowsFx } from '../fx/KitchenBellowsFx';
import { KitchenCampfireVisual, type CampfireVisualState } from '../fx/KitchenCampfireVisual';
import { KitchenSmoreVisual, type SmoreVariant } from '../fx/KitchenSmoreVisual';
import { KitchenWoodChopFx } from '../fx/KitchenWoodChopFx';
import { RotatingIslandVisual } from '../levels/RotatingIslandVisual';
import {
  ISLAND_CENTER_XZ,
  ISLAND_FIXED_STATIONS,
  ISLAND_SLOT_SPECS
} from '../levels/RotatingIslandCourse';
import { ShuttlePlatformVisual, type ShuttleGlbLoadStatus } from '../levels/ShuttlePlatformVisual';
import {
  SHUTTLE_BELT_ENDPOINT_SPECS,
  SHUTTLE_FIXED_STATIONS,
  SHUTTLE_LOCAL_EQUIPMENT_SPECS,
  SHUTTLE_PLATFORM_CONFIG_DEV
} from '../levels/ShuttleKitchenCourse';
import {
  Story15GondolaVisual,
  type Story15DeckZone,
  type Story15GlbLoadStatus
} from '../levels/Story15GondolaVisual';
import {
  STORY15_MAIN_FIXED_STATIONS,
  STORY15_PREP_BENCH_MOTION_DEV,
  STORY15_PREP_BENCH_SPECS,
  STORY15_SERVING_DECK_LOCAL_SPECS,
  STORY15_SERVING_DECK_MOTION_DEV,
  type Story15LocalStationSpec
} from '../levels/Story15KitchenCourse';
import { STORY11_INTERACTIVE_STATIONS } from '../levels/Story11KitchenCourse';
import { Story11KitchenVisual } from '../levels/Story11KitchenVisual';
import {
  STORY12_EXTINGUISHER_STAND_XZ_DEV,
  STORY12_INTERACTIVE_STATIONS
} from '../levels/Story12KitchenCourse';
import { Story12KitchenVisual } from '../levels/Story12KitchenVisual';
import {
  STORY13_EXTINGUISHER_STAND_XZ_DEV,
  STORY13_INTERACTIVE_STATIONS,
  STORY13_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/Story13KitchenCourse';
import { Story13KitchenVisual } from '../levels/Story13KitchenVisual';
import {
  STORY14_EXTINGUISHER_STAND_XZ_DEV,
  STORY14_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/Story14KitchenLayout';
import { STORY14_INTERACTIVE_STATIONS } from '../levels/Story14KitchenCourse';
import { Story14KitchenVisual } from '../levels/Story14KitchenVisual';
import type { Story21RaftPoseXZ } from '../levels/Story21RiverMotion';
import {
  STORY21_COOK_LOCAL_SPECS,
  STORY21_EXTINGUISHER_STAND_XZ_DEV,
  STORY21_PREP_LOCAL_SPECS,
  STORY21_PREP_X_MOTION_DEV,
  STORY21_PREP_Z_MOTION_DEV,
  STORY21_RAFTS_GLB_URL_DEV,
  STORY21_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/Story21KitchenCourse';
import { Story21RiverVisual } from '../levels/Story21RiverVisual';
import {
  STORY22_COOK_BURNER_LOCAL_XZ_DEV,
  STORY22_COOK_DECK_DEV,
  STORY22_COOK_LOCAL_SPECS,
  STORY22_EXTINGUISHER_STAND_XZ_DEV,
  STORY22_PREP_DECK_DEV,
  STORY22_PREP_LOCAL_SPECS,
  STORY22_PREP_Z_MOTION_DEV,
  STORY22_SERVE_BURNER_LOCAL_XZ_DEV,
  STORY22_SERVE_DECK_DEV,
  STORY22_SERVE_LOCAL_SPECS,
  STORY22_STATION_MODEL_TARGET_XZ_DEV,
  type Story22DeckPoses
} from '../levels/Story22KitchenCourse';
import { STORY22_SKY_GLB_URL } from '../levels/Story22SkyAsset';
import { Story22SkyVisual } from '../levels/Story22SkyVisual';
import {
  STORY23_EXTINGUISHER_STAND_XZ_DEV,
  STORY23_LEFT_BURNER_LOCAL_XZ_DEV,
  STORY23_LEFT_LOCAL_SPECS,
  STORY23_RIGHT_BURNER_LOCAL_XZ_DEV,
  STORY23_RIGHT_LOCAL_SPECS,
  STORY23_SHUTTLE_LOCAL_SPECS,
  STORY23_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/Story23KitchenCourse';
import { Story23ServiceShuttleMotion } from '../levels/Story23ServiceShuttleMotion';
import { Story23SkyVisual } from '../levels/Story23SkyVisual';
import {
  STORY24_EXTINGUISHER_STAND_XZ_DEV,
  STORY24_STATIONS,
  STORY24_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/Story24KitchenCourse';
import { Story24MineVisual } from '../levels/Story24MineVisual';
import {
  STORY25_CART_CELL_STATIONS_HOME,
  STORY25_DOUBLE_SPAN_MODELS_DEV,
  STORY25_STATIONS
} from '../levels/Story25KitchenCourse';
import {
  STORY25_EXTINGUISHER_STAND_ID,
  STORY25_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/Story25KitchenLayout';
import {
  Story25MineVisual,
  STORY25_CART_OCCLUDE_THRESHOLD_X_DEV
} from '../levels/Story25MineVisual';
import { STORY26_DOUBLE_SPAN_MODELS_DEV, STORY26_EXTINGUISHER_STAND_XZ_DEV, STORY26_STATIONS } from '../levels/Story26KitchenCourse';
import { STORY26_STATION_MODEL_TARGET_XZ_DEV } from '../levels/Story26KitchenLayout';
import { isStory26RotatingStation } from '../levels/Story26FloorGeometry';
import { Story26MineVisual } from '../levels/Story26MineVisual';
import { STORY31_EXTINGUISHER_STAND_XZ_DEV, STORY31_MOVING_STATION_IDS } from '../levels/Story31KitchenCourse';
import { STORY31_BOARD_SLIDE_DEV, STORY31_STATION_MODEL_TARGET_XZ_DEV } from '../levels/Story31KitchenLayout';
import { STORY31_ACTIVE_STATIONS } from '../levels/Story31FloorGeometry';
import { Story31CastleVisual } from '../levels/Story31CastleVisual';
import { getStory32BridgeSnapshot, type Story32BridgeSnapshot } from '../levels/Story32BridgeMotion';
import { Story32CastleVisual } from '../levels/Story32CastleVisual';
import { STORY32_EXTINGUISHER_STAND_XZ_DEV, STORY32_STATIONS } from '../levels/Story32KitchenCourse';
import { STORY32_STATION_MODEL_TARGET_XZ_DEV } from '../levels/Story32KitchenLayout';
import { Story32PortalVisual } from '../levels/Story32PortalVisual';
import { Story33CastleVisual } from '../levels/Story33CastleVisual';
import { getStory33OrbitSnapshot, type Story33OrbitSnapshot } from '../levels/Story33IngredientOrbit';
import {
  STORY33_EXTINGUISHER_STAND_WORLD_POSE_DEV,
  STORY33_STATIONS
} from '../levels/Story33KitchenCourse';
import { STORY33_STATION_MODEL_TARGET_XZ_DEV } from '../levels/Story33KitchenLayout';
import { Story34CastleVisual } from '../levels/Story34CastleVisual';
import {
  STORY34_DOUBLE_SPAN_MODELS_DEV,
  STORY34_EXTINGUISHER_STAND_XZ_DEV,
  STORY34_STATIONS
} from '../levels/Story34KitchenCourse';
import { STORY34_STATION_MODEL_TARGET_XZ_DEV, type Story34PortalId } from '../levels/Story34KitchenLayout';
import {
  STORY35_DOUBLE_SPAN_MODELS_DEV,
  STORY35_LOCAL_STATIONS_BY_RAFT,
  STORY35_RAFT_INITIAL_OFFSETS_DEV,
  STORY35_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/Story35KitchenCourse';
import type { Story35RaftMotionSnapshot } from '../levels/Story35RaftMotion';
import { Story35RiverStageVisual } from '../levels/Story35RiverStageVisual';
import {
  STORY36_DOUBLE_SPAN_MODELS_DEV,
  STORY36_INITIAL_WORLD_OFFSETS_DEV,
  STORY36_LOCAL_STATIONS_BY_GROUP,
  STORY36_RED_PROP_MARKER_LOCAL_DEV,
  STORY36_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/Story36KitchenCourse';
import type { Story36RaftMotionSnapshot } from '../levels/Story36RaftMotion';
import { Story36RiverMineVisual } from '../levels/Story36RiverMineVisual';
import {
  STORY41_DOUBLE_SPAN_MODELS_DEV,
  STORY41_EXTINGUISHER_STAND_DEV,
  STORY41_GRID_STEP_DEV,
  STORY41_SUPPLY_INGREDIENTS,
  STORY41_STATIONS_DEV
} from '../levels/Story41KitchenCourse';
import type { KitchenTrafficVehiclePose } from '../levels/KitchenTrafficMotion';
import { sampleStory41TrafficLights } from '../levels/Story41TrafficLights';
import { Story41StreetVisual } from '../levels/Story41StreetVisual';
import {
  STORY42_DOUBLE_SPAN_MODELS_DEV,
  STORY42_LOCAL_STATIONS_BY_RAFT,
  STORY42_RAFT_IDS,
  STORY42_RAFT_INITIAL_OFFSETS_DEV,
  STORY42_STATION_MODEL_TARGET_XZ_DEV,
  type Story42RaftId,
  type Story42RaftOffset
} from '../levels/Story42KitchenCourse';
import { Story42SwampRaftVisual } from '../levels/Story42SwampRaftVisual';
import {
  STORY43_DOUBLE_SPAN_MODELS_DEV,
  STORY43_EXTINGUISHER_STAND_XZ_DEV,
  STORY43_STATIONS,
  STORY43_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/Story43KitchenCourse';
import { STORY43_CONVEYOR_SEGMENTS_DEV } from '../levels/Story43KitchenLayout';
import {
  createStory43BeltTileField,
  loadStory43BeltTileAsset,
  story43BeltTilePlacements,
  type Story43BeltTileAsset,
  type Story43BeltTileField
} from '../levels/Story43BeltTileAssetLoader';
import { Story43FloorVisual } from '../levels/Story43FloorVisual';
import { Story44FloorVisual } from '../levels/Story44FloorVisual';
import {
  loadStory44RopeBridgeAsset,
  type Story44RopeBridgeAsset
} from '../levels/Story44RopeBridgeAssetLoader';
import {
  STORY44_DOUBLE_SPAN_MODELS_DEV,
  STORY44_FIXED_STATIONS_DEV,
  STORY44_MOVING_STATIONS_HOME_DEV,
  STORY44_SLIDING_BANKS_DEV,
  STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV,
  STORY44_STATIONS_DEV,
  STORY44_STATION_MODEL_TARGET_XZ_DEV,
  type Story44SlidingBankId
} from '../levels/Story44KitchenCourse';
import { STORY44_AREA_OFFSETS_DEV } from '../levels/Story44KitchenLayout';
import {
  STORY45_GRID_STEP_DEV,
  STORY45_STATIONS_DEV
} from '../levels/Story45KitchenCourse';
import {
  Story45KitchenVisual,
  type Story45EnvLoadStatus
} from '../levels/Story45KitchenVisual';
import {
  STORY46_GRID_STEP_DEV,
  STORY46_STATIONS_DEV
} from '../levels/Story46KitchenCourse';
import { Story46MineKitchenVisual } from '../levels/Story46MineKitchenVisual';
import { CourseDinerDecorator, type DinerCourseKey } from '../levels/CourseDinerDecorator';
import {
  HANGRY_HORDE12_GRID_STEP_DEV,
  HANGRY_HORDE12_STATIONS_DEV
} from '../levels/HangryHorde12KitchenCourse';
import { HangryHorde12KitchenVisual } from '../levels/HangryHorde12KitchenVisual';
import { SURF_KEVIN1_GRID_STEP_DEV, SURF_KEVIN1_STATIONS_DEV } from '../levels/SurfKevin1KitchenCourse';
import { SurfKevin1KitchenVisual } from '../levels/SurfKevin1KitchenVisual';
import { STORY53_GRID_STEP_DEV, STORY53_STATIONS_DEV } from '../levels/Story53KitchenCourse';
import { Story53KitchenVisual } from '../levels/Story53KitchenVisual';
import { STORY54_GRID_STEP_DEV, STORY54_STATIONS_DEV } from '../levels/Story54KitchenCourse';
import { Story54KitchenVisual } from '../levels/Story54KitchenVisual';
import { STORY55_GRID_STEP_DEV, STORY55_STATIONS_DEV } from '../levels/Story55KitchenCourse';
import { Story55KitchenVisual } from '../levels/Story55KitchenVisual';
import { STORY56_GRID_STEP_DEV, STORY56_STATIONS_DEV } from '../levels/Story56KitchenCourse';
import { Story56KitchenVisual } from '../levels/Story56KitchenVisual';
import { STORY61_GRID_STEP_DEV, STORY61_STATIONS_DEV } from '../levels/Story61KitchenCourse';
import { Story61KitchenVisual } from '../levels/Story61KitchenVisual';
import { STORY62_GRID_STEP_DEV, STORY62_STATIONS_DEV } from '../levels/Story62KitchenCourse';
import { Story62KitchenVisual } from '../levels/Story62KitchenVisual';
import { STORY63_GRID_STEP_DEV, STORY63_STATIONS_DEV } from '../levels/Story63KitchenCourse';
import { Story63KitchenVisual } from '../levels/Story63KitchenVisual';
import { STORY64_GRID_STEP_DEV, STORY64_STATIONS_DEV } from '../levels/Story64KitchenCourse';
import { Story64KitchenVisual } from '../levels/Story64KitchenVisual';
import { STORY65_GRID_STEP_DEV, STORY65_STATIONS_DEV } from '../levels/Story65KitchenCourse';
import { Story65KitchenVisual } from '../levels/Story65KitchenVisual';
import { STORY66_GRID_STEP_DEV, STORY66_STATIONS_DEV } from '../levels/Story66KitchenCourse';
import { Story66KitchenVisual } from '../levels/Story66KitchenVisual';
import { KEVIN1_GRID_STEP_DEV, KEVIN1_STATIONS_DEV } from '../levels/Kevin1KitchenCourse';
import { Kevin1KitchenVisual } from '../levels/Kevin1KitchenVisual';
import { KEVIN2_GRID_STEP_DEV, KEVIN2_STATIONS_DEV } from '../levels/Kevin2KitchenCourse';
import { Kevin2KitchenVisual } from '../levels/Kevin2KitchenVisual';
import { KEVIN3_GRID_STEP_DEV, KEVIN3_STATIONS_DEV } from '../levels/Kevin3KitchenCourse';
import { Kevin3KitchenVisual } from '../levels/Kevin3KitchenVisual';
import { KEVIN4_GRID_STEP_DEV, KEVIN4_STATIONS_DEV } from '../levels/Kevin4KitchenCourse';
import { Kevin4KitchenVisual } from '../levels/Kevin4KitchenVisual';
import { KEVIN5_GRID_STEP_DEV, KEVIN5_STATIONS_DEV } from '../levels/Kevin5KitchenCourse';
import { Kevin5KitchenVisual } from '../levels/Kevin5KitchenVisual';
import { KEVIN6_GRID_STEP_DEV, KEVIN6_STATIONS_DEV } from '../levels/Kevin6KitchenCourse';
import { Kevin6KitchenVisual } from '../levels/Kevin6KitchenVisual';
import { KEVIN7_GRID_STEP_DEV, KEVIN7_STATIONS_DEV } from '../levels/Kevin7KitchenCourse';
import { Kevin7KitchenVisual } from '../levels/Kevin7KitchenVisual';
import { KEVIN8_GRID_STEP_DEV, KEVIN8_STATIONS_DEV } from '../levels/Kevin8KitchenCourse';
import { Kevin8KitchenVisual } from '../levels/Kevin8KitchenVisual';
import { TUTORIAL_GRID_STEP_DEV, TUTORIAL_STATIONS_DEV } from '../levels/TutorialKitchenCourse';
import { TutorialKitchenVisual } from '../levels/TutorialKitchenVisual';

export type TableCourseVisualKey =
  | 'tutorial'
  | 'story53'
  | 'story54'
  | 'story55'
  | 'story56'
  | 'story61'
  | 'story62'
  | 'story63'
  | 'story64'
  | 'story65'
  | 'story66'
  | 'kevin1'
  | 'kevin2'
  | 'kevin3'
  | 'kevin4'
  | 'kevin5'
  | 'kevin6'
  | 'kevin7'
  | 'kevin8';

interface TableCourseVisualHandle {
  readonly root: THREE.Group;
  update(simulationSeconds: number): void;
  dispose(): void;
}

interface TableCourseSlot {
  readonly group: THREE.Group;
  readonly stations: readonly Kitchen34StationPlacement[];
  readonly gridStep: number;
  readonly createVisual: () => TableCourseVisualHandle;
  active: boolean;
  visual: TableCourseVisualHandle | null;
  elapsedSeconds: number;
}
import {
  STORY51_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  STORY51_EXTINGUISHER_STAND_ID,
  STORY51_FIXED_STATIONS_DEV,
  STORY51_RAFT_STATIONS_LOCAL_DEV,
  STORY51_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/Story51KitchenCourse';
import { Story51RaftSceneAdapter } from '../levels/Story51RaftSceneAdapter';
import type { Story51RaftSnapshot } from '../levels/Story51RaftRuntime';
import type { Story52FireSnapshot } from '../levels/Story52FireRuntime';
import { Story52FireSceneAdapter } from '../levels/Story52FireSceneAdapter';
import {
  STORY52_DOUBLE_SPAN_MODELS_DEV,
  STORY52_EXTINGUISHER_STAND_ID,
  STORY52_STATIONS_DEV,
  STORY52_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/Story52KitchenCourse';
import {
  HANGRY_HORDE11_PREP_STATION_ID,
  HANGRY_HORDE11_STATIONS,
  HANGRY_HORDE11_STATION_IDS,
  HANGRY_HORDE11_STATION_MODEL_TARGET_XZ_DEV
} from '../levels/HangryHorde11KitchenCourse';
import { HangryHorde11KitchenVisual } from '../levels/HangryHorde11KitchenVisual';
import {
  SURF34_ALL_STATIONS_HOME,
  SURF34_GRID_STEP_DEV,
  surf34StationsForPhase,
  getSurf34WaveSnapshot,
  type Surf34WaveSnapshot
} from '../levels/SurfStory34WaveKitchen';
import { SurfStory34WaveVisual } from '../levels/SurfStory34WaveVisual';
import {
  isStory25LeftCartStation,
  story25RowCenterX,
  story25RowShiftX
} from '../levels/Story25RailCart';
import type { WoodCarryItem } from './KitchenWoodSupply';
import type { KitchenDlcAssetLibrary } from '../fx/KitchenDlcAssetLibrary';
import {
  Kitchen34EquipmentAssetLoader,
  type Kitchen34EquipmentLoaderStatus
} from './Kitchen34EquipmentAssetLoader';
import type { KitchenExtinguisherSnapshot } from './KitchenExtinguisherState';
import type {
  DlcIngredientId,
  KitchenDlcIngredientLibrary
} from '../fx/KitchenDlcIngredientLibrary';
import type {
  DlcVesselId,
  KitchenDlcVesselAvailability,
  KitchenDlcVesselLibrary
} from '../fx/KitchenDlcVesselLibrary';
import { BASE34_REQUIRED_CONTAINER_ROOT_IDS } from './KitchenFullCatalogSandbox';
import {
  INGREDIENT_5STATE_PALETTE,
  type KitchenVisualEntityDescriptor,
  type KitchenVisualSceneSnapshot
} from './KitchenVisualBridge';
import type { ContainerKind, StationKind } from './kitchen-simulation';
import {
  BASE_22_INGREDIENTS,
  DLC_31_INGREDIENTS,
  SAUCE_MODIFIERS,
  SODA_MODIFIERS,
  type DispenserModifierId
} from './kitchen-catalog-data';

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
const HANGRY_HORDE11_POT_STATION_ID_SET = new Set<string>([
  HANGRY_HORDE11_STATION_IDS.soupHob1,
  HANGRY_HORDE11_STATION_IDS.soupHob2
]);
export const DLC_REQUIRED_ASSET_ROOT_IDS: readonly string[] = [
  'anchor_station_trash_bin',
  'anchor_station_blender',
  'anchor_station_grill',
  'anchor_station_sauce_dispenser',
  'anchor_station_drink_dispenser',
  ...DLC_REQUIRED_PROP_IDS
];

type BaseEquipmentKey =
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

type EquipmentKey = BaseEquipmentKey | 'dlc_appliance';

function isBaseEquipmentKey(key: EquipmentKey): key is BaseEquipmentKey {
  return key !== 'dlc_appliance';
}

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
  /** DLC appliance asset id in `kitchen-dlc-v1` (W-Stage 5 interactive stations only). */
  readonly dlcAssetId?: DlcStationId;
  /**
   * Corner/wall-pocket stand point for DLC stations. They are selected only from inside this
   * radius while facing the station, so base-station targeting keeps its original scoring.
   */
  readonly approachXZ?: readonly [number, number];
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
  /** Present only once a DLC ingredient library is attached (keeps the W-Stage 3/4 summary shape). */
  readonly dlcIngredientLibraryAttached?: boolean;
  readonly dlcIngredientIdsExpected?: number;
  readonly dlcIngredientRootsExpected?: number;
  readonly dlcIngredientRootsLoaded?: number;
  readonly dlcIngredientRootsFallback?: number;
  /** Present only once a DLC vessel library is attached. */
  readonly dlcVesselLibraryAttached?: boolean;
  readonly dlcVesselsExpected?: number;
  readonly dlcVesselsMatched?: number;
}

/** Counts measured by probing the attached DLC ingredient library against its manifest. */
export interface DlcIngredientMountSummary {
  readonly attached: boolean;
  readonly idsExpected: number;
  readonly rootsExpected: number;
  readonly rootsLoaded: number;
  readonly rootsFallback: number;
  readonly idsFullyLoaded: number;
  readonly fallbackRootNames: readonly string[];
  /** DLC ingredient entities currently drawn procedurally because their GLB root was unavailable. */
  readonly liveProceduralDlcEntities: number;
}

/** Live observation of the DLC vessel GLB pack (`cup`, `grill_rack`). No pass/fail judgement. */
export interface DlcVesselMountSummary {
  readonly attached: boolean;
  readonly availability: KitchenDlcVesselAvailability | null;
  /** Vessel entities currently drawn from the GLB, per id. */
  readonly liveGlb: Readonly<Record<DlcVesselId, number>>;
  /** Vessel entities currently drawn procedurally (library missing or root missing), per id. */
  readonly liveFallback: Readonly<Record<DlcVesselId, number>>;
  /** createVessel() failures since the library was attached (root missing / disposed). */
  readonly createFailures: number;
  readonly lastCreateError: string | null;
  /** Vessels whose `<id>_contents` node was missing, so a manifest-offset frame was used. */
  readonly contentsAnchorFallbacks: number;
}

/**
 * Display tokens for what a vessel holds, from the controller. Ingredient/modifier ids, or
 * `blend:<firstIngredientId>` for a blended drink (drawn as liquid).
 */
export type VesselContentsTokens = ReadonlyMap<string, readonly string[]>;

function isDlcVesselId(key: string): key is DlcVesselId {
  return key === 'cup' || key === 'grill_rack';
}
/** Drink colours mirror the PourDrinkStream outlet colours; sauces mirror CondimentSquirt. */
const MODIFIER_CONTENT_COLORS: Readonly<Record<string, string>> = {
  soda_red: '#c9433d',
  soda_yellow: '#e7b543',
  soda_green: '#79a751',
  soda_orange: '#ed8743',
  soda_cherry: '#944162',
  ketchup: '#c9433d',
  mustard: '#e7b543'
};

interface VesselVisual {
  readonly id: DlcVesselId;
  readonly inst: THREE.Object3D;
  readonly contentsGroup: THREE.Group;
  mode: 'rest' | 'grip' | null;
  surface: THREE.Object3D | null;
  contentsSig: string;
  visualState: KitchenVisualEntityDescriptor['visualState5'];
}

interface EntityVisualEntry {
  sig: string;
  obj: THREE.Object3D;
  proceduralDlcIngredient: boolean;
  vessel: VesselVisual | null;
  /** Finished s'more shown on a plate (self-owned visual; disposed with the entry). */
  smore?: { visual: KitchenSmoreVisual; variant: SmoreVariant } | null;
  /** Entity kind / item key (container kind for containers). */
  kind?: 'ingredient' | 'container';
  itemKey?: string;
  /** Contents drawn inside a plain (non-GLB-vessel) container; rides on `obj` (plates included). */
  dish?: { group: THREE.Group; sig: string; itemCount: number } | null;
}

/** Outlet/anchor binding for the four W-Stage 5 DLC appliance stations. */
export interface DlcInteractiveAnchorSummary {
  readonly stationsPlaced: number;
  readonly glbAnchorsBound: number;
  readonly fallbackAnchors: number;
  readonly fallbackAnchorNames: readonly string[];
}

const BASE_22_ID_SET = new Set(BASE_22_INGREDIENTS.map((i) => i.id));
const DLC_31_ID_SET = new Set(DLC_31_INGREDIENTS.map((i) => i.id));
const INGREDIENT_LOOKS: readonly ContractIngredientLook[] = [
  'whole',
  'prepared',
  'cooking',
  'warning',
  'ruined'
];

interface Story41BeltItemPose {
  readonly id: string;
  readonly ingredientId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

interface Story41BeltItemVisual {
  readonly ingredientId: string;
  readonly object: THREE.Object3D;
}

export type Story42RaftPoseInput =
  | Readonly<Record<Story42RaftId, Story42RaftOffset>>
  | { readonly offsets: Readonly<Record<Story42RaftId, Story42RaftOffset>> };

const DLC_APPLIANCE_LOCAL_WORK_POINTS = (() => {
  const equipment = (dlcApplianceManifestJson as unknown as {
    readonly equipment: Readonly<Record<string, { readonly workPoint?: readonly number[] }>>;
  }).equipment;
  const out: Partial<Record<DlcStationId, Vec3Tuple>> = {};
  for (const id of ['blender', 'grill', 'sauce_dispenser', 'drink_dispenser'] as const) {
    const wp = equipment[id]?.workPoint;
    out[id] = wp && wp.length === 3 ? [wp[0], wp[1], wp[2]] : [0, 0.8, 0];
  }
  return out as Readonly<Record<'blender' | 'grill' | 'sauce_dispenser' | 'drink_dispenser', Vec3Tuple>>;
})();

function rootLocalToWorld(position: Vec3Tuple, rotationY: number, local: Vec3Tuple): Vec3Tuple {
  const s = Math.sin(rotationY);
  const c = Math.cos(rotationY);
  return [
    Number((position[0] + local[0] * c + local[2] * s).toFixed(4)),
    Number((position[1] + local[1]).toFixed(4)),
    Number((position[2] - local[0] * s + local[2] * c).toFixed(4))
  ];
}

function dlcPlacement(
  stationId: string,
  labelKo: string,
  id: 'blender' | 'grill' | 'sauce_dispenser' | 'drink_dispenser',
  position: Vec3Tuple,
  rotationY: number,
  approachXZ: readonly [number, number],
  initialContainer?: Kitchen34StationPlacement['initialContainer']
): Kitchen34StationPlacement {
  return {
    stationId,
    labelKo,
    simKind: id,
    equipmentKey: 'dlc_appliance',
    position,
    rotationY,
    workPoint: rootLocalToWorld(position, rotationY, DLC_APPLIANCE_LOCAL_WORK_POINTS[id]),
    dlcAssetId: id,
    approachXZ,
    ...(initialContainer ? { initialContainer } : {})
  };
}

/**
 * W-Stage 5: four interactive DLC appliances. Corners face the room diagonal; each has a reachable
 * stand point in the corridor pocket formed by the neighbouring base stations' colliders.
 */
export const KITCHEN34_DLC_INTERACTIVE_STATIONS: readonly Kitchen34StationPlacement[] = [
  dlcPlacement('k34_dlc_sauce', '소스 기계 (케첩·머스터드 · C 선택)', 'sauce_dispenser',
    [-3.4, 0, -3.0], Math.PI / 4, [-2.6, -2.2]),
  dlcPlacement('k34_dlc_grill', '바비큐 그릴 (꼬치 굽기)', 'grill',
    [3.4, 0, -3.0], -Math.PI / 4, [2.55, -2.2], { containerId: 'grill_rack_1', kind: 'grill_rack' }),
  dlcPlacement('k34_dlc_blender', '블렌더 (스무디·플로트)', 'blender',
    [-2.55, 0, 2.9], Math.PI, [-2.55, 2.1], { containerId: 'blender_pitcher_1', kind: 'blender_pitcher' }),
  dlcPlacement('k34_dlc_drink', '음료 기계 (탄산 5색 · C 선택)', 'drink_dispenser',
    [3.35, 0, 3.15], (-3 * Math.PI) / 4, [2.6, 2.1], { containerId: 'cup_1', kind: 'cup' }),
  // Bellows wall hook beside the grill. Same pocket as the grill: face east for the hook,
  // face the grill diagonal for the grill. Tool only; never holds food or containers.
  {
    stationId: 'k34_dlc_bellows_hook',
    labelKo: '풀무 걸이 (Space 집기·걸기)',
    simKind: 'tool_hook',
    equipmentKey: 'dlc_appliance',
    position: [3.75, 0, -2.55],
    rotationY: -Math.PI / 2,
    workPoint: [3.75, 1.0, -2.55],
    approachXZ: [2.55, -2.2]
  }
];
export const BELLOWS_HOOK_STATION_ID = 'k34_dlc_bellows_hook';
export const DLC_APPROACH_RADIUS = 0.45;
export const DLC_APPROACH_MIN_FACING_DOT = 0.6;
const UNIQUE_STATION_TYPES: readonly BaseEquipmentKey[] = [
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

/**
 * Centre height of the ingredient badge on a crate. The v1 crate shell (tagged
 * `userData.k34StationOverride` by `Kitchen34AssetLibrary`, no baked lettuce) has its floor top at
 * 0.85 and rim at 0.962, so the badge rests on that floor; `equipment.glb` crates keep 0.86.
 */
function crateBadgeCenterY(model: THREE.Object3D | null): number {
  let v1Crate = false;
  model?.traverse((node) => {
    if (node.userData.k34StationOverride === 'anchor_station_crate') v1Crate = true;
  });
  return v1Crate ? 0.91 : 0.86;
}

/** Ch. D-Stage 3: 18-station perimeter layout leaving center `[-2.3..2.3, -2.0..2.0]` clear for movement. */
/**
 * Station kind → `anchor_station_*` root of the registered `w12-salad-equipment-v0.1` GLBs
 * (`equipment.glb` / `appliances.glb`). Simulation kinds win where one equipment key covers several
 * appliances (trash bin rides `counter`, DLC appliances ride `dlc_appliance`). Kinds missing here
 * keep their procedural mesh.
 */
export const KITCHEN34_EQUIPMENT_ANCHOR_BY_EQUIPMENT_KEY: Readonly<Partial<Record<string, string>>> = {
  chopping_board: 'anchor_station_chopping_board',
  counter: 'anchor_station_counter',
  crate: 'anchor_station_crate',
  deep_fryer: 'anchor_station_deep_fryer',
  hob: 'anchor_station_hob',
  pan_hob: 'anchor_station_pan_hob',
  oven: 'anchor_station_oven',
  return: 'anchor_station_return',
  serving: 'anchor_station_serving',
  sink: 'anchor_station_sink',
  stand_mixer: 'anchor_station_stand_mixer',
  steamer: 'anchor_station_steamer'
};
export const KITCHEN34_EQUIPMENT_ANCHOR_BY_SIM_KIND: Readonly<Partial<Record<string, string>>> = {
  trash_bin: 'anchor_station_trash_bin',
  blender: 'anchor_station_blender',
  grill: 'anchor_station_grill',
  sauce_dispenser: 'anchor_station_sauce_dispenser',
  drink_dispenser: 'anchor_station_drink_dispenser'
};

export function kitchen34EquipmentAnchorFor(simKind: string, equipmentKey: string): string | null {
  return (
    KITCHEN34_EQUIPMENT_ANCHOR_BY_SIM_KIND[simKind] ??
    KITCHEN34_EQUIPMENT_ANCHOR_BY_EQUIPMENT_KEY[equipmentKey] ??
    null
  );
}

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

/** Base 21 stations followed by the 4 DLC appliance stations (sim + interaction order). */
export const KITCHEN34_ALL_INTERACTIVE_STATIONS: readonly Kitchen34StationPlacement[] = [
  ...KITCHEN34_INTERACTIVE_STATIONS,
  ...KITCHEN34_DLC_INTERACTIVE_STATIONS
];

export const KITCHEN34_DLC_COLLIDERS: readonly StaticBoxXZ[] = KITCHEN34_DLC_INTERACTIVE_STATIONS.filter(
  (s) => s.dlcAssetId !== undefined
).map(
  (s) => ({
    id: s.stationId,
    minX: s.position[0] - 0.45,
    maxX: s.position[0] + 0.45,
    minZ: s.position[2] - 0.45,
    maxZ: s.position[2] + 0.45
  })
);

/**
 * Campfire course only: three stations in the open middle of the room (the perimeter is full).
 * They are registered, drawn and collided only while `course_dlc_campfire_smores` is active.
 */
export const CAMPFIRE_STATION_ID = 'k34_campfire';
export const KITCHEN34_CAMPFIRE_STATIONS: readonly Kitchen34StationPlacement[] = [
  {
    stationId: CAMPFIRE_STATION_ID,
    labelKo: '모닥불 (Space 장작 투입 · 랙에 굽기)',
    simKind: 'campfire',
    equipmentKey: 'dlc_appliance',
    position: [0, 0, 1.25],
    workPoint: [0, 0.8, 1.25],
    initialContainer: { containerId: 'campfire_rack_1', kind: 'grill_rack' }
  },
  {
    stationId: 'k34_wood_supply',
    labelKo: '장작 공급대 (Space 집기·반납)',
    simKind: 'wood_supply',
    equipmentKey: 'dlc_appliance',
    position: [-1.6, 0, -0.6],
    workPoint: [-1.6, 0.8, -0.6]
  },
  {
    stationId: 'k34_wood_chop',
    labelKo: '장작 손질대 (C 손질)',
    simKind: 'wood_chop_block',
    equipmentKey: 'dlc_appliance',
    position: [1.6, 0, -0.6],
    workPoint: [1.6, 0.55, -0.6]
  }
];
export const KITCHEN34_CAMPFIRE_COLLIDERS: readonly StaticBoxXZ[] = KITCHEN34_CAMPFIRE_STATIONS.map((s) => ({
  id: s.stationId,
  minX: s.position[0] - 0.35,
  maxX: s.position[0] + 0.35,
  minZ: s.position[2] - 0.35,
  maxZ: s.position[2] + 0.35
}));

export const KITCHEN34_BOUNDS = {
  boundsMinXZ: [-3.9, -3.5] as readonly [number, number],
  boundsMaxXZ: [3.9, 3.5] as readonly [number, number],
  initialSpawnXZ: [0.0, 0.0] as readonly [number, number],
  obstacles: [...KITCHEN34_COLLIDERS, ...KITCHEN34_DLC_COLLIDERS] as readonly StaticBoxXZ[]
};

/**
 * W-Stage 3A: Builds and synchronizes the live 3D interactive Base-34 kitchen backed by
 * `Kitchen34AssetLibrary` (with automatic procedural fallbacks when loaded headless).
 */
/**
 * equipment.glb bakes four lettuce heads into the crate model (`anchor_station_crate_surface`,
 * primitives with these material names, y 0.852–1.081). They may only show on a lettuce crate.
 */
const CRATE_BAKED_LETTUCE_MATERIALS: ReadonlySet<string> = new Set(['lettuce_whole', 'lettuce_chopped_inner']);
/** Inner crate floor (equipment.glb `crate_wood`, top y 0.85) and return pad (`linen`, top 0.845). */
const CRATE_FLOOR_MATERIAL = 'crate_wood';
const RETURN_PAD_MATERIAL = 'linen';
/** Crate icon fit (parent-local units): footprint inside the wooden rim, compact height. */
const CRATE_ICON_MAX_FOOTPRINT = 0.42;
const CRATE_ICON_MAX_HEIGHT = 0.2;
const CRATE_ICON_FALLBACK_FLOOR_Y = 0.852;
/** Max visual lift for an item resting on a crate / return pad (sanity bound, units). */
const STATION_SUPPORT_MAX_LIFT = 0.12;

interface CrateDisplayState {
  /** Object the badge (and the icon) live in: the crate model's own frame. */
  readonly parent: THREE.Object3D;
  readonly badge: THREE.Mesh;
  /** Baked lettuce meshes of an equipment.glb crate (empty for procedural crates). */
  readonly lettuce: readonly THREE.Mesh[];
  icon: THREE.Object3D | null;
  /** Ingredient the icon was last built for (also set when building failed, to avoid retries). */
  iconKey: string | null;
}

let crateIngredientByHex: Map<string, string | null> | null = null;

/**
 * The scene only receives each crate's ingredient colour (controller: palette `whole.colorHex`).
 * Every palette colour that belongs to exactly one ingredient maps back to that ingredient;
 * shared/unknown colours stay unknown (no icon, no baked lettuce).
 */
function crateIngredientForHex(hex: string | undefined): string | null {
  if (!hex) return null;
  if (!crateIngredientByHex) {
    crateIngredientByHex = new Map();
    for (const [id, spec] of Object.entries(INGREDIENT_5STATE_PALETTE)) {
      const key = spec.whole.colorHex.toLowerCase();
      crateIngredientByHex.set(key, crateIngredientByHex.has(key) ? null : id);
    }
  }
  return crateIngredientByHex.get(hex.toLowerCase()) ?? null;
}

function meshHasMaterialNamed(mesh: THREE.Mesh, names: ReadonlySet<string> | string): boolean {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return materials.some((m) => (typeof names === 'string' ? m?.name === names : names.has(m?.name ?? '')));
}

/** Union bounds of `root`'s meshes using `materialName`, expressed in `frame`'s local space. */
function materialBoundsIn(root: THREE.Object3D, materialName: string, frame: THREE.Object3D): THREE.Box3 | null {
  root.updateWorldMatrix(true, true);
  frame.updateWorldMatrix(true, false);
  const toFrame = frame.matrixWorld.clone().invert();
  const out = new THREE.Box3();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !meshHasMaterialNamed(mesh, materialName)) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (!mesh.geometry.boundingBox) return;
    out.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld).applyMatrix4(toFrame));
  });
  return out.isEmpty() ? null : out;
}

/**
 * Inner layout of plain containers, in the container model's own frame (origin at its base).
 * Heights/radii measured from build/submissions/kitchen34/1/equipment.glb `<kind>_surface` nodes:
 * plate top 0.053 r0.245, platter 0.056 (0.413×0.272), combo tray 0.069, bowl 0.16 r0.2,
 * pot walls 0.248 (0.29×0.218), pan 0.16 body r0.23 (handle +X), mixing bowl 0.25 r0.252,
 * bamboo steamer 0.154 r0.257, fry basket 0.275 (handle +Z), mug 0.24 r0.115. Blender pitcher /
 * cup / grill rack (no GLB vessel loaded) use small DEV values.
 */
interface DishContentsProfile {
  /** Local Y the contents rest on. */
  readonly baseY: number;
  /** Ring radius available for several items. */
  readonly radius: number;
  /** Largest footprint of one item when alone. */
  readonly itemSize: number;
  /** Flat dishes get a small per-item rise so stacked parts (burger, pizza) never share a plane. */
  readonly flat: boolean;
}

const DISH_CONTENTS_PROFILES: Readonly<Record<string, DishContentsProfile>> = {
  plate: { baseY: 0.05, radius: 0.1, itemSize: 0.17, flat: true },
  platter: { baseY: 0.054, radius: 0.15, itemSize: 0.2, flat: true },
  tray: { baseY: 0.066, radius: 0.11, itemSize: 0.16, flat: true },
  bowl: { baseY: 0.06, radius: 0.08, itemSize: 0.14, flat: false },
  pot: { baseY: 0.12, radius: 0.1, itemSize: 0.16, flat: false },
  pan: { baseY: 0.03, radius: 0.1, itemSize: 0.16, flat: false },
  mixing_bowl: { baseY: 0.1, radius: 0.1, itemSize: 0.16, flat: false },
  bamboo_steamer: { baseY: 0.04, radius: 0.1, itemSize: 0.15, flat: false },
  fry_basket: { baseY: 0.08, radius: 0.07, itemSize: 0.12, flat: false },
  mug: { baseY: 0.12, radius: 0.04, itemSize: 0.08, flat: false },
  blender_pitcher: { baseY: 0.1, radius: 0.04, itemSize: 0.08, flat: false },
  cup: { baseY: 0.1, radius: 0.04, itemSize: 0.08, flat: false },
  grill_rack: { baseY: 0.03, radius: 0.1, itemSize: 0.12, flat: true }
};
const DEFAULT_DISH_CONTENTS_PROFILE: DishContentsProfile = { baseY: 0.06, radius: 0.08, itemSize: 0.14, flat: false };
/** Items per ring before a second, raised ring starts. */
const DISH_RING_CAPACITY = 6;

type DishContentLook = 'whole' | 'prepared' | 'cooking' | 'ruined';

interface ParsedContentToken {
  readonly ingredientId: string;
  readonly visualState: DishContentLook;
  readonly isBlend: boolean;
}

const CONTENT_STATE_LOOKS: Readonly<Record<string, DishContentLook>> = {
  chopped: 'prepared',
  cooked: 'cooking',
  burnt: 'ruined'
};

/** `blend:<id>` | `<id>:chopped|cooked|burnt` | `<id>` (whole). */
function parseContentToken(token: string): ParsedContentToken {
  if (token.startsWith('blend:')) {
    return { ingredientId: token.slice('blend:'.length), visualState: 'prepared', isBlend: true };
  }
  const sep = token.lastIndexOf(':');
  if (sep > 0) {
    const look = CONTENT_STATE_LOOKS[token.slice(sep + 1)];
    if (look) return { ingredientId: token.slice(0, sep), visualState: look, isBlend: false };
  }
  return { ingredientId: token, visualState: 'whole', isBlend: false };
}

/** GLB vessels keep their established token handling: a state suffix is ignored there. */
function stripContentStateSuffix(token: string): string {
  if (token.startsWith('blend:')) return token;
  const sep = token.lastIndexOf(':');
  return sep > 0 && CONTENT_STATE_LOOKS[token.slice(sep + 1)] ? token.slice(0, sep) : token;
}

/** Generic floor drop (units) while a course draws its own surface at Y=0 (visual only, DEV). */
const GENERIC_FLOOR_SINK_UNDER_COURSE_SURFACE = -0.02;

/** KitchenVisualBridge places items it cannot locate at this point (CONTAINER_CONTENT, unknown WORLD). */
const BRIDGE_UNPLACED_FALLBACK: readonly [number, number, number] = [0, 1.05, 0];

function isBridgeUnplacedFallback(pos: readonly [number, number, number]): boolean {
  return (
    Math.abs(pos[0] - BRIDGE_UNPLACED_FALLBACK[0]) < 1e-6 &&
    Math.abs(pos[1] - BRIDGE_UNPLACED_FALLBACK[1]) < 1e-6 &&
    Math.abs(pos[2] - BRIDGE_UNPLACED_FALLBACK[2]) < 1e-6
  );
}

/** Liquid (blend:) and modifier (sauce / ice …) tokens render as thin layers, not solid pieces. */
function isLiquidContentToken(token: string): boolean {
  return token.startsWith('blend:') || MODIFIER_CONTENT_COLORS[token] !== undefined;
}

/** Each liquid layer is 0.05 tall at scale 1; drawn at 60% and stacked by its own height. */
const VESSEL_LIQUID_LAYER_SCALE = 0.6;
const VESSEL_LIQUID_LAYER_STEP = 0.05 * VESSEL_LIQUID_LAYER_SCALE;

/**
 * Distinct local offsets for solid pieces inside a vessel (DEV layout). Grill rack: up to three
 * per row across the rack, extra rows behind/in front. Cup: one piece centred, more pieces on a
 * small ring with a slight rise so none share the same point.
 */
function vesselSolidOffset(vesselId: DlcVesselId, index: number, count: number): [number, number, number] {
  if (count <= 1) return [0, 0, 0];
  if (vesselId === 'grill_rack') {
    const perRow = Math.min(3, count);
    const rows = Math.ceil(count / perRow);
    const row = Math.floor(index / perRow);
    const col = index % perRow;
    const inRow = row === rows - 1 ? count - row * perRow : perRow;
    return [(col - (inRow - 1) / 2) * 0.1, 0, (row - (rows - 1) / 2) * 0.08];
  }
  const angle = (index / count) * Math.PI * 2;
  return [Math.cos(angle) * 0.032, index * 0.012, Math.sin(angle) * 0.032];
}

export type DishPlatingStyle = 'burger' | 'pasta' | 'burrito' | 'ring';

/** Classifies solid plate/bowl contents into authentic vertical or plated layouts. */
export function classifyDishPlatingStyle(ingredientIds: readonly string[]): DishPlatingStyle {
  if (ingredientIds.some((id) => id === 'bun' || id === 'burger_bun')) return 'burger';
  if (ingredientIds.includes('pasta')) return 'pasta';
  if (ingredientIds.includes('tortilla')) return 'burrito';
  return 'ring';
}

export class Kitchen34InteractiveScene {
  public readonly rootGroup = new THREE.Group();
  public readonly applianceFx = new KitchenApplianceFx();
  private readonly floorGroup = new THREE.Group();
  private readonly stationsGroup = new THREE.Group();
  private readonly dlcDisplayGroup = new THREE.Group();
  private readonly entitiesGroup = new THREE.Group();
  private readonly stationAnchors = new Map<string, THREE.Object3D>();
  private readonly stationObjects = new Map<string, THREE.Object3D>();
  private readonly selectionRing: THREE.Mesh;
  private readonly crateBadgeMaterials = new Map<string, THREE.MeshStandardMaterial>();
  private library: Kitchen34AssetLibrary | null = null;
  private dlcLibrary: KitchenDlcAssetLibrary | null = null;
  /** Registered station GLBs (w12-salad-equipment-v0.1) for the base kitchen's procedural stations. */
  private readonly equipmentLoader = new Kitchen34EquipmentAssetLoader();
  private equipmentGlbDisposed = false;
  private equipmentGlbStationCount = 0;
  private equipmentGlbMeshCount = 0;
  private dlcIngredientLibrary: KitchenDlcIngredientLibrary | null = null;
  private dlcIngredientProbe: Omit<DlcIngredientMountSummary, 'liveProceduralDlcEntities'> | null = null;
  private mountedStationTypes = 0;
  private matchedVesselTypes = 0;
  private matchedDlcStationTypes = 0;
  private matchedDlcPropTypes = 0;
  private readonly dispenserOutlets = new Map<string, Map<DispenserModifierId, THREE.Object3D>>();
  private dockedPitcher: THREE.Object3D | null = null;
  /** Bellows GLB instance; parented to the hook anchor or the chef's hand socket. */
  private bellowsObj: THREE.Object3D | null = null;
  private bellowsHookAnchor: THREE.Object3D | null = null;
  /** Campfire course layout (stations + Gemini visual) and the carried wood visual. */
  private readonly campfireCourseGroup = new THREE.Group();
  private campfireCourseActive = false;
  private campfireVisual: KitchenCampfireVisual | null = null;
  private woodChopFx: KitchenWoodChopFx | null = null;
  /** Rotating island course: Gemini island visual + fixed dock stations (course-only). */
  private readonly islandCourseGroup = new THREE.Group();
  private islandCourseActive = false;
  private islandVisual: RotatingIslandVisual | null = null;
  /** Shuttle kitchen course: fixed north/south docks, pool water, movable 4.4x2.4 shuttle deck. */
  private readonly shuttleCourseGroup = new THREE.Group();
  private shuttleCourseActive = false;
  private shuttleVisual: ShuttlePlatformVisual | null = null;
  private readonly shuttleMovingFallbackModels: THREE.Object3D[] = [];
  /** Story 1-5 course: fixed left main cooking gondola, moving prep bench, moving serving gondola. */
  private readonly story15CourseGroup = new THREE.Group();
  private story15CourseActive = false;
  private story15Visual: Story15GondolaVisual | null = null;
  /** Story 1-1 course: static sashimi kitchen (2 islands x 2 plates, 4 boards, no sink). */
  private readonly story11CourseGroup = new THREE.Group();
  private story11CourseActive = false;
  private story11Visual: Story11KitchenVisual | null = null;
  /** Story 1-2 course: static waterside sushi kitchen (3 crates rice/fish/nori, 3 boards, 3 hobs). */
  private readonly story12CourseGroup = new THREE.Group();
  private story12CourseActive = false;
  private story12Visual: Story12KitchenVisual | null = null;
  /** Story 1-3 course: two-zone night sushi kitchen (left plating/serving, right hobs/sink/return). */
  private readonly story13CourseGroup = new THREE.Group();
  private story13CourseActive = false;
  private story13Visual: Story13KitchenVisual | null = null;
  /** Story 1-4 course: fixed dual counter rings, north/south floor conveyors, wash loop + extinguisher. */
  private readonly story14CourseGroup = new THREE.Group();
  private story14CourseActive = false;
  private story14Visual: Story14KitchenVisual | null = null;
  /** Story 2-1 course: moving X/Z prep raft + fixed cook raft over river background + extinguisher. */
  private readonly story21CourseGroup = new THREE.Group();
  private story21CourseActive = false;
  private story21Visual: Story21RiverVisual | null = null;
  /** Story 2-2 course: three sky gondolas (serve, Z-moving prep, cook) + extinguisher. */
  private readonly story22CourseGroup = new THREE.Group();
  private story22CourseActive = false;
  private story22Visual: Story22SkyVisual | null = null;
  /** Story 2-3 course: fixed separated left/right sky kitchens + X-moving service shuttle + extinguisher. */
  private readonly story23CourseGroup = new THREE.Group();
  private story23CourseActive = false;
  private story23Visual: Story23SkyVisual | null = null;
  private readonly story24CourseGroup = new THREE.Group();
  private story24CourseActive = false;
  private story24Visual: Story24MineVisual | null = null;
  private readonly story25CourseGroup = new THREE.Group();
  private story25CourseActive = false;
  private story25Visual: Story25MineVisual | null = null;
  /** Cart row cell stations (home world coords as children), shifted along X by the row offset. */
  private readonly story31CourseGroup = new THREE.Group();
  private story31CourseActive = false;
  /** Holders of the sliding three-board counter (translated by the bank offset along X). */
  private readonly story31BankGroup = new THREE.Group();
  /** Castle floors/stairs/board body/backdrop (Copilot); station models are mounted by this scene. */
  private story31Visual: Story31CastleVisual | null = null;
  private readonly story32CourseGroup = new THREE.Group();
  private story32CourseActive = false;
  private story32Visual: Story32CastleVisual | null = null;
  private readonly story33CourseGroup = new THREE.Group();
  private story33CourseActive = false;
  private story33Visual: Story33CastleVisual | null = null;
  private readonly story34CourseGroup = new THREE.Group();
  private story34CourseActive = false;
  private story34Visual: Story34CastleVisual | null = null;
  private readonly story35CourseGroup = new THREE.Group();
  private story35CourseActive = false;
  private story35Visual: Story35RiverStageVisual | null = null;
  private story35LastSnapshot: Story35RaftMotionSnapshot | null = null;
  private readonly story36CourseGroup = new THREE.Group();
  private story36CourseActive = false;
  private story36Visual: Story36RiverMineVisual | null = null;
  private story36LastSnapshot: Story36RaftMotionSnapshot | null = null;
  private story36AtmosphereSeconds = 0;
  private readonly surf34CourseGroup = new THREE.Group();
  private surf34CourseActive = false;
  private surf34Visual: SurfStory34WaveVisual | null = null;
  private readonly surf34StationHolders = new Map<string, THREE.Object3D>();
  private readonly surf34StationAnchors = new Map<string, THREE.Object3D>();
  private surf34ElapsedSeconds = 0;
  private readonly horde11CourseGroup = new THREE.Group();
  private horde11CourseActive = false;
  private horde11UsingExternalStations = false;
  private horde11Visual: HangryHorde11KitchenVisual | null = null;
  private readonly horde11StationSelectionAnchors = new Map<string, THREE.Group>();
  private readonly story41CourseGroup = new THREE.Group();
  private story41CourseActive = false;
  private story41Visual: Story41StreetVisual | null = null;
  private readonly story41StationHolders = new Map<string, THREE.Object3D>();
  private readonly story41BeltItemsGroup = new THREE.Group();
  private readonly story41BeltItems = new Map<string, Story41BeltItemVisual>();
  private story41LastVehicles: readonly KitchenTrafficVehiclePose[] = [];
  private story41LastItems: readonly Story41BeltItemPose[] = [];
  private story41ElapsedSeconds = 0;
  private story41ExtinguisherRestAnchor: THREE.Group | null = null;
  private story41ExtinguisherFloorAnchor: THREE.Group | null = null;
  private readonly story42CourseGroup = new THREE.Group();
  private story42CourseActive = false;
  private story42Visual: Story42SwampRaftVisual | null = null;
  private story42LastOffsets: Readonly<Record<Story42RaftId, Story42RaftOffset>> | null = null;
  private story42AtmosphereSeconds = 0;
  private readonly story43CourseGroup = new THREE.Group();
  private story43CourseActive = false;
  private story43FloorVisual: Story43FloorVisual | null = null;
  private story43BeltTravel: Readonly<Record<string, number>> = {};
  private readonly story44CourseGroup = new THREE.Group();
  private readonly story44LeftBankGroup = new THREE.Group();
  private readonly story44RightBankGroup = new THREE.Group();
  private story44CourseActive = false;
  private story44FloorVisual: Story44FloorVisual | null = null;
  private readonly story44BridgeGroup = new THREE.Group();
  private story44BridgeAsset: Story44RopeBridgeAsset | null = null;
  private story44BridgeLoadGen = 0;
  private story44BankOffsetsZ: Readonly<Record<Story44SlidingBankId, number>> =
    STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV;
  // World 4 GLB skins (visual only). Assets are cached across course activations and released
  // in dispose(); a mount sequence drops loads that finish after the layout was torn down.
  private story43BeltTileAsset: Story43BeltTileAsset | null = null;
  private story43BeltTileLoad: Promise<Story43BeltTileAsset | null> | null = null;
  private story43BeltTileField: Story43BeltTileField | null = null;
  private story43BeltTileMountSeq = 0;
  private world4GlbAssetsDisposed = false;
  private readonly story45CourseGroup = new THREE.Group();
  private story45CourseActive = false;
  private story45Visual: Story45KitchenVisual | null = null;
  private story45ElapsedSeconds = 0;
  private readonly story46CourseGroup = new THREE.Group();
  private story46CourseActive = false;
  private story46Visual: Story46MineKitchenVisual | null = null;
  private story46ElapsedSeconds = 0;
  /** Hangry Horde 1-2 roast kitchen: course floors/glow + stations mounted on the course group. */
  private readonly horde12CourseGroup = new THREE.Group();
  private horde12CourseActive = false;
  private horde12Visual: HangryHorde12KitchenVisual | null = null;
  private horde12ElapsedSeconds = 0;
  /** Surf 'n' Turf Kevin 1 pool kitchen: decks/platform/bridges/pool + stations on the course group. */
  private readonly surfKevin1CourseGroup = new THREE.Group();
  private surfKevin1CourseActive = false;
  private surfKevin1Visual: SurfKevin1KitchenVisual | null = null;
  private surfKevin1ElapsedSeconds = 0;
  /** Data-driven table courses (Tutorial, World 5-3..5-6, World 6-1..6-6, Kevin 5). */
  private readonly tableCoursesRootGroup = new THREE.Group();
  private readonly tableCourses: Readonly<Record<TableCourseVisualKey, TableCourseSlot>>;
  private readonly dinerDecorator = new CourseDinerDecorator();
  private dinerAnimClockSec = 0;
  /** Story 5-1: fixed banks (stations on the course group) + one steered canal raft (adapter). */
  private readonly story51CourseGroup = new THREE.Group();
  private story51CourseActive = false;
  private story51Raft: Story51RaftSceneAdapter | null = null;
  private story51LastSnapshot: Story51RaftSnapshot | null = null;
  /** Story 5-2: balloon basket kitchen (shared station models only; fire visuals belong to the fire worker). */
  private readonly story52CourseGroup = new THREE.Group();
  private story52CourseActive = false;
  /** Latest 5-2 fire hazard state (floor-fire visual adapter hook; station fires use the appliance loop). */
  private story52FireSnapshot: Story52FireSnapshot | null = null;
  /** Floor fire / burner presenter (Gemini). Station fires stay on the shared appliance loop. */
  private story52FireAdapter: Story52FireSceneAdapter | null = null;
  /** 'ready' only while the adapter is mounted and has not thrown; the controller gates floor-fire blocking on it. */
  private story52FireVisualStatus: 'inactive' | 'ready' | 'failed' = 'inactive';
  private readonly story26CourseGroup = new THREE.Group();
  private story26CourseActive = false;
  private story26Visual: Story26MineVisual | null = null;
  /** Our station holders inside the visual's fixed / turntable groups (visual never disposes them). */
  private readonly story26FixedStationGroup = new THREE.Group();
  private readonly story26TurntableStationGroup = new THREE.Group();
  private readonly story25LeftCartGroup = new THREE.Group();
  private readonly story25RightCartGroup = new THREE.Group();
  private extinguisherObj: THREE.Object3D | null = null;
  private extinguisherNozzle: THREE.Object3D | null = null;
  private extinguisherRestAnchor: THREE.Group | null = null;
  private extinguisherFloorAnchor: THREE.Group | null = null;
  private readonly tmpRingPos = new THREE.Vector3();
  /** Carried wood per chef (two-chef mode keeps the inactive chef's wood on its own socket). */
  private readonly woodCarry = new Map<string, { obj: THREE.Object3D | null; kind: WoodCarryItem }>();
  private backpackObj: THREE.Group | null = null;
  /** Wind FX attached to the bellows GLB `bellows_nozzle` frame; null when model/anchor is absent. */
  private bellowsFx: KitchenBellowsFx | null = null;
  private dlcAnchorSummary: DlcInteractiveAnchorSummary = {
    stationsPlaced: 0,
    glbAnchorsBound: 0,
    fallbackAnchors: 0,
    fallbackAnchorNames: []
  };
  private liveProceduralDlcEntities = 0;
  private dlcVesselLibrary: KitchenDlcVesselLibrary | null = null;
  private vesselCreateFailures = 0;
  private vesselLastCreateError: string | null = null;
  private vesselContentsAnchorFallbacks = 0;
  private liveVesselGlb: Record<DlcVesselId, number> = { cup: 0, grill_rack: 0 };
  private liveVesselFallback: Record<DlcVesselId, number> = { cup: 0, grill_rack: 0 };
  private entityMeshes = new Map<string, EntityVisualEntry>();
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpOffsetVec = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();

  constructor() {
    this.rootGroup.name = 'Kitchen34InteractiveSceneRoot';
    this.floorGroup.name = 'Kitchen34Floor';
    this.stationsGroup.name = 'Kitchen34Stations';
    this.dlcDisplayGroup.name = 'Kitchen34DlcAppliances';
    this.campfireCourseGroup.name = 'Kitchen34CampfireCourse';
    this.islandCourseGroup.name = 'Kitchen34RotatingIslandCourse';
    this.shuttleCourseGroup.name = 'Kitchen34ShuttleCourse';
    this.story15CourseGroup.name = 'Kitchen34Story15GondolaCourse';
    this.story11CourseGroup.name = 'Kitchen34Story11SashimiCourse';
    this.story12CourseGroup.name = 'Kitchen34Story12SushiCourse';
    this.story13CourseGroup.name = 'Kitchen34Story13SushiWashCourse';
    this.story14CourseGroup.name = 'Kitchen34Story14ConveyorSushiCourse';
    this.story21CourseGroup.name = 'Kitchen34Story21RiverFryCourse';
    this.story22CourseGroup.name = 'Kitchen34Story22SkyPastaCourse';
    this.story23CourseGroup.name = 'Kitchen34Story23ShuttlePastaCourse';
    this.story24CourseGroup.name = 'Kitchen34Story24MineBurritoCourse';
    this.story25CourseGroup.name = 'Kitchen34Story25MineCrossCourse';
    this.story26CourseGroup.name = 'Kitchen34Story26MineBurgerCourse';
    this.story31CourseGroup.name = 'Kitchen34Story31CastlePizzaCourse';
    this.story32CourseGroup.name = 'Kitchen34Story32CastlePortalBurgerCourse';
    this.story33CourseGroup.name = 'Kitchen34Story33CastleOrbitPizzaCourse';
    this.story34CourseGroup.name = 'Kitchen34Story34CastleTwoPortalBurgerCourse';
    this.story35CourseGroup.name = 'Kitchen34Story35MovingRaftFriedCourse';
    this.story36CourseGroup.name = 'Kitchen34Story36MineWaterfallBurritoCourse';
    this.surf34CourseGroup.name = 'Kitchen34SurfStory34WaveBeachCourse';
    this.horde11CourseGroup.name = 'Kitchen34HangryHorde11SoupCourse';
    this.story41CourseGroup.name = 'Kitchen34Story41TrafficSushiCourse';
    this.story41BeltItemsGroup.name = 'Kitchen34Story41BeltIngredients';
    this.story42CourseGroup.name = 'Kitchen34Story42SwampRaftCourse';
    this.story43CourseGroup.name = 'Kitchen34Story43ConveyorBurgerCourse';
    this.story44CourseGroup.name = 'Kitchen34Story44SlidingSwampFryCourse';
    this.story45CourseGroup.name = 'Kitchen34Story45SushiCourse';
    this.story46CourseGroup.name = 'Kitchen34Story46MineBurgerCourse';
    this.horde12CourseGroup.name = 'Kitchen34HangryHorde12RoastCourse';
    this.surfKevin1CourseGroup.name = 'Kitchen34SurfKevin1PoolPlatformCourse';
    this.horde12CourseGroup.visible = false;
    this.surfKevin1CourseGroup.visible = false;
    this.tableCoursesRootGroup.name = 'Kitchen34TableCourses';
    const makeTableSlot = (
      name: string,
      stations: readonly Kitchen34StationPlacement[],
      gridStep: number,
      createVisual: () => TableCourseVisualHandle
    ): TableCourseSlot => {
      const group = new THREE.Group();
      group.name = name;
      group.visible = false;
      this.tableCoursesRootGroup.add(group);
      return { group, stations, gridStep, createVisual, active: false, visual: null, elapsedSeconds: 0 };
    };
    this.tableCourses = {
      tutorial: makeTableSlot('Kitchen34TutorialCourse', TUTORIAL_STATIONS_DEV, TUTORIAL_GRID_STEP_DEV, () => new TutorialKitchenVisual()),
      story53: makeTableSlot('Kitchen34Story53Course', STORY53_STATIONS_DEV, STORY53_GRID_STEP_DEV, () => new Story53KitchenVisual()),
      story54: makeTableSlot('Kitchen34Story54Course', STORY54_STATIONS_DEV, STORY54_GRID_STEP_DEV, () => new Story54KitchenVisual()),
      story55: makeTableSlot('Kitchen34Story55Course', STORY55_STATIONS_DEV, STORY55_GRID_STEP_DEV, () => new Story55KitchenVisual()),
      story56: makeTableSlot('Kitchen34Story56Course', STORY56_STATIONS_DEV, STORY56_GRID_STEP_DEV, () => new Story56KitchenVisual()),
      story61: makeTableSlot('Kitchen34Story61Course', STORY61_STATIONS_DEV, STORY61_GRID_STEP_DEV, () => new Story61KitchenVisual()),
      story62: makeTableSlot('Kitchen34Story62Course', STORY62_STATIONS_DEV, STORY62_GRID_STEP_DEV, () => new Story62KitchenVisual()),
      story63: makeTableSlot('Kitchen34Story63Course', STORY63_STATIONS_DEV, STORY63_GRID_STEP_DEV, () => new Story63KitchenVisual()),
      story64: makeTableSlot('Kitchen34Story64Course', STORY64_STATIONS_DEV, STORY64_GRID_STEP_DEV, () => new Story64KitchenVisual()),
      story65: makeTableSlot('Kitchen34Story65Course', STORY65_STATIONS_DEV, STORY65_GRID_STEP_DEV, () => new Story65KitchenVisual()),
      story66: makeTableSlot('Kitchen34Story66Course', STORY66_STATIONS_DEV, STORY66_GRID_STEP_DEV, () => new Story66KitchenVisual()),
      kevin1: makeTableSlot('Kitchen34Kevin1Course', KEVIN1_STATIONS_DEV, KEVIN1_GRID_STEP_DEV, () => new Kevin1KitchenVisual()),
      kevin2: makeTableSlot('Kitchen34Kevin2Course', KEVIN2_STATIONS_DEV, KEVIN2_GRID_STEP_DEV, () => new Kevin2KitchenVisual()),
      kevin3: makeTableSlot('Kitchen34Kevin3Course', KEVIN3_STATIONS_DEV, KEVIN3_GRID_STEP_DEV, () => new Kevin3KitchenVisual()),
      kevin4: makeTableSlot('Kitchen34Kevin4Course', KEVIN4_STATIONS_DEV, KEVIN4_GRID_STEP_DEV, () => new Kevin4KitchenVisual()),
      kevin5: makeTableSlot('Kitchen34Kevin5Course', KEVIN5_STATIONS_DEV, KEVIN5_GRID_STEP_DEV, () => new Kevin5KitchenVisual()),
      kevin6: makeTableSlot('Kitchen34Kevin6Course', KEVIN6_STATIONS_DEV, KEVIN6_GRID_STEP_DEV, () => new Kevin6KitchenVisual()),
      kevin7: makeTableSlot('Kitchen34Kevin7Course', KEVIN7_STATIONS_DEV, KEVIN7_GRID_STEP_DEV, () => new Kevin7KitchenVisual()),
      kevin8: makeTableSlot('Kitchen34Kevin8Course', KEVIN8_STATIONS_DEV, KEVIN8_GRID_STEP_DEV, () => new Kevin8KitchenVisual())
    };
    this.story51CourseGroup.name = 'Kitchen34Story51CanalRaftCourse';
    this.story52CourseGroup.name = 'Kitchen34Story52BalloonBurgerCourse';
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
      this.campfireCourseGroup,
      this.islandCourseGroup,
      this.shuttleCourseGroup,
      this.story15CourseGroup,
      this.story11CourseGroup,
      this.story12CourseGroup,
      this.story13CourseGroup,
      this.story14CourseGroup,
      this.story21CourseGroup,
      this.story22CourseGroup,
      this.story23CourseGroup,
      this.story24CourseGroup,
      this.story25CourseGroup,
      this.story26CourseGroup,
      this.story31CourseGroup,
      this.story32CourseGroup,
      this.story33CourseGroup,
      this.story34CourseGroup,
      this.story35CourseGroup,
      this.story36CourseGroup,
      this.surf34CourseGroup,
      this.horde11CourseGroup,
      this.story41CourseGroup,
      this.story42CourseGroup,
      this.story43CourseGroup,
      this.story44CourseGroup,
      this.story45CourseGroup,
      this.story46CourseGroup,
      this.story51CourseGroup,
      this.story52CourseGroup,
      this.horde12CourseGroup,
      this.surfKevin1CourseGroup,
      this.tableCoursesRootGroup,
      this.dinerDecorator.root,
      this.entitiesGroup,
      this.selectionRing
    );
    this.buildFloor();
    this.rebuildStations();
    this.startEquipmentGlbLoad();
  }

  /**
   * Loads the registered station GLBs once (browser only; headless Node skips it) and swaps the
   * base kitchen's procedural station bodies when they arrive. Failures keep the procedural meshes.
   */
  private startEquipmentGlbLoad(): void {
    void this.equipmentLoader
      .load()
      .then((loaded) => {
        if (this.equipmentGlbDisposed || !loaded) return;
        this.applyEquipmentGlbs(this.stationsGroup);
      })
      .catch(() => {
        // Loader reports failures through its status; procedural stations stay visible.
      });
  }

  /**
   * Visual-only swap: every procedural body tagged `k34EquipmentRoot` under `scope` gets one GLB
   * clone added beside it (same parent → same station position / rotation, scale 1, base on the
   * station floor) and is hidden only once the clone exists. Colliders, anchors and station logic
   * are untouched. Clones share geometry / materials with the loader (Object3D copies only).
   */
  private applyEquipmentGlbs(scope: THREE.Object3D): void {
    if (this.equipmentGlbDisposed || !this.equipmentLoader.isLoaded()) return;
    const byParent = new Map<THREE.Object3D, THREE.Object3D[]>();
    scope.traverse((node) => {
      const root = node.userData.k34EquipmentRoot;
      if (typeof root !== 'string' || node.userData.k34EquipmentSwapped === true || !node.parent) return;
      const list = byParent.get(node.parent) ?? [];
      list.push(node);
      byParent.set(node.parent, list);
    });
    for (const [parent, procedural] of byParent) {
      const rootName = procedural[0].userData.k34EquipmentRoot as string;
      const clone = this.equipmentLoader.createStation(rootName);
      if (!clone) continue;
      parent.add(clone);
      for (const node of procedural) {
        node.visible = false;
        node.userData.k34EquipmentSwapped = true;
      }
      // Crate ingredient badge stays readable on top of the taller GLB crate.
      const height = this.equipmentLoader.getStationHeight(rootName);
      if (height !== null) {
        for (const sibling of parent.children) {
          if (sibling.userData.k34CrateBadge === true) sibling.position.y = Math.max(sibling.position.y, height + 0.06);
        }
      }
      this.equipmentGlbStationCount += 1;
      clone.traverse((node) => {
        if ((node as THREE.Mesh).isMesh) this.equipmentGlbMeshCount += 1;
      });
    }
  }

  /** Registered station GLB mount state (loader + live clone counts) for checks / HUD. */
  public getEquipmentGlbStatus(): Kitchen34EquipmentLoaderStatus & {
    readonly mountedStationCount: number;
    readonly mountedMeshCount: number;
  } {
    return {
      ...this.equipmentLoader.getStatus(),
      mountedStationCount: this.equipmentGlbStationCount,
      mountedMeshCount: this.equipmentGlbMeshCount
    };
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
    this.clearStory41BeltItems();
    this.library = library;
    this.rebuildStations();
    this.clearDynamicEntities();
    this.syncStory41BeltItems(this.story41LastItems);
    return this.getMountSummary();
  }

  public attachDlcAssetLibrary(dlcLibrary: KitchenDlcAssetLibrary | null): Kitchen34MountSummary {
    this.dlcLibrary = dlcLibrary;
    this.rebuildStations();
    this.clearDynamicEntities();
    return this.getMountSummary();
  }

  /**
   * Shares (does not own) the DLC31 ingredient GLB library. Entities are rebuilt so loose DLC
   * ingredients switch between GLB clones and procedural fallbacks; the caller disposes the library
   * only after this scene has been disposed.
   */
  public attachDlcIngredientLibrary(
    ingredientLibrary: KitchenDlcIngredientLibrary | null
  ): Kitchen34MountSummary {
    this.clearDynamicEntities();
    this.dlcIngredientLibrary = ingredientLibrary;
    this.dlcIngredientProbe = ingredientLibrary ? this.probeDlcIngredientLibrary(ingredientLibrary) : null;
    return this.getMountSummary();
  }

  public hasDlcIngredientLibrary(): boolean {
    return this.dlcIngredientLibrary !== null;
  }

  /**
   * Shares (does not own) the cup/grill_rack GLB library. Entities are rebuilt so vessels switch
   * between GLB clones and procedural fallbacks; the caller disposes it after this scene.
   */
  public attachDlcVesselLibrary(vesselLibrary: KitchenDlcVesselLibrary | null): Kitchen34MountSummary {
    this.clearDynamicEntities();
    this.dlcVesselLibrary = vesselLibrary;
    this.vesselCreateFailures = 0;
    this.vesselLastCreateError = null;
    this.vesselContentsAnchorFallbacks = 0;
    return this.getMountSummary();
  }

  public hasDlcVesselLibrary(): boolean {
    return this.dlcVesselLibrary !== null;
  }

  public hasBellowsFx(): boolean {
    return this.bellowsFx !== null;
  }

  public getDlcVesselMountSummary(): DlcVesselMountSummary {
    return {
      attached: this.dlcVesselLibrary !== null,
      availability: this.dlcVesselLibrary?.getAvailability() ?? null,
      liveGlb: { ...this.liveVesselGlb },
      liveFallback: { ...this.liveVesselFallback },
      createFailures: this.vesselCreateFailures,
      lastCreateError: this.vesselLastCreateError,
      contentsAnchorFallbacks: this.vesselContentsAnchorFallbacks
    };
  }

  public getDlcIngredientMountSummary(): DlcIngredientMountSummary {
    const probe = this.dlcIngredientProbe;
    const idsExpected = DLC_31_INGREDIENTS.length;
    return {
      attached: probe !== null,
      idsExpected: probe?.idsExpected ?? idsExpected,
      rootsExpected: probe?.rootsExpected ?? idsExpected * INGREDIENT_LOOKS.length,
      rootsLoaded: probe?.rootsLoaded ?? 0,
      rootsFallback: probe?.rootsFallback ?? idsExpected * INGREDIENT_LOOKS.length,
      idsFullyLoaded: probe?.idsFullyLoaded ?? 0,
      fallbackRootNames: probe?.fallbackRootNames ?? [],
      liveProceduralDlcEntities: this.liveProceduralDlcEntities
    };
  }

  public getDlcInteractiveAnchorSummary(): DlcInteractiveAnchorSummary {
    return { ...this.dlcAnchorSummary, fallbackAnchorNames: [...this.dlcAnchorSummary.fallbackAnchorNames] };
  }

  /** Checks every manifest root with the library's own `hasIngredient` (no clones allocated). */
  private probeDlcIngredientLibrary(
    ingredientLibrary: KitchenDlcIngredientLibrary
  ): Omit<DlcIngredientMountSummary, 'liveProceduralDlcEntities'> {
    const manifest = ingredientLibrary.manifest as Readonly<
      Record<string, Readonly<Record<ContractIngredientLook, string>>>
    >;
    const ids = Object.keys(manifest);
    const fallbackRootNames: string[] = [];
    let rootsLoaded = 0;
    let idsFullyLoaded = 0;
    for (const id of ids) {
      let complete = true;
      for (const look of INGREDIENT_LOOKS) {
        if (ingredientLibrary.hasIngredient(id, look)) {
          rootsLoaded += 1;
        } else {
          complete = false;
          fallbackRootNames.push(manifest[id]?.[look] ?? `${id}_${look}`);
        }
      }
      if (complete) idsFullyLoaded += 1;
    }
    const rootsExpected = ids.length * INGREDIENT_LOOKS.length;
    return {
      attached: true,
      idsExpected: ids.length,
      rootsExpected,
      rootsLoaded,
      rootsFallback: rootsExpected - rootsLoaded,
      idsFullyLoaded,
      fallbackRootNames
    };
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
    const withDlc: Kitchen34MountSummary =
      this.dlcLibrary !== null
        ? {
            ...baseSummary,
            dlcLibraryAttached: true,
            matchedDlcStationTypes: this.matchedDlcStationTypes,
            matchedDlcPropTypes: this.matchedDlcPropTypes
          }
        : baseSummary;
    const vesselAvailability = this.dlcVesselLibrary?.getAvailability() ?? null;
    const withVessels: Kitchen34MountSummary = vesselAvailability
      ? {
          ...withDlc,
          dlcVesselLibraryAttached: true,
          dlcVesselsExpected: vesselAvailability.expectedVesselCount,
          dlcVesselsMatched: vesselAvailability.matchedVesselCount
        }
      : withDlc;
    if (this.dlcIngredientProbe) {
      return {
        ...withVessels,
        dlcIngredientLibraryAttached: true,
        dlcIngredientIdsExpected: this.dlcIngredientProbe.idsExpected,
        dlcIngredientRootsExpected: this.dlcIngredientProbe.rootsExpected,
        dlcIngredientRootsLoaded: this.dlcIngredientProbe.rootsLoaded,
        dlcIngredientRootsFallback: this.dlcIngredientProbe.rootsFallback
      };
    }
    return withVessels;
  }

  private rebuildStations(): void {
    this.equipmentGlbStationCount = 0;
    this.equipmentGlbMeshCount = 0;
    this.applianceFx.dispose();
    this.bellowsFx?.dispose();
    this.bellowsFx = null;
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
    this.dispenserOutlets.clear();
    this.dockedPitcher = null;
    // The bellows may sit in the chef's hand socket, outside this scene's groups.
    this.bellowsObj?.removeFromParent();
    this.bellowsObj = null;
    this.bellowsHookAnchor = null;
    this.releaseExtinguisherVisual();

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
      if (!mounted && this.library && isBaseEquipmentKey(s.equipmentKey)) {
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
        // Swapped for the registered station GLB once it loads (see applyEquipmentGlbs).
        const equipmentRoot = kitchen34EquipmentAnchorFor(s.simKind, s.equipmentKey);
        if (equipmentRoot) box.userData.k34EquipmentRoot = equipmentRoot;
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
        // Part of the procedural trash body: hidden together with it when the GLB body mounts.
        if (mounted.userData.k34EquipmentRoot) rim.userData.k34EquipmentRoot = mounted.userData.k34EquipmentRoot;
        container.add(rim);
      }

      if (s.simKind === 'ingredient_crate') {
        const badgeMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.5 });
        const badge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), badgeMat);
        badge.userData.proceduralOwned = true;
        badge.userData.k34CrateBadge = true;
        badge.position.set(0, crateBadgeCenterY(mounted), 0);
        badgeMat.userData.crateBadgeMesh = badge;
        this.registerCrateDisplay(container, badge, badgeMat);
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

    // W-Stage 5: the 4 DLC appliances are interactive stations with or without the DLC GLB.
    const mountedStations = new Map<DlcStationId, THREE.Object3D>();
    const fallbackAnchorNames: string[] = [];
    let glbAnchorsBound = 0;
    const appliancePoints = (dlcApplianceManifestJson as unknown as {
      readonly equipment: Readonly<
        Record<string, { readonly points?: Readonly<Record<string, readonly number[]>> }>
      >;
    }).equipment;
    for (const s of KITCHEN34_DLC_INTERACTIVE_STATIONS) {
      if (!s.dlcAssetId) {
        // Tool hook: small procedural wall bracket + anchor frame (no GLB root exists for it).
        const hookHolder = new THREE.Group();
        hookHolder.name = s.stationId;
        hookHolder.position.set(s.position[0], s.position[1], s.position[2]);
        hookHolder.rotation.y = s.rotationY ?? 0;
        const bracket = new THREE.Mesh(
          new THREE.BoxGeometry(0.34, 0.05, 0.08),
          new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.7 })
        );
        bracket.userData.proceduralOwned = true;
        bracket.position.y = s.workPoint[1] + 0.03;
        const hookAnchor = new THREE.Group();
        hookAnchor.name = `${s.stationId}_anchor`;
        hookAnchor.position.y = s.workPoint[1] - 0.25;
        hookHolder.add(bracket, hookAnchor);
        this.dlcDisplayGroup.add(hookHolder);
        this.stationObjects.set(s.stationId, hookHolder);
        this.stationAnchors.set(s.stationId, hookAnchor);
        this.bellowsHookAnchor = hookAnchor;
        continue;
      }
      const id = s.dlcAssetId;
      const holder = new THREE.Group();
      holder.name = s.stationId;
      holder.position.set(s.position[0], s.position[1], s.position[2]);
      holder.rotation.y = s.rotationY ?? 0;
      let model: THREE.Object3D | null = null;
      if (this.dlcLibrary) {
        try {
          model = this.dlcLibrary.createEquipment(id);
          mountedStations.set(id, model);
          matchedDlcStationSet.add(id);
        } catch {
          model = null;
        }
      }
      if (!model) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.8, 0.7),
          new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 })
        );
        box.userData.proceduralOwned = true;
        box.position.y = 0.4;
        model = box;
      }
      holder.add(model);
      this.dlcDisplayGroup.add(holder);
      this.stationObjects.set(s.stationId, holder);

      // Named frames from the GLB (`<id>_<point>`); procedural frames reuse the manifest offsets and names.
      const bind = (pointName: string): THREE.Object3D => {
        if (this.dlcLibrary && mountedStations.get(id) === model) {
          try {
            const node = this.dlcLibrary.point(id, model!, pointName);
            glbAnchorsBound += 1;
            return node;
          } catch {
            // fall through to a procedural frame
          }
        }
        const frame = new THREE.Group();
        frame.name = `${id}_${pointName}`;
        const local =
          pointName === 'workPoint'
            ? DLC_APPLIANCE_LOCAL_WORK_POINTS[id as keyof typeof DLC_APPLIANCE_LOCAL_WORK_POINTS]
            : appliancePoints[id]?.points?.[pointName];
        if (local && local.length === 3) frame.position.set(local[0], local[1], local[2]);
        holder.add(frame);
        fallbackAnchorNames.push(frame.name);
        return frame;
      };

      // Blender loop sits on the jar dock; grill loop at the grate workPoint (KitchenApplianceFx notes).
      this.stationAnchors.set(s.stationId, bind(id === 'blender' ? 'pitcher_dock' : 'workPoint'));
      if (s.simKind === 'sauce_dispenser' || s.simKind === 'drink_dispenser') {
        const outlets = new Map<DispenserModifierId, THREE.Object3D>();
        for (const modifier of s.simKind === 'sauce_dispenser' ? SAUCE_MODIFIERS : SODA_MODIFIERS) {
          outlets.set(modifier, bind(modifier));
        }
        this.dispenserOutlets.set(s.stationId, outlets);
      }
    }
    this.dlcAnchorSummary = {
      stationsPlaced: KITCHEN34_DLC_INTERACTIVE_STATIONS.filter((s) => s.dlcAssetId).length,
      glbAnchorsBound,
      fallbackAnchors: fallbackAnchorNames.length,
      fallbackAnchorNames
    };

    if (this.dlcLibrary) {
      // Dock pitcher onto blender and wood log onto grill when attachment frames are present
      const dockProp = (propId: DlcPropId, target: THREE.Object3D): THREE.Object3D | null => {
        if (!this.dlcLibrary) return null;
        try {
          const propObj = this.dlcLibrary.createEquipment(propId);
          this.dlcLibrary.rest(propId, propObj, target);
          matchedDlcPropSet.add(propId);
          return propObj;
        } catch {
          return null;
        }
      };

      const blenderObj = mountedStations.get('blender');
      if (blenderObj) {
        try {
          const pitcherDock = this.dlcLibrary.point('blender', blenderObj, 'pitcher_dock');
          // Shown while the simulated pitcher container sits on the blender; hidden while carried.
          this.dockedPitcher = dockProp('blender_pitcher', pitcherDock);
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

      // The bellows hangs on its hook (rest anchor) and moves to the hand socket via grip().
      if (this.bellowsHookAnchor) {
        this.bellowsObj = dockProp('bellows', this.bellowsHookAnchor);
        if (this.bellowsObj) {
          const manifestPoints = this.dlcLibrary.manifest?.equipment?.bellows?.points;
          const nozzleDeclared = !manifestPoints || 'nozzle' in manifestPoints;
          if (nozzleDeclared) {
            try {
              const nozzleAnchor = this.dlcLibrary.point('bellows', this.bellowsObj, 'nozzle');
              this.bellowsFx = new KitchenBellowsFx(nozzleAnchor);
            } catch {
              this.bellowsFx = null;
            }
          }
        }
      }

      const floorPropSpots: ReadonlyArray<{ id: DlcPropId; pos: Vec3Tuple }> = [
        { id: 'fire_extinguisher', pos: [-3.35, 0, 3.2] },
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

    // Base kitchen procedural station bodies → registered station GLBs (when already loaded).
    this.applyEquipmentGlbs(this.stationsGroup);
    this.mountedStationTypes = matchedStationSet.size;
    this.matchedVesselTypes = matchedVesselSet.size;
    this.matchedDlcStationTypes = matchedDlcStationSet.size;
    this.matchedDlcPropTypes = matchedDlcPropSet.size;
    // Station maps were cleared above; re-register the campfire course layout when it is active.
    if (this.campfireCourseActive) this.buildCampfireLayout();
    if (this.islandCourseActive) this.buildIslandLayout();
    if (this.shuttleCourseActive) this.buildShuttleLayout();
    if (this.story15CourseActive) this.buildStory15Layout();
    if (this.story11CourseActive) this.buildStory11Layout();
    if (this.story12CourseActive) this.buildStory12Layout();
    if (this.story13CourseActive) this.buildStory13Layout();
    if (this.story14CourseActive) this.buildStory14Layout();
    if (this.story21CourseActive) this.buildStory21Layout();
    if (this.story22CourseActive) this.buildStory22Layout();
    if (this.story23CourseActive) this.buildStory23Layout();
    if (this.story24CourseActive) this.buildStory24Layout();
    if (this.story25CourseActive) this.buildStory25Layout();
    if (this.story26CourseActive) this.buildStory26Layout();
    if (this.story31CourseActive) this.buildStory31Layout();
    if (this.story32CourseActive) this.buildStory32Layout();
    if (this.story33CourseActive) this.buildStory33Layout();
    if (this.story34CourseActive) this.buildStory34Layout();
    if (this.story35CourseActive) this.buildStory35Layout();
    if (this.story36CourseActive) this.buildStory36Layout();
    if (this.surf34CourseActive) this.buildSurf34Layout();
    if (this.horde11CourseActive) this.buildHangryHorde11Layout();
    if (this.story41CourseActive) this.buildStory41Layout();
    if (this.story42CourseActive) this.buildStory42Layout();
    if (this.story43CourseActive) this.buildStory43Layout();
    if (this.story44CourseActive) this.buildStory44Layout();
    if (this.story45CourseActive) this.buildStory45Layout();
    if (this.story46CourseActive) this.buildStory46Layout();
    if (this.horde12CourseActive) this.buildHangryHorde12Layout();
    if (this.surfKevin1CourseActive) this.buildSurfKevin1Layout();
    for (const slot of Object.values(this.tableCourses)) {
      if (slot.active) this.buildTableCourseSlot(slot);
    }
    if (this.story51CourseActive) this.buildStory51Layout();
    if (this.story52CourseActive) this.buildStory52Layout();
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
    this.bellowsFx?.update(dtSec);
  }

  public emitApplianceBurst(
    stationId: string,
    kind: 'TrashDisposePuff' | 'ServeSuccessSparkle'
  ): THREE.Group | null {
    const anchor = this.stationAnchors.get(stationId);
    if (!anchor) return null;
    return this.applianceFx.emit(anchor, kind);
  }

  /**
   * Plays CondimentSquirt / PourDrinkStream on the selected outlet frame. The FX colour rule reads
   * the outlet name (`sauce_dispenser_mustard`, `drink_dispenser_soda_*`), so frames keep GLB names.
   */
  public emitDispenserBurst(stationId: string, modifierId: DispenserModifierId): THREE.Group | null {
    const outlet = this.dispenserOutlets.get(stationId)?.get(modifierId);
    if (!outlet) return null;
    const kind = SAUCE_MODIFIERS.includes(modifierId) ? 'CondimentSquirt' : 'PourDrinkStream';
    return this.applianceFx.emit(outlet, kind);
  }

  /**
   * Places the bellows GLB on the chef's hand socket (grip anchor) or back on the wall hook (rest
   * anchor). Without a hand socket (headless), a held bellows is hidden rather than left on the hook.
   * Activates the nozzle wind FX only when both `heldByChef` and `workActive` are true.
   */
  private resolveActiveDinerCourseKey(): DinerCourseKey | null {
    if (this.story11CourseActive) return 'story11';
    if (this.story12CourseActive) return 'story12';
    if (this.story13CourseActive) return 'story13';
    if (this.story21CourseActive) return 'story21';
    if (this.story22CourseActive) return 'story22';
    if (this.story23CourseActive) return 'story23';
    if (this.story24CourseActive) return 'story24';
    if (this.story25CourseActive) return 'story25';
    if (this.story26CourseActive) return 'story26';
    if (this.story31CourseActive) return 'story31';
    if (this.story32CourseActive) return 'story32';
    if (this.story34CourseActive) return 'story34';
    if (this.story35CourseActive) return 'story35';
    if (this.story36CourseActive) return 'story36';
    if (this.story41CourseActive) return 'story41';
    if (this.story45CourseActive) return 'story45';
    if (this.story46CourseActive) return 'story46';
    if (this.story51CourseActive) return 'story51';
    if (this.story52CourseActive) return 'story52';
    if (this.surf34CourseActive) return 'surf34';
    if (this.surfKevin1CourseActive) return 'surfKevin1';
    const tableKeys: readonly (TableCourseVisualKey & DinerCourseKey)[] = [
      'story53', 'story54', 'story55', 'story56', 'story64', 'story65',
      'kevin1', 'kevin2', 'kevin3', 'kevin4', 'kevin5', 'kevin6', 'kevin7', 'kevin8'
    ];
    for (const key of tableKeys) {
      if (this.tableCourses[key].active) return key;
    }
    return null;
  }

  private syncCourseGroupVisibility(): void {
    const exclusiveCourseLayout =
      this.islandCourseActive ||
      this.shuttleCourseActive ||
      this.story15CourseActive ||
      this.story11CourseActive ||
      this.story12CourseActive ||
      this.story13CourseActive ||
      this.story14CourseActive ||
      this.story21CourseActive ||
      this.story22CourseActive ||
      this.story23CourseActive ||
      this.story24CourseActive ||
      this.story25CourseActive ||
      this.story26CourseActive ||
      this.story31CourseActive ||
      this.story32CourseActive ||
      this.story33CourseActive ||
      this.story34CourseActive ||
      this.story35CourseActive ||
      this.story36CourseActive ||
      this.surf34CourseActive ||
      this.horde11CourseActive ||
      this.story41CourseActive ||
      this.story42CourseActive ||
      this.story43CourseActive ||
      this.story44CourseActive ||
      this.story45CourseActive ||
      this.story46CourseActive ||
      this.story51CourseActive ||
      this.story52CourseActive ||
      this.horde12CourseActive ||
      this.surfKevin1CourseActive ||
      this.hasActiveTableCourse();
    this.stationsGroup.visible = !exclusiveCourseLayout;
    this.dlcDisplayGroup.visible = !exclusiveCourseLayout;
    this.floorGroup.visible =
      !this.shuttleCourseActive &&
      !this.story15CourseActive &&
      !this.story11CourseActive &&
      !this.story12CourseActive &&
      !this.story13CourseActive &&
      !this.story14CourseActive &&
      !this.story21CourseActive &&
      !this.story22CourseActive &&
      !this.story23CourseActive &&
      !this.story24CourseActive &&
      !this.story25CourseActive &&
      !this.story26CourseActive &&
      !this.story31CourseActive &&
      !this.story32CourseActive &&
      !this.story33CourseActive &&
      !this.story34CourseActive &&
      !this.story35CourseActive &&
      !this.story36CourseActive &&
      !this.surf34CourseActive &&
      !this.horde11CourseActive &&
      !this.story41CourseActive &&
      !this.story42CourseActive &&
      !this.story43CourseActive &&
      !this.story44CourseActive &&
      !this.story45CourseActive &&
      !this.story46CourseActive &&
      !this.horde12CourseActive &&
      !this.surfKevin1CourseActive &&
      !this.hasActiveTableCourse();
    // The 5-1 raft deck and the 5-2 course floor sit at Y=0 over the generic kitchen floor:
    // sink that floor a little and hide its grid so the surfaces never z-fight and the grid
    // lines never show through the deck. Story 4-3 and 4-4 render their own temple floor slabs.
    const ownSurfaceOverFloor = this.story51CourseActive || this.story52CourseActive;
    this.floorGroup.position.y = ownSurfaceOverFloor ? GENERIC_FLOOR_SINK_UNDER_COURSE_SURFACE : 0;
    for (const child of this.floorGroup.children) {
      if ((child as THREE.GridHelper).type === 'GridHelper') child.visible = !ownSurfaceOverFloor;
    }
    this.dinerDecorator.setActiveCourse(this.resolveActiveDinerCourseKey());
  }

  /**
   * Rotating-island course: hides the base perimeter + DLC appliances and shows the island
   * (4 rotating stations on Gemini's anchors) plus the fixed dock stations.
   */
  public setRotatingIslandCourseActive(active: boolean): void {
    if (active === this.islandCourseActive && (!active || this.islandVisual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.islandCourseActive = active;
    if (active) this.buildIslandLayout();
    else this.teardownIslandLayout();
    this.syncCourseGroupVisibility();
  }

  /**
   * Shuttle course: renders turquoise pool water + north/south wood docks + sliding 4.4x2.4
   * platform with opposing conveyor belts, sink, and dual chopping boards.
   */
  public setShuttleCourseActive(active: boolean): void {
    if (active === this.shuttleCourseActive && (!active || this.shuttleVisual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.shuttleCourseActive = active;
    if (active) this.buildShuttleLayout();
    else this.teardownShuttleLayout();
    this.syncCourseGroupVisibility();
  }

  public setShuttlePose(z: number, moving: boolean, targetProgress: number): void {
    this.shuttleVisual?.setShuttlePose(z, moving, targetProgress);
  }

  public getShuttleGlbLoadStatus(): ShuttleGlbLoadStatus | null {
    return this.shuttleVisual?.getGlbLoadStatus() ?? null;
  }

  public setStory15CourseActive(active: boolean): void {
    if (active === this.story15CourseActive && (!active || this.story15Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story15CourseActive = active;
    if (active) this.buildStory15Layout();
    else this.teardownStory15Layout();
    this.syncCourseGroupVisibility();
  }

  public setStory15Poses(prepBenchZ: number, servingDeckZ: number): void {
    this.story15Visual?.setPoses(prepBenchZ, servingDeckZ);
  }

  public getStory15GlbLoadStatus(): Story15GlbLoadStatus | null {
    return this.story15Visual?.getGlbLoadStatus() ?? null;
  }

  private mountCourseStationHolder(
    parentGroup: THREE.Group,
    stationId: string,
    simKind: StationKind,
    equipmentKey: Kitchen34StationPlacement['equipmentKey'],
    pos: readonly [number, number, number],
    workY: number,
    rotationY: number,
    fitTargetXZ?: number,
    boundsBox?: THREE.Box3 | null,
    boundsSize?: THREE.Vector3 | null,
    fitTargetSpanX?: number,
    dlcAssetId?: Kitchen34StationPlacement['dlcAssetId']
  ): void {
    const holder = new THREE.Group();
    holder.name = stationId;
    holder.position.set(pos[0], pos[1], pos[2]);
    const modelWrap = new THREE.Group();
    modelWrap.name = `${stationId}_model`;
    if (rotationY) {
      modelWrap.rotation.y = rotationY;
    }
    const model = this.createCourseStationModel(equipmentKey, simKind, dlcAssetId);
    if (fitTargetXZ && boundsBox && boundsSize) {
      boundsBox.setFromObject(model).getSize(boundsSize);
      if (boundsSize.x > 0.05 && boundsSize.z > 0.05) {
        if (fitTargetSpanX !== undefined) {
          const scaleLocalX = Math.min(2.2, Math.max(0.5, fitTargetSpanX / boundsSize.x));
          const scaleLocalZ = Math.min(1.1, fitTargetXZ / boundsSize.z);
          modelWrap.scale.set(scaleLocalX, 1, scaleLocalZ);
        } else if (simKind === 'serving_station') {
          const scaleLocalX = Math.min(1.85, Math.max(0.85, (fitTargetXZ * 2) / boundsSize.x));
          const scaleLocalZ = Math.min(1, fitTargetXZ / boundsSize.z);
          modelWrap.scale.set(scaleLocalX, 1, scaleLocalZ);
        } else {
          const maxSpan = Math.max(boundsSize.x, boundsSize.z);
          if (maxSpan > fitTargetXZ) {
            const scaleXZ = fitTargetXZ / maxSpan;
            modelWrap.scale.set(scaleXZ, 1, scaleXZ);
          }
        }
      }
    }
    modelWrap.add(model);
    holder.add(modelWrap);
    this.attachCourseCrateBadge(modelWrap, stationId, simKind);
    const anchor = new THREE.Group();
    anchor.name = `fx_anchor_${stationId}`;
    anchor.position.y = workY;
    holder.add(anchor);
    parentGroup.add(holder);
    this.stationAnchors.set(stationId, anchor);
    this.stationObjects.set(stationId, holder);
  }

  private mountStaticCourseStations(
    courseGroup: THREE.Group,
    stations: readonly Kitchen34StationPlacement[],
    fitTargetXZ?: number
  ): void {
    const boundsBox = fitTargetXZ ? new THREE.Box3() : null;
    const boundsSize = fitTargetXZ ? new THREE.Vector3() : null;
    for (const s of stations) {
      this.mountCourseStationHolder(
        courseGroup,
        s.stationId,
        s.simKind,
        s.equipmentKey,
        s.position,
        // Holder sits at position.y (its floor); the work anchor is relative to it (no double height).
        s.workPoint[1] - s.position[1],
        s.rotationY ?? 0,
        fitTargetXZ,
        boundsBox,
        boundsSize
      );
    }
  }

  private unmountStaticCourseStations(
    courseGroup: THREE.Group,
    stations: readonly Kitchen34StationPlacement[]
  ): void {
    for (const s of stations) {
      this.crateBadgeMaterials.delete(s.stationId);
      this.stationAnchors.delete(s.stationId);
      this.stationObjects.delete(s.stationId);
    }
    while (courseGroup.children.length > 0) {
      const child = courseGroup.children[0];
      this.disposeObject(child);
      courseGroup.remove(child);
    }
  }

  /** Stable Horde 1-1 station IDs and authored work points for the central course integrator. */
  public getHangryHorde11StationWorkPoints(): readonly Kitchen34StationPlacement[] {
    return HANGRY_HORDE11_STATIONS;
  }

  public setHangryHorde11CourseActive(active: boolean): void {
    if (active === this.horde11CourseActive && (!active || this.horde11Visual)) {
      this.horde11CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.horde11CourseActive = active;
    this.horde11CourseGroup.visible = active;
    if (active) this.buildHangryHorde11Layout();
    else this.teardownHangryHorde11Layout();
    this.syncCourseGroupVisibility();
  }

  private buildHangryHorde11Layout(): void {
    this.teardownHangryHorde11Layout();
    const useExternalStations = this.library !== null;
    this.horde11UsingExternalStations = useExternalStations;
    const visual = new HangryHorde11KitchenVisual({ useExternalStations });
    visual.update({ stations: HANGRY_HORDE11_STATIONS });
    const anchors = new Map<string, THREE.Object3D>();
    const missingStationIds: string[] = [];
    for (const station of HANGRY_HORDE11_STATIONS) {
      const anchor = visual.getStationAnchor(station.stationId);
      if (anchor) anchors.set(station.stationId, anchor);
      else missingStationIds.push(station.stationId);
    }
    if (missingStationIds.length > 0) {
      visual.dispose();
      this.horde11UsingExternalStations = false;
      throw new Error(`Hangry Horde 1-1 visual is missing station anchors: ${missingStationIds.join(', ')}`);
    }
    this.horde11Visual = visual;
    this.horde11CourseGroup.add(visual.root);
    const boundsBox = useExternalStations ? new THREE.Box3() : null;
    const boundsSize = useExternalStations ? new THREE.Vector3() : null;
    for (const station of HANGRY_HORDE11_STATIONS) {
      if (useExternalStations && station.stationId !== HANGRY_HORDE11_PREP_STATION_ID) {
        const fitTargetXZ =
          station.simKind === 'ingredient_crate' || station.simKind === 'hob'
            ? 0.96
            : HANGRY_HORDE11_STATION_MODEL_TARGET_XZ_DEV;
        this.mountCourseStationHolder(
          this.horde11CourseGroup,
          station.stationId,
          station.simKind,
          station.equipmentKey,
          station.position,
          station.workPoint[1] - station.position[1],
          station.rotationY ?? 0,
          fitTargetXZ,
          boundsBox,
          boundsSize
        );
        continue;
      }
      const anchor = anchors.get(station.stationId);
      if (!anchor) throw new Error(`Hangry Horde 1-1 anchor lookup failed: ${station.stationId}`);
      this.stationAnchors.set(station.stationId, anchor);
      const selectionAnchor = new THREE.Group();
      selectionAnchor.name = `${station.stationId}_selection_anchor`;
      selectionAnchor.position.set(station.position[0], station.position[1], station.position[2]);
      this.horde11CourseGroup.add(selectionAnchor);
      this.horde11StationSelectionAnchors.set(station.stationId, selectionAnchor);
      this.stationObjects.set(station.stationId, selectionAnchor);
    }
    this.horde11CourseGroup.updateMatrixWorld(true);
  }

  private teardownHangryHorde11Layout(): void {
    this.horde11UsingExternalStations = false;
    for (const anchor of this.horde11StationSelectionAnchors.values()) anchor.removeFromParent();
    this.horde11StationSelectionAnchors.clear();
    if (this.horde11Visual) {
      this.horde11Visual.dispose();
      this.horde11Visual = null;
    }
    this.unmountStaticCourseStations(this.horde11CourseGroup, HANGRY_HORDE11_STATIONS);
  }

  private syncHangryHorde11VisualState(snapshot: KitchenVisualSceneSnapshot): void {
    const visual = this.horde11Visual;
    if (!this.horde11CourseActive || !visual) return;

    const prepStationId = HANGRY_HORDE11_STATION_IDS.prepButton;
    const prepIngredient = snapshot.entities.find(
      (entity) =>
        entity.kind === 'ingredient' &&
        entity.ownerType === 'STATION_SLOT' &&
        entity.ownerId === prepStationId
    );
    visual.syncPrepVisual(prepStationId, {
      ingredientId: prepIngredient?.itemKey ?? null,
      prepared: prepIngredient?.visualState5 === 'prepared'
    });

    for (const stationId of HANGRY_HORDE11_POT_STATION_ID_SET) {
      const pot = snapshot.entities.find(
        (entity) =>
          entity.kind === 'container' &&
          entity.itemKey === 'pot' &&
          entity.ownerType === 'STATION_SLOT' &&
          entity.ownerId === stationId
      );
      const ingredientCount = pot
        ? snapshot.entities.filter(
            (entity) =>
              entity.kind === 'ingredient' &&
              entity.ownerType === 'CONTAINER_CONTENT' &&
              entity.ownerId === pot.entityId
          ).length
        : 0;
      visual.syncPotVisual(stationId, {
        ingredientCount,
        cooked: pot?.visualState5 === 'prepared' ||
          pot?.visualState5 === 'warning' ||
          pot?.visualState5 === 'ruined',
        present: pot !== undefined
      });
    }
  }

  public setStory11CourseActive(active: boolean): void {
    if (active === this.story11CourseActive && (!active || this.story11Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story11CourseActive = active;
    if (active) this.buildStory11Layout();
    else this.teardownStory11Layout();
    this.syncCourseGroupVisibility();
  }

  private buildStory11Layout(): void {
    this.teardownStory11Layout();
    const visual = new Story11KitchenVisual({
      // Decorative corner counters use the v1 GLB counter when the library serves it; otherwise
      // (headless, load failure, equipment.glb counter) the visual keeps its box counters.
      createCornerCounter: () => {
        try {
          if (!this.library) return null;
          const counter = this.library.createEquipment('counter');
          if (counter.userData.k34StationOverride === 'anchor_station_counter') return counter;
          counter.removeFromParent();
          return null;
        } catch {
          return null;
        }
      }
    });
    this.story11CourseGroup.add(visual.root);
    this.story11Visual = visual;
    this.mountStaticCourseStations(this.story11CourseGroup, STORY11_INTERACTIVE_STATIONS);
  }

  private teardownStory11Layout(): void {
    if (this.story11Visual) {
      this.story11Visual.dispose();
      this.story11Visual = null;
    }
    this.unmountStaticCourseStations(this.story11CourseGroup, STORY11_INTERACTIVE_STATIONS);
  }

  public setStory12CourseActive(active: boolean): void {
    if (active === this.story12CourseActive && (!active || this.story12Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story12CourseActive = active;
    if (active) this.buildStory12Layout();
    else this.teardownStory12Layout();
    this.syncCourseGroupVisibility();
  }

  private createExtinguisherVisual(): {
    readonly obj: THREE.Object3D;
    readonly nozzle: THREE.Object3D;
  } {
    if (this.dlcLibrary) {
      try {
        const obj = this.dlcLibrary.createEquipment('fire_extinguisher');
        let nozzle: THREE.Object3D;
        try {
          nozzle = this.dlcLibrary.point('fire_extinguisher', obj, 'nozzle');
        } catch {
          nozzle = new THREE.Group();
          nozzle.name = 'fire_extinguisher_nozzle';
          nozzle.position.set(0.164, 0.353, 0.128);
          obj.add(nozzle);
        }
        return { obj, nozzle };
      } catch {
        // fall through to procedural fallback when asset root is absent
      }
    }
    const group = new THREE.Group();
    group.name = 'fire_extinguisher_procedural';
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.25 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.38, 12), redMat);
    tank.userData.proceduralOwned = true;
    tank.position.y = 0.19;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), redMat);
    dome.userData.proceduralOwned = true;
    dome.position.y = 0.38;
    const valve = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.16), metalMat);
    valve.userData.proceduralOwned = true;
    valve.position.set(0, 0.44, 0.05);
    const nozzle = new THREE.Group();
    nozzle.name = 'fire_extinguisher_nozzle';
    nozzle.position.set(0.06, 0.44, 0.13);
    group.add(tank, dome, valve, nozzle);
    return { obj: group, nozzle };
  }

  private restExtinguisher(obj: THREE.Object3D, surface: THREE.Object3D): void {
    if (this.dlcLibrary && !obj.userData.proceduralOwned && obj.name !== 'fire_extinguisher_procedural') {
      try {
        this.dlcLibrary.rest('fire_extinguisher', obj, surface);
        return;
      } catch {
        // fall through
      }
    }
    surface.add(obj);
    obj.position.set(0, 0, 0);
    obj.rotation.set(0, 0, 0);
  }

  private gripExtinguisher(
    obj: THREE.Object3D,
    socket: THREE.Object3D,
    socketName: 'carry_socket' | 'hand_r_socket'
  ): void {
    if (this.dlcLibrary && !obj.userData.proceduralOwned && obj.name !== 'fire_extinguisher_procedural') {
      try {
        this.dlcLibrary.grip('fire_extinguisher', obj, socket, socketName);
        return;
      } catch {
        // fall through
      }
    }
    socket.add(obj);
    obj.position.set(0, socketName === 'carry_socket' ? 0.262 : 0.12, 0.04);
    obj.rotation.set(0, 0, 0);
  }

  private releaseExtinguisherVisual(): void {
    if (this.extinguisherNozzle) {
      this.applianceFx.stopLoop(this.extinguisherNozzle, 'ExtinguisherSpray');
    }
    if (this.extinguisherObj) {
      this.extinguisherObj.removeFromParent();
      this.disposeObject(this.extinguisherObj);
    }
    this.extinguisherObj = null;
    this.extinguisherNozzle = null;
    this.extinguisherRestAnchor = null;
    this.extinguisherFloorAnchor = null;
  }

  private isExtinguisherCourseActive(): boolean {
    return (
      this.story12CourseActive ||
      this.story13CourseActive ||
      this.story14CourseActive ||
      this.story21CourseActive ||
      this.story22CourseActive ||
      this.story23CourseActive ||
      this.story24CourseActive ||
      this.story25CourseActive ||
      this.story26CourseActive ||
      this.story31CourseActive ||
      this.story32CourseActive ||
      this.story33CourseActive ||
      this.story34CourseActive ||
      this.story35CourseActive ||
      this.story36CourseActive ||
      this.story41CourseActive ||
      this.story43CourseActive ||
      this.story51CourseActive ||
      this.story52CourseActive
    );
  }

  public syncExtinguisherVisual(
    state: KitchenExtinguisherSnapshot | null,
    carrySocket?: THREE.Object3D,
    handSocket?: THREE.Object3D,
    floorY = 0
  ): void {
    const obj = this.extinguisherObj;
    if (!state || !this.isExtinguisherCourseActive() || !obj) {
      if (this.extinguisherNozzle) {
        this.applianceFx.stopLoop(this.extinguisherNozzle, 'ExtinguisherSpray');
      }
      if (obj) obj.visible = false;
      return;
    }

    const stopSprayFx = (): void => {
      if (this.extinguisherNozzle) {
        this.applianceFx.stopLoop(this.extinguisherNozzle, 'ExtinguisherSpray');
      }
    };

    if (state.owner.kind === 'actor_hand') {
      const socket = carrySocket ?? handSocket;
      const socketName: 'carry_socket' | 'hand_r_socket' = carrySocket ? 'carry_socket' : 'hand_r_socket';
      if (!socket) {
        obj.visible = false;
        stopSprayFx();
        return;
      }
      obj.visible = true;
      if (obj.parent !== socket) {
        this.gripExtinguisher(obj, socket, socketName);
      }
      if (state.spraying && this.extinguisherNozzle) {
        this.applianceFx.startLoop(this.extinguisherNozzle, { kind: 'ExtinguisherSpray' });
      } else {
        stopSprayFx();
      }
      return;
    }

    stopSprayFx();
    if (state.owner.kind === 'stand') {
      if (!this.extinguisherRestAnchor) {
        obj.visible = false;
        return;
      }
      if (obj.parent !== this.extinguisherRestAnchor) {
        this.restExtinguisher(obj, this.extinguisherRestAnchor);
      }
      obj.visible = true;
      return;
    }

    if (state.owner.kind === 'station_slot') {
      const stationAnchor = this.stationAnchors.get(state.owner.stationId);
      if (!stationAnchor) {
        obj.visible = false;
        return;
      }
      if (obj.parent !== stationAnchor) {
        this.restExtinguisher(obj, stationAnchor);
      }
      obj.visible = true;
      return;
    }

    if (!this.extinguisherFloorAnchor) {
      obj.visible = false;
      return;
    }
    this.extinguisherFloorAnchor.position.set(
      state.owner.x,
      Number.isFinite(floorY) ? floorY : 0,
      state.owner.z
    );
    this.extinguisherFloorAnchor.rotation.set(0, state.owner.rotationY, 0);
    if (obj.parent !== this.extinguisherFloorAnchor) {
      this.restExtinguisher(obj, this.extinguisherFloorAnchor);
    }
    obj.visible = true;
  }

  private mountCourseExtinguisher(
    courseGroup: THREE.Group,
    standXZ: readonly [number, number],
    floorGroup: THREE.Group = courseGroup
  ): void {
    this.releaseExtinguisherVisual();
    const restAnchor = new THREE.Group();
    restAnchor.name = `${courseGroup.name}_extinguisher_rest_anchor`;
    restAnchor.position.set(standXZ[0], 0.8, standXZ[1]);
    const floorAnchor = new THREE.Group();
    floorAnchor.name = `${floorGroup.name}_extinguisher_floor_anchor`;
    courseGroup.add(restAnchor);
    floorGroup.add(floorAnchor);
    this.extinguisherRestAnchor = restAnchor;
    this.extinguisherFloorAnchor = floorAnchor;

    const built = this.createExtinguisherVisual();
    this.extinguisherObj = built.obj;
    this.extinguisherNozzle = built.nozzle;
    this.restExtinguisher(built.obj, restAnchor);
  }

  private buildStory12Layout(): void {
    this.teardownStory12Layout();
    const visual = new Story12KitchenVisual({
      includeFallbackExtinguisher: false
    });
    this.story12CourseGroup.add(visual.root);
    // Waterside lantern GLBs read as washed-out without this; the visual restores the original
    // ambient intensity in dispose().
    visual.tuneAmbientLight(this.story12CourseGroup);
    this.story12Visual = visual;
    this.mountStaticCourseStations(this.story12CourseGroup, STORY12_INTERACTIVE_STATIONS);
    this.mountCourseExtinguisher(this.story12CourseGroup, STORY12_EXTINGUISHER_STAND_XZ_DEV);
  }

  private teardownStory12Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story12Visual) {
      this.story12Visual.dispose();
      this.story12Visual = null;
    }
    this.unmountStaticCourseStations(this.story12CourseGroup, STORY12_INTERACTIVE_STATIONS);
  }

  public setStory13CourseActive(active: boolean): void {
    if (active === this.story13CourseActive && (!active || this.story13Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story13CourseActive = active;
    if (active) this.buildStory13Layout();
    else this.teardownStory13Layout();
    this.syncCourseGroupVisibility();
  }

  public getStory13EnvironmentLoadStatus():
    | 'loading'
    | 'loaded'
    | 'failed'
    | 'disposed'
    | null {
    return this.story13Visual?.getEnvironmentLoadStatus() ?? null;
  }

  private buildStory13Layout(): void {
    this.teardownStory13Layout();
    const visual = new Story13KitchenVisual({
      includeFallbackExtinguisher: false
    });
    this.story13CourseGroup.add(visual.root);
    // Night-market scene: dim the shared ambient light so the red accent reads; the visual restores
    // the original intensity in dispose().
    visual.tuneAmbientLight(this.story13CourseGroup);
    this.story13Visual = visual;
    this.mountStaticCourseStations(
      this.story13CourseGroup,
      STORY13_INTERACTIVE_STATIONS,
      STORY13_STATION_MODEL_TARGET_XZ_DEV
    );
    this.mountCourseExtinguisher(this.story13CourseGroup, STORY13_EXTINGUISHER_STAND_XZ_DEV);
  }

  private teardownStory13Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story13Visual) {
      this.story13Visual.dispose();
      this.story13Visual = null;
    }
    this.unmountStaticCourseStations(this.story13CourseGroup, STORY13_INTERACTIVE_STATIONS);
  }

  public setStory14CourseActive(active: boolean): void {
    if (active === this.story14CourseActive && (!active || this.story14Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story14CourseActive = active;
    if (active) this.buildStory14Layout();
    else this.teardownStory14Layout();
    this.syncCourseGroupVisibility();
  }

  public setStory14BeltTravel(travel: Readonly<Record<string, number>>): void {
    this.story14Visual?.setBeltTravel(travel);
  }

  public getStory14EnvironmentLoadStatus():
    | 'loading'
    | 'loaded'
    | 'failed'
    | 'disposed'
    | null {
    return this.story14Visual?.getEnvironmentLoadStatus() ?? null;
  }

  private buildStory14Layout(): void {
    this.teardownStory14Layout();
    const visual = new Story14KitchenVisual({
      includeFallbackExtinguisher: false
    });
    this.story14CourseGroup.add(visual.root);
    this.story14Visual = visual;
    this.mountStaticCourseStations(
      this.story14CourseGroup,
      STORY14_INTERACTIVE_STATIONS,
      STORY14_STATION_MODEL_TARGET_XZ_DEV
    );
    this.mountCourseExtinguisher(this.story14CourseGroup, STORY14_EXTINGUISHER_STAND_XZ_DEV);
  }

  private teardownStory14Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story14Visual) {
      this.story14Visual.dispose();
      this.story14Visual = null;
    }
    this.unmountStaticCourseStations(this.story14CourseGroup, STORY14_INTERACTIVE_STATIONS);
  }

  public setStory21CourseActive(active: boolean): void {
    if (active === this.story21CourseActive && (!active || this.story21Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story21CourseActive = active;
    if (active) this.buildStory21Layout();
    else this.teardownStory21Layout();
    this.syncCourseGroupVisibility();
  }

  public setStory21Poses(prepPose: Story21RaftPoseXZ, flowDistance: number): void {
    this.story21Visual?.setPrepPose(prepPose);
    this.story21Visual?.setFlowDistance(flowDistance);
  }

  public getStory21GlbLoadStatus(): ReturnType<Story21RiverVisual['getGlbLoadStatus']> | null {
    return this.story21Visual?.getGlbLoadStatus() ?? null;
  }

  public getStory21GlbLoadError(): string | null {
    return this.story21Visual?.getGlbLoadError() ?? null;
  }

  private attachStory21RaftStations(
    parentGroup: THREE.Group,
    specs: ReadonlyArray<{
      readonly stationId: string;
      readonly simKind: StationKind;
      readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
      readonly localX: number;
      readonly localZ: number;
      readonly workY: number;
      readonly rotationY?: number;
      readonly targetSpanX?: number;
    }>,
    fitTargetXZ: number
  ): void {
    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    for (const spec of specs) {
      this.mountCourseStationHolder(
        parentGroup,
        spec.stationId,
        spec.simKind,
        spec.equipmentKey,
        [spec.localX, 0, spec.localZ],
        spec.workY,
        spec.rotationY ?? 0,
        fitTargetXZ,
        boundsBox,
        boundsSize,
        spec.targetSpanX
      );
    }
  }

  private buildStory21Layout(): void {
    this.teardownStory21Layout();
    const visual = new Story21RiverVisual(
      { x: STORY21_PREP_X_MOTION_DEV.from, z: STORY21_PREP_Z_MOTION_DEV.from },
      { glbUrl: STORY21_RAFTS_GLB_URL_DEV }
    );
    this.story21CourseGroup.add(visual.root);
    this.story21Visual = visual;
    this.attachStory21RaftStations(
      visual.prepRaftGroup,
      STORY21_PREP_LOCAL_SPECS,
      STORY21_STATION_MODEL_TARGET_XZ_DEV
    );
    this.attachStory21RaftStations(
      visual.cookRaftGroup,
      STORY21_COOK_LOCAL_SPECS,
      STORY21_STATION_MODEL_TARGET_XZ_DEV
    );
    this.mountCourseExtinguisher(this.story21CourseGroup, STORY21_EXTINGUISHER_STAND_XZ_DEV);
  }

  private teardownStory21Layout(): void {
    for (const spec of [...STORY21_PREP_LOCAL_SPECS, ...STORY21_COOK_LOCAL_SPECS]) {
      this.crateBadgeMaterials.delete(spec.stationId);
      this.stationAnchors.delete(spec.stationId);
      this.stationObjects.delete(spec.stationId);
    }
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story21Visual) {
      this.story21Visual.dispose();
      this.story21Visual = null;
    }
    while (this.story21CourseGroup.children.length > 0) {
      const child = this.story21CourseGroup.children[0];
      this.disposeObject(child);
      this.story21CourseGroup.remove(child);
    }
  }

  private createSkyBurnerProp(name: string, x: number, z: number): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, 0, z);
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.75 })
    );
    pedestal.userData.proceduralOwned = true;
    pedestal.position.y = 0.11;
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.12, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.5, metalness: 0.35 })
    );
    nozzle.userData.proceduralOwned = true;
    nozzle.position.y = 0.32;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.24, 10),
      new THREE.MeshBasicMaterial({ color: '#f97316' })
    );
    flame.userData.proceduralOwned = true;
    flame.position.y = 0.54;
    group.add(pedestal, nozzle, flame);
    return group;
  }

  public setStory22CourseActive(active: boolean): void {
    if (active === this.story22CourseActive && (!active || this.story22Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story22CourseActive = active;
    if (active) this.buildStory22Layout();
    else this.teardownStory22Layout();
    this.syncCourseGroupVisibility();
  }

  public setStory22Poses(poses: Story22DeckPoses, skyTravel: number): void {
    this.story22Visual?.setDeckPoses(poses);
    this.story22Visual?.setSkyTravel(skyTravel);
  }

  private buildStory22Layout(): void {
    this.teardownStory22Layout();
    const initialPoses: Story22DeckPoses = {
      serve: { x: STORY22_SERVE_DECK_DEV.x, z: STORY22_SERVE_DECK_DEV.z },
      prep: { x: STORY22_PREP_DECK_DEV.x, z: STORY22_PREP_Z_MOTION_DEV.from },
      cook: { x: STORY22_COOK_DECK_DEV.x, z: STORY22_COOK_DECK_DEV.z }
    };
    const visual = new Story22SkyVisual(initialPoses, { glbUrl: STORY22_SKY_GLB_URL });
    this.story22CourseGroup.add(visual.root);
    this.story22Visual = visual;
    this.attachStory21RaftStations(
      visual.serveDeckGroup,
      STORY22_SERVE_LOCAL_SPECS,
      STORY22_STATION_MODEL_TARGET_XZ_DEV
    );
    this.attachStory21RaftStations(
      visual.prepDeckGroup,
      STORY22_PREP_LOCAL_SPECS,
      STORY22_STATION_MODEL_TARGET_XZ_DEV
    );
    this.attachStory21RaftStations(
      visual.cookDeckGroup,
      STORY22_COOK_LOCAL_SPECS,
      STORY22_STATION_MODEL_TARGET_XZ_DEV
    );
    visual.serveDeckGroup.add(
      this.createSkyBurnerProp(
        's22_serve_burner_prop',
        STORY22_SERVE_BURNER_LOCAL_XZ_DEV[0],
        STORY22_SERVE_BURNER_LOCAL_XZ_DEV[1]
      )
    );
    visual.cookDeckGroup.add(
      this.createSkyBurnerProp(
        's22_cook_burner_prop',
        STORY22_COOK_BURNER_LOCAL_XZ_DEV[0],
        STORY22_COOK_BURNER_LOCAL_XZ_DEV[1]
      )
    );
    this.mountCourseExtinguisher(this.story22CourseGroup, STORY22_EXTINGUISHER_STAND_XZ_DEV);
  }

  private teardownStory22Layout(): void {
    for (const spec of [
      ...STORY22_SERVE_LOCAL_SPECS,
      ...STORY22_PREP_LOCAL_SPECS,
      ...STORY22_COOK_LOCAL_SPECS
    ]) {
      this.crateBadgeMaterials.delete(spec.stationId);
      this.stationAnchors.delete(spec.stationId);
      this.stationObjects.delete(spec.stationId);
    }
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story22Visual) {
      this.story22Visual.dispose();
      this.story22Visual = null;
    }
    while (this.story22CourseGroup.children.length > 0) {
      const child = this.story22CourseGroup.children[0];
      this.disposeObject(child);
      this.story22CourseGroup.remove(child);
    }
  }

  /** Story 3-1: lower kitchen, stairs and elevated service bay (stations carry their floor height). */
  public setStory31CourseActive(active: boolean): void {
    if (active === this.story31CourseActive && (!active || this.story31Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story31CourseActive = active;
    if (active) this.buildStory31Layout();
    else this.teardownStory31Layout();
    this.syncCourseGroupVisibility();
  }

  /** Sliding board counter: station holders and the visual board body share the same X offset. */
  public setStory31BoardOffset(offsetX: number): void {
    if (!Number.isFinite(offsetX)) return;
    this.story31BankGroup.position.set(offsetX, 0, 0);
    this.story31Visual?.setBoardBankX(STORY31_BOARD_SLIDE_DEV.initialX + offsetX);
  }

  /** Atmosphere from the simulation runtime clock only (no own RAF/timer). */
  public setStory31AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story31Visual?.setAtmosphereTime(simulationSeconds);
  }

  private buildStory31Layout(): void {
    this.teardownStory31Layout();
    const visual = new Story31CastleVisual();
    this.story31CourseGroup.add(visual.root);
    this.story31Visual = visual;
    visual.setBoardBankX(STORY31_BOARD_SLIDE_DEV.initialX);
    const bankIds = new Set(STORY31_MOVING_STATION_IDS);
    this.story31BankGroup.name = 'Kitchen34Story31BoardBank';
    this.story31BankGroup.position.set(0, 0, 0);
    this.story31CourseGroup.add(this.story31BankGroup);
    this.mountStaticCourseStations(
      this.story31CourseGroup,
      STORY31_ACTIVE_STATIONS.filter((st) => !bankIds.has(st.stationId)),
      STORY31_STATION_MODEL_TARGET_XZ_DEV
    );
    this.mountStaticCourseStations(
      this.story31BankGroup,
      STORY31_ACTIVE_STATIONS.filter((st) => bankIds.has(st.stationId)),
      STORY31_STATION_MODEL_TARGET_XZ_DEV
    );
    this.mountCourseExtinguisher(this.story31CourseGroup, STORY31_EXTINGUISHER_STAND_XZ_DEV);
  }

  private teardownStory31Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    const bankIds = new Set(STORY31_MOVING_STATION_IDS);
    this.unmountStaticCourseStations(
      this.story31BankGroup,
      STORY31_ACTIVE_STATIONS.filter((st) => bankIds.has(st.stationId))
    );
    this.story31BankGroup.removeFromParent();
    this.story31BankGroup.position.set(0, 0, 0);
    if (this.story31Visual) {
      // The visual owns (and disposes) its own meshes and loader; detach its root before our sweep.
      this.story31Visual.dispose();
      this.story31Visual.root.removeFromParent();
      this.story31Visual = null;
    }
    // Disposes the fixed station holders and the extinguisher anchors.
    this.unmountStaticCourseStations(this.story31CourseGroup, STORY31_ACTIVE_STATIONS);
  }

  /** Story 3-2: three fixed castle islands, alternating 4-stone bridges, and north-wall portals. */
  public setStory32CourseActive(active: boolean): void {
    if (active === this.story32CourseActive && (!active || this.story32Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story32CourseActive = active;
    if (active) this.buildStory32Layout();
    else this.teardownStory32Layout();
    this.syncCourseGroupVisibility();
  }

  public setStory32BridgeSnapshot(snapshot: Story32BridgeSnapshot): void {
    this.story32Visual?.applyBridgeSnapshot(snapshot);
  }

  public setStory32AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story32Visual?.setSimulationTime(simulationSeconds);
  }

  public flashStory32Portal(side: 'left' | 'right', simulationSeconds: number): void {
    this.story32Visual?.flashPortalTransit(side, simulationSeconds);
  }

  private buildStory32Layout(): void {
    this.teardownStory32Layout();
    const visual = new Story32CastleVisual();
    visual.attachPortalVisuals(new Story32PortalVisual(), new Story32PortalVisual());
    this.story32CourseGroup.add(visual.root);
    this.story32Visual = visual;
    visual.applyBridgeSnapshot(getStory32BridgeSnapshot(0));
    this.mountStaticCourseStations(
      this.story32CourseGroup,
      STORY32_STATIONS,
      STORY32_STATION_MODEL_TARGET_XZ_DEV
    );
    this.mountCourseExtinguisher(this.story32CourseGroup, STORY32_EXTINGUISHER_STAND_XZ_DEV);
  }

  private teardownStory32Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story32Visual) {
      this.story32Visual.dispose();
      this.story32Visual.root.removeFromParent();
      this.story32Visual = null;
    }
    this.unmountStaticCourseStations(this.story32CourseGroup, STORY32_STATIONS);
  }

  public setStory33CourseActive(active: boolean): void {
    if (active === this.story33CourseActive && (!active || this.story33Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story33CourseActive = active;
    if (active) this.buildStory33Layout();
    else this.teardownStory33Layout();
    this.syncCourseGroupVisibility();
  }

  public setStory33OrbitSnapshot(snapshot: Story33OrbitSnapshot): void {
    this.story33Visual?.applyOrbitSnapshot(snapshot);
    if (!this.story33CourseActive) return;
    for (const crate of snapshot.orderedCrates) {
      const holder = this.stationObjects.get(crate.stationId);
      if (holder) {
        holder.position.set(crate.x, crate.y, crate.z);
      }
    }
  }

  public setStory33AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story33Visual?.setSimulationTime(simulationSeconds);
  }

  private buildStory33Layout(): void {
    this.teardownStory33Layout();
    const visual = new Story33CastleVisual();
    this.story33CourseGroup.add(visual.root);
    this.story33Visual = visual;
    this.mountStaticCourseStations(
      this.story33CourseGroup,
      STORY33_STATIONS,
      STORY33_STATION_MODEL_TARGET_XZ_DEV
    );
    this.setStory33OrbitSnapshot(getStory33OrbitSnapshot(0));
    this.mountCourseExtinguisher(this.story33CourseGroup, [
      STORY33_EXTINGUISHER_STAND_WORLD_POSE_DEV.x,
      STORY33_EXTINGUISHER_STAND_WORLD_POSE_DEV.z
    ]);
  }

  private teardownStory33Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story33Visual) {
      this.story33Visual.dispose();
      this.story33Visual.root.removeFromParent();
      this.story33Visual = null;
    }
    this.unmountStaticCourseStations(this.story33CourseGroup, STORY33_STATIONS);
  }

  public setStory34CourseActive(active: boolean): void {
    if (active === this.story34CourseActive && (!active || this.story34Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story34CourseActive = active;
    if (active) this.buildStory34Layout();
    else this.teardownStory34Layout();
    this.syncCourseGroupVisibility();
  }

  public setStory34AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story34Visual?.setSimulationTime(simulationSeconds);
  }

  public flashStory34Portal(portalId: Story34PortalId, simulationSeconds: number): void {
    this.story34Visual?.flashPortalTransit(portalId, simulationSeconds);
  }

  private buildStory34Layout(): void {
    this.teardownStory34Layout();
    const visual = new Story34CastleVisual();
    this.story34CourseGroup.add(visual.root);
    this.story34Visual = visual;
    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    for (const s of STORY34_STATIONS) {
      const doubleModel = (
        STORY34_DOUBLE_SPAN_MODELS_DEV as Readonly<
          Record<string, { readonly spanX: number; readonly spanZ: number }>
        >
      )[s.stationId];
      const fitSpanX = doubleModel ? Math.max(doubleModel.spanX, doubleModel.spanZ) : undefined;
      this.mountCourseStationHolder(
        this.story34CourseGroup,
        s.stationId,
        s.simKind,
        s.equipmentKey,
        s.position,
        s.workPoint[1] - s.position[1],
        s.rotationY ?? 0,
        STORY34_STATION_MODEL_TARGET_XZ_DEV,
        boundsBox,
        boundsSize,
        fitSpanX
      );
    }
    this.mountCourseExtinguisher(this.story34CourseGroup, STORY34_EXTINGUISHER_STAND_XZ_DEV);
  }

  private teardownStory34Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story34Visual) {
      this.story34Visual.dispose();
      this.story34Visual.root.removeFromParent();
      this.story34Visual = null;
    }
    this.unmountStaticCourseStations(this.story34CourseGroup, STORY34_STATIONS);
  }

  public setStory35CourseActive(active: boolean): void {
    if (active === this.story35CourseActive && (!active || this.story35Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story35CourseActive = active;
    if (active) {
      this.buildStory35Layout();
    } else {
      this.story35LastSnapshot = null;
      this.teardownStory35Layout();
    }
    this.syncCourseGroupVisibility();
  }

  public setStory35Poses(snapshot: Story35RaftMotionSnapshot): void {
    this.story35LastSnapshot = snapshot;
    if (!this.story35Visual) return;
    this.story35Visual.setRaftPose('fryer', snapshot.offsets.fryer);
    this.story35Visual.setRaftPose('prep', snapshot.offsets.prep);
    this.story35CourseGroup.updateMatrixWorld(true);
  }

  public setStory35AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story35Visual?.setSimulationTime(simulationSeconds);
  }

  private buildStory35Layout(): void {
    this.teardownStory35Layout();
    const visual = new Story35RiverStageVisual();
    const initialOffsets = this.story35LastSnapshot?.offsets ?? STORY35_RAFT_INITIAL_OFFSETS_DEV;
    visual.setRaftPose('fryer', initialOffsets.fryer);
    visual.setRaftPose('prep', initialOffsets.prep);
    this.story35CourseGroup.add(visual.root);
    this.story35Visual = visual;
    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    for (const raftId of ['fryer', 'prep'] as const) {
      const parentGroup = visual.raftRoots[raftId];
      for (const spec of STORY35_LOCAL_STATIONS_BY_RAFT[raftId]) {
        const doubleModel = (
          STORY35_DOUBLE_SPAN_MODELS_DEV as Readonly<
            Record<string, { readonly spanX: number; readonly spanZ: number }>
          >
        )[spec.stationId];
        const fitSpanX = doubleModel ? doubleModel.spanX : undefined;
        this.mountCourseStationHolder(
          parentGroup,
          spec.stationId,
          spec.simKind,
          spec.equipmentKey,
          [spec.localX, spec.localY, spec.localZ],
          spec.workY - spec.localY,
          spec.rotationY,
          STORY35_STATION_MODEL_TARGET_XZ_DEV,
          boundsBox,
          boundsSize,
          fitSpanX
        );
      }
    }
    this.mountCourseExtinguisher(visual.raftRoots.prep, [-2.8, -1.4], this.story35CourseGroup);
    this.story35CourseGroup.updateMatrixWorld(true);
  }

  private teardownStory35Layout(): void {
    for (const spec of [...STORY35_LOCAL_STATIONS_BY_RAFT.fryer, ...STORY35_LOCAL_STATIONS_BY_RAFT.prep]) {
      const holder = this.stationObjects.get(spec.stationId);
      if (holder) {
        holder.removeFromParent();
        this.disposeObject(holder);
      }
      this.crateBadgeMaterials.delete(spec.stationId);
      this.stationAnchors.delete(spec.stationId);
      this.stationObjects.delete(spec.stationId);
    }
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story35Visual) {
      this.story35Visual.dispose();
      this.story35Visual.root.removeFromParent();
      this.story35Visual = null;
    }
    while (this.story35CourseGroup.children.length > 0) {
      const child = this.story35CourseGroup.children[0];
      this.disposeObject(child);
      this.story35CourseGroup.remove(child);
    }
  }

  public setStory36CourseActive(active: boolean): void {
    if (active === this.story36CourseActive && (!active || this.story36Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story36CourseActive = active;
    if (active) {
      this.buildStory36Layout();
    } else {
      this.story36LastSnapshot = null;
      this.story36AtmosphereSeconds = 0;
      this.teardownStory36Layout();
    }
    this.syncCourseGroupVisibility();
  }

  /** All three decks, their mounted stations, and the environment use one motion snapshot. */
  public setStory36Poses(snapshot: Story36RaftMotionSnapshot): void {
    this.story36LastSnapshot = snapshot;
    if (!this.story36Visual) return;
    for (const groupId of ['northKitchen', 'southKitchen', 'supplyPlatform'] as const) {
      this.story36Visual.setGroupPose(groupId, snapshot.offsets[groupId]);
    }
    this.story36Visual.setEnvironmentState(snapshot.environmentPhase, snapshot.waterfallProgress);
    this.story36CourseGroup.updateMatrixWorld(true);
  }

  public setStory36AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story36AtmosphereSeconds = simulationSeconds;
    this.story36Visual?.setSimulationTime(simulationSeconds);
  }

  private buildStory36Layout(): void {
    this.teardownStory36Layout();
    const visual = new Story36RiverMineVisual();
    const offsets = this.story36LastSnapshot?.offsets ?? STORY36_INITIAL_WORLD_OFFSETS_DEV;
    this.story36CourseGroup.add(visual.root);
    this.story36Visual = visual;
    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    for (const groupId of ['northKitchen', 'southKitchen', 'supplyPlatform'] as const) {
      visual.setGroupPose(groupId, offsets[groupId]);
      for (const spec of STORY36_LOCAL_STATIONS_BY_GROUP[groupId]) {
        const doubleModel = (
          STORY36_DOUBLE_SPAN_MODELS_DEV as Readonly<
            Record<string, { readonly spanX: number; readonly spanZ: number }>
          >
        )[spec.stationId];
        this.mountCourseStationHolder(
          visual.raftRoots[groupId], spec.stationId, spec.simKind, spec.equipmentKey,
          [spec.localX, spec.localY, spec.localZ], spec.workY - spec.localY,
          spec.rotationY, STORY36_STATION_MODEL_TARGET_XZ_DEV,
          boundsBox, boundsSize, doubleModel?.spanX
        );
      }
    }
    // Source confirms the red prop, but treating it as an extinguisher remains a DEV policy.
    const marker = STORY36_RED_PROP_MARKER_LOCAL_DEV;
    this.mountCourseExtinguisher(
      visual.raftRoots[marker.groupId], [marker.x, marker.z], this.story36CourseGroup
    );
    if (this.story36LastSnapshot) this.setStory36Poses(this.story36LastSnapshot);
    visual.setSimulationTime(this.story36AtmosphereSeconds);
    this.story36CourseGroup.updateMatrixWorld(true);
  }

  private teardownStory36Layout(): void {
    // Dispose only scene-owned station holders before disposing the visual's own resources.
    for (const groupId of ['northKitchen', 'southKitchen', 'supplyPlatform'] as const) {
      for (const spec of STORY36_LOCAL_STATIONS_BY_GROUP[groupId]) {
        const holder = this.stationObjects.get(spec.stationId);
        if (holder) {
          holder.removeFromParent();
          this.disposeObject(holder);
        }
        this.crateBadgeMaterials.delete(spec.stationId);
        this.stationAnchors.delete(spec.stationId);
        this.stationObjects.delete(spec.stationId);
      }
    }
    if (!this.isExtinguisherCourseActive()) this.releaseExtinguisherVisual();
    if (this.story36Visual) {
      this.story36Visual.dispose();
      this.story36Visual.root.removeFromParent();
      this.story36Visual = null;
    }
    while (this.story36CourseGroup.children.length > 0) {
      const child = this.story36CourseGroup.children[0];
      this.disposeObject(child);
      this.story36CourseGroup.remove(child);
    }
  }

  public setSurf34CourseActive(active: boolean): void {
    if (active === this.surf34CourseActive && (!active || this.surf34Visual)) {
      this.surf34CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.surf34CourseActive = active;
    this.surf34CourseGroup.visible = active;
    if (active) this.buildSurf34Layout();
    else this.teardownSurf34Layout();
    this.syncCourseGroupVisibility();
  }

  /** Applies a caller-owned round time to the wave, belts, wind and matching station phase. */
  public setSurf34TimelineTime(simulationSeconds: number): Surf34WaveSnapshot {
    if (Number.isFinite(simulationSeconds)) this.surf34ElapsedSeconds = Math.max(0, simulationSeconds);
    const snapshot = getSurf34WaveSnapshot(this.surf34ElapsedSeconds);
    this.surf34Visual?.setWaveSnapshot(snapshot);
    if (this.surf34CourseActive) this.applySurf34StationPlacements(snapshot);
    return snapshot;
  }

  private buildSurf34Layout(): void {
    this.teardownSurf34Layout();
    const visual = new SurfStory34WaveVisual();
    this.surf34Visual = visual;
    this.surf34CourseGroup.add(visual.root);
    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    for (const station of SURF34_ALL_STATIONS_HOME) {
      this.mountCourseStationHolder(
        this.surf34CourseGroup,
        station.stationId,
        station.simKind,
        station.equipmentKey,
        station.position,
        station.workPoint[1] - station.position[1],
        station.rotationY ?? 0,
        SURF34_GRID_STEP_DEV,
        boundsBox,
        boundsSize,
        undefined,
        station.dlcAssetId
      );
      const holder = this.stationObjects.get(station.stationId);
      const anchor = this.stationAnchors.get(station.stationId);
      if (holder) this.surf34StationHolders.set(station.stationId, holder);
      if (anchor) this.surf34StationAnchors.set(station.stationId, anchor);
    }
    this.setSurf34TimelineTime(this.surf34ElapsedSeconds);
    this.surf34CourseGroup.updateMatrixWorld(true);
  }

  private applySurf34StationPlacements(snapshot: Surf34WaveSnapshot): void {
    const placements = surf34StationsForPhase(snapshot.phase, snapshot.phaseSeconds);
    const byId = new Map<string, Kitchen34StationPlacement>();
    for (const placement of placements) byId.set(placement.stationId, placement);
    for (const [stationId, holder] of this.surf34StationHolders) {
      const placement = byId.get(stationId);
      if (!placement) {
        holder.visible = false;
        continue;
      }
      holder.visible = true;
      holder.position.set(placement.position[0], placement.position[1], placement.position[2]);
      holder.rotation.y = placement.rotationY ?? 0;
      const model = holder.children.find((child) => child.name === `${stationId}_model`);
      if (model) model.rotation.y = 0;
    }
    this.surf34CourseGroup.updateMatrixWorld(true);
  }

  private teardownSurf34Layout(): void {
    for (const [stationId, holder] of this.surf34StationHolders) {
      const anchor = this.surf34StationAnchors.get(stationId) ?? this.stationAnchors.get(stationId);
      if (anchor) {
        this.rootGroup.updateMatrixWorld(true);
        const entityObjects = new Set([...this.entityMeshes.values()].map((entry) => entry.obj));
        const anchoredEntities: THREE.Object3D[] = [];
        anchor.traverse((child) => {
          if (entityObjects.has(child)) anchoredEntities.push(child);
        });
        for (const entity of anchoredEntities) this.entitiesGroup.attach(entity);
        for (const child of [...anchor.children]) child.removeFromParent();
        anchor.removeFromParent();
      }
      const model = holder.children.find((child) => child.name === `${stationId}_model`);
      if (model) {
        model.removeFromParent();
        this.disposeObject(model);
      }
      holder.removeFromParent();
      this.crateBadgeMaterials.delete(stationId);
      this.surf34StationAnchors.delete(stationId);
      this.stationAnchors.delete(stationId);
      this.stationObjects.delete(stationId);
    }
    this.surf34StationHolders.clear();
    this.surf34StationAnchors.clear();
    if (this.surf34Visual) {
      this.surf34Visual.dispose();
      this.surf34Visual.root.removeFromParent();
      this.surf34Visual = null;
    }
    while (this.surf34CourseGroup.children.length > 0) {
      const child = this.surf34CourseGroup.children[0];
      this.disposeObject(child);
      this.surf34CourseGroup.remove(child);
    }
  }

  public setStory41CourseActive(active: boolean): void {
    if (active === this.story41CourseActive && (!active || this.story41Visual)) {
      this.story41CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.story41CourseActive = active;
    this.story41CourseGroup.visible = active;
    if (active) this.buildStory41Layout();
    else this.teardownStory41Layout();
    this.syncCourseGroupVisibility();
  }

  public setStory41State(
    vehicles: readonly KitchenTrafficVehiclePose[],
    items: readonly Story41BeltItemPose[],
    elapsedSeconds: number
  ): void {
    this.story41LastVehicles = vehicles.map((vehicle) => ({ ...vehicle }));
    this.story41LastItems = items.map((item) => ({ ...item }));
    if (Number.isFinite(elapsedSeconds)) this.story41ElapsedSeconds = elapsedSeconds;
    if (this.story41Visual) {
      this.story41Visual.setVehicles(this.story41LastVehicles);
      this.story41Visual.setSimulationTime(this.story41ElapsedSeconds);
      const lights = sampleStory41TrafficLights(this.story41ElapsedSeconds);
      this.story41Visual.setTrafficLightAspects([lights.northbound, lights.southbound]);
    }
    this.syncStory41BeltItems(this.story41LastItems);
  }

  private buildStory41Layout(): void {
    this.teardownStory41Layout();
    const visual = new Story41StreetVisual();
    this.story41Visual = visual;
    this.story41CourseGroup.add(visual.root, this.story41BeltItemsGroup);

    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    for (const spec of STORY41_STATIONS_DEV) {
      const doubleModel = (
        STORY41_DOUBLE_SPAN_MODELS_DEV as Readonly<
          Record<string, { readonly spanX: number; readonly spanZ: number }>
        >
      )[spec.stationId];
      this.mountCourseStationHolder(
        this.story41CourseGroup,
        spec.stationId,
        spec.simKind,
        spec.equipmentKey,
        spec.position,
        spec.workPoint[1] - spec.position[1],
        spec.rotationY ?? 0,
        STORY41_GRID_STEP_DEV,
        boundsBox,
        boundsSize,
        doubleModel?.spanX
      );
      const holder = this.stationObjects.get(spec.stationId);
      if (holder) this.story41StationHolders.set(spec.stationId, holder);
    }
    this.mountCourseExtinguisher(this.story41CourseGroup, [
      STORY41_EXTINGUISHER_STAND_DEV.position[0],
      STORY41_EXTINGUISHER_STAND_DEV.position[2]
    ]);
    this.story41ExtinguisherRestAnchor = this.extinguisherRestAnchor;
    this.story41ExtinguisherFloorAnchor = this.extinguisherFloorAnchor;
    visual.setVehicles(this.story41LastVehicles);
    visual.setSimulationTime(this.story41ElapsedSeconds);
    const lights = sampleStory41TrafficLights(this.story41ElapsedSeconds);
    visual.setTrafficLightAspects([lights.northbound, lights.southbound]);
    this.syncStory41BeltItems(this.story41LastItems);
    this.story41CourseGroup.updateMatrixWorld(true);
  }

  private teardownStory41Layout(): void {
    for (const spec of STORY41_STATIONS_DEV) {
      const holder =
        this.story41StationHolders.get(spec.stationId) ??
        this.stationObjects.get(spec.stationId);
      if (holder) {
        holder.removeFromParent();
        this.disposeObject(holder);
      }
      this.story41StationHolders.delete(spec.stationId);
      this.crateBadgeMaterials.delete(spec.stationId);
      this.stationAnchors.delete(spec.stationId);
      this.stationObjects.delete(spec.stationId);
    }
    if (!this.isExtinguisherCourseActive()) this.releaseExtinguisherVisual();
    this.story41ExtinguisherRestAnchor?.removeFromParent();
    this.story41ExtinguisherFloorAnchor?.removeFromParent();
    this.story41ExtinguisherRestAnchor = null;
    this.story41ExtinguisherFloorAnchor = null;

    this.clearStory41BeltItems();
    this.story41BeltItemsGroup.removeFromParent();
    if (this.story41Visual) {
      this.story41Visual.dispose();
      this.story41Visual.root.removeFromParent();
      this.story41Visual = null;
    }
  }

  private syncStory41BeltItems(items: readonly Story41BeltItemPose[]): void {
    const library = this.library;
    if (!this.story41CourseActive || !this.story41Visual || !library) {
      this.clearStory41BeltItems();
      return;
    }
    const activeIds = new Set(items.map((item) => item.id));
    for (const [id, entry] of this.story41BeltItems) {
      const item = items.find((candidate) => candidate.id === id);
      if (activeIds.has(id) && item?.ingredientId === entry.ingredientId) continue;
      entry.object.removeFromParent();
      this.story41BeltItems.delete(id);
    }
    for (const item of items) {
      if (![item.x, item.y, item.z].every(Number.isFinite)) {
        throw new RangeError(`Story 4-1 belt item ${item.id} has a non-finite position`);
      }
      let entry = this.story41BeltItems.get(item.id);
      if (!entry) {
        const ingredientId = STORY41_SUPPLY_INGREDIENTS.find((id) => id === item.ingredientId);
        if (!ingredientId) {
          throw new Error(`Unsupported Story 4-1 belt ingredient: ${item.ingredientId}`);
        }
        const object = library.createIngredient(ingredientId, 'whole');
        object.name = `story41_belt_item_${item.id}`;
        object.scale.setScalar(0.35);
        this.story41BeltItemsGroup.add(object);
        entry = { ingredientId: item.ingredientId, object };
        this.story41BeltItems.set(item.id, entry);
      }
      entry.object.position.set(item.x, item.y, item.z);
    }
  }

  private clearStory41BeltItems(): void {
    for (const entry of this.story41BeltItems.values()) {
      entry.object.removeFromParent();
    }
    this.story41BeltItems.clear();
  }

  public setStory42CourseActive(active: boolean): void {
    if (active === this.story42CourseActive && (!active || this.story42Visual)) {
      this.story42CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.story42CourseActive = active;
    this.story42CourseGroup.visible = active;
    if (active) {
      this.buildStory42Layout();
    } else {
      this.story42LastOffsets = null;
      this.story42AtmosphereSeconds = 0;
      this.teardownStory42Layout();
    }
    this.syncCourseGroupVisibility();
  }

  public setStory42Poses(poses: Story42RaftPoseInput, simulationSeconds?: number): void {
    const rawOffsets = 'offsets' in poses ? poses.offsets : poses;
    const isValidOffset = (offset: Story42RaftOffset | undefined): offset is Story42RaftOffset =>
      Boolean(offset) &&
      Number.isFinite(offset!.x) &&
      Number.isFinite(offset!.y) &&
      Number.isFinite(offset!.z);
    if (!isValidOffset(rawOffsets?.northRaft) || !isValidOffset(rawOffsets?.southRaft)) return;
    const offsets: Readonly<Record<Story42RaftId, Story42RaftOffset>> = {
      northRaft: { x: rawOffsets.northRaft.x, y: rawOffsets.northRaft.y, z: rawOffsets.northRaft.z },
      southRaft: { x: rawOffsets.southRaft.x, y: rawOffsets.southRaft.y, z: rawOffsets.southRaft.z }
    };
    this.story42LastOffsets = offsets;
    if (simulationSeconds !== undefined && Number.isFinite(simulationSeconds)) {
      this.story42AtmosphereSeconds = simulationSeconds;
    }
    if (!this.story42Visual) return;
    this.story42Visual.setRaftPoses(offsets);
    if (simulationSeconds !== undefined && Number.isFinite(simulationSeconds)) {
      this.story42Visual.setSimulationTime(simulationSeconds);
    }
    this.story42CourseGroup.updateMatrixWorld(true);
  }

  public setStory42AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story42AtmosphereSeconds = simulationSeconds;
    this.story42Visual?.setSimulationTime(simulationSeconds);
  }

  private buildStory42Layout(): void {
    this.teardownStory42Layout();
    const visual = new Story42SwampRaftVisual();
    const offsets = this.story42LastOffsets ?? STORY42_RAFT_INITIAL_OFFSETS_DEV;
    this.story42CourseGroup.add(visual.root);
    this.story42Visual = visual;
    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    for (const raftId of [STORY42_RAFT_IDS.northRaft, STORY42_RAFT_IDS.southRaft] as const) {
      visual.setRaftPose(raftId, offsets[raftId]);
      for (const spec of STORY42_LOCAL_STATIONS_BY_RAFT[raftId]) {
        const doubleModel = (
          STORY42_DOUBLE_SPAN_MODELS_DEV as Readonly<
            Record<string, { readonly spanX: number; readonly spanZ: number }>
          >
        )[spec.stationId];
        this.mountCourseStationHolder(
          visual.raftRoots[raftId],
          spec.stationId,
          spec.simKind,
          spec.equipmentKey,
          [spec.localX, spec.localY, spec.localZ],
          spec.workY - spec.localY,
          spec.rotationY,
          STORY42_STATION_MODEL_TARGET_XZ_DEV,
          boundsBox,
          boundsSize,
          doubleModel?.spanX
        );
      }
    }
    visual.setSimulationTime(this.story42AtmosphereSeconds);
    this.story42CourseGroup.updateMatrixWorld(true);
  }

  private teardownStory42Layout(): void {
    for (const raftId of [STORY42_RAFT_IDS.northRaft, STORY42_RAFT_IDS.southRaft] as const) {
      for (const spec of STORY42_LOCAL_STATIONS_BY_RAFT[raftId]) {
        const holder = this.stationObjects.get(spec.stationId);
        if (holder) {
          holder.removeFromParent();
          this.disposeObject(holder);
        }
        this.crateBadgeMaterials.delete(spec.stationId);
        this.stationAnchors.delete(spec.stationId);
        this.stationObjects.delete(spec.stationId);
      }
    }
    if (this.story42Visual) {
      this.story42Visual.dispose();
      this.story42Visual.root.removeFromParent();
      this.story42Visual = null;
    }
    while (this.story42CourseGroup.children.length > 0) {
      const child = this.story42CourseGroup.children[0];
      this.disposeObject(child);
      this.story42CourseGroup.remove(child);
    }
  }

  public setStory43CourseActive(active: boolean): void {
    if (active === this.story43CourseActive && (!active || this.story43CourseGroup.children.length > 0)) {
      this.story43CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.story43CourseActive = active;
    this.story43CourseGroup.visible = active;
    if (active) {
      this.buildStory43Layout();
    } else {
      this.story43BeltTravel = {};
      this.story43CourseGroup.userData.beltTravel = this.story43BeltTravel;
      this.teardownStory43Layout();
    }
    this.syncCourseGroupVisibility();
  }

  public setStory43BeltTravel(travel: Readonly<Record<string, number>>): void {
    this.story43BeltTravel = { ...travel };
    this.story43CourseGroup.userData.beltTravel = this.story43BeltTravel;
  }

  public getStory43BeltTravel(): Readonly<Record<string, number>> {
    return this.story43BeltTravel;
  }

  private buildStory43Layout(): void {
    this.teardownStory43Layout();
    const floorVisual = new Story43FloorVisual();
    this.story43FloorVisual = floorVisual;
    this.story43CourseGroup.add(floorVisual.root);
    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    for (const spec of STORY43_STATIONS) {
      const doubleModel = (
        STORY43_DOUBLE_SPAN_MODELS_DEV as Readonly<
          Record<string, { readonly spanX: number; readonly spanZ: number }>
        >
      )[spec.stationId];
      const fitTargetSpanX = doubleModel ? Math.max(doubleModel.spanX, doubleModel.spanZ) : undefined;
      this.mountCourseStationHolder(
        this.story43CourseGroup,
        spec.stationId,
        spec.simKind,
        spec.equipmentKey,
        spec.position,
        spec.workPoint[1] - spec.position[1],
        spec.rotationY ?? 0,
        STORY43_STATION_MODEL_TARGET_XZ_DEV,
        boundsBox,
        boundsSize,
        fitTargetSpanX
      );
    }
    this.mountCourseExtinguisher(this.story43CourseGroup, STORY43_EXTINGUISHER_STAND_XZ_DEV);
    this.story43CourseGroup.userData.beltTravel = this.story43BeltTravel;
    this.story43CourseGroup.updateMatrixWorld(true);
    void this.mountStory43BeltTiles();
  }

  private teardownStory43Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    this.unmountStory43BeltTiles();
    if (this.story43FloorVisual) {
      this.story43FloorVisual.dispose();
      this.story43FloorVisual = null;
    }
    this.unmountStaticCourseStations(this.story43CourseGroup, STORY43_STATIONS);
  }

  /**
   * Lays `story43-belt-tile.glb` over the four conveyor segments (one tile per 0.7u cell, arrow
   * turned onto each segment's velocity). The course has no procedural belt or moving arrow to
   * replace, so the static chevrons stay visible; if the GLB fails nothing changes. Visual only.
   */
  private async mountStory43BeltTiles(): Promise<void> {
    const seq = ++this.story43BeltTileMountSeq;
    this.story43BeltTileLoad ??= loadStory43BeltTileAsset().then(
      (asset) => {
        if (this.world4GlbAssetsDisposed) {
          asset.dispose();
          return null;
        }
        this.story43BeltTileAsset = asset;
        return asset;
      },
      (error: unknown) => {
        console.warn('[Kitchen34InteractiveScene] Story 4-3 belt tile GLB unavailable; belts stay unskinned.', error);
        return null;
      }
    );
    const asset = await this.story43BeltTileLoad;
    if (!asset || asset.disposed || seq !== this.story43BeltTileMountSeq || !this.story43CourseActive) return;
    this.unmountStory43BeltTiles(false);
    const field = createStory43BeltTileField(asset, story43BeltTilePlacements(STORY43_CONVEYOR_SEGMENTS_DEV), {
      hideChevrons: false
    });
    if (!field) return;
    this.story43BeltTileField = field;
    this.story43CourseGroup.add(field.root);
    this.story43CourseGroup.userData.beltTileSource = 'glb';
  }

  private unmountStory43BeltTiles(cancelPending = true): void {
    if (cancelPending) this.story43BeltTileMountSeq += 1;
    this.story43BeltTileField?.dispose();
    this.story43BeltTileField = null;
    delete this.story43CourseGroup.userData.beltTileSource;
  }

  public setStory44CourseActive(active: boolean): void {
    if (active === this.story44CourseActive && (!active || this.story44CourseGroup.children.length > 0)) {
      this.story44CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.story44CourseActive = active;
    this.story44CourseGroup.visible = active;
    if (active) {
      this.buildStory44Layout();
    } else {
      this.story44BankOffsetsZ = STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV;
      this.teardownStory44Layout();
    }
    this.syncCourseGroupVisibility();
  }

  public setStory44BankOffsets(offsetsZ: Readonly<Record<Story44SlidingBankId, number>>): void {
    if (!offsetsZ || !Number.isFinite(offsetsZ.leftBank) || !Number.isFinite(offsetsZ.rightBank)) return;
    this.story44BankOffsetsZ = {
      leftBank: offsetsZ.leftBank,
      rightBank: offsetsZ.rightBank
    };
    this.story44LeftBankGroup.position.set(0, 0, offsetsZ.leftBank);
    this.story44RightBankGroup.position.set(0, 0, offsetsZ.rightBank);
    this.story44CourseGroup.updateMatrixWorld(true);
  }

  private buildStory44Layout(): void {
    this.teardownStory44Layout();
    const floorVisual = new Story44FloorVisual();
    this.story44FloorVisual = floorVisual;
    this.story44CourseGroup.add(floorVisual.root);
    this.story44LeftBankGroup.name = 'Kitchen34Story44LeftSlidingBank';
    this.story44RightBankGroup.name = 'Kitchen34Story44RightSlidingBank';
    this.story44LeftBankGroup.position.set(0, 0, this.story44BankOffsetsZ.leftBank);
    this.story44RightBankGroup.position.set(0, 0, this.story44BankOffsetsZ.rightBank);
    this.story44CourseGroup.add(this.story44LeftBankGroup, this.story44RightBankGroup);
    this.mountStory44RopeBridges();

    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    for (const spec of STORY44_FIXED_STATIONS_DEV) {
      const doubleModel = (
        STORY44_DOUBLE_SPAN_MODELS_DEV as Readonly<
          Record<string, { readonly spanX: number; readonly spanZ: number }>
        >
      )[spec.stationId];
      const fitTargetSpanX = doubleModel ? Math.max(doubleModel.spanX, doubleModel.spanZ) : undefined;
      this.mountCourseStationHolder(
        this.story44CourseGroup,
        spec.stationId,
        spec.simKind,
        spec.equipmentKey,
        spec.position,
        spec.workPoint[1] - spec.position[1],
        spec.rotationY ?? 0,
        STORY44_STATION_MODEL_TARGET_XZ_DEV,
        boundsBox,
        boundsSize,
        fitTargetSpanX
      );
    }

    const leftBankIds = new Set<string>(STORY44_SLIDING_BANKS_DEV.leftBank.stationIds);
    for (const spec of STORY44_MOVING_STATIONS_HOME_DEV) {
      const parentGroup = leftBankIds.has(spec.stationId)
        ? this.story44LeftBankGroup
        : this.story44RightBankGroup;
      this.mountCourseStationHolder(
        parentGroup,
        spec.stationId,
        spec.simKind,
        spec.equipmentKey,
        spec.position,
        spec.workPoint[1] - spec.position[1],
        spec.rotationY ?? 0,
        STORY44_STATION_MODEL_TARGET_XZ_DEV,
        boundsBox,
        boundsSize
      );
    }
    this.story44CourseGroup.updateMatrixWorld(true);
  }

  private teardownStory44Layout(): void {
    this.unmountStory44RopeBridges();
    if (this.story44FloorVisual) {
      this.story44FloorVisual.dispose();
      this.story44FloorVisual = null;
    }
    for (const group of [this.story44LeftBankGroup, this.story44RightBankGroup]) {
      while (group.children.length > 0) {
        const child = group.children[0];
        this.disposeObject(child);
        group.remove(child);
      }
      group.removeFromParent();
      group.position.set(0, 0, 0);
    }
    this.unmountStaticCourseStations(this.story44CourseGroup, STORY44_STATIONS_DEV);
  }

  /**
   * Mounts the Story 4-4 rope bridges (delivered GLB) over the two bridge floor areas.
   * The logic-side Story44SlidingCounters loads the same asset for clearance checks, but
   * its root is never attached to the rendered scene, so the bridges stayed invisible in
   * play (reference-diff: 4-4 rope bridges missing). Placements mirror the logic side:
   * STORY44_AREA_OFFSETS_DEV centres, tread top at y = 0.02 over the swamp river channel.
   */
  private mountStory44RopeBridges(): void {
    this.story44BridgeGroup.name = 'Kitchen34Story44RopeBridges';
    this.story44CourseGroup.add(this.story44BridgeGroup);
    const gen = ++this.story44BridgeLoadGen;
    void (async () => {
      let asset: Story44RopeBridgeAsset | null = null;
      try {
        asset = await loadStory44RopeBridgeAsset();
      } catch {
        return; // GLB unavailable: bridges stay absent, the course remains playable.
      }
      if (gen !== this.story44BridgeLoadGen || !this.story44CourseActive) {
        asset.dispose();
        return;
      }
      this.story44BridgeAsset = asset;
      for (const id of ['northBridge', 'southBridge'] as const) {
        const inst = asset.create();
        if (!inst) continue;
        const offset = STORY44_AREA_OFFSETS_DEV[id];
        inst.name = 's44_rope_bridge_' + id;
        inst.userData.story44RopeBridge = id;
        inst.userData.placementStatus = 'story44_rope_bridge_glb_mounted';
        inst.position.set(offset.x, 0.02, offset.z);
        this.story44BridgeGroup.add(inst);
      }
      this.story44CourseGroup.updateMatrixWorld(true);
    })();
  }

  private unmountStory44RopeBridges(): void {
    this.story44BridgeLoadGen += 1;
    this.story44BridgeGroup.removeFromParent();
    this.story44BridgeGroup.clear();
    if (this.story44BridgeAsset) {
      this.story44BridgeAsset.dispose();
      this.story44BridgeAsset = null;
    }
  }

  public setStory45CourseActive(active: boolean): void {
    if (active === this.story45CourseActive && (!active || this.story45Visual)) {
      this.story45CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.story45CourseActive = active;
    this.story45CourseGroup.visible = active;
    if (active) {
      this.buildStory45Layout();
    } else {
      this.story45ElapsedSeconds = 0;
      this.teardownStory45Layout();
    }
    this.syncCourseGroupVisibility();
  }

  public setStory45AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story45ElapsedSeconds = simulationSeconds;
    this.story45Visual?.update(simulationSeconds, { courseActive: this.story45CourseActive });
  }

  public getStory45EnvironmentLoadStatus(): Story45EnvLoadStatus | null {
    return this.story45Visual?.getEnvironmentLoadStatus() ?? null;
  }

  private buildStory45Layout(): void {
    this.teardownStory45Layout();
    const visual = new Story45KitchenVisual({
      stationLibrary: null
    });
    visual.activate(true);
    this.story45CourseGroup.add(visual.root);
    this.story45Visual = visual;
    this.mountStaticCourseStations(
      this.story45CourseGroup,
      STORY45_STATIONS_DEV,
      STORY45_GRID_STEP_DEV
    );
    visual.update(this.story45ElapsedSeconds, { courseActive: true });
    this.story45CourseGroup.updateMatrixWorld(true);
  }

  private teardownStory45Layout(): void {
    if (this.story45Visual) {
      this.story45Visual.dispose();
      this.story45Visual.root.removeFromParent();
      this.story45Visual = null;
    }
    this.unmountStaticCourseStations(this.story45CourseGroup, STORY45_STATIONS_DEV);
  }

  public setStory46CourseActive(active: boolean): void {
    if (active === this.story46CourseActive && (!active || this.story46Visual)) {
      this.story46CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.story46CourseActive = active;
    this.story46CourseGroup.visible = active;
    if (active) {
      this.buildStory46Layout();
    } else {
      this.story46ElapsedSeconds = 0;
      this.teardownStory46Layout();
    }
    this.syncCourseGroupVisibility();
  }

  public setStory46AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story46ElapsedSeconds = simulationSeconds;
    this.story46Visual?.update(simulationSeconds);
  }

  private buildStory46Layout(): void {
    this.teardownStory46Layout();
    const visual = new Story46MineKitchenVisual({ useExternalStations: true });
    visual.activate(true);
    this.story46CourseGroup.add(visual.root);
    this.story46Visual = visual;
    this.mountStaticCourseStations(
      this.story46CourseGroup,
      STORY46_STATIONS_DEV,
      STORY46_GRID_STEP_DEV
    );
    visual.update(this.story46ElapsedSeconds);
    this.story46CourseGroup.updateMatrixWorld(true);
  }

  private teardownStory46Layout(): void {
    if (this.story46Visual) {
      this.story46Visual.dispose();
      this.story46Visual.root.removeFromParent();
      this.story46Visual = null;
    }
    this.unmountStaticCourseStations(this.story46CourseGroup, STORY46_STATIONS_DEV);
  }

  /** Hangry Horde 1-2 roast kitchen (fixed stations; floors + oven/hearth glow from the visual). */
  public setHangryHorde12CourseActive(active: boolean): void {
    if (active === this.horde12CourseActive && (!active || this.horde12Visual)) {
      this.horde12CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.horde12CourseActive = active;
    this.horde12CourseGroup.visible = active;
    if (active) {
      this.buildHangryHorde12Layout();
    } else {
      this.horde12ElapsedSeconds = 0;
      this.teardownHangryHorde12Layout();
    }
    this.syncCourseGroupVisibility();
  }

  public setHangryHorde12AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.horde12ElapsedSeconds = simulationSeconds;
    this.horde12Visual?.update(simulationSeconds);
  }

  private buildHangryHorde12Layout(): void {
    this.teardownHangryHorde12Layout();
    const visual = new HangryHorde12KitchenVisual();
    this.horde12CourseGroup.add(visual.root);
    this.horde12Visual = visual;
    this.mountStaticCourseStations(
      this.horde12CourseGroup,
      HANGRY_HORDE12_STATIONS_DEV,
      HANGRY_HORDE12_GRID_STEP_DEV
    );
    visual.update(this.horde12ElapsedSeconds);
    this.horde12CourseGroup.updateMatrixWorld(true);
  }

  private teardownHangryHorde12Layout(): void {
    if (this.horde12Visual) {
      this.horde12Visual.dispose();
      this.horde12Visual.root.removeFromParent();
      this.horde12Visual = null;
    }
    this.unmountStaticCourseStations(this.horde12CourseGroup, HANGRY_HORDE12_STATIONS_DEV);
  }

  /** Surf 'n' Turf Kevin 1 pool kitchen (moored platform + dock bridges; water shimmer from the visual). */
  public setSurfKevin1CourseActive(active: boolean): void {
    if (active === this.surfKevin1CourseActive && (!active || this.surfKevin1Visual)) {
      this.surfKevin1CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.surfKevin1CourseActive = active;
    this.surfKevin1CourseGroup.visible = active;
    if (active) {
      this.buildSurfKevin1Layout();
    } else {
      this.surfKevin1ElapsedSeconds = 0;
      this.teardownSurfKevin1Layout();
    }
    this.syncCourseGroupVisibility();
  }

  public setSurfKevin1AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.surfKevin1ElapsedSeconds = simulationSeconds;
    this.surfKevin1Visual?.update(simulationSeconds);
  }

  private buildSurfKevin1Layout(): void {
    this.teardownSurfKevin1Layout();
    const visual = new SurfKevin1KitchenVisual();
    this.surfKevin1CourseGroup.add(visual.root);
    this.surfKevin1Visual = visual;
    this.mountStaticCourseStations(
      this.surfKevin1CourseGroup,
      SURF_KEVIN1_STATIONS_DEV,
      SURF_KEVIN1_GRID_STEP_DEV
    );
    visual.update(this.surfKevin1ElapsedSeconds);
    this.surfKevin1CourseGroup.updateMatrixWorld(true);
  }

  private teardownSurfKevin1Layout(): void {
    if (this.surfKevin1Visual) {
      this.surfKevin1Visual.dispose();
      this.surfKevin1Visual.root.removeFromParent();
      this.surfKevin1Visual = null;
    }
    this.unmountStaticCourseStations(this.surfKevin1CourseGroup, SURF_KEVIN1_STATIONS_DEV);
  }

  private hasActiveTableCourse(): boolean {
    for (const slot of Object.values(this.tableCourses)) {
      if (slot.active) return true;
    }
    return false;
  }

  public setTableCourseActive(activeKey: TableCourseVisualKey | null): void {
    for (const [key, slot] of Object.entries(this.tableCourses) as [TableCourseVisualKey, TableCourseSlot][]) {
      const active = key === activeKey;
      if (active === slot.active && (!active || slot.visual)) {
        slot.group.visible = active;
        continue;
      }
      slot.active = active;
      slot.group.visible = active;
      if (active) {
        this.buildTableCourseSlot(slot);
      } else {
        slot.elapsedSeconds = 0;
        this.teardownTableCourseSlot(slot);
      }
    }
    this.syncCourseGroupVisibility();
  }

  public setTableCourseAtmosphereTime(key: TableCourseVisualKey, simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    const slot = this.tableCourses[key];
    slot.elapsedSeconds = simulationSeconds;
    slot.visual?.update(simulationSeconds);
  }

  private buildTableCourseSlot(slot: TableCourseSlot): void {
    this.teardownTableCourseSlot(slot);
    const visual = slot.createVisual();
    slot.group.add(visual.root);
    slot.visual = visual;
    this.mountStaticCourseStations(slot.group, slot.stations, slot.gridStep);
    visual.update(slot.elapsedSeconds);
    slot.group.updateMatrixWorld(true);
  }

  private teardownTableCourseSlot(slot: TableCourseSlot): void {
    if (slot.visual) {
      slot.visual.dispose();
      slot.visual.root.removeFromParent();
      slot.visual = null;
    }
    this.unmountStaticCourseStations(slot.group, slot.stations);
  }

  /**
   * Story 5-1 canal raft course. Fixed bank stations mount on the course group; raft stations mount
   * raft-local into the adapter's `stationRoot`, so `setStory51RaftSnapshot` moves them with the
   * raft. Only existing assets: shared station equipment, the shipped Story 3-5 raft shell (stand-in
   * for the plank raft) and the shared extinguisher. No canal/bank environment model exists yet; the
   * base kitchen floor stays visible as on Story 4-3/4-4 (handoff item for Fubuki).
   */
  public setStory51CourseActive(active: boolean): void {
    if (active === this.story51CourseActive && (!active || this.story51Raft)) {
      this.story51CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.story51CourseActive = active;
    this.story51CourseGroup.visible = active;
    if (active) {
      this.buildStory51Layout();
    } else {
      this.story51LastSnapshot = null;
      this.teardownStory51Layout();
    }
    this.syncCourseGroupVisibility();
  }

  /** Raft offset + steering state from the controller's `Story51RaftRuntime`. */
  public setStory51RaftSnapshot(snapshot: Story51RaftSnapshot): void {
    if (!Number.isFinite(snapshot.offsetX)) return;
    this.story51LastSnapshot = snapshot;
    this.story51Raft?.applySnapshot(snapshot);
  }

  public getStory51RaftShellStatus(): ReturnType<Story51RaftSceneAdapter['getShellStatus']> | null {
    return this.story51Raft?.getShellStatus() ?? null;
  }

  private mountStory51Stations(
    parent: THREE.Group,
    stations: readonly Kitchen34StationPlacement[],
    boundsBox: THREE.Box3,
    boundsSize: THREE.Vector3
  ): void {
    for (const s of stations) {
      const span = STORY51_DOUBLE_SPAN_STATION_HALF_XZ_DEV[s.stationId];
      const fitTargetSpanX =
        span && s.simKind !== 'serving_station' ? Math.max(span[0], span[1]) * 2 : undefined;
      this.mountCourseStationHolder(
        parent,
        s.stationId,
        s.simKind,
        s.equipmentKey,
        s.position,
        s.workPoint[1] - s.position[1],
        s.rotationY ?? 0,
        STORY51_STATION_MODEL_TARGET_XZ_DEV,
        boundsBox,
        boundsSize,
        fitTargetSpanX,
        s.dlcAssetId
      );
    }
  }

  private buildStory51Layout(): void {
    this.teardownStory51Layout();
    const adapter = new Story51RaftSceneAdapter();
    adapter.mount(this.story51CourseGroup);
    this.story51Raft = adapter;
    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    this.mountStory51Stations(this.story51CourseGroup, STORY51_FIXED_STATIONS_DEV, boundsBox, boundsSize);
    this.mountStory51Stations(adapter.stationRoot, STORY51_RAFT_STATIONS_LOCAL_DEV, boundsBox, boundsSize);
    const stand = STORY51_FIXED_STATIONS_DEV.find((st) => st.stationId === STORY51_EXTINGUISHER_STAND_ID);
    if (stand) this.mountCourseExtinguisher(this.story51CourseGroup, [stand.position[0], stand.position[2]]);
    if (this.story51LastSnapshot) adapter.applySnapshot(this.story51LastSnapshot);
    this.story51CourseGroup.updateMatrixWorld(true);
  }

  private teardownStory51Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story51Raft) {
      // Station holders first (registry + GPU resources), then the adapter releases the shell asset.
      this.unmountStaticCourseStations(this.story51Raft.stationRoot, STORY51_RAFT_STATIONS_LOCAL_DEV);
      this.story51Raft.dispose();
      this.story51Raft = null;
    }
    this.unmountStaticCourseStations(this.story51CourseGroup, STORY51_FIXED_STATIONS_DEV);
  }

  /**
   * Story 5-2 balloon basket kitchen: shared station models on the course group (west hatch and
   * island sink fitted to their two-cell span) + the shared extinguisher. No basket/balloon/fire
   * environment model exists yet; the base kitchen floor stays visible (handoff item for Fubuki).
   */
  public setStory52CourseActive(active: boolean): void {
    if (active === this.story52CourseActive && (!active || this.story52CourseGroup.children.length > 0)) {
      this.story52CourseGroup.visible = active;
      this.syncCourseGroupVisibility();
      return;
    }
    this.story52CourseActive = active;
    this.story52CourseGroup.visible = active;
    if (active) this.buildStory52Layout();
    else {
      this.story52FireSnapshot = null;
      this.story52CourseGroup.userData.story52Fire = null;
      this.teardownStory52Layout();
    }
    this.syncCourseGroupVisibility();
  }

  /**
   * 5-2 fire hazard state from the controller each sim tick (`dtSec` drives the flame animation;
   * 0 on course sync). Burning stations show through `syncApplianceLoops`; floor cells, warnings,
   * health bars and the central burner through `Story52FireSceneAdapter`.
   */
  public setStory52FireSnapshot(snapshot: Story52FireSnapshot, dtSec = 0): void {
    this.story52FireSnapshot = snapshot;
    this.story52CourseGroup.userData.story52Fire = snapshot;
    const adapter = this.story52FireAdapter;
    if (!adapter) return;
    try {
      adapter.applySnapshot(snapshot, dtSec);
    } catch (error) {
      this.failStory52FireVisual(error);
    }
  }

  /**
   * True while burning floor cells are actually drawn. The controller only lets floor fire block
   * or push chefs when this is true, so a failed presenter never leaves invisible walls.
   */
  public isStory52FireVisible(): boolean {
    return this.story52CourseActive && this.story52FireVisualStatus === 'ready';
  }

  public getStory52FireVisualStatus(): 'inactive' | 'ready' | 'failed' {
    return this.story52FireVisualStatus;
  }

  private mountStory52FireAdapter(): void {
    this.disposeStory52FireAdapter();
    try {
      // Station fires already render through the shared appliance loop (controller merges the ids).
      const adapter = new Story52FireSceneAdapter({ includeStationFireLoops: false });
      adapter.mount(this.story52CourseGroup);
      this.story52FireAdapter = adapter;
      this.story52FireVisualStatus = 'ready';
      if (this.story52FireSnapshot) adapter.applySnapshot(this.story52FireSnapshot, 0);
    } catch (error) {
      this.failStory52FireVisual(error);
    }
  }

  private failStory52FireVisual(error: unknown): void {
    console.error('[Kitchen34InteractiveScene] Story 5-2 fire visual failed; floor fire will not block chefs:', error);
    this.disposeStory52FireAdapter();
    this.story52FireVisualStatus = 'failed';
  }

  private disposeStory52FireAdapter(): void {
    const adapter = this.story52FireAdapter;
    this.story52FireAdapter = null;
    this.story52FireVisualStatus = 'inactive';
    if (!adapter) return;
    try {
      adapter.dispose();
    } catch (error) {
      console.error('[Kitchen34InteractiveScene] Story 5-2 fire adapter dispose failed:', error);
      adapter.root.removeFromParent();
    }
  }

  public getStory52FireSnapshot(): Story52FireSnapshot | null {
    return this.story52FireSnapshot;
  }

  private buildStory52Layout(): void {
    this.teardownStory52Layout();
    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    const doubleModels = STORY52_DOUBLE_SPAN_MODELS_DEV as Readonly<
      Record<string, { readonly spanX: number; readonly spanZ: number }>
    >;
    for (const spec of STORY52_STATIONS_DEV) {
      const doubleModel = doubleModels[spec.stationId];
      const fitTargetSpanX = doubleModel ? Math.max(doubleModel.spanX, doubleModel.spanZ) : undefined;
      this.mountCourseStationHolder(
        this.story52CourseGroup,
        spec.stationId,
        spec.simKind,
        spec.equipmentKey,
        spec.position,
        spec.workPoint[1] - spec.position[1],
        spec.rotationY ?? 0,
        STORY52_STATION_MODEL_TARGET_XZ_DEV,
        boundsBox,
        boundsSize,
        fitTargetSpanX,
        spec.dlcAssetId
      );
    }
    const stand = STORY52_STATIONS_DEV.find((st) => st.stationId === STORY52_EXTINGUISHER_STAND_ID);
    if (stand) this.mountCourseExtinguisher(this.story52CourseGroup, [stand.position[0], stand.position[2]]);
    this.mountStory52FireAdapter();
    this.story52CourseGroup.updateMatrixWorld(true);
  }

  private teardownStory52Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    // The adapter owns its geometries/FX: release it (and detach its root) before the generic
    // course-group sweep disposes the remaining station holders.
    this.disposeStory52FireAdapter();
    this.unmountStaticCourseStations(this.story52CourseGroup, STORY52_STATIONS_DEV);
  }

  /** Story 2-6: fixed outer kitchen + rotating turntable bar (stations follow the visual groups). */
  public setStory26CourseActive(active: boolean): void {
    if (active === this.story26CourseActive && (!active || this.story26Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story26CourseActive = active;
    if (active) this.buildStory26Layout();
    else this.teardownStory26Layout();
    this.syncCourseGroupVisibility();
  }

  /** Turntable yaw about the Layout pivot (world origin); the bar stations ride the same group. */
  public setStory26TurntableAngle(yawRadians: number): void {
    if (!Number.isFinite(yawRadians)) return;
    this.story26Visual?.setTurntableAngle(yawRadians);
  }

  /** Atmosphere from the simulation runtime clock only (no own RAF/timer). */
  public setStory26AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story26Visual?.setAtmosphereTime(simulationSeconds);
  }

  private buildStory26Layout(): void {
    this.teardownStory26Layout();
    const visual = new Story26MineVisual();
    this.story26CourseGroup.add(visual.root);
    this.story26Visual = visual;
    this.story26FixedStationGroup.name = 'Kitchen34Story26FixedStations';
    this.story26TurntableStationGroup.name = 'Kitchen34Story26TurntableStations';
    visual.fixedKitchenGroup.add(this.story26FixedStationGroup);
    visual.turntableGroup.add(this.story26TurntableStationGroup);
    // Authored positions are world at yaw 0; the turntable group pivots at the Layout pivot (0, 0).
    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    for (const s of STORY26_STATIONS.filter((st) => !isStory26RotatingStation(st.stationId))) {
      const doubleModel = (
        STORY26_DOUBLE_SPAN_MODELS_DEV as Readonly<
          Record<string, { readonly spanX: number; readonly spanZ: number }>
        >
      )[s.stationId];
      const fitSpanX = doubleModel ? Math.max(doubleModel.spanX, doubleModel.spanZ) : undefined;
      this.mountCourseStationHolder(
        this.story26FixedStationGroup,
        s.stationId,
        s.simKind,
        s.equipmentKey,
        s.position,
        s.workPoint[1] - s.position[1],
        s.rotationY ?? 0,
        STORY26_STATION_MODEL_TARGET_XZ_DEV,
        boundsBox,
        boundsSize,
        fitSpanX
      );
    }
    this.mountStaticCourseStations(
      this.story26TurntableStationGroup,
      STORY26_STATIONS.filter((st) => isStory26RotatingStation(st.stationId)),
      STORY26_STATION_MODEL_TARGET_XZ_DEV
    );
    this.mountCourseExtinguisher(this.story26CourseGroup, STORY26_EXTINGUISHER_STAND_XZ_DEV);
  }

  private teardownStory26Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    // Our holders first (disposes procedural station meshes), then the visual's own resources.
    this.unmountStaticCourseStations(
      this.story26TurntableStationGroup,
      STORY26_STATIONS.filter((st) => isStory26RotatingStation(st.stationId))
    );
    this.unmountStaticCourseStations(
      this.story26FixedStationGroup,
      STORY26_STATIONS.filter((st) => !isStory26RotatingStation(st.stationId))
    );
    this.story26TurntableStationGroup.removeFromParent();
    this.story26FixedStationGroup.removeFromParent();
    if (this.story26Visual) {
      this.story26Visual.dispose();
      this.story26Visual = null;
    }
    // Remaining course children (extinguisher stand etc.).
    while (this.story26CourseGroup.children.length > 0) {
      const child = this.story26CourseGroup.children[0];
      this.disposeObject(child);
      this.story26CourseGroup.remove(child);
    }
  }

  /** Story 2-5: two fixed mine kitchens, world-coordinate stations and extinguisher stand. */
  public setStory25CourseActive(active: boolean): void {
    if (active === this.story25CourseActive && (!active || this.story25Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story25CourseActive = active;
    if (active) this.buildStory25Layout();
    else this.teardownStory25Layout();
    this.syncCourseGroupVisibility();
  }

  /** Atmosphere from the simulation runtime clock only (no own RAF/timer). */
  public setStory25AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story25Visual?.setAtmosphereTime(simulationSeconds);
  }

  /**
   * Cart rows: the cell station groups and the visual carts take the same train offset (X only,
   * no rotation). Offstage cells stay mounted; they are simply beyond the kitchen walls.
   */
  public setStory25CartTrainOffset(trainOffsetX: number): void {
    if (!Number.isFinite(trainOffsetX)) return;
    this.story25LeftCartGroup.position.set(story25RowShiftX('left', trainOffsetX), 0, 0);
    this.story25RightCartGroup.position.set(story25RowShiftX('right', trainOffsetX), 0, 0);
    this.syncStory25CartStationVisibility();
    this.story25Visual?.setCartRowsX(
      story25RowCenterX('left', trainOffsetX),
      story25RowCenterX('right', trainOffsetX)
    );
  }

  private syncStory25CartStationVisibility(): void {
    for (const group of [this.story25LeftCartGroup, this.story25RightCartGroup]) {
      const shiftX = group.position.x;
      for (const child of group.children) {
        child.visible = Math.abs(shiftX + child.position.x) < STORY25_CART_OCCLUDE_THRESHOLD_X_DEV;
      }
    }
  }

  private buildStory25Layout(): void {
    this.teardownStory25Layout();
    const visual = new Story25MineVisual(story25RowCenterX('left', 0), story25RowCenterX('right', 0));
    this.story25CourseGroup.add(visual.root);
    this.story25Visual = visual;
    this.story25LeftCartGroup.name = 'Kitchen34Story25LeftCartCells';
    this.story25RightCartGroup.name = 'Kitchen34Story25RightCartCells';
    this.story25LeftCartGroup.position.set(story25RowShiftX('left', 0), 0, 0);
    this.story25RightCartGroup.position.set(story25RowShiftX('right', 0), 0, 0);
    this.story25CourseGroup.add(this.story25LeftCartGroup, this.story25RightCartGroup);
    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();
    for (const s of STORY25_STATIONS) {
      const doubleModel = (
        STORY25_DOUBLE_SPAN_MODELS_DEV as Readonly<
          Record<string, { readonly spanX: number; readonly spanZ: number }>
        >
      )[s.stationId];
      const fitSpanX = doubleModel ? Math.max(doubleModel.spanX, doubleModel.spanZ) : undefined;
      this.mountCourseStationHolder(
        this.story25CourseGroup,
        s.stationId,
        s.simKind,
        s.equipmentKey,
        s.position,
        s.workPoint[1] - s.position[1],
        s.rotationY ?? 0,
        STORY25_STATION_MODEL_TARGET_XZ_DEV,
        boundsBox,
        boundsSize,
        fitSpanX
      );
    }
    this.mountStaticCourseStations(
      this.story25LeftCartGroup,
      STORY25_CART_CELL_STATIONS_HOME.filter((st) => isStory25LeftCartStation(st.stationId)),
      STORY25_STATION_MODEL_TARGET_XZ_DEV
    );
    this.mountStaticCourseStations(
      this.story25RightCartGroup,
      STORY25_CART_CELL_STATIONS_HOME.filter((st) => !isStory25LeftCartStation(st.stationId)),
      STORY25_STATION_MODEL_TARGET_XZ_DEV
    );
    const stand = STORY25_STATIONS.find((st) => st.stationId === STORY25_EXTINGUISHER_STAND_ID);
    if (stand) this.mountCourseExtinguisher(this.story25CourseGroup, [stand.position[0], stand.position[2]]);
    this.syncStory25CartStationVisibility();
  }

  private teardownStory25Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story25Visual) {
      // The visual owns its geometry/material and detaches its own root.
      this.story25Visual.dispose();
      this.story25Visual = null;
    }
    for (const [group, left] of [
      [this.story25LeftCartGroup, true],
      [this.story25RightCartGroup, false]
    ] as const) {
      this.unmountStaticCourseStations(
        group,
        STORY25_CART_CELL_STATIONS_HOME.filter((st) => isStory25LeftCartStation(st.stationId) === left)
      );
      group.removeFromParent();
      group.position.set(0, 0, 0);
    }
    this.unmountStaticCourseStations(this.story25CourseGroup, STORY25_STATIONS);
  }

  /** Story 2-4: fixed mine ledges + bridge, world-coordinate stations and extinguisher stand. */
  public setStory24CourseActive(active: boolean): void {
    if (active === this.story24CourseActive && (!active || this.story24Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story24CourseActive = active;
    if (active) this.buildStory24Layout();
    else this.teardownStory24Layout();
    this.syncCourseGroupVisibility();
  }

  /** Mine lamp warmth from the simulation runtime clock only (no own RAF/timer). */
  public setStory24AtmosphereTime(simulationSeconds: number): void {
    if (!Number.isFinite(simulationSeconds)) return;
    this.story24Visual?.setAtmosphereTime(simulationSeconds);
  }

  private buildStory24Layout(): void {
    this.teardownStory24Layout();
    const visual = new Story24MineVisual();
    this.story24CourseGroup.add(visual.root);
    this.story24Visual = visual;
    this.mountStaticCourseStations(
      this.story24CourseGroup,
      STORY24_STATIONS,
      STORY24_STATION_MODEL_TARGET_XZ_DEV
    );
    this.mountCourseExtinguisher(this.story24CourseGroup, STORY24_EXTINGUISHER_STAND_XZ_DEV);
  }

  private teardownStory24Layout(): void {
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story24Visual) {
      // The visual owns its geometry/material pools and detaches its own root.
      this.story24Visual.dispose();
      this.story24Visual = null;
    }
    this.unmountStaticCourseStations(this.story24CourseGroup, STORY24_STATIONS);
  }

  public setStory23CourseActive(active: boolean): void {
    if (active === this.story23CourseActive && (!active || this.story23Visual)) {
      this.syncCourseGroupVisibility();
      return;
    }
    this.story23CourseActive = active;
    if (active) this.buildStory23Layout();
    else this.teardownStory23Layout();
    this.syncCourseGroupVisibility();
  }

  public setStory23State(shuttleX: number, skyTravel: number): void {
    this.story23Visual?.setShuttleX(shuttleX);
    this.story23Visual?.setSkyTravel(skyTravel);
  }

  private buildStory23Layout(): void {
    this.teardownStory23Layout();
    const initialShuttleX = new Story23ServiceShuttleMotion().getShuttleX();
    const visual = new Story23SkyVisual(initialShuttleX);
    this.story23CourseGroup.add(visual.root);
    this.story23Visual = visual;
    this.attachStory21RaftStations(
      visual.leftKitchenGroup,
      STORY23_LEFT_LOCAL_SPECS,
      STORY23_STATION_MODEL_TARGET_XZ_DEV
    );
    this.attachStory21RaftStations(
      visual.rightKitchenGroup,
      STORY23_RIGHT_LOCAL_SPECS,
      STORY23_STATION_MODEL_TARGET_XZ_DEV
    );
    this.attachStory21RaftStations(
      visual.shuttleGroup,
      STORY23_SHUTTLE_LOCAL_SPECS,
      STORY23_STATION_MODEL_TARGET_XZ_DEV
    );
    visual.leftKitchenGroup.add(
      this.createSkyBurnerProp(
        's23_left_burner_prop',
        STORY23_LEFT_BURNER_LOCAL_XZ_DEV[0],
        STORY23_LEFT_BURNER_LOCAL_XZ_DEV[1]
      )
    );
    visual.rightKitchenGroup.add(
      this.createSkyBurnerProp(
        's23_right_burner_prop',
        STORY23_RIGHT_BURNER_LOCAL_XZ_DEV[0],
        STORY23_RIGHT_BURNER_LOCAL_XZ_DEV[1]
      )
    );
    this.mountCourseExtinguisher(this.story23CourseGroup, STORY23_EXTINGUISHER_STAND_XZ_DEV);
  }

  private teardownStory23Layout(): void {
    for (const spec of [
      ...STORY23_LEFT_LOCAL_SPECS,
      ...STORY23_RIGHT_LOCAL_SPECS,
      ...STORY23_SHUTTLE_LOCAL_SPECS
    ]) {
      this.crateBadgeMaterials.delete(spec.stationId);
      this.stationAnchors.delete(spec.stationId);
      this.stationObjects.delete(spec.stationId);
    }
    if (!this.isExtinguisherCourseActive()) {
      this.releaseExtinguisherVisual();
    }
    if (this.story23Visual) {
      this.story23Visual.dispose();
      this.story23Visual = null;
    }
    while (this.story23CourseGroup.children.length > 0) {
      const child = this.story23CourseGroup.children[0];
      this.disposeObject(child);
      this.story23CourseGroup.remove(child);
    }
  }

  /** Reuses the base library equipment model for a station (procedural fallback when absent). */
  private createCourseStationModel(
    equipmentKey: Kitchen34StationPlacement['equipmentKey'],
    simKind?: StationKind,
    dlcAssetId?: Kitchen34StationPlacement['dlcAssetId']
  ): THREE.Object3D {
    if (dlcAssetId && this.dlcLibrary) {
      try {
        return this.dlcLibrary.createEquipment(dlcAssetId);
      } catch {
        // procedural below
      }
    }
    if (simKind === 'trash_bin' && this.dlcLibrary) {
      try {
        return this.dlcLibrary.createEquipment('trash_bin');
      } catch {
        // fallback below
      }
    }
    if (simKind !== 'trash_bin' && this.library && isBaseEquipmentKey(equipmentKey)) {
      try {
        return this.library.createEquipment(equipmentKey);
      } catch {
        // procedural below
      }
    }
    const group = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.8, 0.68),
      new THREE.MeshStandardMaterial({
        color: simKind === 'trash_bin' ? '#991b1b' : '#8f6543',
        roughness: 0.65
      })
    );
    box.userData.proceduralOwned = true;
    box.position.y = 0.4;
    group.add(box);
    if (simKind === 'trash_bin') {
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.2, 0.12, 12),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 })
      );
      rim.userData.proceduralOwned = true;
      rim.position.y = 0.86;
      group.add(rim);
    }
    return group;
  }

  private attachCourseCrateBadge(holder: THREE.Group, stationId: string, simKind: StationKind): void {
    if (simKind !== 'ingredient_crate') return;
    const badgeMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.5 });
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), badgeMat);
    badge.userData.proceduralOwned = true;
    badge.position.set(0, crateBadgeCenterY(holder), 0);
    badgeMat.userData.crateBadgeMesh = badge;
    this.registerCrateDisplay(holder, badge, badgeMat);
    holder.add(badge);
    this.crateBadgeMaterials.set(stationId, badgeMat);
  }

  /**
   * Remembers a crate's baked lettuce meshes (equipment.glb) next to its badge. The state rides on
   * the badge material's userData, so every existing crateBadgeMaterials cleanup path also drops it.
   */
  private registerCrateDisplay(parent: THREE.Object3D, badge: THREE.Mesh, badgeMat: THREE.Material): void {
    const lettuce: THREE.Mesh[] = [];
    parent.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh === badge || !mesh.isMesh) return;
      if (meshHasMaterialNamed(mesh, CRATE_BAKED_LETTUCE_MATERIALS)) lettuce.push(mesh);
    });
    // Hidden until the crate's ingredient is known to be lettuce (never on fish/rice/… crates).
    for (const mesh of lettuce) mesh.visible = false;
    const state: CrateDisplayState = { parent, badge, lettuce, icon: null, iconKey: null };
    badgeMat.userData.crateDisplay = state;
  }

  /** Miniature of the crate's real ingredient inside the wooden rim (library clone, fitted). */
  private rebuildCrateIcon(display: CrateDisplayState, ingredientId: string): void {
    if (display.icon) {
      display.icon.removeFromParent();
      this.disposeObject(display.icon);
      display.icon = null;
    }
    const baseLib = BASE_22_ID_SET.has(ingredientId) ? this.library : null;
    const dlcLib = !baseLib && DLC_31_ID_SET.has(ingredientId) ? this.dlcIngredientLibrary : null;
    // No library for it yet (e.g. DLC ingredients attach later): keep the colour badge and retry.
    if (!baseLib && !dlcLib) {
      display.iconKey = null;
      return;
    }
    display.iconKey = ingredientId;
    let clone: THREE.Object3D | null = null;
    try {
      clone = baseLib
        ? baseLib.createIngredient(ingredientId as never, 'whole' as IngredientLook)
        : dlcLib!.createIngredient(ingredientId as DlcIngredientId, 'whole');
    } catch {
      clone = null;
    }
    if (!clone) return;

    const wrap = new THREE.Group();
    wrap.name = `crate_icon_${ingredientId}`;
    wrap.add(clone);
    clone.updateWorldMatrix(true, true);
    const size = new THREE.Vector3();
    const raw = new THREE.Box3().setFromObject(clone);
    if (raw.isEmpty()) return;
    raw.getSize(size);
    const floor = materialBoundsIn(display.parent, CRATE_FLOOR_MATERIAL, display.parent);
    const footprintLimit = floor
      ? Math.min(CRATE_ICON_MAX_FOOTPRINT, (floor.max.x - floor.min.x) * 0.66, (floor.max.z - floor.min.z) * 0.66)
      : CRATE_ICON_MAX_FOOTPRINT;
    const footprint = Math.max(size.x, size.z, 1e-4);
    const fit = Math.min(footprintLimit / footprint, CRATE_ICON_MAX_HEIGHT / Math.max(size.y, 1e-4));
    clone.scale.multiplyScalar(fit);
    clone.updateWorldMatrix(true, true);
    const fitted = new THREE.Box3().setFromObject(clone);
    const center = new THREE.Vector3();
    fitted.getCenter(center);
    const baseY = floor ? floor.max.y + 0.002 : CRATE_ICON_FALLBACK_FLOOR_Y;
    const floorCenterX = floor ? (floor.min.x + floor.max.x) / 2 : 0;
    const floorCenterZ = floor ? (floor.min.z + floor.max.z) / 2 : 0;
    clone.position.x += floorCenterX - center.x;
    clone.position.z += floorCenterZ - center.z;
    clone.position.y += baseY - fitted.min.y;
    clone.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = true;
      }
    });
    display.parent.add(wrap);
    display.icon = wrap;
  }

  /**
   * Visual top of the support an item rests on (crate floor / return pad), in world Y, or null.
   * Work points of these stations sit under the model surface (crate 0.80 vs floor 0.85, return
   * 0.84 vs pad 0.845), which sank items into the model.
   */
  private stationSupportTopY(stationId: string, kind: StationKind): number | null {
    const materialName =
      kind === 'ingredient_crate' ? CRATE_FLOOR_MATERIAL : kind === 'return_station' ? RETURN_PAD_MATERIAL : null;
    if (!materialName) return null;
    const holder = this.stationObjects.get(stationId);
    if (!holder) return null;
    // Measured every call (few items rest on crates/returns): stations on moving platforms stay right.
    const bounds = materialBoundsIn(holder, materialName, this.entitiesGroup);
    return bounds ? bounds.max.y + 0.002 : null;
  }

  private buildIslandLayout(): void {
    this.teardownIslandLayout();
    const visual = new RotatingIslandVisual();
    visual.root.position.set(ISLAND_CENTER_XZ[0], 0, ISLAND_CENTER_XZ[1]);
    this.islandCourseGroup.add(visual.root);
    this.islandVisual = visual;
    for (const spec of ISLAND_SLOT_SPECS) {
      const anchor = visual.getStationAnchor(spec.slot);
      // Equipment sits on the deck; the anchor itself (y 0.8) is the work surface.
      const holder = new THREE.Group();
      holder.name = `${spec.stationId}_model`;
      holder.position.y = -anchor.position.y;
      holder.add(this.createCourseStationModel(spec.equipmentKey, spec.simKind));
      this.attachCourseCrateBadge(holder, spec.stationId, spec.simKind);
      anchor.add(holder);
      this.stationAnchors.set(spec.stationId, anchor);
      this.stationObjects.set(spec.stationId, anchor);
    }
    for (const s of ISLAND_FIXED_STATIONS) {
      const holder = new THREE.Group();
      holder.name = s.stationId;
      holder.position.set(s.position[0], s.position[1], s.position[2]);
      holder.add(this.createCourseStationModel(s.equipmentKey, s.simKind));
      this.attachCourseCrateBadge(holder, s.stationId, s.simKind);
      const anchor = new THREE.Group();
      anchor.name = `fx_anchor_${s.stationId}`;
      anchor.position.y = s.workPoint[1];
      holder.add(anchor);
      this.islandCourseGroup.add(holder);
      this.stationAnchors.set(s.stationId, anchor);
      this.stationObjects.set(s.stationId, holder);
    }
  }

  private syncShuttleMovingFallbackVisibility(visible: boolean): void {
    for (const modelWrap of this.shuttleMovingFallbackModels) {
      modelWrap.visible = visible;
    }
  }

  private buildShuttleLayout(): void {
    this.teardownShuttleLayout();
    const visual = new ShuttlePlatformVisual(SHUTTLE_PLATFORM_CONFIG_DEV.from.z, {
      onGlbStatusChange: (status) => {
        if (this.shuttleVisual === visual) {
          this.syncShuttleMovingFallbackVisibility(status !== 'loaded');
        }
      }
    });
    this.shuttleCourseGroup.add(visual.root);
    this.shuttleVisual = visual;

    for (const s of SHUTTLE_FIXED_STATIONS) {
      const holder = new THREE.Group();
      holder.name = s.stationId;
      holder.position.set(s.position[0], s.position[1], s.position[2]);
      holder.add(this.createCourseStationModel(s.equipmentKey, s.simKind));
      this.attachCourseCrateBadge(holder, s.stationId, s.simKind);
      const anchor = new THREE.Group();
      anchor.name = `fx_anchor_${s.stationId}`;
      anchor.position.y = s.workPoint[1];
      holder.add(anchor);
      this.shuttleCourseGroup.add(holder);
      this.stationAnchors.set(s.stationId, anchor);
      this.stationObjects.set(s.stationId, holder);
    }

    for (const eq of SHUTTLE_LOCAL_EQUIPMENT_SPECS) {
      const anchor = visual.registerAnchor(eq.stationId, true, eq.localX, eq.workY, eq.localZ);
      const modelWrap = new THREE.Group();
      modelWrap.name = `${eq.stationId}_model`;
      modelWrap.position.y = -eq.workY;
      modelWrap.add(this.createCourseStationModel(eq.equipmentKey, eq.simKind));
      anchor.add(modelWrap);
      this.shuttleMovingFallbackModels.push(modelWrap);
      this.stationAnchors.set(eq.stationId, anchor);
      this.stationObjects.set(eq.stationId, anchor);
    }

    for (const ep of SHUTTLE_BELT_ENDPOINT_SPECS) {
      const anchor = visual.registerAnchor(ep.stationId, true, ep.localX, ep.workY, ep.localZ);
      this.stationAnchors.set(ep.stationId, anchor);
      this.stationObjects.set(ep.stationId, anchor);
    }

    // Keep fallback sink/boards visible immediately until candidate HERO_KevinPlatform finishes loading.
    this.syncShuttleMovingFallbackVisibility(!visual.isCandidateLoaded());
  }

  private teardownShuttleLayout(): void {
    for (const modelWrap of this.shuttleMovingFallbackModels) {
      this.disposeObject(modelWrap);
      modelWrap.removeFromParent();
    }
    this.shuttleMovingFallbackModels.length = 0;
    for (const s of SHUTTLE_FIXED_STATIONS) {
      this.crateBadgeMaterials.delete(s.stationId);
      this.stationAnchors.delete(s.stationId);
      this.stationObjects.delete(s.stationId);
    }
    for (const eq of SHUTTLE_LOCAL_EQUIPMENT_SPECS) {
      this.stationAnchors.delete(eq.stationId);
      this.stationObjects.delete(eq.stationId);
    }
    for (const ep of SHUTTLE_BELT_ENDPOINT_SPECS) {
      this.stationAnchors.delete(ep.stationId);
      this.stationObjects.delete(ep.stationId);
    }
    if (this.shuttleVisual) {
      this.shuttleVisual.dispose();
      this.shuttleVisual = null;
    }
    while (this.shuttleCourseGroup.children.length > 0) {
      const child = this.shuttleCourseGroup.children[0];
      this.disposeObject(child);
      this.shuttleCourseGroup.remove(child);
    }
  }

  private attachStory15LocalStations(
    visual: Story15GondolaVisual,
    zone: Story15DeckZone,
    specs: readonly Story15LocalStationSpec[]
  ): void {
    for (const spec of specs) {
      const anchor = visual.registerAnchor(spec.stationId, zone, spec.localX, spec.workY, spec.localZ);
      const modelWrap = new THREE.Group();
      modelWrap.name = `${spec.stationId}_model`;
      modelWrap.position.y = -spec.workY;
      if (spec.rotationY) {
        modelWrap.rotation.y = spec.rotationY;
      }
      modelWrap.add(this.createCourseStationModel(spec.equipmentKey, spec.simKind));
      this.attachCourseCrateBadge(modelWrap, spec.stationId, spec.simKind);
      anchor.add(modelWrap);
      this.stationAnchors.set(spec.stationId, anchor);
      this.stationObjects.set(spec.stationId, anchor);
    }
  }

  private buildStory15Layout(): void {
    this.teardownStory15Layout();
    const visual = new Story15GondolaVisual(
      STORY15_PREP_BENCH_MOTION_DEV.from,
      STORY15_SERVING_DECK_MOTION_DEV.from
    );
    this.story15CourseGroup.add(visual.root);
    this.story15Visual = visual;

    for (const s of STORY15_MAIN_FIXED_STATIONS) {
      const holder = new THREE.Group();
      holder.name = s.stationId;
      holder.position.set(s.position[0], s.position[1], s.position[2]);
      const modelWrap = new THREE.Group();
      modelWrap.name = `${s.stationId}_model`;
      if (s.rotationY) {
        modelWrap.rotation.y = s.rotationY;
      }
      modelWrap.add(this.createCourseStationModel(s.equipmentKey, s.simKind));
      holder.add(modelWrap);
      this.attachCourseCrateBadge(modelWrap, s.stationId, s.simKind);
      const anchor = new THREE.Group();
      anchor.name = `fx_anchor_${s.stationId}`;
      anchor.position.y = s.workPoint[1];
      holder.add(anchor);
      this.story15CourseGroup.add(holder);
      this.stationAnchors.set(s.stationId, anchor);
      this.stationObjects.set(s.stationId, holder);
    }

    this.attachStory15LocalStations(visual, 'prep', STORY15_PREP_BENCH_SPECS);
    this.attachStory15LocalStations(visual, 'serving', STORY15_SERVING_DECK_LOCAL_SPECS);
  }

  private teardownStory15Layout(): void {
    for (const s of STORY15_MAIN_FIXED_STATIONS) {
      this.crateBadgeMaterials.delete(s.stationId);
      this.stationAnchors.delete(s.stationId);
      this.stationObjects.delete(s.stationId);
    }
    for (const spec of [...STORY15_PREP_BENCH_SPECS, ...STORY15_SERVING_DECK_LOCAL_SPECS]) {
      const anchor = this.stationAnchors.get(spec.stationId);
      const modelWrap = anchor?.getObjectByName(`${spec.stationId}_model`);
      if (modelWrap) {
        this.disposeObject(modelWrap);
        modelWrap.removeFromParent();
      }
      this.crateBadgeMaterials.delete(spec.stationId);
      this.stationAnchors.delete(spec.stationId);
      this.stationObjects.delete(spec.stationId);
    }
    if (this.story15Visual) {
      this.story15Visual.dispose();
      this.story15Visual = null;
    }
    while (this.story15CourseGroup.children.length > 0) {
      const child = this.story15CourseGroup.children[0];
      this.disposeObject(child);
      this.story15CourseGroup.remove(child);
    }
  }

  private teardownIslandLayout(): void {
    for (const spec of ISLAND_SLOT_SPECS) {
      const anchor = this.stationAnchors.get(spec.stationId);
      const model = anchor?.getObjectByName(`${spec.stationId}_model`);
      if (model) {
        this.disposeObject(model);
        model.removeFromParent();
      }
      this.crateBadgeMaterials.delete(spec.stationId);
      this.stationAnchors.delete(spec.stationId);
      this.stationObjects.delete(spec.stationId);
    }
    for (const s of ISLAND_FIXED_STATIONS) {
      this.crateBadgeMaterials.delete(s.stationId);
      this.stationAnchors.delete(s.stationId);
      this.stationObjects.delete(s.stationId);
    }
    if (this.islandVisual) {
      this.islandVisual.dispose();
      this.islandVisual = null;
    }
    while (this.islandCourseGroup.children.length > 0) {
      const child = this.islandCourseGroup.children[0];
      this.disposeObject(child);
      this.islandCourseGroup.remove(child);
    }
  }

  /** Smooth island angle (rotating stations follow via their anchors) and button press state. */
  public setIslandAngle(angleRadians: number, buttonPressed: boolean): void {
    this.islandVisual?.setAngle(angleRadians);
    this.islandVisual?.setButtonPressed(buttonPressed);
  }

  /** Shows/hides the campfire course stations. Called by the controller on every course change. */
  public setCampfireCourseActive(active: boolean): void {
    if (active === this.campfireCourseActive && (!active || this.campfireVisual)) return;
    this.campfireCourseActive = active;
    if (active) this.buildCampfireLayout();
    else this.teardownCampfireLayout();
  }

  private buildCampfireLayout(): void {
    this.teardownCampfireLayout();
    for (const s of KITCHEN34_CAMPFIRE_STATIONS) {
      const holder = new THREE.Group();
      holder.name = s.stationId;
      holder.position.set(s.position[0], s.position[1], s.position[2]);
      let anchor: THREE.Object3D;
      if (s.simKind === 'campfire') {
        const visual = new KitchenCampfireVisual();
        holder.add(visual.root);
        anchor = visual.workAnchor;
        this.campfireVisual = visual;
      } else {
        const isSupply = s.simKind === 'wood_supply';
        const base = new THREE.Mesh(
          isSupply ? new THREE.BoxGeometry(0.62, 0.7, 0.5) : new THREE.CylinderGeometry(0.26, 0.3, 0.5, 14),
          new THREE.MeshStandardMaterial({ color: isSupply ? '#6b4f35' : '#8a6a46', roughness: 0.85 })
        );
        base.userData.proceduralOwned = true;
        base.position.y = isSupply ? 0.35 : 0.25;
        holder.add(base);
        const frame = new THREE.Group();
        frame.name = `${s.stationId}_anchor`;
        frame.position.y = s.workPoint[1];
        holder.add(frame);
        anchor = frame;
        if (!isSupply) this.woodChopFx = new KitchenWoodChopFx(frame);
        // Reuse the DLC wood_log GLB: a small stack on the supply, one log on the chopping block.
        for (let i = 0; i < (isSupply ? 3 : 1); i += 1) {
          const log = this.createWoodLogVisual();
          if (!log) break;
          const spot = new THREE.Group();
          spot.position.set(isSupply ? (i - 1) * 0.16 : 0, 0, 0);
          frame.add(spot);
          this.restWoodLog(log, spot);
        }
      }
      this.campfireCourseGroup.add(holder);
      this.stationObjects.set(s.stationId, holder);
      this.stationAnchors.set(s.stationId, anchor);
    }
  }

  private teardownCampfireLayout(): void {
    for (const actorId of [...this.woodCarry.keys()]) this.syncWoodCarryVisual(null, undefined, actorId);
    this.removeBackpackVisual();
    if (this.woodChopFx) {
      this.woodChopFx.dispose();
      this.woodChopFx = null;
    }
    if (this.campfireVisual) {
      this.campfireVisual.dispose();
      this.campfireVisual = null;
    }
    for (const s of KITCHEN34_CAMPFIRE_STATIONS) {
      this.stationAnchors.delete(s.stationId);
      this.stationObjects.delete(s.stationId);
    }
    while (this.campfireCourseGroup.children.length > 0) {
      const child = this.campfireCourseGroup.children[0];
      this.disposeObject(child);
      this.campfireCourseGroup.remove(child);
    }
  }

  /** DLC wood_log GLB clone (library-owned geometry), or a procedural log when the pack is absent. */
  private createWoodLogVisual(): THREE.Object3D | null {
    if (this.dlcLibrary) {
      try {
        return this.dlcLibrary.createEquipment('wood_log');
      } catch {
        // procedural below
      }
    }
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.06, 0.34, 10),
      new THREE.MeshStandardMaterial({ color: '#7b5534', roughness: 0.9 })
    );
    log.userData.proceduralOwned = true;
    log.rotation.z = Math.PI / 2;
    log.position.y = 0.06;
    return log;
  }

  private restWoodLog(log: THREE.Object3D, surface: THREE.Object3D): void {
    if (this.dlcLibrary && !log.userData.proceduralOwned) {
      try {
        this.dlcLibrary.rest('wood_log', log, surface);
        return;
      } catch {
        // fall through
      }
    }
    surface.add(log);
  }

  /** One wood-chip burst at the chopping block (each successful chop hit). */
  public emitWoodChop(): void {
    this.woodChopFx?.emit();
  }

  /** Per-frame campfire visual: fuel state from the CampfireFuelModel and the frame dt. */
  public syncCampfireVisual(state: CampfireVisualState | null, dtSec: number): void {
    this.woodChopFx?.update(dtSec);
    if (!this.campfireVisual || !state) return;
    this.campfireVisual.setState(state);
    this.campfireVisual.update(dtSec);
  }

  /**
   * Carried wood on the chef's carry socket: a wood_log GLB (grip anchor), or for chopped wood a
   * smaller bundle of the same model. Hidden when there is no socket (headless).
   */
  public syncWoodCarryVisual(
    item: WoodCarryItem,
    carrySocket?: THREE.Object3D,
    actorId = 'chef_1'
  ): void {
    const current = this.woodCarry.get(actorId) ?? { obj: null, kind: null };
    if (item !== current.kind) {
      if (current.obj) {
        current.obj.removeFromParent();
        this.disposeObject(current.obj);
      }
      current.obj = null;
      current.kind = item;
      if (item === 'wood_log') {
        current.obj = this.createWoodLogVisual();
      } else if (item === 'chopped_wood') {
        const bundle = new THREE.Group();
        bundle.name = 'chopped_wood_bundle';
        for (const x of [-0.05, 0.05]) {
          const piece = this.createWoodLogVisual();
          if (!piece) continue;
          piece.scale.multiplyScalar(0.55);
          piece.position.x += x;
          bundle.add(piece);
        }
        current.obj = bundle;
      }
    }
    if (current.obj || current.kind) this.woodCarry.set(actorId, current);
    else this.woodCarry.delete(actorId);
    const obj = current.obj;
    if (!obj) return;
    if (!carrySocket) {
      obj.visible = false;
      return;
    }
    obj.visible = true;
    if (obj.parent === carrySocket) return;
    if (item === 'wood_log' && this.dlcLibrary && !obj.userData.proceduralOwned) {
      try {
        this.dlcLibrary.grip('wood_log', obj, carrySocket);
        return;
      } catch {
        // fall through
      }
    }
    carrySocket.add(obj);
    obj.position.set(0, 0.05, 0.08);
  }

  /**
   * Finished s'mores on plates. Variants come from the plate's contents (controller), not from
   * order matching; the visual rides on the plate object so it follows pick-up, put-down and serve.
   */
  public syncSmoreVisuals(variants: ReadonlyMap<string, SmoreVariant>): void {
    for (const [entityId, entry] of this.entityMeshes.entries()) {
      const variant = variants.get(entityId);
      if (!variant) {
        if (entry.smore) {
          entry.smore.visual.dispose();
          entry.smore = null;
        }
        continue;
      }
      if (entry.smore) {
        if (entry.smore.variant !== variant) {
          entry.smore.visual.setVariant(variant);
          entry.smore.variant = variant;
        }
        continue;
      }
      const visual = new KitchenSmoreVisual(variant);
      visual.root.position.y = 0.03;
      entry.obj.add(visual.root);
      entry.smore = { visual, variant };
    }
    // The s'more visual replaces the plate's ingredient tokens (no double drawing).
    for (const entry of this.entityMeshes.values()) {
      if (entry.dish) entry.dish.group.visible = entry.dish.itemCount > 0 && !entry.smore;
    }
  }

  /**
   * Backpack worn on a chef's back (two-chef campfire course). No backpack GLB exists in the
   * current packs, so this is a small procedural pack parented to the wearer's actor root.
   */
  public syncBackpackVisual(wearerRoot: THREE.Object3D | null, stockRatio: number): void {
    if (!wearerRoot) {
      this.removeBackpackVisual();
      return;
    }
    if (!this.backpackObj) {
      const pack = new THREE.Group();
      pack.name = 'ingredient_backpack';
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.4, 0.18),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.75 })
      );
      body.userData.proceduralOwned = true;
      const flap = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.08, 0.2),
        new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.7 })
      );
      flap.userData.proceduralOwned = true;
      flap.position.y = 0.22;
      const fill = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#f7efe9', roughness: 0.8 })
      );
      fill.userData.proceduralOwned = true;
      fill.name = 'ingredient_backpack_fill';
      fill.position.set(0, 0.27, 0);
      pack.add(body, flap, fill);
      this.backpackObj = pack;
    }
    if (this.backpackObj.parent !== wearerRoot) {
      wearerRoot.add(this.backpackObj);
      this.backpackObj.position.set(0, 1.0, -0.2);
    }
    const fill = this.backpackObj.getObjectByName('ingredient_backpack_fill');
    if (fill) fill.visible = stockRatio > 0;
  }

  private removeBackpackVisual(): void {
    if (!this.backpackObj) return;
    this.backpackObj.removeFromParent();
    this.disposeObject(this.backpackObj);
    this.backpackObj = null;
  }

  public syncBellowsVisual(
    heldByChef: boolean,
    handSocket?: THREE.Object3D,
    workActive = false
  ): void {
    const obj = this.bellowsObj;
    if (!obj || !this.dlcLibrary || !this.bellowsHookAnchor) {
      this.bellowsFx?.setActive(false);
      return;
    }
    const fxActive = heldByChef && workActive;
    try {
      if (heldByChef && handSocket) {
        if (obj.parent !== handSocket) this.dlcLibrary.grip('bellows', obj, handSocket);
        obj.visible = true;
      } else if (heldByChef) {
        obj.visible = false;
      } else {
        if (obj.parent !== this.bellowsHookAnchor) this.dlcLibrary.rest('bellows', obj, this.bellowsHookAnchor);
        obj.visible = true;
      }
      this.bellowsFx?.setActive(fxActive);
    } catch {
      obj.visible = !heldByChef;
      this.bellowsFx?.setActive(false);
    }
  }

  public getDispenserOutletObject(stationId: string, modifierId: DispenserModifierId): THREE.Object3D | null {
    return this.dispenserOutlets.get(stationId)?.get(modifierId) ?? null;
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
      this.releaseEntry(item);
    }
    this.entityMeshes.clear();
  }

  /**
   * Detaches an entity visual. Vessel GLB clones may be parented to a station anchor or the chef's
   * carry socket, so they are detached explicitly; only procedural meshes are disposed (the GLB
   * geometry/material stays owned by the vessel library).
   */
  private releaseEntry(entry: EntityVisualEntry): void {
    if (entry.smore) {
      entry.smore.visual.dispose();
      entry.smore = null;
    }
    if (entry.dish) {
      // Procedural content meshes are disposed; library clones only detach (shared resources).
      this.disposeObject(entry.dish.group);
      entry.dish.group.clear();
      entry.dish.group.removeFromParent();
      entry.dish = null;
    }
    if (entry.vessel) {
      this.disposeObject(entry.vessel.contentsGroup);
      entry.vessel.contentsGroup.clear();
      entry.vessel.contentsGroup.removeFromParent();
      entry.vessel.inst.removeFromParent();
    }
    this.disposeObject(entry.obj);
    entry.obj.removeFromParent();
    this.entitiesGroup.remove(entry.obj);
  }

  /** Creates a cup/grill_rack GLB clone with a contents frame, or null to use the procedural fallback. */
  private createVesselVisual(id: DlcVesselId): VesselVisual | null {
    const lib = this.dlcVesselLibrary;
    if (!lib) return null;
    let inst: THREE.Object3D;
    try {
      inst = lib.createVessel(id);
    } catch (err) {
      this.vesselCreateFailures += 1;
      this.vesselLastCreateError = err instanceof Error ? err.message : String(err);
      return null;
    }
    const contentsGroup = new THREE.Group();
    contentsGroup.name = `${id}_contents_display`;
    let contentsNode: THREE.Object3D;
    try {
      contentsNode = lib.point(id, inst, 'contents');
    } catch {
      // Manifest offset frame when the GLB node is missing (counted).
      const frame = new THREE.Group();
      frame.name = `${id}_contents`;
      const p = lib.manifest.vessels[id].points.contents;
      if (p) frame.position.set(p[0], p[1], p[2]);
      inst.add(frame);
      contentsNode = frame;
      this.vesselContentsAnchorFallbacks += 1;
    }
    contentsNode.add(contentsGroup);
    return { id, inst, contentsGroup, mode: null, surface: null, contentsSig: '', visualState: 'whole' };
  }

  /** rest() onto the station anchor (or the entity holder); grip() onto the carry socket while held. */
  private placeVessel(
    entry: EntityVisualEntry,
    ent: KitchenVisualEntityDescriptor,
    held: boolean,
    carrySocket: THREE.Object3D | undefined
  ): void {
    const v = entry.vessel;
    const lib = this.dlcVesselLibrary;
    if (!v || !lib) return;
    try {
      if (held && carrySocket) {
        if (v.mode !== 'grip' || v.surface !== carrySocket) {
          lib.grip(v.id, v.inst, carrySocket, 'carry_socket');
          v.mode = 'grip';
          v.surface = carrySocket;
        }
        return;
      }
      const stationAnchor =
        ent.ownerType === 'STATION_SLOT' && ent.ownerId ? this.stationAnchors.get(ent.ownerId) : undefined;
      const surface = stationAnchor ?? entry.obj;
      if (v.mode !== 'rest' || v.surface !== surface) {
        lib.rest(v.id, v.inst, surface);
        v.mode = 'rest';
        v.surface = surface;
      }
    } catch {
      // Keep the clone visible on its holder rather than losing it.
      if (v.inst.parent !== entry.obj) entry.obj.add(v.inst);
      v.mode = null;
      v.surface = null;
    }
  }

  /** Draws vessel contents at the `<id>_contents` anchor from controller-provided tokens. */
  public syncVesselContents(contents: VesselContentsTokens): void {
    for (const [entityId, entry] of this.entityMeshes.entries()) {
      const v = entry.vessel;
      if (!v) {
        // Plates, pots, pans, bowls, trays, … (and cups / grill racks without the GLB vessel).
        // Plated food (main's 2026-11-21 plate-contents fix) is drawn here too: the controller's
        // buildVesselContentsTokens hands every container's tokens, plates included, to the scene.
        if (entry.kind === 'container') this.syncDishContents(entry, contents.get(entityId) ?? []);
        continue;
      }
      const tokens = (contents.get(entityId) ?? []).map(stripContentStateSuffix);
      const look: ContractIngredientLook =
        v.visualState === 'ruined'
          ? 'ruined'
          : v.visualState === 'warning'
            ? 'warning'
            : v.id === 'grill_rack' && (v.visualState === 'cooking' || v.visualState === 'prepared')
              ? 'cooking'
              : 'prepared';
      const sig = `${tokens.join(',')}|${look}`;
      if (sig === v.contentsSig) continue;
      v.contentsSig = sig;
      this.disposeObject(v.contentsGroup);
      v.contentsGroup.clear();
      const count = tokens.length;
      const solidTokens = tokens.filter((token) => !isLiquidContentToken(token));
      let liquidLayer = 0;
      let solidIndex = 0;
      tokens.forEach((token) => {
        const item = this.createContentItem(token, look, v.id);
        if (isLiquidContentToken(token)) {
          // Liquid / sauce layers stack by their own height instead of sharing one slab.
          item.scale.y *= VESSEL_LIQUID_LAYER_SCALE;
          item.position.y += liquidLayer * VESSEL_LIQUID_LAYER_STEP;
          liquidLayer += 1;
        } else {
          const [ox, oy, oz] = vesselSolidOffset(v.id, solidIndex, solidTokens.length);
          item.position.x += ox;
          item.position.y += oy + (v.id === 'cup' ? liquidLayer * VESSEL_LIQUID_LAYER_STEP : 0);
          item.position.z += oz;
          solidIndex += 1;
        }
        v.contentsGroup.add(item);
      });
      v.contentsGroup.userData.itemCount = count;
    }
  }

  /**
   * Contents of a plain container (the simulation consumes ingredient entities that go in, so
   * this is the only place they are drawn). The group is a child of the container object, so it
   * follows the container in hand, on stations and when served.
   */
  private syncDishContents(entry: EntityVisualEntry, tokens: readonly string[]): void {
    const profile = DISH_CONTENTS_PROFILES[entry.itemKey ?? ''] ?? DEFAULT_DISH_CONTENTS_PROFILE;
    let dish = entry.dish ?? null;
    if (!dish) {
      if (tokens.length === 0) return;
      const group = new THREE.Group();
      group.name = `${entry.obj.name}_dish_contents`;
      dish = { group, sig: '', itemCount: 0 };
      entry.dish = dish;
    }
    if (dish.group.parent !== entry.obj) entry.obj.add(dish.group);
    const sig = tokens.join(',');
    if (sig !== dish.sig) {
      dish.sig = sig;
      this.disposeObject(dish.group);
      dish.group.clear();
      this.layoutDishContents(dish.group, tokens, profile);
      dish.itemCount = tokens.length;
    }
    // A finished s'more draws its own visual on the plate: never both.
    dish.group.visible = dish.itemCount > 0 && !entry.smore;
  }

  private layoutDishContents(group: THREE.Group, tokens: readonly string[], profile: DishContentsProfile): void {
    const parsed = tokens.map(parseContentToken);
    const liquids = parsed.filter((t) => t.isBlend || MODIFIER_CONTENT_COLORS[t.ingredientId] !== undefined);
    const solids = parsed.filter((t) => !t.isBlend && MODIFIER_CONTENT_COLORS[t.ingredientId] === undefined);

    // Liquids / sauces: thin discs filling the inner radius, stacked by their own thickness.
    let liquidTop = profile.baseY;
    liquids.forEach((token) => {
      const hex =
        MODIFIER_CONTENT_COLORS[token.ingredientId] ??
        INGREDIENT_5STATE_PALETTE[token.ingredientId]?.prepared.colorHex ??
        '#f3e5b5';
      const thickness = 0.018;
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(profile.radius + profile.itemSize * 0.35, profile.radius + profile.itemSize * 0.3, thickness, 20),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.3, metalness: 0 })
      );
      disc.userData.proceduralOwned = true;
      disc.position.y = liquidTop + thickness / 2;
      liquidTop += thickness + 0.002;
      group.add(disc);
    });

    const platingStyle = classifyDishPlatingStyle(solids.map((t) => t.ingredientId));

    if (platingStyle === 'burger') {
      const layerRank = (id: string): number => {
        if (id === 'bun' || id === 'burger_bun') return 0;
        if (id === 'beef' || id === 'chicken' || id === 'fish' || id === 'shrimp') return 1;
        if (id === 'cheese') return 2;
        return 3;
      };
      const ordered = solids
        .map((token, origIdx) => ({ token, origIdx, rank: layerRank(token.ingredientId) }))
        .sort((a, b) => a.rank - b.rank || a.origIdx - b.origIdx);
      const burgerFootprint = Math.min(profile.itemSize * 1.18, profile.radius * 1.65);
      const layerStep = Math.max(0.022, burgerFootprint * 0.24);
      let stackY = liquidTop;
      ordered.forEach(({ token }, idx) => {
        const item = this.createDishItem(token, burgerFootprint);
        item.position.set(0, stackY, 0);
        if (idx > 0) item.rotation.y = (idx * 0.55) % (Math.PI * 2);
        group.add(item);
        stackY += layerStep;
      });
      // Finish burger with an arched golden crown bun cap above the stack.
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(burgerFootprint * 0.48, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        new THREE.MeshStandardMaterial({ color: '#d99245', roughness: 0.62, metalness: 0 })
      );
      crown.name = 'dish_burger_top_bun';
      crown.userData.proceduralOwned = true;
      crown.scale.set(1, 0.55, 1);
      crown.position.set(0, stackY + 0.004, 0);
      group.add(crown);
      return;
    }

    if (platingStyle === 'pasta') {
      const pastaBase = solids.filter((t) => t.ingredientId === 'pasta');
      const toppings = solids.filter((t) => t.ingredientId !== 'pasta');
      pastaBase.forEach((token, idx) => {
        const item = this.createDishItem(token, profile.itemSize * 1.15);
        item.position.set(0, liquidTop + idx * 0.015, 0);
        group.add(item);
      });
      const topY = liquidTop + Math.max(0.032, profile.itemSize * 0.34);
      toppings.forEach((token, idx) => {
        const angle = (idx / Math.max(1, toppings.length)) * Math.PI * 2;
        const r = toppings.length === 1 ? 0 : profile.radius * 0.42;
        const item = this.createDishItem(token, profile.itemSize * 0.88);
        item.position.set(Math.cos(angle) * r, topY + idx * 0.004, Math.sin(angle) * r);
        group.add(item);
      });
      return;
    }

    if (platingStyle === 'burrito') {
      const wraps = solids.filter((t) => t.ingredientId === 'tortilla');
      const fillings = solids.filter((t) => t.ingredientId !== 'tortilla');
      wraps.forEach((token, idx) => {
        const item = this.createDishItem(token, profile.itemSize * 1.18);
        item.position.set(0, liquidTop + idx * 0.012, 0);
        group.add(item);
      });
      const fillY = liquidTop + Math.max(0.026, profile.itemSize * 0.28);
      fillings.forEach((token, idx) => {
        const offsetX =
          fillings.length <= 1 ? 0 : ((idx / (fillings.length - 1)) - 0.5) * profile.radius * 0.95;
        const item = this.createDishItem(token, profile.itemSize * 0.84);
        item.position.set(offsetX, fillY + (idx % 2) * 0.005, 0);
        group.add(item);
      });
      return;
    }

    // Solids: one centred, more on a ring sized so neighbours never overlap; a second ring above.
    const count = solids.length;
    const firstRing = Math.min(count, DISH_RING_CAPACITY);
    solids.forEach((token, index) => {
      const ring = index < DISH_RING_CAPACITY ? 0 : 1;
      const inRing = ring === 0 ? firstRing : count - DISH_RING_CAPACITY;
      const slot = ring === 0 ? index : index - DISH_RING_CAPACITY;
      let ox = 0;
      let oz = 0;
      let footprint = profile.itemSize;
      if (inRing > 1) {
        const ringRadius = profile.radius * (inRing === 2 ? 0.75 : 1) * (ring === 1 ? 0.6 : 1);
        const angle = (slot / inRing) * Math.PI * 2 + (ring === 1 ? Math.PI / inRing : 0);
        ox = Math.cos(angle) * ringRadius;
        oz = Math.sin(angle) * ringRadius;
        const chord = 2 * ringRadius * Math.sin(Math.PI / inRing);
        footprint = Math.min(profile.itemSize, chord * 0.9, ringRadius * 1.4);
      }
      const item = this.createDishItem(token, footprint);
      const rise = (profile.flat ? index * 0.006 : 0) + (ring === 1 ? footprint * 0.55 : 0);
      item.position.set(ox, liquidTop + rise, oz);
      group.add(item);
    });
  }

  /** One fitted content piece: library clone for its look, else a palette-coloured stand-in. */
  private createDishItem(token: ParsedContentToken, footprint: number): THREE.Object3D {
    let clone: THREE.Object3D | null = null;
    try {
      if (BASE_22_ID_SET.has(token.ingredientId) && this.library) {
        clone = this.library.createIngredient(token.ingredientId as never, token.visualState as IngredientLook);
      } else if (DLC_31_ID_SET.has(token.ingredientId) && this.dlcIngredientLibrary) {
        clone = this.dlcIngredientLibrary.createIngredient(
          token.ingredientId as DlcIngredientId,
          token.visualState as ContractIngredientLook
        );
      }
    } catch {
      clone = null;
    }
    if (!clone) {
      const spec = INGREDIENT_5STATE_PALETTE[token.ingredientId]?.[token.visualState];
      const mesh = new THREE.Mesh(
        token.visualState === 'prepared'
          ? new THREE.CylinderGeometry(0.5, 0.5, 0.35, 14)
          : new THREE.SphereGeometry(0.5, 14, 10),
        new THREE.MeshStandardMaterial({
          color: spec?.colorHex ?? '#cccccc',
          roughness: spec?.roughness ?? 0.6,
          metalness: 0
        })
      );
      mesh.userData.proceduralOwned = true;
      clone = mesh;
    }
    // Fit into `footprint` (and a matching height), centred, resting on y=0 of the wrapper.
    const wrap = new THREE.Group();
    wrap.name = `dish_item_${token.ingredientId}`;
    wrap.add(clone);
    clone.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(clone);
    if (!box.isEmpty()) {
      const size = new THREE.Vector3();
      box.getSize(size);
      const fit = Math.min(footprint / Math.max(size.x, size.z, 1e-4), (footprint * 0.9) / Math.max(size.y, 1e-4));
      clone.scale.multiplyScalar(fit);
      clone.updateWorldMatrix(true, true);
      const fitted = new THREE.Box3().setFromObject(clone);
      const center = new THREE.Vector3();
      fitted.getCenter(center);
      clone.position.x -= center.x;
      clone.position.z -= center.z;
      clone.position.y -= fitted.min.y;
    }
    clone.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = true;
      }
    });
    return wrap;
  }

  private createContentItem(token: string, look: ContractIngredientLook, vesselId: DlcVesselId): THREE.Object3D {
    const liquidOf = token.startsWith('blend:') ? token.slice('blend:'.length) : null;
    const modifierColor = MODIFIER_CONTENT_COLORS[token];
    if (liquidOf !== null || modifierColor) {
      const hex =
        modifierColor ?? INGREDIENT_5STATE_PALETTE[liquidOf!]?.prepared.colorHex ?? '#f3e5b5';
      const isSauce = token === 'ketchup' || token === 'mustard';
      const geo = isSauce
        ? new THREE.SphereGeometry(0.022, 10, 6)
        : new THREE.CylinderGeometry(0.068, 0.06, 0.05, 18);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.25, metalness: 0 })
      );
      mesh.userData.proceduralOwned = true;
      if (isSauce) mesh.scale.set(1.6, 0.5, 1.6);
      return mesh;
    }
    const scale = vesselId === 'grill_rack' ? 0.5 : 0.35;
    let clone: THREE.Object3D | null = null;
    try {
      if (BASE_22_ID_SET.has(token) && this.library) {
        clone = this.library.createIngredient(token as never, look as IngredientLook);
      } else if (DLC_31_ID_SET.has(token) && this.dlcIngredientLibrary) {
        clone = this.dlcIngredientLibrary.createIngredient(token as DlcIngredientId, look);
      }
    } catch {
      clone = null;
    }
    if (clone) {
      clone.scale.multiplyScalar(scale);
      return clone;
    }
    const spec = INGREDIENT_5STATE_PALETTE[token]?.[look];
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.05, 0.08),
      new THREE.MeshStandardMaterial({
        color: spec?.colorHex ?? '#cccccc',
        roughness: spec?.roughness ?? 0.6,
        metalness: 0
      })
    );
    mesh.userData.proceduralOwned = true;
    mesh.position.y = 0.025;
    return mesh;
  }

  private isPitcherDocked(ent: KitchenVisualEntityDescriptor): boolean {
    const blender = KITCHEN34_DLC_INTERACTIVE_STATIONS.find((s) => s.simKind === 'blender');
    return ent.ownerType === 'STATION_SLOT' && ent.ownerId === blender?.stationId;
  }

  private createVisualObjectForEntity(ent: KitchenVisualEntityDescriptor): {
    readonly obj: THREE.Object3D;
    readonly procedural: boolean;
    readonly vessel?: VesselVisual;
  } {
    // Missing roots are reported via getAvailability(); only attempt clones for roots that exist.
    if (ent.kind === 'container' && isDlcVesselId(ent.itemKey) && this.dlcVesselLibrary?.hasVessel(ent.itemKey)) {
      const vessel = this.createVesselVisual(ent.itemKey);
      if (vessel) {
        // Holder in entitiesGroup; the clone itself is placed by rest()/grip() each sync.
        return { obj: new THREE.Group(), procedural: false, vessel };
      }
    }
    if (ent.kind === 'container' && ent.itemKey === 'blender_pitcher' && this.dlcLibrary) {
      // The docked prop stands in while on the blender; a carried pitcher is its own GLB instance.
      if (this.dockedPitcher && this.isPitcherDocked(ent)) {
        return { obj: new THREE.Group(), procedural: false };
      }
      try {
        return { obj: this.dlcLibrary.createEquipment('blender_pitcher'), procedural: false };
      } catch {
        // fallback below
      }
    }
    if (this.library) {
      if (ent.kind === 'container') {
        try {
          return { obj: this.library.createEquipment(ent.itemKey as never), procedural: false };
        } catch {
          // fallback below
        }
      } else if (BASE_22_ID_SET.has(ent.itemKey)) {
        try {
          return {
            obj: this.library.createIngredient(ent.itemKey as never, ent.visualState5 as IngredientLook),
            procedural: false
          };
        } catch {
          // fallback below
        }
      }
    }
    if (ent.kind === 'ingredient' && DLC_31_ID_SET.has(ent.itemKey) && this.dlcIngredientLibrary) {
      try {
        return {
          obj: this.dlcIngredientLibrary.createIngredient(
            ent.itemKey as DlcIngredientId,
            ent.visualState5 as ContractIngredientLook
          ),
          procedural: false
        };
      } catch {
        // fallback below
      }
    }

    // Procedural stand-ins: cups/grill racks only when the vessel GLB is not loaded or its root is missing.
    const geo =
      ent.kind === 'container'
        ? ent.itemKey === 'grill_rack'
          ? new THREE.BoxGeometry(0.36, 0.02, 0.22)
          : ent.itemKey === 'cup'
            ? new THREE.CylinderGeometry(0.075, 0.06, 0.16, 16)
            : new THREE.CylinderGeometry(0.2, 0.16, 0.14, 16)
        : new THREE.BoxGeometry(0.24, 0.18, 0.24);
    const mat = new THREE.MeshStandardMaterial({
      color: ent.colorHex,
      roughness: ent.roughness,
      metalness: ent.metalness
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.proceduralOwned = true;
    mesh.position.y = ent.itemKey === 'grill_rack' ? 0.01 : ent.itemKey === 'cup' ? 0.08 : 0.09;
    return { obj: mesh, procedural: true };
  }

  public syncFromPlayState(
    snapshot: KitchenVisualSceneSnapshot,
    heldEntity: KitchenVisualEntityDescriptor | null,
    nearestStationId: string | null,
    carrySocket: THREE.Object3D | undefined,
    carrySocketOffsetY: number,
    crateColors: Readonly<Record<string, string>>,
    carrySocketOffsetZ = 0,
    /** Two-chef mode: each actor's carry socket, so an inactive chef keeps showing what it holds. */
    actorCarrySockets?: ReadonlyMap<string, THREE.Object3D>
  ): void {
    // The crate badge is an ingredient-coloured block on the crate top, at the same height as an
    // item resting on that crate: while the crate slot holds a real item the badge is hidden, so the
    // two never read as two overlapping ingredients.
    const occupiedStationIds = new Set<string>();
    this.dinerAnimClockSec += 1 / 60;
    this.dinerDecorator.update(this.dinerAnimClockSec, 1 / 60);
    for (const station of snapshot.stations) {
      if (station.occupiedEntityId) occupiedStationIds.add(station.stationId);
    }
    for (const entity of snapshot.entities) {
      if (entity.ownerType === 'STATION_SLOT' && entity.ownerId) occupiedStationIds.add(entity.ownerId);
    }
    for (const [stId, mat] of this.crateBadgeMaterials.entries()) {
      const hex = crateColors[stId];
      if (hex) {
        mat.color.set(hex);
      }
      const occupied = occupiedStationIds.has(stId);
      const display = mat.userData.crateDisplay as CrateDisplayState | undefined;
      if (!display) {
        const badgeMesh = mat.userData.crateBadgeMesh as THREE.Object3D | undefined;
        if (badgeMesh) badgeMesh.visible = !occupied;
        continue;
      }
      // Baked lettuce only on a lettuce crate; every other crate shows its own ingredient icon
      // (colour badge only when no icon model exists). Nothing shows while an item sits on it.
      const ingredientId = crateIngredientForHex(hex);
      const bakedLettuce = ingredientId === 'lettuce' && display.lettuce.length > 0;
      if (ingredientId && !bakedLettuce && display.iconKey !== ingredientId) {
        this.rebuildCrateIcon(display, ingredientId);
      }
      const iconShown = !occupied && !bakedLettuce && display.icon !== null && display.iconKey === ingredientId;
      for (const mesh of display.lettuce) mesh.visible = !occupied && bakedLettuce;
      if (display.icon) display.icon.visible = iconShown;
      display.badge.visible = !occupied && !bakedLettuce && !iconShown;
    }
    const stationKindById = new Map<string, StationKind>();
    for (const station of snapshot.stations) stationKindById.set(station.stationId, station.kind);

    if (nearestStationId && this.stationObjects.has(nearestStationId)) {
      const stObj = this.stationObjects.get(nearestStationId)!;
      // World position: island stations live under the rotating root.
      stObj.getWorldPosition(this.tmpRingPos);
      // Elevated Story 3-1 and Story 3-4 centre stations stand on their own floor; others keep Y0.
      const ringY = this.story31CourseActive || this.story34CourseActive ? this.tmpRingPos.y + 0.03 : 0.03;
      this.selectionRing.position.set(this.tmpRingPos.x, ringY, this.tmpRingPos.z);
      this.selectionRing.visible = true;
    } else {
      this.selectionRing.visible = false;
    }

    const activeIds = new Set<string>();
    const hordeUsesProceduralPots = this.horde11CourseActive && !this.horde11UsingExternalStations;
    const hordePotContainerIds = hordeUsesProceduralPots
      ? new Set(
          snapshot.entities
            .filter((entity) => entity.kind === 'container' && entity.itemKey === 'pot')
            .map((entity) => entity.entityId)
        )
      : new Set<string>();
    // Parked hob pots use the course visual only on the procedural fallback; with external GLB
    // hobs, parked pots and their ingredients render through the shared entity layer.
    const toRender = snapshot.entities.filter((entity) => {
      if (
        hordeUsesProceduralPots &&
        entity.kind === 'ingredient' &&
        entity.ownerType === 'CONTAINER_CONTENT' &&
        entity.ownerId !== null &&
        hordePotContainerIds.has(entity.ownerId)
      ) {
        return false;
      }
      return !(
        hordeUsesProceduralPots &&
        entity.kind === 'container' &&
        entity.itemKey === 'pot' &&
        entity.ownerType === 'STATION_SLOT' &&
        entity.ownerId !== null &&
        HANGRY_HORDE11_POT_STATION_ID_SET.has(entity.ownerId)
      );
    });
    let pitcherAway = false;
    const liveGlb: Record<DlcVesselId, number> = { cup: 0, grill_rack: 0 };
    const liveFallback: Record<DlcVesselId, number> = { cup: 0, grill_rack: 0 };

    for (const ent of toRender) {
      if (ent.ownerType === 'CONSUMED' || ent.ownerType === 'HAZARD_RECOVERY') {
        continue;
      }
      activeIds.add(ent.entityId);
      const isPitcher = ent.kind === 'container' && ent.itemKey === 'blender_pitcher';
      const docked = isPitcher && this.isPitcherDocked(ent);
      if (isPitcher && !docked) pitcherAway = true;
      const glbVesselKey =
        ent.kind === 'container' &&
        isDlcVesselId(ent.itemKey) &&
        this.dlcVesselLibrary !== null &&
        this.dlcVesselLibrary.hasVessel(ent.itemKey);
      // GLB vessels keep one clone across state changes; contents/state are refreshed separately.
      const sig = glbVesselKey
        ? `${ent.kind}:${ent.itemKey}:dlc_vessel`
        : `${ent.kind}:${ent.itemKey}:${ent.visualState5}:${ent.vesselCleanState ?? 'none'}${
            isPitcher ? `:dock=${docked}` : ''
          }`;
      let entry = this.entityMeshes.get(ent.entityId);
      if (!entry || entry.sig !== sig) {
        if (entry) this.releaseEntry(entry);
        const built = this.createVisualObjectForEntity(ent);
        const obj = built.obj;
        obj.name = ent.entityId;
        this.entitiesGroup.add(obj);
        entry = {
          sig,
          obj,
          proceduralDlcIngredient:
            built.procedural && ent.kind === 'ingredient' && DLC_31_ID_SET.has(ent.itemKey),
          vessel: built.vessel ?? null,
          kind: ent.kind,
          itemKey: ent.itemKey,
          dish: null
        };
        this.entityMeshes.set(ent.entityId, entry);
      }
      if (ent.kind === 'container' && isDlcVesselId(ent.itemKey)) {
        if (entry.vessel) liveGlb[ent.itemKey] += 1;
        else liveFallback[ent.itemKey] += 1;
      }
      // Socket of whichever chef holds this entity (active chef: `carrySocket`; others: by actor id).
      const entSocket =
        ent.ownerType === 'ACTOR_HAND'
          ? (ent.ownerId ? actorCarrySockets?.get(ent.ownerId) : undefined) ??
            (heldEntity !== null && ent.entityId === heldEntity.entityId ? carrySocket : undefined)
          : undefined;
      if (entry.vessel) {
        entry.vessel.visualState = ent.visualState5;
        this.placeVessel(entry, ent, ent.ownerType === 'ACTOR_HAND', entSocket);
      }

      // A held item whose chef has no carry socket, or a loose item whose position the bridge does
      // not know, would be drawn at the bridge fallback (0, 1.05, 0) as a ghost overlapping other
      // ghosts in mid-kitchen: hide it until it has a real place.
      const unplaced =
        (ent.ownerType === 'ACTOR_HAND' && !entSocket) ||
        ((ent.ownerType === 'WORLD' || ent.ownerType === 'CONTAINER_CONTENT') &&
          isBridgeUnplacedFallback(ent.worldPosition));
      entry.obj.visible = !unplaced;
      if (unplaced) continue;

      if (ent.ownerType === 'ACTOR_HAND' && entSocket) {
        entSocket.getWorldPosition(this.tmpVec);
        if (Math.abs(carrySocketOffsetZ) > 1e-6) {
          entSocket.getWorldQuaternion(this.tmpQuat);
          this.tmpOffsetVec.set(0, 0, carrySocketOffsetZ).applyQuaternion(this.tmpQuat);
          this.tmpVec.add(this.tmpOffsetVec);
        }
        entry.obj.position.set(
          this.tmpVec.x,
          this.tmpVec.y + carrySocketOffsetY,
          this.tmpVec.z
        );
      } else {
        let y = ent.worldPosition[1];
        const ownerKind = ent.ownerType === 'STATION_SLOT' && ent.ownerId ? stationKindById.get(ent.ownerId) : undefined;
        if (ownerKind && ent.ownerId && !entry.vessel) {
          const supportTop = this.stationSupportTopY(ent.ownerId, ownerKind);
          if (supportTop !== null && supportTop > y && supportTop - y <= STATION_SUPPORT_MAX_LIFT) y = supportTop;
        }
        entry.obj.position.set(ent.worldPosition[0], y, ent.worldPosition[2]);
      }
    }

    for (const [id, entry] of [...this.entityMeshes.entries()]) {
      if (!activeIds.has(id)) {
        this.releaseEntry(entry);
        this.entityMeshes.delete(id);
      }
    }
    this.liveVesselGlb = liveGlb;
    this.liveVesselFallback = liveFallback;
    if (this.dockedPitcher) this.dockedPitcher.visible = !pitcherAway;
    let liveProcedural = 0;
    for (const entry of this.entityMeshes.values()) {
      if (entry.proceduralDlcIngredient) liveProcedural += 1;
    }
    this.liveProceduralDlcEntities = liveProcedural;
    this.syncHangryHorde11VisualState(snapshot);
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

  /** Releases procedural resources only; attached GLB libraries stay owned by the caller. */
  public dispose(): void {
    this.applianceFx.dispose();
    this.bellowsFx?.dispose();
    this.bellowsFx = null;
    this.clearDynamicEntities();
    // Campfire visual owns its own resources; the carried wood may sit on the chef socket.
    this.teardownCampfireLayout();
    this.campfireCourseActive = false;
    this.teardownIslandLayout();
    this.islandCourseActive = false;
    this.teardownShuttleLayout();
    this.shuttleCourseActive = false;
    this.teardownStory15Layout();
    this.story15CourseActive = false;
    this.teardownStory11Layout();
    this.story11CourseActive = false;
    this.teardownStory12Layout();
    this.story12CourseActive = false;
    this.teardownStory13Layout();
    this.story13CourseActive = false;
    this.teardownStory14Layout();
    this.story14CourseActive = false;
    this.teardownStory21Layout();
    this.story21CourseActive = false;
    this.teardownStory22Layout();
    this.story22CourseActive = false;
    this.teardownStory23Layout();
    this.story23CourseActive = false;
    this.teardownStory24Layout();
    this.story24CourseActive = false;
    this.teardownStory25Layout();
    this.story25CourseActive = false;
    this.teardownStory26Layout();
    this.story26CourseActive = false;
    this.teardownStory31Layout();
    this.story31CourseActive = false;
    this.teardownStory32Layout();
    this.story32CourseActive = false;
    this.teardownStory33Layout();
    this.story33CourseActive = false;
    this.teardownStory34Layout();
    this.story34CourseActive = false;
    this.teardownStory35Layout();
    this.story35CourseActive = false;
    this.story35LastSnapshot = null;
    this.teardownStory36Layout();
    this.story36CourseActive = false;
    this.story36LastSnapshot = null;
    this.story36AtmosphereSeconds = 0;
    this.teardownSurf34Layout();
    this.surf34CourseActive = false;
    this.surf34CourseGroup.visible = false;
    this.surf34ElapsedSeconds = 0;
    this.teardownHangryHorde11Layout();
    this.horde11CourseActive = false;
    this.horde11CourseGroup.visible = false;
    this.teardownStory41Layout();
    this.story41CourseActive = false;
    this.story41CourseGroup.visible = false;
    this.story41LastVehicles = [];
    this.story41LastItems = [];
    this.story41ElapsedSeconds = 0;
    this.teardownStory42Layout();
    this.story42CourseActive = false;
    this.story42CourseGroup.visible = false;
    this.story42LastOffsets = null;
    this.story42AtmosphereSeconds = 0;
    this.teardownStory43Layout();
    this.story43CourseActive = false;
    this.story43CourseGroup.visible = false;
    this.story43BeltTravel = {};
    this.teardownStory44Layout();
    this.story44CourseActive = false;
    this.story44CourseGroup.visible = false;
    this.story44BankOffsetsZ = STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV;
    // World 4 GLB skins: instances are already detached above; release the cached assets once.
    this.world4GlbAssetsDisposed = true;
    this.story43BeltTileAsset?.dispose();
    this.story43BeltTileAsset = null;
    this.teardownStory45Layout();
    this.story45CourseActive = false;
    this.story45CourseGroup.visible = false;
    this.story45ElapsedSeconds = 0;
    this.teardownStory46Layout();
    this.story46CourseActive = false;
    this.story46CourseGroup.visible = false;
    this.story46ElapsedSeconds = 0;
    this.teardownHangryHorde12Layout();
    this.horde12CourseActive = false;
    this.horde12CourseGroup.visible = false;
    this.horde12ElapsedSeconds = 0;
    this.teardownSurfKevin1Layout();
    this.surfKevin1CourseActive = false;
    this.surfKevin1CourseGroup.visible = false;
    this.surfKevin1ElapsedSeconds = 0;
    for (const slot of Object.values(this.tableCourses)) {
      this.teardownTableCourseSlot(slot);
      slot.active = false;
      slot.group.visible = false;
      slot.elapsedSeconds = 0;
    }
    this.dinerDecorator.dispose();
    this.disposeObject(this.rootGroup);
    // Station GLB clones share the loader's geometry/materials: release the originals once, after
    // the scene graph is torn down; late loads see the flag and do nothing.
    this.equipmentGlbDisposed = true;
    this.equipmentLoader.dispose();
    this.stationAnchors.clear();
    this.stationObjects.clear();
    this.crateBadgeMaterials.clear();
    this.dispenserOutlets.clear();
    this.dockedPitcher = null;
    this.bellowsObj?.removeFromParent();
    this.bellowsObj = null;
    this.bellowsHookAnchor = null;
    this.releaseExtinguisherVisual();
    this.dlcIngredientLibrary = null;
    this.dlcIngredientProbe = null;
    this.liveProceduralDlcEntities = 0;
    this.dlcVesselLibrary = null;
    this.liveVesselGlb = { cup: 0, grill_rack: 0 };
    this.liveVesselFallback = { cup: 0, grill_rack: 0 };
  }
}
