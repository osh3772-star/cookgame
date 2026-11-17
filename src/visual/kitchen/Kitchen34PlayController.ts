import * as THREE from 'three';
import type { CookingAppliance } from '../../../contracts/kitchen-contract';
import clipContract from '../../../contracts/clip-contract.json';
import type {
  DispatchedActionEvent,
  IFxSystem,
  PropAnchorSpec,
  Vec3Tuple
} from '../contracts-bridge';
import type { Kitchen34AssetLibrary } from '../fx/Kitchen34AssetLibrary';
import type { KitchenDlcAssetLibrary } from '../fx/KitchenDlcAssetLibrary';
import { KitchenPresentationFx, type SurfaceLook } from '../fx/KitchenPresentationFx';
import { ActionEventDispatcher } from '../timeline/ActionEventDispatcher';
import { BASE_22_INGREDIENTS } from './kitchen-catalog-data';
import { buildBaseCatalog, type Combo, type Operation, type Order } from './kitchen-core';
import {
  KitchenSimulation,
  type ContainerKind,
  type KitchenSimulationPolicyConfig,
  type StationKind
} from './kitchen-simulation';
import {
  INGREDIENT_5STATE_PALETTE,
  KitchenVisualBridge,
  computeSocketCounterOffsetAnchor,
  computeT08CarrySocketDecomposition,
  type DispatchedVisualBridgeAction,
  type KitchenVisualEntityDescriptor,
  type T08CarrySocketDecomposition
} from './KitchenVisualBridge';
import {
  KITCHEN34_INTERACTIVE_STATIONS,
  Kitchen34InteractiveScene,
  type Kitchen34MountSummary,
  type Kitchen34StationPlacement
} from './Kitchen34InteractiveScene';

export type Kitchen34CoursePresetId =
  | 'course_sashimi_sushi_steam'
  | 'course_salad_burger_fried'
  | 'course_pasta_burrito_pizza'
  | 'course_dumpling_pancake_cake'
  | 'course_all_34_freeplay';

export interface Kitchen34CoursePreset {
  readonly id: Kitchen34CoursePresetId;
  readonly labelKo: string;
  readonly recipeIds: readonly string[];
  readonly crateIngredients: readonly [string, string, string, string, string, string];
}

export const KITCHEN34_COURSE_PRESETS: Readonly<Record<Kitchen34CoursePresetId, Kitchen34CoursePreset>> = {
  course_sashimi_sushi_steam: {
    id: 'course_sashimi_sushi_steam',
    labelKo: '사시미 · 초밥 · 생선찜 (J1·J2)',
    recipeIds: [
      'base.sashimi.fish',
      'base.sashimi.shrimp',
      'base.sushi.fish',
      'base.sushi.cucumber',
      'base.sushi.mixed',
      'base.steam.fish'
    ],
    crateIngredients: ['fish', 'shrimp', 'rice', 'nori', 'cucumber', 'lettuce']
  },
  course_salad_burger_fried: {
    id: 'course_salad_burger_fried',
    labelKo: '샐러드 · 버거 · 튀김',
    recipeIds: [
      'base.salad.lettuce',
      'base.salad.tomato',
      'base.salad.cucumber',
      'base.burger.basic',
      'base.burger.cheese',
      'base.burger.cheese_lettuce',
      'base.burger.lettuce_tomato',
      'base.fried.potato',
      'base.fried.chicken',
      'base.fried.combo'
    ],
    crateIngredients: ['lettuce', 'tomato', 'cucumber', 'beef', 'burger_bun', 'cheese']
  },
  course_pasta_burrito_pizza: {
    id: 'course_pasta_burrito_pizza',
    labelKo: '파스타 · 부리토 · 피자',
    recipeIds: [
      'base.pasta.tomato',
      'base.pasta.beef',
      'base.pasta.mushroom',
      'base.pasta.seafood',
      'base.burrito.beef',
      'base.burrito.chicken',
      'base.burrito.mushroom',
      'base.pizza.cheese',
      'base.pizza.pepperoni',
      'base.pizza.chicken'
    ],
    crateIngredients: ['pasta', 'tomato', 'beef', 'tortilla', 'rice', 'pizza_dough']
  },
  course_dumpling_pancake_cake: {
    id: 'course_dumpling_pancake_cake',
    labelKo: '만두 · 팬케이크 · 케이크 (J3)',
    recipeIds: [
      'base.dumpling.beef',
      'base.dumpling.carrot',
      'base.dumpling.shrimp',
      'base.pancake.plain',
      'base.pancake.chocolate',
      'base.cake.honey',
      'base.cake.chocolate',
      'base.cake.carrot'
    ],
    crateIngredients: ['flour', 'egg', 'honey', 'chocolate', 'carrot', 'beef']
  },
  course_all_34_freeplay: {
    id: 'course_all_34_freeplay',
    labelKo: '본편 34종 전수 자유 조리 (J4·J5)',
    recipeIds: buildBaseCatalog().map((r) => r.id),
    crateIngredients: ['fish', 'rice', 'nori', 'lettuce', 'tomato', 'beef']
  }
};

