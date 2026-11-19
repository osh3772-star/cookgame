import type { FxEmitRequest, FxKind, IFxSystem, PropAnchorSpec, Vec3Tuple } from '../contracts-bridge';
import { BASE_22_INGREDIENTS } from './kitchen-catalog-data';
import type {
  ContainerRuntimeEntity,
  IngredientRuntimeEntity,
  KitchenDomainEvent,
  KitchenSimulation,
  StationKind,
  VesselLifecycle
} from './kitchen-simulation';

export type VisualState5 = 'whole' | 'prepared' | 'cooking' | 'warning' | 'ruined';

export interface IngredientVisualMaterialSpec {
  readonly colorHex: string;
  readonly roughness: number;
  readonly metalness: number;
  readonly scale: Vec3Tuple;
}

export type Ingredient5StateTable = Readonly<Record<VisualState5, IngredientVisualMaterialSpec>>;

export interface SocketCounterCompensationParams {
  readonly propId: string;
  readonly category: PropAnchorSpec['category'];
  readonly socketWorldY: number;
  readonly counterSurfaceY: number;
  readonly socketToCounterOffsetZ?: number;
  readonly propHalfHeightY?: number;
  readonly defaultSocket?: 'hand_r_socket' | 'carry_socket';
  readonly choppedVariantPropId?: string;
}

export interface T08CarrySocketDecomposition {
  readonly socketWorldY: number;
  readonly counterSurfaceY: number;
  readonly verticalDeltaY: number;
  readonly forwardOffsetZ: number;
  readonly euclideanDistance3D: number;
}

export interface DispatchedVisualBridgeAction {
  readonly eventId: string;
  readonly simulationTick: number;
  readonly eventType: KitchenDomainEvent['type'];
  readonly fxRequests: readonly FxEmitRequest[];
  readonly summary: string;
}

export interface KitchenVisualEntityDescriptor {
  readonly kind: 'ingredient' | 'container';
  readonly entityId: string;
  readonly itemKey: string;
  readonly ownerType: IngredientRuntimeEntity['ownerType'];
  readonly ownerId: string | null;
  readonly worldPosition: Vec3Tuple;
  readonly visualState5: VisualState5;
  readonly colorHex: string;
  readonly roughness: number;
  readonly metalness: number;
  readonly scale: Vec3Tuple;
  readonly vesselCleanState?: VesselLifecycle;
}

export interface KitchenVisualSceneSnapshot {
  readonly tickCount: number;
  readonly entities: readonly KitchenVisualEntityDescriptor[];
  readonly stations: readonly {
    readonly stationId: string;
    readonly kind: StationKind;
    readonly worldPosition: Vec3Tuple;
    readonly occupiedEntityId: string | null;
  }[];
}

