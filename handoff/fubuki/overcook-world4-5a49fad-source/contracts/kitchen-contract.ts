/** O · Kitchen 1.0. Types crossing the W simulation, Blender E assets and M presentation boundary. */
import type { PropAnchorSpec, Vec3Tuple } from './runtime-contract';

export type Operation = 'boil' | 'pan' | 'deep_fry' | 'mix' | 'bake' | 'steam' | 'grill' | 'blend';
export type VesselKind = 'plate' | 'cup' | 'mug' | 'tray';
export type FoodNode =
  | Readonly<{ kind: 'ingredient'; ingredientId: string; prep: 'ready' | 'prepared' }>
  | Readonly<{ kind: 'group'; groupKind: 'assembly' | 'mixture'; children: readonly FoodNode[] }>
  | Readonly<{ kind: 'process'; operation: Operation; input: FoodNode }>;

export interface KitchenDomainEvent {
  readonly eventId: string;
  readonly simulationTick: number;
  readonly type: 'PickupCommitted' | 'PreparationStarted' | 'PreparationCompleted'
    | 'ProcessStarted' | 'ProcessCompleted' | 'ProcessWarning' | 'FoodRuined'
    | 'OrderServed' | 'OrderTimedOut' | 'DishReturned' | 'WashCompleted' | 'CommandRejected';
  readonly actorId: string | null;
  readonly entityId: string | null;
  readonly payload?: unknown;
}

/** PreparationImpact comes from the chop_impact timeline marker. */
export type KitchenCue = 'PreparationImpact'
  | Extract<KitchenDomainEvent['type'], 'ProcessWarning' | 'FoodRuined' | 'DishReturned' | 'WashCompleted'>;
export type SurfaceLook = 'ruined_food' | 'dirty_vessel' | 'clean_vessel';
export type KitchenWorkAction = 'knife' | 'wash' | 'extinguish' | 'mix_stir' | 'plate_stack';
export type CookingAppliance = 'oven' | 'deep_fryer' | 'stand_mixer' | 'steamer' | 'blender' | 'grill';
export type KitchenApplianceLoop =
  | Readonly<{ kind: 'ApplianceCookingLoop'; appliance: CookingAppliance }>
  | Readonly<{ kind: 'StationFireLoop' | 'ExtinguisherSpray' }>;
export type KitchenApplianceBurst = 'TrashDisposePuff' | 'ServeSuccessSparkle' | 'CondimentSquirt' | 'PourDrinkStream';

export type KitchenAnchor = PropAnchorSpec['restAnchor'];
export type KitchenSocket = PropAnchorSpec['defaultSocket'];
export type IngredientLook = 'whole' | 'prepared' | 'cooking' | 'warning' | 'ruined';
/** For each ingredient and presentation state, the exact glTF node name in the ingredient library. */
export type IngredientManifest = Readonly<Record<string, Readonly<Record<IngredientLook, string>>>>;

export interface KitchenStationAsset {
  readonly kind: 'station';
  readonly root: `anchor_station_${string}`;
  readonly restAnchor: KitchenAnchor;
  readonly workPoint: Vec3Tuple;
  /** Optional named child frames in root-local metres. May include outlets and vessel docks. */
  readonly points?: Readonly<Record<string, Vec3Tuple>>;
}

export interface KitchenPortableAsset {
  readonly kind: 'vessel' | 'tool' | 'fuel';
  readonly root: string;
  readonly propId: string;
  readonly category: 'vessel' | 'tool' | 'fuel';
  readonly defaultSocket: KitchenSocket;
  readonly restAnchor: KitchenAnchor;
  readonly gripAnchor: KitchenAnchor;
  readonly gripAnchors?: Readonly<Partial<Record<KitchenSocket, KitchenAnchor>>>;
  readonly points?: Readonly<Record<string, Vec3Tuple>>;
}
export type EquipmentAsset = KitchenStationAsset | KitchenPortableAsset;
export type EquipmentManifest = Readonly<Record<string, EquipmentAsset>>;

/** Existing kitchen34-em-prep-v1 manifest, including its producer-owned release status. */
export interface Kitchen34Manifest {
  readonly release: string;
  readonly specVersion: string;
  readonly status: string;
  readonly coordinates: string;
  readonly equipment: EquipmentManifest;
  readonly aliases: Readonly<Record<string, string>>;
  readonly ingredients: IngredientManifest;
  readonly statesDescribe: string;
}

export type DlcStationId = 'trash_bin' | 'blender' | 'grill' | 'sauce_dispenser' | 'drink_dispenser';
export type DlcPropId = 'fire_extinguisher' | 'blender_pitcher' | 'bellows' | 'fuel_bucket' | 'wood_log' | 'coal_bucket';
export type DlcAssetId = DlcStationId | DlcPropId;

/** Root-local +Y up, +Z front. Position a prop by targetWorld × inverse(gripAnchor or restAnchor). */
export interface ApplianceManifest {
  readonly release: string;
  readonly specVersion: '1.0.0';
  readonly glb: string;
  readonly coordinates: string;
  readonly equipment: Readonly<Record<DlcStationId, KitchenStationAsset> & Record<DlcPropId, KitchenPortableAsset>>;
}