export interface Kitchen34PlaySnapshot {
  readonly activeCourseId: Kitchen34CoursePresetId;
  readonly activeCourseLabelKo: string;
  readonly profileNotice: string;
  readonly scoreTotal: number;
  readonly combo: Combo;
  readonly orders: readonly Order[];
  readonly heldEntity: KitchenVisualEntityDescriptor | null;
  readonly nearestStation: Kitchen34StationPlacement | null;
  readonly crateIngredients: Readonly<Record<string, string>>;
  readonly carrySocketOffsetY: number;
  readonly carrySocketOffsetZ: number;
  readonly carrySocketDecomposition: T08CarrySocketDecomposition;
  readonly carryAnchorSpec: PropAnchorSpec;
  readonly mountSummary: Kitchen34MountSummary;
  readonly lastActionMessage: string;
  readonly dishConservation: {
    readonly initial: number;
    readonly observed: number;
    readonly conserved: boolean;
  };
}

const STATION_MAP = new Map<string, Kitchen34StationPlacement>(
  KITCHEN34_INTERACTIVE_STATIONS.map((s) => [s.stationId, s])
);
const STATION_WORK_COORDS: Readonly<Record<string, Vec3Tuple>> = Object.fromEntries(
  KITCHEN34_INTERACTIVE_STATIONS.map((s) => [s.stationId, s.workPoint])
);
const BASE_22_LABELS = new Map(BASE_22_INGREDIENTS.map((i) => [i.id, i.labelKo]));
const STATION_COOKING_APPLIANCE: Readonly<Partial<Record<StationKind, CookingAppliance>>> = {
  oven: 'oven',
  deep_fryer: 'deep_fryer',
  stand_mixer: 'stand_mixer',
  steamer: 'steamer'
};

function resolveOperationForStationAndContainer(
  placement: Kitchen34StationPlacement,
  containerKind: ContainerKind
): Operation | undefined {
  if (placement.equipmentKey === 'pan_hob' || containerKind === 'pan') return 'pan';
  if (containerKind === 'pot') return 'boil';
  if (containerKind === 'fry_basket') return 'deep_fry';
  if (containerKind === 'bamboo_steamer') return 'steam';
  if (containerKind === 'mixing_bowl') {
    return placement.simKind === 'oven' ? 'bake' : 'mix';
  }
  if (placement.simKind === 'oven') return 'bake';
  return undefined;
}

/**
 * W-Stage 3B: Interactive runtime controller binding keyboard/touch player commands (`WASD`, `Space`, `C`)
 * to headless `KitchenSimulation` (34 base recipes), `KitchenVisualBridge`, `KitchenPresentationFx`,
 * and `Kitchen34InteractiveScene`.
 */