const BASE_WHOLE_COLORS: Readonly<Record<string, { hex: string; roughness: number }>> = {
  fish: { hex: '#6fa8dc', roughness: 0.45 },
  shrimp: { hex: '#f28482', roughness: 0.48 },
  rice: { hex: '#f7f4ea', roughness: 0.72 },
  nori: { hex: '#1f3a2e', roughness: 0.80 },
  lettuce: { hex: '#4ca64c', roughness: 0.65 },
  tomato: { hex: '#d63b2f', roughness: 0.42 },
  cucumber: { hex: '#2d7a47', roughness: 0.50 },
  pasta: { hex: '#e9c46a', roughness: 0.62 },
  beef: { hex: '#8b2635', roughness: 0.55 },
  chicken: { hex: '#e8a87c', roughness: 0.58 },
  mushroom: { hex: '#a68a64', roughness: 0.70 },
  potato: { hex: '#c9a26d', roughness: 0.74 },
  burger_bun: { hex: '#d48c46', roughness: 0.68 },
  cheese: { hex: '#f4c430', roughness: 0.52 },
  tortilla: { hex: '#ebd59b', roughness: 0.72 },
  pizza_dough: { hex: '#f2e2ba', roughness: 0.74 },
  pepperoni: { hex: '#b22222', roughness: 0.48 },
  flour: { hex: '#faf8f5', roughness: 0.88 },
  egg: { hex: '#f4d35e', roughness: 0.44 },
  chocolate: { hex: '#4e2a1e', roughness: 0.40 },
  honey: { hex: '#e09f1f', roughness: 0.28 },
  carrot: { hex: '#ed7d31', roughness: 0.58 },
  // DLC31 procedural fallback colours (used only when the DLC ingredient GLB root is unavailable)
  onion: { hex: '#d8b4e2', roughness: 0.55 },
  broccoli: { hex: '#2b6e35', roughness: 0.72 },
  strawberry: { hex: '#e63946', roughness: 0.46 },
  blueberry: { hex: '#3a4f9e', roughness: 0.48 },
  noodles: { hex: '#f2d98d', roughness: 0.60 },
  bok_choy: { hex: '#5da64f', roughness: 0.62 },
  milk: { hex: '#f4f6f8', roughness: 0.35 },
  cream: { hex: '#fbf4e4', roughness: 0.55 },
  marshmallow: { hex: '#f7efe9', roughness: 0.80 },
  mixed_fruit: { hex: '#8e3b46', roughness: 0.50 },
  banana: { hex: '#f1d24b', roughness: 0.55 },
  watermelon: { hex: '#3f8f45', roughness: 0.48 },
  pineapple: { hex: '#d9a72b', roughness: 0.66 },
  orange: { hex: '#ef8a2b', roughness: 0.52 },
  peach: { hex: '#f4a582', roughness: 0.56 },
  grape: { hex: '#6b3d7a', roughness: 0.40 },
  graham_cracker: { hex: '#c08a4e', roughness: 0.82 },
  bacon: { hex: '#c0504d', roughness: 0.58 },
  sausage: { hex: '#a8553a', roughness: 0.50 },
  beans: { hex: '#b5651d', roughness: 0.44 },
  olive: { hex: '#3d4a2a', roughness: 0.40 },
  leek: { hex: '#9cc46a', roughness: 0.60 },
  pork: { hex: '#e7a9a0', roughness: 0.56 },
  apple: { hex: '#c8342e', roughness: 0.42 },
  blackberry: { hex: '#2b1d35', roughness: 0.44 },
  cherry: { hex: '#9e1b32', roughness: 0.38 },
  hotdog_bun: { hex: '#d9a05b', roughness: 0.70 },
  raspberry: { hex: '#d6336c', roughness: 0.48 },
  corn: { hex: '#f2c94c', roughness: 0.58 },
  ice: { hex: '#d7eef7', roughness: 0.12 },
  vanilla: { hex: '#f3e5b5', roughness: 0.60 }
};

function build5StateSpec(baseHex: string, baseRoughness: number): Ingredient5StateTable {
  return {
    whole: {
      colorHex: baseHex,
      roughness: baseRoughness,
      metalness: 0.0,
      scale: [1.0, 1.0, 1.0]
    },
    prepared: {
      colorHex: baseHex,
      roughness: Math.min(0.95, Number((baseRoughness + 0.05).toFixed(2))),
      metalness: 0.0,
      scale: [1.12, 0.58, 1.12]
    },
    cooking: {
      colorHex: '#d99a4e',
      roughness: Math.max(0.22, Number((baseRoughness - 0.08).toFixed(2))),
      metalness: 0.0,
      scale: [1.04, 0.85, 1.04]
    },
    warning: {
      colorHex: '#cc5814',
      roughness: 0.82,
      metalness: 0.05,
      scale: [1.08, 0.92, 1.08]
    },
    ruined: {
      colorHex: '#241e1c',
      roughness: 0.95,
      metalness: 0.0,
      scale: [0.82, 0.48, 0.82]
    }
  };
}

/**
 * Ch. 6 / D-Next 1: Complete 5-state visual material table covering all 22 base ingredients plus DLC extensions.
 */
export const INGREDIENT_5STATE_PALETTE: Readonly<Record<string, Ingredient5StateTable>> = (() => {
  const map: Record<string, Ingredient5StateTable> = {};
  for (const item of BASE_22_INGREDIENTS) {
    const def = BASE_WHOLE_COLORS[item.id] ?? { hex: '#c8c8c8', roughness: 0.65 };
    map[item.id] = build5StateSpec(def.hex, def.roughness);
  }
  for (const [id, def] of Object.entries(BASE_WHOLE_COLORS)) {
    if (!map[id]) {
      map[id] = build5StateSpec(def.hex, def.roughness);
    }
  }
  return map;
})();

/**
 * Decomposes Fubuki C/T08's 0.292u proxy distance into vertical (`0.80 - 0.52 = 0.28u`)
 * and forward Z (`0.082u`) components so 0.292u is never treated solely as a Y offset.
 */
export function computeT08CarrySocketDecomposition(
  socketWorldY = 0.52,
  counterSurfaceY = 0.8,
  forwardOffsetZ = 0.082
): T08CarrySocketDecomposition {
  const verticalDeltaY = Number((counterSurfaceY - socketWorldY).toFixed(6));
  const fwdZ = Number(forwardOffsetZ.toFixed(6));
  const euclideanDistance3D = Number(Math.hypot(verticalDeltaY, fwdZ).toFixed(9));
  return {
    socketWorldY,
    counterSurfaceY,
    verticalDeltaY,
    forwardOffsetZ: fwdZ,
    euclideanDistance3D
  };
}

