import * as THREE from 'three';
import type { IFxSystem, Vec3Tuple } from '../contracts-bridge';
import { buildOrderCard } from './story-1-6-config';
import {
  W12_SALAD_PROP_KEYS,
  type W12SaladPropKey
} from './Story16SaladPropsAssetLoader';
import type {
  IStory16RuleModule,
  Story16DeliveryScoreEntry,
  Story16OrderCard,
  Story16PeriodicOrderSpawnConfig,
  Story16RecipeKind,
  Story16StageId,
  Story16StageLayout,
  Story16StageScheduleEntry,
  Story16StateSnapshot,
  Story16StationRuntimeState,
  Story16StationSpec,
  Story16TipAndComboScoringConfig
} from './story-1-6-types';

export interface Story16MeasuredOverridesJson {
  readonly automaticStageSchedule?: readonly Story16StageScheduleEntry[];
  readonly periodicOrderSpawn?: Story16PeriodicOrderSpawnConfig;
  readonly tipAndComboScoring?: Story16TipAndComboScoringConfig;
}

export interface Story16ExternalRulePackJson {
  readonly ruleModuleId: string;
  readonly isTestConfigOnly: boolean;
  readonly description: string;
  readonly initialRemainingSeconds: number;
  readonly initialScore: number;
  readonly initialOrders: readonly Story16RecipeKind[];
  readonly appendOnCrashOrDescent?: readonly Story16RecipeKind[];
  readonly measuredOverrides?: Story16MeasuredOverridesJson;
  readonly deliveryScores: Readonly<
    Partial<
      Record<
        Story16RecipeKind,
        {
          readonly delta: number;
          readonly note: string;
        }
      >
    >
  >;
}

/**
 * Expected root IDs & anchor mapping for Fubuki's 12th visual candidate pack
 * (`12차 반입 후보`: 6 salad ingredient meshes + separated cutting board + knife + high-contrast plate).
 */
export interface Story16VisualCandidate12Manifest {
  readonly ingredientRootIds: readonly string[];
  readonly boardSurfaceRootId: string;
  readonly knifeRootId: string;
  readonly knifeSocketTarget: 'hand_r_socket';
  readonly highContrastPlateRootId: string;
}

export const STORY_1_6_VISUAL_CANDIDATE_12_SLOTS: Story16VisualCandidate12Manifest = {
  ingredientRootIds: [
    'lettuce_whole',
    'lettuce_chopped',
    'tomato_whole',
    'tomato_chopped',
    'cucumber_whole',
    'cucumber_chopped'
  ],
  boardSurfaceRootId: 'chopping_board_surface',
  knifeRootId: 'knife',
  knifeSocketTarget: 'hand_r_socket',
  highContrastPlateRootId: 'plate'
};

export interface VisualCandidate12PackReport {
  readonly presentKeys: readonly W12SaladPropKey[];
  readonly missingKeys: readonly W12SaladPropKey[];
  readonly complete: boolean;
}

const CANDIDATE_12_SLOT_MAP: Readonly<Record<string, W12SaladPropKey>> = {
  lettuce_whole: 'lettuce_whole',
  lettuce: 'lettuce_chopped',
  lettuce_chopped: 'lettuce_chopped',
  tomato_whole: 'tomato_whole',
  tomato: 'tomato_chopped',
  tomato_chopped: 'tomato_chopped',
  cucumber_whole: 'cucumber_whole',
  cucumber: 'cucumber_chopped',
  cucumber_chopped: 'cucumber_chopped',
  chopping_board_surface: 'chopping_board_surface',
  chopping_board: 'chopping_board_surface',
  knife: 'knife',
  plate: 'plate'
};

export function resolveCandidate12PropKey(token: string): W12SaladPropKey | null {
  return CANDIDATE_12_SLOT_MAP[token] ?? null;
}

export function inspectStory16VisualCandidate12Pack(root: THREE.Object3D): VisualCandidate12PackReport {
  const presentKeys: W12SaladPropKey[] = [];
  const missingKeys: W12SaladPropKey[] = [];
  for (const key of W12_SALAD_PROP_KEYS) {
    if (root.getObjectByName(key)) presentKeys.push(key);
    else missingKeys.push(key);
  }
  return {
    presentKeys,
    missingKeys,
    complete: missingKeys.length === 0
  };
}

export interface ResolvedStageFxHook {
  readonly fxHookId: string;
  readonly kind: string;
  readonly worldPosition: Vec3Tuple;
  readonly source: 'external_node' | 'contract_anchor';
}