export class Kitchen34PlayController {
  public readonly actorId = 'chef_1';
  public readonly sceneView = new Kitchen34InteractiveScene();

  private simulation!: KitchenSimulation;
  private bridge!: KitchenVisualBridge;
  private presentationFx!: KitchenPresentationFx;
  private activeCourseId: Kitchen34CoursePresetId = 'course_sashimi_sushi_steam';
  private carrySocketOffsetY = 0.28;
  private carrySocketOffsetZ = 0.082;
  private lastActionMessage = '본편 34종 주방 준비 완료 (Space 집기/놓기/배식 · C 썰기/설거지)';
  private tickAccumulatorSec = 0;
  private cmdCounter = 0;
  private orderCounter = 0;
  private readonly crateIngredientMap = new Map<string, string>();
  private readonly fxSystem: IFxSystem | null;
  private readonly looksRecorded: string[] = [];
  private readonly extinguishedContainerIds = new Set<string>();
  private readonly extinguishSprayTimers = new Map<string, number>();

  constructor(options?: {
    readonly fxSystem?: IFxSystem | null;
    readonly library?: Kitchen34AssetLibrary | null;
    readonly dlcLibrary?: KitchenDlcAssetLibrary | null;
    readonly initialCourseId?: Kitchen34CoursePresetId;
  }) {
    this.fxSystem = options?.fxSystem ?? null;
    if (options?.library) {
      this.sceneView.attachAssetLibrary(options.library);
    }
    if (options?.dlcLibrary) {
      this.sceneView.attachDlcAssetLibrary(options.dlcLibrary);
    }
    this.selectCoursePreset(options?.initialCourseId ?? 'course_sashimi_sushi_steam');
  }

  public attachAssetLibrary(library: Kitchen34AssetLibrary | null): Kitchen34MountSummary {
    const summary = this.sceneView.attachAssetLibrary(library);
    this.syncVisualsNow(0, 0, 0, undefined);
    return summary;
  }

  public attachDlcAssetLibrary(dlcLibrary: KitchenDlcAssetLibrary | null): Kitchen34MountSummary {
    const summary = this.sceneView.attachDlcAssetLibrary(dlcLibrary);
    this.syncVisualsNow(0, 0, 0, undefined);
    return summary;
  }

  public getSimulation(): KitchenSimulation {
    return this.simulation;
  }

  public getActiveCourseId(): Kitchen34CoursePresetId {
    return this.activeCourseId;
  }

  public getCarrySocketOffsetY(): number {
    return this.carrySocketOffsetY;
  }

  public getCarrySocketOffsetZ(): number {
    return this.carrySocketOffsetZ;
  }

  public getCarryAnchorSpec(): PropAnchorSpec {
    return computeSocketCounterOffsetAnchor({
      propId: 'plate',
      category: 'vessel',
      socketWorldY: Number((0.8 - this.carrySocketOffsetY).toFixed(6)),
      counterSurfaceY: 0.8,
      socketToCounterOffsetZ: this.carrySocketOffsetZ,
      propHalfHeightY: 0
    });
  }

  public setCarrySocketOffsetY(offsetY: number, offsetZ?: number): PropAnchorSpec {
    const clamped = Math.max(-0.2, Math.min(0.6, offsetY));
    this.carrySocketOffsetY = Number(clamped.toFixed(4));
    if (typeof offsetZ === 'number' && Number.isFinite(offsetZ)) {
      this.carrySocketOffsetZ = Number(Math.max(-0.2, Math.min(0.4, offsetZ)).toFixed(4));
    }
    const decomp = computeT08CarrySocketDecomposition(
      0.8 - this.carrySocketOffsetY,
      0.8,
      this.carrySocketOffsetZ
    );
    this.lastActionMessage = `carry_socket 보정: ΔY=${decomp.verticalDeltaY.toFixed(3)}u, ΔZ=${decomp.forwardOffsetZ.toFixed(3)}u (3D=${decomp.euclideanDistance3D.toFixed(3)}u)`;
    return this.getCarryAnchorSpec();
  }