/**
 * Computes a `PropAnchorSpec` whose `gripAnchor` compensates for vertical and optional forward-Z
 * offsets between a rig's `carry_socket` (`socketWorldY`) and counter height (`counterSurfaceY`).
 */
export function computeSocketCounterOffsetAnchor(
  params: SocketCounterCompensationParams
): PropAnchorSpec {
  const halfH = params.propHalfHeightY ?? 0;
  const restY = -halfH;
  const rawGripY = restY + (params.socketWorldY - params.counterSurfaceY);
  const gripY = Math.abs(rawGripY) < 1e-9 ? 0 : Number(rawGripY.toFixed(6));
  const rawGripZ = -(params.socketToCounterOffsetZ ?? 0);
  const gripZ = Math.abs(rawGripZ) < 1e-9 ? 0 : Number(rawGripZ.toFixed(6));

  return {
    propId: params.propId,
    category: params.category,
    defaultSocket: params.defaultSocket ?? 'carry_socket',
    gripAnchor: {
      position: [0, gripY, gripZ],
      quaternion: [0, 0, 0, 1]
    },
    restAnchor: {
      position: [0, restY, 0],
      quaternion: [0, 0, 0, 1]
    },
    ...(params.choppedVariantPropId ? { choppedVariantPropId: params.choppedVariantPropId } : {})
  };
}

function getVesselColor(container: ContainerRuntimeEntity): string {
  if (container.ruined) return '#241e1c';
  if (container.cleanState === 'DIRTY') return '#7a755e';
  if (container.cleanState === 'WASHING') return '#9cb8c9';
  switch (container.kind) {
    case 'plate':
    case 'mug':
    case 'cup':
    case 'tray':
      return '#f5f4f0';
    case 'bamboo_steamer':
      return '#c69363';
    case 'grill_rack':
      return '#4b5563';
    case 'blender_pitcher':
      return '#dbeafe';
    default:
      return '#c4cbd0';
  }
}

function resolveContainerVisualState(container: ContainerRuntimeEntity): VisualState5 {
  if (container.ruined) return 'ruined';
  if (container.activeBatch) {
    const phase = container.activeBatch.heatState.phase;
    if (phase === 'warning') return 'warning';
    if (phase === 'processing') return 'cooking';
    if (phase === 'complete') return 'prepared';
  }
  return 'whole';
}

function extractStationIdFromPayload(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const rec = payload as Record<string, unknown>;
  if (typeof rec.stationId === 'string') return rec.stationId;
  if (typeof rec.sinkStationId === 'string') return rec.sinkStationId;
  if (typeof rec.from === 'string') return rec.from;
  return null;
}

/**
 * W-Next 1: Bridges headless `KitchenSimulation` domain events and entity ownership into
 * 3D visual descriptors and `IFxSystem` emissions inside the single RAF loop.
 */
export class KitchenVisualBridge {
  private readonly simulation: KitchenSimulation;
  private readonly fxSystem: IFxSystem | null;
  private readonly stationWorldPositions: Readonly<Record<string, Vec3Tuple>>;
  private readonly worldEntityPositions: Readonly<Record<string, Vec3Tuple>>;
  private eventCursor = 0;

  constructor(options: {
    readonly simulation: KitchenSimulation;
    readonly fxSystem?: IFxSystem | null;
    readonly stationWorldPositions?: Readonly<Record<string, Vec3Tuple>>;
    readonly worldEntityPositions?: Readonly<Record<string, Vec3Tuple>>;
  }) {
    this.simulation = options.simulation;
    this.fxSystem = options.fxSystem ?? null;
    this.stationWorldPositions = options.stationWorldPositions ?? {};
    this.worldEntityPositions = options.worldEntityPositions ?? {};
  }

  private resolveStationPos(stationId: string | null): Vec3Tuple {
    if (stationId && this.stationWorldPositions[stationId]) {
      return this.stationWorldPositions[stationId];
    }
    return [0, 0.8, 0];
  }