export type ExternalFxHookHandler = (
  fxHookId: string,
  kind: string,
  worldPosition: Vec3Tuple,
  stage: Story16StageId
) => void;

export interface MountedStory16Backdrop {
  syncCooking(stations: readonly Story16StationRuntimeState[]): void;
  release(): void;
}

type Story16BackdropMount = (
  parent: THREE.Object3D,
  fallback: THREE.Object3D,
  layout: Story16StageLayout
) => MountedStory16Backdrop | null;

const backdropMounts = new WeakMap<THREE.Object3D, Story16BackdropMount>();

export function registerStory16Backdrop(source: THREE.Object3D, mount: Story16BackdropMount): () => void {
  backdropMounts.set(source, mount);
  return () => {
    if (backdropMounts.get(source) === mount) backdropMounts.delete(source);
  };
}

export function mountStory16Backdrop(
  source: THREE.Object3D,
  parent: THREE.Object3D,
  fallback: THREE.Object3D,
  layout: Story16StageLayout
): MountedStory16Backdrop | null {
  return backdropMounts.get(source)?.(parent, fallback, layout) ?? null;
}

// E-v1 flattened its station children into paint and hardware meshes. These
// palette rows identify only the baked food, plates and stock above the cabinet.
const crateSupplyColors: Partial<Record<NonNullable<Story16StationSpec['crateIngredient']>, readonly Vec3Tuple[]>> = {
  cucumber_whole: [[0.02843, 0.23455, 0.10224], [0.05781, 0.13843, 0.10462], [0.13843, 0.65141, 0.28315]],
  lettuce_whole: [[0.32778, 0.74540, 0.18448], [0.10462, 0.45079, 0.05781]],
  tomato_whole: [[0.08866, 0.23455, 0.03689], [0.74540, 0.04519, 0.03071]],
  nori: [[0.05781, 0.13843, 0.10462], [0.01850, 0.05781, 0.04817]],
  rice_raw: [[0.93869, 0.86316, 0.67244], [0.04092, 0.07421, 0.17144], [0.90466, 0.72306, 0.42327], [0.67954, 0.44520, 0.19807]]
};
const bakedPlateColors: readonly Vec3Tuple[] = [[0.91310, 0.90466, 0.87137]];
const bakedStockColors: readonly Vec3Tuple[] = [[0.90466, 0.72306, 0.42327]];

/** Adjusts owned station clones. Baked crate contents remain one hideable mesh. */
export function separateStory16BakedItems(station: Story16StationSpec, visual: THREE.Object3D): THREE.Mesh | null {
  const kind = station.kind;
  const colors = kind === 'crate' && station.crateIngredient ? crateSupplyColors[station.crateIngredient]
    : kind === 'plate_spawn' ? bakedPlateColors
    : kind === 'stove_pot' ? bakedStockColors
    : undefined;
  if (!colors) return null;
  const mesh = visual.getObjectByName(`${station.stationId}_paint`) ??
    visual.getObjectByName(`${station.stationId} paint`);
  if (!(mesh instanceof THREE.Mesh) || Array.isArray(mesh.material)) return null;

  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  const color = geometry.getAttribute('color');
  if (!position || !color) return null;
  const index = geometry.getIndex();
  const count = index?.count ?? position.count;
  const hardware: number[] = [];
  const items: number[] = [];
  const matchesSupply = (vertex: number): boolean =>
    position.getY(vertex) >= station.position[1] - 0.001 &&
    colors.some(([r, g, b]) =>
      Math.abs(color.getX(vertex) - r) < 0.003 &&
      Math.abs(color.getY(vertex) - g) < 0.003 &&
      Math.abs(color.getZ(vertex) - b) < 0.003
    );

  for (let i = 0; i + 2 < count; i += 3) {
    const a = index?.getX(i) ?? i;
    const b = index?.getX(i + 1) ?? i + 1;
    const c = index?.getX(i + 2) ?? i + 2;
    (matchesSupply(a) && matchesSupply(b) && matchesSupply(c) ? items : hardware).push(a, b, c);
  }
  if (items.length === 0 || hardware.length === 0) return null;
  geometry.setIndex(hardware);
  if (kind !== 'crate') return null;

  const crateContents = mesh.clone(false);
  crateContents.name = `${station.stationId}_contents`;
  crateContents.geometry = geometry.clone();
  crateContents.geometry.setIndex(items);
  mesh.parent?.add(crateContents);
  return crateContents;
}