  public selectCoursePreset(courseId: Kitchen34CoursePresetId): void {
    this.activeCourseId = courseId;
    const preset = KITCHEN34_COURSE_PRESETS[courseId];
    this.presentationFx?.dispose();

    const policy: KitchenSimulationPolicyConfig = {
      profile: 'development-playable',
      activeRecipeIds: preset.recipeIds,
      prepDurationTicks: 3,
      processDurationsTicks: {
        boil: 4,
        pan: 4,
        deep_fry: 4,
        mix: 3,
        bake: 5,
        steam: 4,
        grill: 4,
        blend: 3
      },
      washDurationTicks: 2,
      returnDelayTicks: 4,
      orderLifetimeTicks: 80,
      requiresWashOnReturn: true
    };

    this.simulation = new KitchenSimulation(policy);
    this.simulation.addActor(this.actorId);
    this.crateIngredientMap.clear();
    this.extinguishedContainerIds.clear();
    this.extinguishSprayTimers.clear();
    this.orderCounter = 0;

    let crateIdx = 0;
    for (const st of KITCHEN34_INTERACTIVE_STATIONS) {
      let crateIng = st.defaultCrateIngredientId;
      if (st.simKind === 'ingredient_crate') {
        crateIng = preset.crateIngredients[crateIdx % preset.crateIngredients.length] ?? crateIng;
        crateIdx += 1;
        if (crateIng) {
          this.crateIngredientMap.set(st.stationId, crateIng);
        }
      }
      this.simulation.addStation(st.stationId, st.simKind, crateIng);
      if (st.initialContainer) {
        this.simulation.spawnContainer(
          st.initialContainer.containerId,
          st.initialContainer.kind,
          st.stationId
        );
      }
    }

    const initialSeedCount = Math.min(3, preset.recipeIds.length);
    for (let i = 0; i < initialSeedCount; i += 1) {
      this.orderCounter += 1;
      this.simulation.addOrder(`ord_k34_${this.orderCounter}`, preset.recipeIds[i]);
    }

    this.bridge = new KitchenVisualBridge({
      simulation: this.simulation,
      fxSystem: this.fxSystem,
      stationWorldPositions: STATION_WORK_COORDS
    });
    this.presentationFx = new KitchenPresentationFx({
      anchor: (entityId, stationId) => this.sceneView.getAnchorObject(entityId, stationId),
      setLook: (entityId, look: SurfaceLook) => {
        this.looksRecorded.push(`${entityId}/${look}`);
      },
      warn: (entityId) => {
        this.lastActionMessage = `과열 경고! (${entityId})`;
      }
    });
    this.lastActionMessage = `코스 전환: ${preset.labelKo} (${preset.recipeIds.length}종)`;
    this.syncVisualsNow(0, 0, 0, undefined);
  }

  public setCrateIngredient(crateStationId: string, ingredientId: string): void {
    const placement = STATION_MAP.get(crateStationId);
    if (!placement || placement.simKind !== 'ingredient_crate') {
      throw new Error(`Invalid crate stationId: ${crateStationId}`);
    }
    if (!BASE_22_LABELS.has(ingredientId)) {
      throw new Error(`Unsupported base ingredient: ${ingredientId}`);
    }
    this.simulation.addStation(crateStationId, 'ingredient_crate', ingredientId);
    this.crateIngredientMap.set(crateStationId, ingredientId);
    const label = BASE_22_LABELS.get(ingredientId) ?? ingredientId;
    this.lastActionMessage = `${placement.labelKo} 재료 변경 -> ${label} (${ingredientId})`;
    this.syncVisualsNow(0, 0, 0, undefined);
  }