  private mapEventToFx(ev: KitchenDomainEvent): readonly FxEmitRequest[] {
    const stationId = extractStationIdFromPayload(ev.payload);
    const basePos =
      stationId
        ? this.resolveStationPos(stationId)
        : ev.entityId && this.worldEntityPositions[ev.entityId]
          ? this.worldEntityPositions[ev.entityId]
          : this.resolveStationPos(null);
    const topPos: Vec3Tuple = [basePos[0], basePos[1] + 0.16, basePos[2]];

    const emitSingle = (kind: FxKind, intensity = 1.0): FxEmitRequest => ({
      kind,
      worldPosition: topPos,
      sourceId: stationId ?? ev.entityId ?? ev.actorId ?? 'kitchen_sim',
      intensity
    });

    switch (ev.type) {
      case 'PreparationStarted':
        return [emitSingle('chop_chips', 0.65)];
      case 'PreparationCompleted':
        return [emitSingle('chop_chips', 1.0)];
      case 'ProcessStarted':
      case 'ProcessCompleted':
        return [emitSingle('pot_steam', 0.85)];
      case 'ProcessWarning':
        return [emitSingle('pot_steam', 1.45)];
      case 'FoodRuined':
        return [emitSingle('pot_steam', 2.0), emitSingle('landing_impact', 1.2)];
      case 'OrderServed':
      case 'DishReturned':
      case 'WashCompleted':
      case 'IngredientLandedOnStation':
        return [emitSingle('landing_impact', 0.8)];
      case 'PickupCommitted':
      case 'IngredientThrown':
      case 'IngredientCaught':
      case 'IngredientPickedUpFromFloor':
      case 'IngredientLost':
        return [emitSingle('walk_dust', 0.45)];
      case 'OrderTimedOut':
      case 'CommandRejected':
        return [];
      default:
        return [];
    }
  }

  public consumeAndDispatchEvents(): readonly DispatchedVisualBridgeAction[] {
    const fresh = this.simulation.getEventsSince(this.eventCursor);
    this.eventCursor += fresh.length;

    const actions: DispatchedVisualBridgeAction[] = [];
    for (const ev of fresh) {
      const fxRequests = this.mapEventToFx(ev);
      if (this.fxSystem) {
        for (const req of fxRequests) {
          this.fxSystem.emit(req);
        }
      }
      actions.push({
        eventId: ev.eventId,
        simulationTick: ev.simulationTick,
        eventType: ev.type,
        fxRequests,
        summary: `${ev.type}(${ev.entityId ?? ev.actorId ?? 'system'})`
      });
    }
    return actions;
  }

  public buildEntityVisualSnapshot(): KitchenVisualSceneSnapshot {
    const simSnap = this.simulation.getSnapshot();
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const entities: KitchenVisualEntityDescriptor[] = [];

    for (const ing of runtime.ingredients) {
      if (ing.ownerType === 'CONSUMED') continue;
      const vs5: VisualState5 = ing.prep === 'prepared' ? 'prepared' : 'whole';
      const spec = INGREDIENT_5STATE_PALETTE[ing.ingredientId]?.[vs5] ?? {
        colorHex: '#cccccc',
        roughness: 0.65,
        metalness: 0,
        scale: [1, 1, 1] as Vec3Tuple
      };
      const pos =
        ing.ownerType === 'STATION_SLOT'
          ? this.resolveStationPos(ing.ownerId)
          : ing.ownerType === 'WORLD' && this.worldEntityPositions[ing.entityId]
            ? this.worldEntityPositions[ing.entityId]
            : ([0, 1.05, 0] as Vec3Tuple);

      entities.push({
        kind: 'ingredient',
        entityId: ing.entityId,
        itemKey: ing.ingredientId,
        ownerType: ing.ownerType,
        ownerId: ing.ownerId,
        worldPosition: pos,
        visualState5: vs5,
        colorHex: spec.colorHex,
        roughness: spec.roughness,
        metalness: spec.metalness,
        scale: spec.scale
      });
    }

    for (const c of runtime.containers) {
      if (c.ownerType === 'CONSUMED') continue;
      const vs5 = resolveContainerVisualState(c);
      const pos =
        c.ownerType === 'STATION_SLOT'
          ? this.resolveStationPos(c.ownerId)
          : ([0, 1.05, 0] as Vec3Tuple);
      entities.push({
        kind: 'container',
        entityId: c.containerId,
        itemKey: c.kind,
        ownerType: c.ownerType,
        ownerId: c.ownerId,
        worldPosition: pos,
        visualState5: vs5,
        colorHex: getVesselColor(c),
        roughness: c.kind === 'plate' ? 0.25 : 0.35,
        metalness: c.kind === 'pot' || c.kind === 'pan' || c.kind === 'fry_basket' ? 0.8 : 0.0,
        scale: [1, 1, 1],
        vesselCleanState: c.cleanState
      });
    }

    const stations = runtime.stations.map((s) => ({
      stationId: s.stationId,
      kind: s.kind,
      worldPosition: this.resolveStationPos(s.stationId),
      occupiedEntityId: s.occupiedEntityId
    }));

    return {
      tickCount: simSnap.tickCount,
      entities,
      stations
    };
  }
}