export interface ExternalStageMountReport {
  readonly stage: Story16StageId;
  readonly totalStations: number;
  readonly matchedStationIds: readonly string[];
  readonly missingStationIds: readonly string[];
  readonly matchedFxHookIds: readonly string[];
  readonly missingFxHookIds: readonly string[];
  readonly externalSceneAttached: boolean;
}

const VALID_RECIPES: ReadonlySet<string> = new Set<Story16RecipeKind>([
  'salad_lettuce',
  'salad_lettuce_tomato',
  'salad_lettuce_tomato_cucumber',
  'sushi_cucumber'
]);

const VALID_STAGES: ReadonlySet<string> = new Set<Story16StageId>([
  'balloon',
  'balloon_storm',
  'descent',
  'sushi_restaurant_after_crash'
]);

function assertRecipeKind(v: string): Story16RecipeKind {
  if (!VALID_RECIPES.has(v)) {
    throw new Error(`[Story16ExternalAdapter] Unsupported recipeKind '${v}'`);
  }
  return v as Story16RecipeKind;
}

function validateMeasuredOverrides(
  raw: Story16MeasuredOverridesJson | undefined
): Story16MeasuredOverridesJson | undefined {
  if (!raw) return undefined;

  let automaticStageSchedule: readonly Story16StageScheduleEntry[] | undefined;
  if (raw.automaticStageSchedule) {
    automaticStageSchedule = raw.automaticStageSchedule.map((entry) => {
      if (!VALID_STAGES.has(entry.targetStage)) {
        throw new Error(`[Story16ExternalAdapter] Invalid targetStage '${entry.targetStage}'`);
      }
      if (!Number.isFinite(entry.atRemainingSeconds) || entry.atRemainingSeconds < 0) {
        throw new Error(
          `[Story16ExternalAdapter] Invalid atRemainingSeconds: ${String(entry.atRemainingSeconds)}`
        );
      }
      return {
        atRemainingSeconds: entry.atRemainingSeconds,
        targetStage: entry.targetStage
      };
    });
  }

  let periodicOrderSpawn: Story16PeriodicOrderSpawnConfig | undefined;
  if (raw.periodicOrderSpawn) {
    const p = raw.periodicOrderSpawn;
    if (!Number.isFinite(p.intervalSeconds) || p.intervalSeconds <= 0) {
      throw new Error(`[Story16ExternalAdapter] Invalid periodicOrderSpawn.intervalSeconds`);
    }
    if (!Number.isFinite(p.maxQueueSize) || p.maxQueueSize <= 0) {
      throw new Error(`[Story16ExternalAdapter] Invalid periodicOrderSpawn.maxQueueSize`);
    }
    if (!Array.isArray(p.balloonPool) || p.balloonPool.length === 0) {
      throw new Error(`[Story16ExternalAdapter] balloonPool must be non-empty`);
    }
    if (!Array.isArray(p.restaurantPool) || p.restaurantPool.length === 0) {
      throw new Error(`[Story16ExternalAdapter] restaurantPool must be non-empty`);
    }
    periodicOrderSpawn = {
      intervalSeconds: p.intervalSeconds,
      maxQueueSize: Math.floor(p.maxQueueSize),
      balloonPool: p.balloonPool.map(assertRecipeKind),
      restaurantPool: p.restaurantPool.map(assertRecipeKind)
    };
  }

  let tipAndComboScoring: Story16TipAndComboScoringConfig | undefined;
  if (raw.tipAndComboScoring) {
    const s = raw.tipAndComboScoring;
    if (
      !Number.isFinite(s.tipPerOrderMax) ||
      !Number.isFinite(s.orderLifetimeSeconds) ||
      !Number.isFinite(s.maxComboMultiplier) ||
      !Number.isFinite(s.expiredPenaltyPoints)
    ) {
      throw new Error('[Story16ExternalAdapter] Invalid tipAndComboScoring numeric field');
    }
    tipAndComboScoring = {
      tipPerOrderMax: Math.max(0, s.tipPerOrderMax),
      orderLifetimeSeconds: Math.max(0, s.orderLifetimeSeconds),
      maxComboMultiplier: Math.max(1, s.maxComboMultiplier),
      expiredPenaltyPoints: Math.max(0, s.expiredPenaltyPoints)
    };
  }

  return {
    automaticStageSchedule,
    periodicOrderSpawn,
    tipAndComboScoring
  };
}

/**
 * Validates an external JSON rule pack (e.g., from R research or test config)
 * and builds a hot-swappable `IStory16RuleModule` without touching rendering or input.
 */