  public findNearestStation(
    chefX: number,
    chefZ: number,
    yawRad = 0,
    maxDist = 1.65
  ): Kitchen34StationPlacement | null {
    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    let best: Kitchen34StationPlacement | null = null;
    let bestScore = Infinity;

    for (const s of KITCHEN34_INTERACTIVE_STATIONS) {
      const dx = s.position[0] - chefX;
      const dz = s.position[2] - chefZ;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist) continue;
      const inv = dist > 1e-4 ? 1 / dist : 0;
      const dot = (dx * fwdX + dz * fwdZ) * inv;
      const score = dist + (1 - dot) * 0.14;
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    return best;
  }

  public interactAt(
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): { readonly ok: boolean; readonly action: string; readonly message: string } {
    const target = this.findNearestStation(chefX, chefZ, yawRad);
    if (!target) {
      this.lastActionMessage = '주변에 상호작용할 작업대가 없습니다.';
      return { ok: false, action: 'none', message: this.lastActionMessage };
    }

    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const heldIng = runtime.ingredients.find(
      (i) => i.ownerType === 'ACTOR_HAND' && i.ownerId === this.actorId
    );
    const heldCont = runtime.containers.find(
      (c) => c.ownerType === 'ACTOR_HAND' && c.ownerId === this.actorId
    );
    const stationSlotId =
      runtime.stations.find((s) => s.stationId === target.stationId)?.occupiedEntityId ?? null;
    const stationCont = stationSlotId
      ? runtime.containers.find((c) => c.containerId === stationSlotId) ?? null
      : null;

    try {
      // 1. Crate pickup
      if (target.simKind === 'ingredient_crate' && !heldIng && !heldCont) {
        const spawned = this.simulation.pickupFromCrate(this.actorId, target.stationId);
        const ko = BASE_22_LABELS.get(spawned.ingredientId) ?? spawned.ingredientId;
        this.lastActionMessage = `${ko} 집음`;
        return { ok: true, action: 'pickup_crate', message: this.lastActionMessage };
      }

      // 2. Trash disposal
      if (target.simKind === 'trash_bin' && (heldIng || heldCont)) {
        this.simulation.trashHeldContents(this.actorId);
        if (heldCont) {
          this.extinguishedContainerIds.delete(heldCont.containerId);
        }
        this.sceneView.emitApplianceBurst(target.stationId, 'TrashDisposePuff');
        this.lastActionMessage = '쓰레기통에 비웠습니다.';
        return { ok: true, action: 'trash', message: this.lastActionMessage };
      }

      // 3. Serving pass
      if (target.simKind === 'serving_station' && heldCont?.servingVessel) {
        this.cmdCounter += 1;
        const out = this.simulation.serveHeldDish(this.actorId, `cmd_k34_${this.cmdCounter}`, 8);
        if (out.kind === 'served') {
          this.sceneView.emitApplianceBurst(target.stationId, 'ServeSuccessSparkle');
          const preset = KITCHEN34_COURSE_PRESETS[this.activeCourseId];
          const nextRecipe = preset.recipeIds[this.orderCounter % preset.recipeIds.length];
          this.orderCounter += 1;
          this.simulation.addOrder(`ord_k34_${this.orderCounter}`, nextRecipe);
          this.lastActionMessage = `배식 성공! (+${out.scoreDelta} TEST 점수)`;
          return { ok: true, action: 'served', message: this.lastActionMessage };
        }
        this.lastActionMessage = `배식 거부 (${out.reason})`;
        return { ok: false, action: 'serve_rejected', message: this.lastActionMessage };
      }

      // 4A. Pour held cooked container contents onto stationary serving plate
      if (heldCont && !heldCont.servingVessel && heldCont.completedFood && stationCont?.servingVessel) {
        this.simulation.transferContainerContentsToPlate(
          this.actorId,
          heldCont.containerId,
          stationCont.containerId
        );
        this.lastActionMessage = `${heldCont.kind} -> ${stationCont.containerId} 담기 완료`;
        return { ok: true, action: 'transfer_to_plate', message: this.lastActionMessage };
      }

      // 4B. Scoop stationary cooked container contents onto held serving plate
      if (heldCont?.servingVessel && stationCont && !stationCont.servingVessel && stationCont.completedFood) {
        this.simulation.transferContainerContentsToPlate(
          this.actorId,
          stationCont.containerId,
          heldCont.containerId
        );
        this.lastActionMessage = `${stationCont.kind} -> 손에 든 접시에 담기 완료`;
        return { ok: true, action: 'scoop_to_held_plate', message: this.lastActionMessage };
      }

      // 5. Insert held ingredient into station container
      if (heldIng && stationCont) {
        const op = resolveOperationForStationAndContainer(target, stationCont.kind);
        this.simulation.insertHeldIngredientIntoContainer(this.actorId, target.stationId, op);
        this.lastActionMessage = `${stationCont.kind}에 재료 투입`;
        return { ok: true, action: 'insert_ingredient', message: this.lastActionMessage };
      }

      // 6. Place held entity onto empty station
      if ((heldIng || heldCont) && !stationSlotId) {
        this.simulation.placeHeldOnStation(this.actorId, target.stationId);
        this.lastActionMessage = `${target.labelKo}에 내려놓음`;
        return { ok: true, action: 'place', message: this.lastActionMessage };
      }

      // 7. Pick up occupied entity from station
      if (!heldIng && !heldCont && stationSlotId) {
        this.simulation.pickupEntity(this.actorId, target.stationId);
        this.lastActionMessage = `${target.labelKo}에서 집음`;
        return { ok: true, action: 'pickup_station', message: this.lastActionMessage };
      }
    } catch (err) {
      this.lastActionMessage = `작업 불가: ${err instanceof Error ? err.message : String(err)}`;
      return { ok: false, action: 'rejected', message: this.lastActionMessage };
    }

    this.lastActionMessage = `${target.labelKo}: 현재 상태에서 수행할 작업 없음`;
    return { ok: false, action: 'none', message: this.lastActionMessage };
  }

  public extinguishAt(
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): {
    readonly ok: boolean;
    readonly stationId: string | null;
    readonly message: string;
  } {
    const target = this.findNearestStation(chefX, chefZ, yawRad);
    if (!target) {
      return { ok: false, stationId: null, message: '소화할 작업대가 주변에 없습니다.' };
    }
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const slotId = runtime.stations.find((s) => s.stationId === target.stationId)?.occupiedEntityId;
    const cont = slotId ? runtime.containers.find((c) => c.containerId === slotId) : null;
    if (cont?.ruined) {
      this.extinguishedContainerIds.add(cont.containerId);
    }
    this.extinguishSprayTimers.set(target.stationId, 0.76);
    this.syncApplianceFxNow(0);
    this.lastActionMessage = `${target.labelKo} 소화 분사 완료`;
    return { ok: true, stationId: target.stationId, message: this.lastActionMessage };
  }

  public workAt(
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): {
    readonly ok: boolean;
    readonly actionKind: 'chop' | 'wash' | 'extinguish' | 'none';
    readonly completed: boolean;
    readonly stationId: string | null;
    readonly message: string;
  } {
    const target = this.findNearestStation(chefX, chefZ, yawRad);
    if (!target) {
      return {
        ok: false,
        actionKind: 'none',
        completed: false,
        stationId: null,
        message: '주변에 손질·설거지 작업대가 없습니다.'
      };
    }

    try {
      const preRuntime = this.simulation.getRuntimeEntitiesSnapshot();
      const preSlotId = preRuntime.stations.find((s) => s.stationId === target.stationId)?.occupiedEntityId;
      const preCont = preSlotId
        ? preRuntime.containers.find((c) => c.containerId === preSlotId)
        : null;
      if (preCont?.ruined && !this.extinguishedContainerIds.has(preCont.containerId)) {
        const ext = this.extinguishAt(chefX, chefZ, yawRad);
        return {
          ok: ext.ok,
          actionKind: 'extinguish',
          completed: true,
          stationId: ext.stationId,
          message: ext.message
        };
      }

      if (target.simKind === 'chopping_board') {
        const done = this.simulation.workOnBoard(this.actorId, target.stationId, 1);
        const snap = this.simulation.getRuntimeEntitiesSnapshot();
        const st = snap.stations.find((s) => s.stationId === target.stationId);
        const chopEvt = clipContract.clips.chop.events.find((e) => e.kind === 'impact');
        if (chopEvt && st?.occupiedEntityId) {
          const crossed = new ActionEventDispatcher().collectCrossedEvents(
            {
              actorId: this.actorId,
              runId: this.cmdCounter + 1,
              clipName: 'chop',
              loop: true,
              durationSec: clipContract.clips.chop.durationSec,
              events: [{ ...chopEvt, kind: 'impact', fxKind: 'chop_chips' }],
              runElapsedSec: 0
            },
            clipContract.clips.chop.durationSec
          );
          if (crossed[0]) {
            const marker: DispatchedActionEvent = {
              ...crossed[0],
              worldPosition: target.workPoint,
              worldQuaternion: [0, 0, 0, 1]
            };
            this.presentationFx.knifeContact(marker, {
              actorId: this.actorId,
              runId: crossed[0].runId,
              ingredientId: st.occupiedEntityId,
              stationId: target.stationId,
              simulationTick: this.simulation.getSnapshot().tickCount
            });
          }
        }
        this.lastActionMessage = done ? '도마 썰기 완료!' : '도마 썰기 진행 중...';
        return {
          ok: true,
          actionKind: 'chop',
          completed: done,
          stationId: target.stationId,
          message: this.lastActionMessage
        };
      }

      if (target.simKind === 'sink') {
        const done = this.simulation.washAtSink(this.actorId, target.stationId, 1);
        this.lastActionMessage = done ? '싱크 설거지 완료!' : '설거지 진행 중...';
        return {
          ok: true,
          actionKind: 'wash',
          completed: done,
          stationId: target.stationId,
          message: this.lastActionMessage
        };
      }
    } catch (err) {
      this.lastActionMessage = `작업 불가: ${err instanceof Error ? err.message : String(err)}`;
      return {
        ok: false,
        actionKind: 'none',
        completed: false,
        stationId: target.stationId,
        message: this.lastActionMessage
      };
    }

    return {
      ok: false,
      actionKind: 'none',
      completed: false,
      stationId: target.stationId,
      message: '도마나 싱크대 앞에서 C키를 누르세요.'
    };
  }