export function createRuleModuleFromExternalJson(
  json: Story16ExternalRulePackJson
): IStory16RuleModule {
  if (!json.ruleModuleId || typeof json.ruleModuleId !== 'string') {
    throw new Error('[Story16ExternalAdapter] ruleModuleId must be a non-empty string');
  }
  if (!Number.isFinite(json.initialRemainingSeconds) || json.initialRemainingSeconds <= 0) {
    throw new Error(
      `[Story16ExternalAdapter] Invalid initialRemainingSeconds: ${String(json.initialRemainingSeconds)}`
    );
  }
  if (!Number.isFinite(json.initialScore)) {
    throw new Error(`[Story16ExternalAdapter] Invalid initialScore: ${String(json.initialScore)}`);
  }
  if (!Array.isArray(json.initialOrders) || json.initialOrders.length === 0) {
    throw new Error('[Story16ExternalAdapter] initialOrders must be a non-empty array');
  }

  const initialKinds = json.initialOrders.map((r) => assertRecipeKind(r));
  const crashAppends = (json.appendOnCrashOrDescent ?? []).map((r) => assertRecipeKind(r));
  const validatedOverrides = validateMeasuredOverrides(json.measuredOverrides);

  // Guard against silently converting missing deliveryScores into 0 for active recipes (Fubuki R-check §4)
  for (const activeKind of new Set([...initialKinds, ...crashAppends])) {
    const entry = json.deliveryScores?.[activeKind];
    if (!entry || !Number.isFinite(entry.delta) || entry.delta <= 0) {
      throw new Error(
        `[Story16ExternalAdapter] Missing or invalid positive deliveryScore for active recipe '${activeKind}'`
      );
    }
  }

  const scoreTable: Record<Story16RecipeKind, Story16DeliveryScoreEntry> = {
    salad_lettuce: {
      delta: Number(json.deliveryScores?.salad_lettuce?.delta ?? 0),
      isTestConfigOnly: true,
      note: String(json.deliveryScores?.salad_lettuce?.note ?? 'external_json')
    },
    salad_lettuce_tomato: {
      delta: Number(json.deliveryScores?.salad_lettuce_tomato?.delta ?? 0),
      isTestConfigOnly: true,
      note: String(json.deliveryScores?.salad_lettuce_tomato?.note ?? 'external_json')
    },
    salad_lettuce_tomato_cucumber: {
      delta: Number(json.deliveryScores?.salad_lettuce_tomato_cucumber?.delta ?? 0),
      isTestConfigOnly: true,
      note: String(json.deliveryScores?.salad_lettuce_tomato_cucumber?.note ?? 'external_json')
    },
    sushi_cucumber: {
      delta: Number(json.deliveryScores?.sushi_cucumber?.delta ?? 0),
      isTestConfigOnly: true,
      note: String(json.deliveryScores?.sushi_cucumber?.note ?? 'external_json')
    }
  };

  return {
    ruleModuleId: json.ruleModuleId,
    isTestConfigOnly: json.isTestConfigOnly !== false,
    description: json.description || '외부 JSON 규칙 모듈',
    initialRemainingSeconds: json.initialRemainingSeconds,
    initialScore: json.initialScore,
    automaticStageSchedule: validatedOverrides?.automaticStageSchedule,
    periodicOrderSpawn: validatedOverrides?.periodicOrderSpawn,
    tipAndComboScoring: validatedOverrides?.tipAndComboScoring,
    createInitialOrderQueue(currentRemainingSec: number): Story16OrderCard[] {
      return initialKinds.map((kind, idx) =>
        buildOrderCard(`ord_ext_${idx + 1}`, kind, currentRemainingSec)
      );
    },
    onStageTransitionOrders(
      nextStage: Story16StageId,
      existingQueue: readonly Story16OrderCard[],
      currentRemainingSec: number,
      allocateOrderId: () => string
    ): Story16OrderCard[] {
      const preserved = [...existingQueue];
      if (nextStage === 'descent' || nextStage === 'sushi_restaurant_after_crash') {
        for (const kind of crashAppends) {
          if (!preserved.some((c) => c.recipeKind === kind)) {
            preserved.push(buildOrderCard(allocateOrderId(), kind, currentRemainingSec));
          }
        }
      }
      return preserved;
    },
    getDeliveryScore(recipeKind: Story16RecipeKind): Story16DeliveryScoreEntry {
      return scoreTable[recipeKind];
    }
  };
}