  private syncApplianceFxNow(dtSec: number): void {
    const extinguishingStations = new Set<string>();
    for (const [stationId, rem] of [...this.extinguishSprayTimers.entries()]) {
      const next = rem - dtSec;
      if (next <= 0) {
        this.extinguishSprayTimers.delete(stationId);
      } else {
        this.extinguishSprayTimers.set(stationId, next);
        extinguishingStations.add(stationId);
      }
    }

    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const activeAppliances = new Map<string, CookingAppliance>();
    const burningStations = new Set<string>();
    for (const cont of runtime.containers) {
      if (cont.ownerType !== 'STATION_SLOT' || !cont.ownerId) continue;
      if (cont.ruined && !this.extinguishedContainerIds.has(cont.containerId)) {
        burningStations.add(cont.ownerId);
      }
      if (!cont.ruined && cont.activeBatch) {
        const placement = STATION_MAP.get(cont.ownerId);
        const appKind = placement ? STATION_COOKING_APPLIANCE[placement.simKind] : undefined;
        if (appKind) {
          activeAppliances.set(cont.ownerId, appKind);
        }
      }
    }
    this.sceneView.syncApplianceLoops(activeAppliances, burningStations, dtSec, extinguishingStations);
  }

  public stepTicks(
    ticks: number,
    chefX = 0,
    chefZ = 0,
    yawRad = 0,
    carrySocket?: THREE.Object3D
  ): readonly DispatchedVisualBridgeAction[] {
    if (ticks > 0) {
      this.simulation.tick(ticks);
    }
    this.presentationFx.consume(this.simulation);
    const dtSec = ticks * 0.25;
    this.presentationFx.update(dtSec);
    this.syncApplianceFxNow(dtSec);
    const actions = this.bridge.consumeAndDispatchEvents();
    this.syncVisualsNow(chefX, chefZ, yawRad, carrySocket);
    return actions;
  }

  public tick(
    dtSec: number,
    chefX: number,
    chefZ: number,
    yawRad: number,
    carrySocket?: THREE.Object3D
  ): readonly DispatchedVisualBridgeAction[] {
    if (dtSec > 0) {
      this.tickAccumulatorSec += dtSec;
      const wholeTicks = Math.floor(this.tickAccumulatorSec / 0.25);
      if (wholeTicks > 0) {
        this.tickAccumulatorSec -= wholeTicks * 0.25;
        this.simulation.tick(wholeTicks);
      }
      this.presentationFx.consume(this.simulation);
      this.presentationFx.update(dtSec);
      this.syncApplianceFxNow(dtSec);
    }
    const actions = this.bridge.consumeAndDispatchEvents();
    this.syncVisualsNow(chefX, chefZ, yawRad, carrySocket);
    return actions;
  }

  public syncVisualsNow(
    chefX: number,
    chefZ: number,
    yawRad: number,
    carrySocket?: THREE.Object3D
  ): void {
    this.syncApplianceFxNow(0);
    const visSnap = this.bridge.buildEntityVisualSnapshot();
    const heldEntity =
      visSnap.entities.find((e) => e.ownerType === 'ACTOR_HAND' && e.ownerId === this.actorId) ??
      null;
    const nearest = this.findNearestStation(chefX, chefZ, yawRad);
    const crateColors: Record<string, string> = {};
    for (const [stId, ingId] of this.crateIngredientMap.entries()) {
      crateColors[stId] = INGREDIENT_5STATE_PALETTE[ingId]?.whole.colorHex ?? '#94a3b8';
    }
    this.sceneView.syncFromPlayState(
      visSnap,
      heldEntity,
      nearest?.stationId ?? null,
      carrySocket,
      this.carrySocketOffsetY,
      crateColors,
      this.carrySocketOffsetZ
    );
  }

  public getSnapshot(chefX = 0, chefZ = 0, yawRad = 0): Kitchen34PlaySnapshot {
    const simSnap = this.simulation.getSnapshot();
    const visSnap = this.bridge.buildEntityVisualSnapshot();
    const heldEntity =
      visSnap.entities.find((e) => e.ownerType === 'ACTOR_HAND' && e.ownerId === this.actorId) ??
      null;
    const preset = KITCHEN34_COURSE_PRESETS[this.activeCourseId];
    return {
      activeCourseId: this.activeCourseId,
      activeCourseLabelKo: preset.labelKo,
      profileNotice: simSnap.profileNotice,
      scoreTotal: simSnap.scoreTotal,
      combo: simSnap.combo,
      orders: simSnap.orders,
      heldEntity,
      nearestStation: this.findNearestStation(chefX, chefZ, yawRad),
      crateIngredients: Object.fromEntries(this.crateIngredientMap.entries()),
      carrySocketOffsetY: this.carrySocketOffsetY,
      carrySocketOffsetZ: this.carrySocketOffsetZ,
      carrySocketDecomposition: computeT08CarrySocketDecomposition(
        Number((0.8 - this.carrySocketOffsetY).toFixed(6)),
        0.8,
        this.carrySocketOffsetZ
      ),
      carryAnchorSpec: this.getCarryAnchorSpec(),
      mountSummary: this.sceneView.getMountSummary(),
      lastActionMessage: this.lastActionMessage,
      dishConservation: simSnap.dishConservation
    };
  }

  public dispose(): void {
    this.presentationFx?.dispose();
    this.sceneView.dispose();
  }
}