/**
 * Resolves `STORY_1_6_FX_HOOKS` against mounted external stage nodes or contract anchors,
 * periodically feeds active cooking-pot steam into `IFxSystem`, and delegates stage FX
 * events to an optional Astra M extension handler.
 */
export class Story16StageFxDirector {
  private steamAccumulatorSec = 0;
  private readonly firedOneShotHooks = new Set<string>();
  private externalHookHandler: ExternalFxHookHandler | null = null;
  private readonly tmpVec = new THREE.Vector3();

  public setExternalHookHandler(handler: ExternalFxHookHandler | null): void {
    this.externalHookHandler = handler;
  }

  public resetStageTransitions(): void {
    this.firedOneShotHooks.clear();
    this.steamAccumulatorSec = 0;
  }

  public resolveStageHooks(
    layout: Story16StageLayout,
    stageRoot?: THREE.Object3D | null
  ): ResolvedStageFxHook[] {
    stageRoot?.updateMatrixWorld(true);
    return layout.fxHooks.map((h) => {
      const node = stageRoot?.getObjectByName(h.fxHookId);
      if (node) {
        node.getWorldPosition(this.tmpVec);
        return {
          fxHookId: h.fxHookId,
          kind: h.kind,
          worldPosition: [this.tmpVec.x, this.tmpVec.y, this.tmpVec.z],
          source: 'external_node'
        };
      }
      return {
        fxHookId: h.fxHookId,
        kind: h.kind,
        worldPosition: h.anchorPosition,
        source: 'contract_anchor'
      };
    });
  }

  public tickStageFx(
    dtSec: number,
    layout: Story16StageLayout,
    snapshot: Story16StateSnapshot,
    fxSystem: IFxSystem | null,
    stageRoot?: THREE.Object3D | null
  ): ResolvedStageFxHook[] {
    const resolved = this.resolveStageHooks(layout, stageRoot);

    if (this.externalHookHandler) {
      for (const hook of resolved) {
        const transitionKey = `${snapshot.stage}:${hook.fxHookId}`;
        if (!this.firedOneShotHooks.has(transitionKey)) {
          this.firedOneShotHooks.add(transitionKey);
          this.externalHookHandler(hook.fxHookId, hook.kind, hook.worldPosition, snapshot.stage);
        }
      }
    }

    const packOwnsSteam = stageRoot ? backdropMounts.has(stageRoot) : false;
    if (dtSec > 0 && fxSystem && !packOwnsSteam && snapshot.stage === 'sushi_restaurant_after_crash') {
      this.steamAccumulatorSec += dtSec;
      if (this.steamAccumulatorSec >= 0.45) {
        this.steamAccumulatorSec = 0;
        for (const st of snapshot.stations) {
          if (!st.cookingState) continue;
          const spec = layout.stations.find((s) => s.stationId === st.stationId);
          if (!spec?.fxHookId) continue;
          const hook = resolved.find((h) => h.fxHookId === spec.fxHookId);
          if (hook) {
            fxSystem.emit({
              kind: 'pot_steam',
              worldPosition: hook.worldPosition,
              sourceId: spec.fxHookId,
              intensity: st.cookingState.ready ? 1.2 : 0.75
            });
          }
        }
      }
    }

    return resolved;
  }
}

/**
 * Inspects an incoming Astra E stage GLB scene root against `Story16StageLayout`
 * stationId and fxHookId anchors (`ops/domains/W/story-1-6-handoff-contracts.json`).
 */
export function adaptExternalStageScene(
  externalRoot: THREE.Object3D,
  layout: Story16StageLayout
): ExternalStageMountReport {
  const matchedStationIds: string[] = [];
  const missingStationIds: string[] = [];
  for (const s of layout.stations) {
    if (externalRoot.getObjectByName(s.stationId)) {
      matchedStationIds.push(s.stationId);
    } else {
      missingStationIds.push(s.stationId);
    }
  }

  const matchedFxHookIds: string[] = [];
  const missingFxHookIds: string[] = [];
  for (const h of layout.fxHooks) {
    if (externalRoot.getObjectByName(h.fxHookId)) {
      matchedFxHookIds.push(h.fxHookId);
    } else {
      missingFxHookIds.push(h.fxHookId);
    }
  }

  return {
    stage: layout.stage,
    totalStations: layout.stations.length,
    matchedStationIds,
    missingStationIds,
    matchedFxHookIds,
    missingFxHookIds,
    externalSceneAttached: matchedStationIds.length > 0
  };
}
