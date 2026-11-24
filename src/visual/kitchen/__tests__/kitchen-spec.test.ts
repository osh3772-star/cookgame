import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import type { FxEmitRequest, IFxSystem } from '../../contracts-bridge';
import { Kitchen34AssetLibrary } from '../../fx/Kitchen34AssetLibrary';
import { KitchenDlcAssetLibrary } from '../../fx/KitchenDlcAssetLibrary';
import { createKitchenWorkClip } from '../../fx/KitchenWorkClips';
import {
  BASE_22_INGREDIENTS,
  DISPENSER_MODIFIERS,
  DLC_31_INGREDIENTS,
  DLC_RECIPE_CANDIDATES,
  MEASUREMENT_REGISTER_40,
  NON_FOOD_UTILITY_OBJECTS
} from '../kitchen-catalog-data';
import {
  DomainError,
  advanceHeat,
  advanceOrders,
  appendScore,
  assembly,
  buildBaseCatalog,
  chooseMatchingOrder,
  foodKey,
  ingredient,
  ingredientCount,
  mixture,
  penaltyScore,
  prepared,
  processFood,
  scoreTotal,
  serveAtomic,
  serveScore,
  strictBaseScore,
  transferWholeEntity,
  validateCatalog,
  type Dish,
  type FoodNode,
  type HeatState,
  type Order,
  type Recipe,
  type ServeCommand,
  type ServePolicies,
  type ServeState
} from '../kitchen-core';
import { KitchenSimulation, runKitchenMilestoneSuite } from '../kitchen-simulation';
import {
  KitchenVisualBridge,
  INGREDIENT_5STATE_PALETTE,
  computeSocketCounterOffsetAnchor,
  computeT08CarrySocketDecomposition
} from '../KitchenVisualBridge';
import {
  BASE34_REQUIRED_CONTAINER_ROOT_IDS,
  BASE34_REQUIRED_STATION_ANCHORS,
  KitchenFullCatalogSandbox
} from '../KitchenFullCatalogSandbox';
import {
  KitchenMeasurementLoader,
  type FubukiPartialRegisterPackJson,
  type MeasurementRegisterPackJson
} from '../KitchenMeasurementLoader';
import { KITCHEN34_INTERACTIVE_STATIONS } from '../Kitchen34InteractiveScene';
import {
  KITCHEN34_COURSE_PRESETS,
  Kitchen34PlayController,
  type Kitchen34CoursePresetId
} from '../Kitchen34PlayController';
import {
  STORY_1_6_VISUAL_CANDIDATE_12_SLOTS,
  createRuleModuleFromExternalJson,
  type Story16ExternalRulePackJson
} from '../../story16/Story16ExternalAdapter';
import { Story16StateEngine } from '../../story16/Story16StateEngine';

function expectDomainError(codePrefix: string, fn: () => unknown): void {
  let matched = false;
  try {
    fn();
  } catch (err) {
    matched = err instanceof DomainError && err.code.startsWith(codePrefix);
  }
  expect(matched, `Expected DomainError(${codePrefix})`).toBe(true);
}

function reverseGroups(node: FoodNode): FoodNode {
  if (node.kind === 'ingredient') return { ...node };
  if (node.kind === 'process') return { ...node, input: reverseGroups(node.input) };
  return { ...node, children: [...node.children].reverse().map(reverseGroups) };
}

function snapshotServe(state: ServeState): string {
  return JSON.stringify({
    ...state,
    dishes: [...state.dishes],
    actorHands: [...state.actorHands],
    ledger: [...state.ledger],
    receipts: [...state.receipts]
  });
}

function modifyDish(state: ServeState, partial: Partial<Dish>): ServeState {
  const dishes = new Map(state.dishes);
  dishes.set('plate-1', { ...dishes.get('plate-1')!, ...partial });
  return { ...state, dishes };
}

const catalog = buildBaseCatalog();
const recipesMap = new Map(catalog.map((r) => [r.id, r]));
const getRecipe = (name: string): Recipe => recipesMap.get(`base.${name}`)!;

const makeOrder = (overrides: Partial<Order> = {}): Order => ({
  id: 'order-1',
  sequence: 1,
  recipeId: 'base.burger.basic',
  lifetimeTicks: 10,
  remainingTicks: 2,
  timeoutCount: 0,
  ...overrides
});

const makeHeat = (): HeatState => ({
  workTicks: 0,
  completeAtTicks: 100,
  warningAfterTicks: 130,
  ruinedAtTicks: 180,
  phase: 'processing'
});

const makeSlots = () =>
  new Map([
    ['counter', { id: 'counter', entityId: 'fish-1', revision: 0 }],
    ['hand', { id: 'hand', entityId: null, revision: 0 }]
  ]);

function makeServeFixture(): { state: ServeState; cmd: ServeCommand; policies: ServePolicies } {
  const dish: Dish = {
    id: 'plate-1',
    revision: 0,
    vessel: 'plate',
    food: getRecipe('burger.basic').food,
    quality: 'ready',
    lifecycle: 'held',
    ownerActorId: 'actor-1'
  };
  const state: ServeState = {
    sessionId: 'test-session',
    tick: 100,
    acceptingServes: true,
    dishes: new Map([[dish.id, dish]]),
    actorHands: new Map([['actor-1', dish.id]]),
    orders: [makeOrder()],
    ledger: new Map(),
    combo: { streak: 0, multiplier: 1 },
    returnTickets: [],
    receipts: new Map()
  };
  const cmd: ServeCommand = {
    commandId: 'command-1',
    actorId: 'actor-1',
    dishId: dish.id,
    expectedDishRevision: 0
  };
  const policies: ServePolicies = {
    authorizedActorId: 'actor-1',
    recipes: recipesMap,
    returnDelayTicks: 7,
    baseScore: (recipe) => recipe.baseScoreCandidate,
    tip: () => 2,
    selectOrder: chooseMatchingOrder,
    combo: (old, served, active) => {
      const oldest = [...active].sort((a, b) => a.sequence - b.sequence)[0];
      const inOrder = served.id === oldest.id;
      return {
        multiplierForThisDelivery: old.multiplier,
        next: {
          streak: inOrder ? old.streak + 1 : 0,
          multiplier: inOrder ? Math.min(4, old.multiplier + 1) : 1
        }
      };
    }
  };
  return { state, cmd, policies };
}

describe('Overcooked 2 Kitchen Logic Specification v1.0.0 — Full Reference & Integration Suite', () => {
  describe('Chapter 26.4 Reference Invariants (90 Core Cases)', () => {
    it('catalog: exactly 34 unique recipes', () => {
      expect(catalog).toHaveLength(34);
      validateCatalog(catalog);
      expect(new Set(catalog.map((r) => foodKey(r.food))).size).toBe(34);
    });

    it.each(catalog.map((r) => [r.id, r] as const))(
      'recipe-roundtrip:%s',
      (_id, recipe) => {
        expect(foodKey(JSON.parse(JSON.stringify(recipe.food)))).toBe(foodKey(recipe.food));
        expect(foodKey(reverseGroups(recipe.food))).toBe(foodKey(recipe.food));
        expectDomainError('UNMEASURED_BASE_SCORE', () => strictBaseScore(recipe));
      }
    );

    it('catalog: rejects duplicate id & duplicate meaning under another id', () => {
      expectDomainError('DUPLICATE_RECIPE_ID', () => validateCatalog([catalog[0], catalog[0]]));
      expectDomainError('AMBIGUOUS_RECIPE_SIGNATURE', () =>
        validateCatalog([catalog[0], { ...catalog[0], id: 'duplicate' }])
      );
    });

    it('recipe: cake-honey, works-burger vs cheese, seafood pasta distinctions', () => {
      expect(ingredientCount(getRecipe('cake.chocolate').food)).toBe(4);
      expect(getRecipe('cake.chocolate').baseScoreCandidate).toBe(120);
      expect(foodKey(getRecipe('cake.chocolate').food)).toContain('honey');
      expect(foodKey(getRecipe('burger.lettuce_tomato').food)).not.toContain('cheese');
      expect(foodKey(getRecipe('burger.lettuce_tomato').food)).toContain('tomato');
      expect(ingredientCount(getRecipe('pasta.seafood').food)).toBe(3);
      expect(foodKey(getRecipe('pasta.seafood').food)).toContain('shrimp');
    });

    it('food tree normalization, operation distinction, nesting & multiset multiplicity', () => {
      expect(foodKey(ingredient('rice'))).not.toBe(foodKey(processFood('boil', ingredient('rice'))));
      expect(foodKey(ingredient('fish'))).not.toBe(foodKey(prepared('fish')));
      expect(foodKey(processFood('pan', prepared('chicken')))).not.toBe(
        foodKey(processFood('deep_fry', prepared('chicken')))
      );
      expect(foodKey(processFood('bake', processFood('mix', ingredient('flour'))))).not.toBe(
        foodKey(processFood('mix', processFood('bake', ingredient('flour'))))
      );
      const smoothie = mixture(
        prepared('banana'),
        prepared('banana'),
        prepared('pineapple'),
        prepared('pineapple')
      );
      expect(ingredientCount(smoothie)).toBe(4);
      expect(foodKey(smoothie)).not.toBe(foodKey(mixture(prepared('banana'), prepared('pineapple'))));
      expectDomainError('INVALID_GROUP_SIZE', () => foodKey(assembly()));

      let nested: FoodNode = ingredient('fish');
      for (let n = 0; n < 70; n++) nested = processFood('steam', nested);
      expectDomainError('FOOD_TREE_LIMIT', () => foodKey(nested));

      expect(foodKey(ingredient('fish,"prepared"'))).not.toBe(foodKey(prepared('fish')));

      for (let count = 1; count <= 16; count++) {
        const children = Array.from({ length: count }, (_, n) => ingredient(`item-${n % 5}`));
        for (let shift = 0; shift < count; shift++) {
          const shifted = [...children.slice(shift), ...children.slice(0, shift)];
          expect(foodKey(assembly(...children))).toBe(foodKey(assembly(...shifted)));
        }
      }
    });

    it('orders: timeout reset retention, urgent match selection & input validation', () => {
      const r1 = advanceOrders([makeOrder()], 2);
      expect(r1.orders).toHaveLength(1);
      expect(r1.orders[0].remainingTicks).toBe(10);
      expect(r1.orders[0].timeoutCount).toBe(1);
      expect(r1.events).toHaveLength(1);

      const rLarge = advanceOrders([makeOrder()], 27);
      expect(rLarge.orders[0].remainingTicks).toBe(5);
      expect(rLarge.orders[0].timeoutCount).toBe(3);

      const split1 = advanceOrders([makeOrder()], 2);
      const split2 = advanceOrders(split1.orders, 25);
      expect(split2.orders).toEqual(rLarge.orders);
      expect([...split1.events, ...split2.events]).toEqual(rLarge.events);
      expect(advanceOrders([makeOrder()], 0).orders).toEqual([makeOrder()]);

      const orders = [
        makeOrder({ id: 'older', remainingTicks: 9 }),
        makeOrder({ id: 'urgent', sequence: 2 })
      ];
      expect(chooseMatchingOrder(orders)?.id).toBe('urgent');
      expect(
        chooseMatchingOrder([
          makeOrder({ id: 'second', sequence: 2 }),
          makeOrder({ id: 'first' })
        ])?.id
      ).toBe('first');
      expectDomainError('EXPECTED_POSITIVE', () =>
        advanceOrders([makeOrder({ lifetimeTicks: 0 })], 1)
      );
      expectDomainError('INVALID_NONNEGATIVE_INTEGER', () => advanceOrders([makeOrder()], -1));
    });

    it('score & heat: separated base+tip*mult, ledger idempotency & overcook phase boundaries', () => {
      expect(serveScore('e1', 80, 6, 3).delta).toBe(98);
      const e = serveScore('e1', 80, 6, 3);
      const l1 = appendScore(new Map(), e);
      const l2 = appendScore(l1, e);
      expect(l2.size).toBe(1);
      expect(scoreTotal(l2)).toBe(98);
      expectDomainError('SCORE_ID_CONFLICT', () =>
        appendScore(l1, serveScore('e1', 80, 6, 2))
      );
      expect(
        scoreTotal(appendScore(appendScore(new Map(), serveScore('s', 80, 6, 3)), penaltyScore('p', 'timeout', 11)))
      ).toBe(87);
      expectDomainError('EXPECTED_POSITIVE', () => serveScore('s', 80, 6, 0));
      expectDomainError('INVALID_NONNEGATIVE_INTEGER', () => serveScore('s', 80, 0.5, 1));
      expectDomainError('INTEGER_OVERFLOW', () =>
        serveScore('s', Number.MAX_SAFE_INTEGER, 1, 1)
      );

      expect(advanceHeat(makeHeat(), 99, true).phase).toBe('processing');
      expect(advanceHeat(makeHeat(), 100, true).phase).toBe('complete');
      expect(advanceHeat(makeHeat(), 130, true).phase).toBe('complete');
      expect(advanceHeat(makeHeat(), 131, true).phase).toBe('warning');
      expect(advanceHeat(makeHeat(), 180, true).phase).toBe('ruined');
      expect(advanceHeat(makeHeat(), 100, false)).toEqual(makeHeat());
      const ruined = advanceHeat(makeHeat(), 180, true);
      expect(advanceHeat(ruined, 100, false)).toEqual(ruined);
      expect(
        advanceHeat({ ...makeHeat(), warningAfterTicks: null, ruinedAtTicks: null }, 999, true).phase
      ).toBe('complete');
      expectDomainError('INVALID_WARNING_THRESHOLD', () =>
        advanceHeat({ ...makeHeat(), warningAfterTicks: 50 }, 1, true)
      );
    });

    it('transfer & serveAtomic: single owner, 200 round trips, atomic failure & idempotency', () => {
      const before = makeSlots();
      const after = transferWholeEntity(before, 'counter', 'hand', 0, 0);
      expect(before.get('counter')?.entityId).toBe('fish-1');
      expect(after.get('hand')?.entityId).toBe('fish-1');
      expectDomainError('STALE_REVISION', () => transferWholeEntity(after, 'counter', 'hand', 0, 0));

      const occ = makeSlots();
      occ.set('hand', { id: 'hand', entityId: 'shrimp-1', revision: 0 });
      expectDomainError('OCCUPIED_TARGET', () => transferWholeEntity(occ, 'counter', 'hand', 0, 0));

      let st = makeSlots();
      for (let n = 0; n < 200; n++) {
        st = transferWholeEntity(st, 'counter', 'hand', st.get('counter')!.revision, st.get('hand')!.revision);
        st = transferWholeEntity(st, 'hand', 'counter', st.get('hand')!.revision, st.get('counter')!.revision);
        expect([...st.values()].filter((s) => s.entityId !== null)).toHaveLength(1);
      }

      const fx = makeServeFixture();
      const snap0 = snapshotServe(fx.state);
      const s1 = serveAtomic(fx.state, fx.cmd, fx.policies);
      expect(s1.outcome.kind).toBe('served');
      expect(s1.state.orders).toHaveLength(0);
      expect(scoreTotal(s1.state.ledger)).toBe(42);
      expect(s1.state.returnTickets[0].dueTick).toBe(107);
      expect(snapshotServe(fx.state)).toBe(snap0);

      const dup = serveAtomic(s1.state, fx.cmd, fx.policies);
      expect(snapshotServe(dup.state)).toBe(snapshotServe(s1.state));
      expectDomainError('COMMAND_ID_CONFLICT', () =>
        serveAtomic(s1.state, { ...fx.cmd, expectedDishRevision: 1 }, fx.policies)
      );
      expect(
        serveAtomic(s1.state, { ...fx.cmd, commandId: 'command-2' }, fx.policies).outcome
      ).toEqual({ kind: 'rejected', reason: 'STALE_REVISION' });

      for (const quality of ['unfinished', 'ruined'] as const) {
        const badState = modifyDish(fx.state, { quality });
        const badRes = serveAtomic(badState, fx.cmd, fx.policies);
        expect(badRes.outcome.kind).toBe('rejected');
        expect(badRes.state.orders).toEqual(badState.orders);
        expect(scoreTotal(badRes.state.ledger)).toBe(0);
      }

      expect(serveAtomic(modifyDish(fx.state, { vessel: 'cup' }), fx.cmd, fx.policies).outcome).toEqual({
        kind: 'rejected',
        reason: 'WRONG_VESSEL'
      });
      expect(
        serveAtomic(modifyDish(fx.state, { food: prepared('fish') }), fx.cmd, fx.policies).outcome
      ).toEqual({ kind: 'rejected', reason: 'NO_MATCHING_ORDER' });
      expect(
        serveAtomic({ ...fx.state, acceptingServes: false }, fx.cmd, fx.policies).outcome
      ).toEqual({ kind: 'rejected', reason: 'ROUND_NOT_ACCEPTING' });
      expect(
        serveAtomic(fx.state, fx.cmd, { ...fx.policies, authorizedActorId: 'actor-2' }).outcome
      ).toEqual({ kind: 'rejected', reason: 'NOT_AUTHORIZED' });
      expect(
        serveAtomic({ ...fx.state, actorHands: new Map() }, fx.cmd, fx.policies).outcome
      ).toEqual({ kind: 'rejected', reason: 'NOT_HELD_BY_ACTOR' });
      expectDomainError('INVALID_NONNEGATIVE_INTEGER', () =>
        serveAtomic(fx.state, fx.cmd, { ...fx.policies, tip: () => -1 })
      );
      expectDomainError('UNMEASURED_BASE_SCORE', () =>
        serveAtomic(fx.state, fx.cmd, { ...fx.policies, baseScore: strictBaseScore })
      );

      const urgOrders = [
        makeOrder({ id: 'older', remainingTicks: 9 }),
        makeOrder({ id: 'urgent', sequence: 2 })
      ];
      const urgRes = serveAtomic({ ...fx.state, orders: urgOrders }, fx.cmd, fx.policies);
      expect(urgRes.outcome.kind).toBe('served');
      if (urgRes.outcome.kind === 'served') {
        expect(urgRes.outcome.orderId).toBe('urgent');
      }
      expect(urgRes.state.orders[0].id).toBe('older');
    });
  });

  describe('Catalog, Strict Execution Guard, Milestones J1–J5 & Fubuki R-Pack Integration', () => {
    it('keeps Base-22, DLC-31, 7 modifiers, 8 utility objects, DLC candidates & 40 UNMEASURED experiments distinct', () => {
      const baseIds = new Set(BASE_22_INGREDIENTS.map((i) => i.id));
      const dlcIds = new Set(DLC_31_INGREDIENTS.map((i) => i.id));
      expect(baseIds.size).toBe(22);
      expect(dlcIds.size).toBe(31);
      for (const id of dlcIds) expect(baseIds.has(id)).toBe(false);
      expect(DISPENSER_MODIFIERS).toHaveLength(7);
      expect(NON_FOOD_UTILITY_OBJECTS).toHaveLength(8);
      expect(DLC_RECIPE_CANDIDATES.some((c) => c.status === 'conflict')).toBe(true);
      expect(MEASUREMENT_REGISTER_40).toHaveLength(40);
      expect(MEASUREMENT_REGISTER_40.every((m) => m.status === 'NOT_RUN' && m.value === null)).toBe(true);
      expect(STORY_1_6_VISUAL_CANDIDATE_12_SLOTS.ingredientRootIds).toHaveLength(6);
    });

    it('executes J1–J5 milestone suite cleanly and blocks unmeasured/conflict setups under reference-strict', () => {
      const report = runKitchenMilestoneSuite();
      expect(report).toMatchObject({
        j1SashimiLoop: true,
        j2SushiParallelLoop: true,
        j3DumplingAndCakeDistinction: true,
        j4All34BaseRecipesAndRejections: true,
        j5FullRoundTimeoutResetAndWash: true,
        passed: true
      });

      // reference-strict blocks missing confirmed baseScore or null process durations
      expectDomainError('UNMEASURED_BASE_SCORE', () => new KitchenSimulation({
        profile: 'reference-strict',
        activeRecipeIds: ['base.sashimi.fish'],
        prepDurationTicks: 3,
        processDurationsTicks: { boil: 4, pan: 4, deep_fry: 4, mix: 3, bake: 5, steam: 4, grill: 4, blend: 3 },
        washDurationTicks: 2,
        returnDelayTicks: 7,
        orderLifetimeTicks: 60
      }));

      expectDomainError('STRICT_CONFLICT_RECIPE', () => new KitchenSimulation({
        profile: 'reference-strict',
        activeRecipeIds: ['base.sashimi.fish'],
        allowDlcCandidateIds: ['horde.pie.apple_blackberry_conflict'],
        confirmedBaseScores: {
          'base.sashimi.fish': 20,
          'horde.pie.apple_blackberry_conflict': 100
        },
        prepDurationTicks: 3,
        processDurationsTicks: { boil: 4, pan: 4, deep_fry: 4, mix: 3, bake: 5, steam: 4, grill: 4, blend: 3 },
        washDurationTicks: 2,
        returnDelayTicks: 7,
        orderLifetimeTicks: 60
      }));

      // K045: Empty pot on hob never finishes fake cooking; Trash empties without deleting vessel (K068); Respawn idempotent (K069)
      const sim = new KitchenSimulation({
        profile: 'development-playable',
        activeRecipeIds: ['base.sushi.fish'],
        prepDurationTicks: 3,
        processDurationsTicks: { boil: 4 },
        washDurationTicks: 2,
        returnDelayTicks: 5,
        orderLifetimeTicks: 30
      });
      sim.addActor('c1');
      sim.addStation('hob1', 'hob');
      sim.addStation('crate_rice', 'ingredient_crate', 'rice');
      const pot = sim.spawnContainer('pot1', 'pot', 'hob1');
      sim.tick(20);
      expect(pot.activeBatch).toBeNull();
      expect(pot.completedFood).toBeNull();
      expect(sim.reportVesselDropped('pot1')).toBe(true);
      expect(sim.reportVesselDropped('pot1')).toBe(false);
    });

    it('loads story-1-6-r-observed-salad.rules.json during READY -> sets 04:10, 0 score, 2 salad orders & rejects empty/wrong plates', () => {
      const ruleJsonPath = path.resolve(
        process.cwd(),
        'public/assets/story-1-6/story-1-6-r-observed-salad.rules.json'
      );
      const rawJson = JSON.parse(fs.readFileSync(ruleJsonPath, 'utf8')) as Story16ExternalRulePackJson;
      const rMod = createRuleModuleFromExternalJson(rawJson);

      const engine = new Story16StateEngine();
      // Default has 3 orders; replacing while still in READY must re-initialize to R's 2 observed salad cards
      engine.replaceRuleModule(rMod);
      const readySnap = engine.getSnapshot();
      expect(readySnap.phase).toBe('READY');
      expect(readySnap.remainingSeconds).toBe(250);
      expect(readySnap.formattedTime).toBe('04:10');
      expect(readySnap.score).toBe(0);
      expect(readySnap.orderQueue.map((c) => c.recipeKind)).toEqual([
        'salad_lettuce',
        'salad_lettuce_tomato'
      ]);

      engine.startCountdown('fubuki_ready_check');

      // Empty plate at service pass -> rejected, 0 score, 2 cards preserved
      expect(engine.interactAtPosition(-1.6, -0.4).action).toBe('pickup_plate');
      const emptyServe = engine.interactAtPosition(0.0, -2.35);
      expect(emptyServe.ok).toBe(false);
      expect(engine.getSnapshot().score).toBe(0);
      expect(engine.getSnapshot().orderQueue).toHaveLength(2);

      // Put plate down, chop tomato only -> add tomato onto plate -> wrong combo rejected cleanly
      expect(engine.interactAtPosition(-1.6, -0.4).action).toBe('place_item_on_station');
      engine.interactAtPosition(1.65, -0.2); // tomato crate
      engine.interactAtPosition(-1.6, -1.5); // board
      engine.chopAtPosition(-1.6, -1.5);
      engine.chopAtPosition(-1.6, -1.5);
      engine.chopAtPosition(-1.6, -1.5);
      engine.interactAtPosition(-1.6, -1.5);
      engine.interactAtPosition(-1.6, -0.4); // tomato onto plate
      engine.interactAtPosition(-1.6, -0.4); // pick wrong plate
      const wrongServe = engine.interactAtPosition(0.0, -2.35);
      expect(wrongServe.ok).toBe(false);
      expect(engine.getSnapshot().score).toBe(0);
      expect(engine.getSnapshot().orderQueue).toHaveLength(2);

      // Guard against unsupported sushi_fish & missing active recipe score
      expect(() =>
        createRuleModuleFromExternalJson({
          ...rawJson,
          initialOrders: ['sushi_fish' as never]
        })
      ).toThrow(/Unsupported recipeKind/);
      expect(() =>
        createRuleModuleFromExternalJson({
          ...rawJson,
          initialOrders: ['salad_lettuce'],
          deliveryScores: { salad_lettuce: { delta: 0, note: 'missing' } }
        })
      ).toThrow(/Missing or invalid positive deliveryScore/);
    });
  });

  describe('W-Next 1–3: VisualBridge, 34-Recipe Hybrid Sandbox & Measurement Hot-Loader', () => {
    it('compensates C/T08 0.292u carry_socket gap, exposes 22 base 5-state specs, and forwards domain FX events', () => {
      const anchor = computeSocketCounterOffsetAnchor({
        propId: 'plate_test',
        category: 'vessel',
        socketWorldY: 0.508,
        counterSurfaceY: 0.800,
        propHalfHeightY: 0.05
      });
      expect(anchor.defaultSocket).toBe('carry_socket');
      expect(anchor.restAnchor.position[1]).toBeCloseTo(-0.05, 5);
      // Prop bottom when held at socketWorldY (0.508) matches counterSurfaceY (0.800)
      const heldOriginY = 0.508 - anchor.gripAnchor.position[1];
      const heldBottomY = heldOriginY + anchor.restAnchor.position[1];
      expect(heldBottomY).toBeCloseTo(0.800, 5);

      for (const baseItem of BASE_22_INGREDIENTS) {
        const spec = INGREDIENT_5STATE_PALETTE[baseItem.id];
        expect(spec).toBeDefined();
        expect(spec.whole.colorHex).toMatch(/^#[0-9a-f]{6}$/i);
        expect(spec.ruined.colorHex).toBe('#241e1c');
        expect(spec.prepared.scale[1]).toBeLessThan(spec.whole.scale[1]);
      }

      const sim = new KitchenSimulation({
        profile: 'development-playable',
        activeRecipeIds: ['base.sushi.fish'],
        prepDurationTicks: 3,
        processDurationsTicks: { boil: 4 },
        washDurationTicks: 2,
        returnDelayTicks: 5,
        orderLifetimeTicks: 20
      });
      const emittedFx: FxEmitRequest[] = [];
      const spyFx: IFxSystem = {
        emit: (req) => emittedFx.push(req),
        update: () => {},
        setEnabled: () => {},
        setQualityTier: () => {},
        reconstructForSeek: () => {},
        reset: () => {},
        dispose: () => {},
        getActiveParticleCount: () => emittedFx.length
      };
      const bridge = new KitchenVisualBridge({
        simulation: sim,
        fxSystem: spyFx,
        stationWorldPositions: {
          crate_fish: [-2, 0.8, 0],
          board_1: [0, 0.8, 0],
          hob_1: [2, 0.8, 0]
        }
      });

      sim.addActor('chef1');
      sim.addStation('crate_fish', 'ingredient_crate', 'fish');
      sim.addStation('board_1', 'chopping_board');
      sim.addStation('hob_1', 'hob');
      sim.addStation('crate_rice', 'ingredient_crate', 'rice');
      sim.spawnContainer('pot_1', 'pot', 'hob_1');
      sim.pickupFromCrate('chef1', 'crate_fish');
      sim.placeHeldOnStation('chef1', 'board_1');
      sim.workOnBoard('chef1', 'board_1', 3);
      sim.pickupFromCrate('chef1', 'crate_rice');
      sim.insertHeldIngredientIntoContainer('chef1', 'hob_1', 'boil');
      sim.tick(4);

      const actions = bridge.consumeAndDispatchEvents();
      expect(actions.map((a) => a.eventType)).toContain('PreparationCompleted');
      expect(actions.map((a) => a.eventType)).toContain('ProcessCompleted');
      expect(emittedFx.some((f) => f.kind === 'chop_chips')).toBe(true);
      expect(emittedFx.some((f) => f.kind === 'pot_steam')).toBe(true);

      const visSnap = bridge.buildEntityVisualSnapshot();
      expect(visSnap.entities.some((e) => e.itemKey === 'fish' && e.visualState5 === 'prepared')).toBe(true);
      expect(visSnap.entities.some((e) => e.itemKey === 'pot' && e.visualState5 === 'prepared')).toBe(true);
      expect(bridge.consumeAndDispatchEvents()).toHaveLength(0);
    });

    it('runs Base-34 hybrid sandbox J1–J5 and replaces all 21 fallbacks cleanly on external GLB mount', () => {
      const sandbox = new KitchenFullCatalogSandbox();
      try {
        expect(sandbox.getProceduralFallbackCount()).toBe(21);
        const suite = sandbox.runAllBase34SandboxChecks();
        expect(suite.passed).toBe(true);
        expect(suite.milestones.J1.eventsDispatchedCount).toBeGreaterThan(0);
        expect(suite.milestones.J4.passed).toBe(true);

        const extGroup = new THREE.Group();
        for (const anchorId of BASE34_REQUIRED_STATION_ANCHORS) {
          const obj = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5));
          obj.name = anchorId;
          extGroup.add(obj);
        }
        for (const containerId of BASE34_REQUIRED_CONTAINER_ROOT_IDS) {
          const obj = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.2));
          obj.name = containerId;
          extGroup.add(obj);
        }

        const mountReport = sandbox.mountExternalExpansionGlb(extGroup);
        expect(mountReport.matchedStationAnchors).toHaveLength(12);
        expect(mountReport.matchedContainerRoots).toHaveLength(9);
        expect(mountReport.proceduralFallbackCount).toBe(0);
      } finally {
        sandbox.dispose();
      }
    });

    it('hot-loads measurement register packs, enforces evidenceRef, and gates reference-strict promotion', () => {
      const loader = new KitchenMeasurementLoader();
      const tplPath = path.resolve(
        process.cwd(),
        'public/assets/story-1-6/measurement-register-template.json'
      );
      const tpl = JSON.parse(fs.readFileSync(tplPath, 'utf8')) as MeasurementRegisterPackJson;
      loader.applyMeasurementPack(tpl);
      expect(loader.evaluateProfileReadiness(['M-PREP-01', 'M-COOK-01']).canPromoteToReferenceStrict).toBe(
        false
      );

      expectDomainError('MEASURED_REQUIRES_EVIDENCE', () =>
        loader.applyMeasurementPack({
          schemaVersion: '1.0',
          packId: 'bad_pack',
          entries: [{ measurementId: 'M-PREP-01', status: 'MEASURED', value: { ticks: 3 } }]
        })
      );

      loader.applyMeasurementPack({
        schemaVersion: '1.0',
        packId: 'measured_subset_v1',
        entries: [
          {
            measurementId: 'M-PREP-01',
            status: 'MEASURED',
            value: { ticks: 3 },
            evidenceRef: { videoId: 'PS4_163232', frameRange: [100, 190] }
          },
          {
            measurementId: 'M-COOK-01',
            status: 'MEASURED',
            value: { boil: 10 },
            evidenceRef: { videoId: 'PS4_163303', frameRange: [210, 510] }
          }
        ]
      });

      const readiness = loader.evaluateProfileReadiness(['M-PREP-01', 'M-COOK-01']);
      expect(readiness.canPromoteToReferenceStrict).toBe(true);
      expect(readiness.recommendedProfile).toBe('reference-strict');

      const cfg = loader.buildPolicyConfigFromMeasurements(
        {
          profile: 'development-playable',
          activeRecipeIds: ['base.salad.lettuce'],
          prepDurationTicks: 3,
          processDurationsTicks: { boil: 4 },
          washDurationTicks: 2,
          returnDelayTicks: 5,
          orderLifetimeTicks: 20
        },
        ['M-PREP-01', 'M-COOK-01']
      );
      expect(cfg.profile).toBe('reference-strict');
    });

    it('K052 regression: single tick(6) and tick(7) match split tick(4)+tick(2)[+tick(1)] heat phase transitions', () => {
      const runHeat = (steps: number[]) => {
        const sim = new KitchenSimulation({
          profile: 'development-playable',
          activeRecipeIds: ['base.sushi.fish'],
          prepDurationTicks: 3,
          processDurationsTicks: { boil: 4 },
          washDurationTicks: 2,
          returnDelayTicks: 3,
          orderLifetimeTicks: 200
        });
        sim.addActor('chef');
        sim.addStation('crate_rice', 'ingredient_crate', 'rice');
        sim.addStation('hob', 'hob');
        sim.addStation('serving_counter', 'counter');
        sim.spawnContainer('pot', 'pot', 'hob');
        sim.spawnContainer('plate', 'plate', 'serving_counter');
        sim.pickupFromCrate('chef', 'crate_rice');
        sim.insertHeldIngredientIntoContainer('chef', 'hob', 'boil');
        for (const delta of steps) sim.tick(delta);
        const transitions = sim
          .getEventsSince()
          .filter((e) => ['ProcessCompleted', 'ProcessWarning', 'FoodRuined'].includes(e.type))
          .map((e) => e.type);
        const pot = sim.getRuntimeEntitiesSnapshot().containers.find((c) => c.containerId === 'pot')!;
        let transfer = 'OK';
        try {
          sim.transferContainerContentsToPlate('chef', 'pot', 'plate');
        } catch (err) {
          transfer = err instanceof Error ? err.message : String(err);
        }
        return {
          transitions,
          phase: pot.activeBatch?.heatState.phase,
          hasCookedFood: pot.completedFood !== null,
          transfer
        };
      };

      const splitWarn = runHeat([4, 2]);
      const singleWarn = runHeat([6]);
      expect(splitWarn).toEqual({
        transitions: ['ProcessCompleted', 'ProcessWarning'],
        phase: 'warning',
        hasCookedFood: true,
        transfer: 'OK'
      });
      expect(singleWarn).toEqual(splitWarn);

      const splitRuin = runHeat([4, 2, 1]);
      const singleRuin = runHeat([7]);
      expect(splitRuin).toEqual({
        transitions: ['ProcessCompleted', 'ProcessWarning', 'FoodRuined'],
        phase: 'ruined',
        hasCookedFood: false,
        transfer: 'RUINED_CONTENT'
      });
      expect(singleRuin).toEqual(splitRuin);
    });

    it('loads Fubuki partial register cleanly without promoting to reference-strict, and verifies 5 KitchenCues in sandbox', () => {
      const partialPath = path.resolve(
        process.cwd(),
        'handoff/fubuki/00_공통/kitchen/kitchen-measurement-register-40.partial.json'
      );
      const rawPartial = JSON.parse(fs.readFileSync(partialPath, 'utf8')) as FubukiPartialRegisterPackJson;
      const expectedPartial = Object.values(rawPartial.rows).filter(
        (r) => r.status === 'PARTIAL_OBSERVATION'
      ).length;
      const expectedMeasured = Object.values(rawPartial.rows).filter((r) => r.status === 'MEASURED').length;
      const sampleNotRun = Object.values(rawPartial.rows).find((r) => r.status === 'NOT_RUN');

      const loader = new KitchenMeasurementLoader();
      loader.applyMeasurementPack(rawPartial);
      const readiness = loader.evaluateProfileReadiness();
      expect(readiness.totalRequiredCount).toBe(40);
      expect(readiness.measuredCount).toBe(expectedMeasured);
      expect(readiness.partialObservationCount).toBe(expectedPartial);
      expect(readiness.partialObservationCount).toBeGreaterThanOrEqual(6);
      expect(readiness.canPromoteToReferenceStrict).toBe(false);
      expect(readiness.recommendedProfile).toBe('development-playable');
      expect(loader.getEntry('M-SCORE-01')?.status).toBe('PARTIAL_OBSERVATION');
      if (sampleNotRun) {
        expect(loader.getEntry(sampleNotRun.measurementId)?.status).toBe('NOT_RUN');
      }

      const sandbox = new KitchenFullCatalogSandbox();
      try {
        const suite = sandbox.runAllBase34SandboxChecks();
        expect(suite.passed).toBe(true);
        expect(suite.cuesTriggered).toEqual(
          expect.arrayContaining([
            'PreparationImpact',
            'ProcessWarning',
            'FoodRuined',
            'DishReturned',
            'WashCompleted'
          ])
        );
      } finally {
        sandbox.dispose();
      }
    });

    it('W-Stage 3: attaches Kitchen34AssetLibrary with 12 station / 9 vessel types (0 fallback), plays interactive courses, and tunes carry_socket offset', async () => {
      const equipBytes = fs.readFileSync(
        path.resolve(process.cwd(), 'build/submissions/kitchen34/1/equipment.glb')
      );
      const ingBytes = fs.readFileSync(
        path.resolve(process.cwd(), 'build/submissions/kitchen34/1/ingredients.glb')
      );
      const loader = new GLTFLoader();
      const [equipGltf, ingGltf] = await Promise.all([
        loader.parseAsync(Uint8Array.from(equipBytes).buffer, ''),
        loader.parseAsync(Uint8Array.from(ingBytes).buffer, '')
      ]);
      const library = new Kitchen34AssetLibrary(equipGltf.scene, ingGltf.scene);
      const controller = new Kitchen34PlayController({ library });

      try {
        expect(KITCHEN34_INTERACTIVE_STATIONS).toHaveLength(21);
        const snap0 = controller.getSnapshot();
        expect(snap0.mountSummary).toEqual({
          libraryAttached: true,
          matchedStationTypes: 12,
          matchedVesselTypes: 9,
          totalStationsPlaced: 21,
          proceduralFallbackCount: 0
        });

        for (const courseId of Object.keys(KITCHEN34_COURSE_PRESETS) as Kitchen34CoursePresetId[]) {
          controller.selectCoursePreset(courseId);
          expect(controller.getSnapshot().activeCourseId).toBe(courseId);
        }

        // Switch back to sashimi/sushi/steam course & play full sashimi loop + rice pot boil transfer
        controller.selectCoursePreset('course_sashimi_sushi_steam');
        controller.setCrateIngredient('k34_crate_1', 'fish');
        expect(controller.getSnapshot().crateIngredients.k34_crate_1).toBe('fish');

        // 1. Pick fish from k34_crate_1 (-3.4, -2.0) -> place on board (-1.4, 2.9) -> chop 3x -> plate_1 (-1.2, -3.0) -> serve (0.0, -3.0)
        expect(controller.interactAt(-3.0, -2.0).action).toBe('pickup_crate');
        expect(controller.interactAt(-1.4, 2.5).action).toBe('place');
        controller.workAt(-1.4, 2.5);
        controller.workAt(-1.4, 2.5);
        expect(controller.workAt(-1.4, 2.5).completed).toBe(true);
        expect(controller.interactAt(-1.4, 2.5).action).toBe('pickup_station');
        expect(controller.interactAt(-1.2, -2.5).action).toBe('insert_ingredient');
        expect(controller.interactAt(-1.2, -2.5).action).toBe('pickup_station');
        const serveOut = controller.interactAt(0.0, -2.5);
        expect(serveOut.action).toBe('served');
        expect(controller.getSnapshot().scoreTotal).toBeGreaterThan(0);

        // 2. Boil rice in pot_1 on k34_hob (3.4, -2.0) -> step 4 ticks -> scoop onto plate_2 (-2.4, -3.0)
        expect(controller.interactAt(-3.0, -0.3).action).toBe('pickup_crate'); // rice crate
        expect(controller.interactAt(3.0, -2.0).action).toBe('insert_ingredient');
        controller.stepTicks(4, 3.0, -2.0, 0);
        expect(controller.interactAt(3.0, -2.0).action).toBe('pickup_station'); // pick cooked pot_1
        expect(controller.interactAt(-2.4, -2.5).action).toBe('transfer_to_plate');
        expect(controller.interactAt(3.0, -2.0).action).toBe('place'); // return pot_1

        // 3. Verify carry_socket vertical offset tuner (default 0.292u -> adjustable live)
        const tuned = controller.setCarrySocketOffsetY(0.292);
        expect(tuned.gripAnchor.position[1]).toBeCloseTo(-0.292, 5);
        expect(controller.getSnapshot().dishConservation.conserved).toBe(true);
      } finally {
        controller.dispose();
        library.dispose();
      }
    });

    it('W-Stage 4: integrates KitchenDlcAssetLibrary (5 stations + 6 props), KitchenApplianceFx loops/bursts, and 5 work clips', async () => {
      const loader = new GLTFLoader();
      const [equipBytes, ingBytes, dlcBytes, chefBytes] = [
        fs.readFileSync(path.resolve(process.cwd(), 'build/submissions/kitchen34/1/equipment.glb')),
        fs.readFileSync(path.resolve(process.cwd(), 'build/submissions/kitchen34/1/ingredients.glb')),
        fs.readFileSync(path.resolve(process.cwd(), 'build/submissions/kitchen-dlc/1/appliances.glb')),
        fs.readFileSync(path.resolve(process.cwd(), 'public/assets/sets/proxy-v0.1/chef.glb'))
      ];
      const [equipGltf, ingGltf, dlcGltf, chefGltf] = await Promise.all([
        loader.parseAsync(Uint8Array.from(equipBytes).buffer, ''),
        loader.parseAsync(Uint8Array.from(ingBytes).buffer, ''),
        loader.parseAsync(Uint8Array.from(dlcBytes).buffer, ''),
        loader.parseAsync(Uint8Array.from(chefBytes).buffer, '')
      ]);

      const library = new Kitchen34AssetLibrary(equipGltf.scene, ingGltf.scene);
      const DlcLibraryCtor = KitchenDlcAssetLibrary as unknown as new (
        scene: THREE.Group
      ) => KitchenDlcAssetLibrary;
      const dlcLibrary = new DlcLibraryCtor(dlcGltf.scene);
      const controller = new Kitchen34PlayController({ library, dlcLibrary });

      try {
        const snap0 = controller.getSnapshot();
        expect(snap0.mountSummary).toEqual({
          libraryAttached: true,
          matchedStationTypes: 12,
          matchedVesselTypes: 9,
          totalStationsPlaced: 21,
          proceduralFallbackCount: 0,
          dlcLibraryAttached: true,
          matchedDlcStationTypes: 5,
          matchedDlcPropTypes: 6
        });

        // Start steam cooking on k34_steamer -> ApplianceCookingLoop -> tick to ruined -> StationFireLoop -> extinguish -> ExtinguisherSpray
        controller.selectCoursePreset('course_sashimi_sushi_steam');
        controller.setCrateIngredient('k34_crate_1', 'fish');
        expect(controller.interactAt(-3.0, -2.0).action).toBe('pickup_crate');
        expect(controller.interactAt(-1.4, 2.5).action).toBe('place');
        controller.workAt(-1.4, 2.5);
        controller.workAt(-1.4, 2.5);
        expect(controller.workAt(-1.4, 2.5).completed).toBe(true);
        expect(controller.interactAt(-1.4, 2.5).action).toBe('pickup_station');
        expect(controller.interactAt(3.0, 2.5).action).toBe('insert_ingredient'); // bamboo_steamer_1 on k34_steamer
        controller.stepTicks(1, 3.0, 2.5, 0);
        const steamerAnchor = controller.sceneView.getAnchorObject('bamboo_steamer_1', 'k34_steamer');
        expect(steamerAnchor.getObjectByName('ApplianceCookingLoop')).toBeTruthy();

        // Advance past warning & ruin ticks (4 complete + 2 warn + 1 ruin -> 6 more ticks)
        controller.stepTicks(6, 3.0, 2.5, 0);
        expect(steamerAnchor.getObjectByName('StationFireLoop')).toBeTruthy();

        // Extinguish fire using C key on burning station
        const extRes = controller.workAt(3.0, 2.5);
        expect(extRes.ok).toBe(true);
        expect(extRes.actionKind).toBe('extinguish');
        expect(steamerAnchor.getObjectByName('ExtinguisherSpray')).toBeTruthy();
        expect(steamerAnchor.getObjectByName('StationFireLoop')).toBeFalsy();

        // Pick a potato/fish and trash at k34_trash (2.2, 2.9) -> TrashDisposePuff
        expect(controller.interactAt(-3.0, -2.0).action).toBe('pickup_crate');
        expect(controller.interactAt(2.2, 2.5).action).toBe('trash');
        const trashAnchor = controller.sceneView.getAnchorObject('trash', 'k34_trash');
        expect(trashAnchor.getObjectByName('TrashDisposePuff')).toBeTruthy();

        // Serve sashimi -> ServeSuccessSparkle
        expect(controller.interactAt(-3.0, -2.0).action).toBe('pickup_crate');
        expect(controller.interactAt(-1.4, 2.5).action).toBe('place');
        controller.workAt(-1.4, 2.5);
        controller.workAt(-1.4, 2.5);
        controller.workAt(-1.4, 2.5);
        expect(controller.interactAt(-1.4, 2.5).action).toBe('pickup_station');
        expect(controller.interactAt(-1.2, -2.5).action).toBe('insert_ingredient');
        expect(controller.interactAt(-1.2, -2.5).action).toBe('pickup_station');
        expect(controller.interactAt(0.0, -2.5).action).toBe('served');
        const serveAnchor = controller.sceneView.getAnchorObject('serve', 'k34_serving');
        expect(serveAnchor.getObjectByName('ServeSuccessSparkle')).toBeTruthy();

        // Verify all 5 KitchenWorkClips compile onto chef rig
        for (const work of ['knife', 'wash', 'extinguish', 'mix_stir', 'plate_stack'] as const) {
          const clip = createKitchenWorkClip(work);
          expect(clip.blendMode).toBe(THREE.AdditiveAnimationBlendMode);
          expect(clip.tracks.length).toBeGreaterThan(0);
          for (const tr of clip.tracks) {
            expect(chefGltf.scene.getObjectByName(tr.name.split('.')[0])).toBeTruthy();
          }
        }
      } finally {
        controller.dispose();
        dlcLibrary.dispose();
        library.dispose();
      }
    });

    it('Fubuki QA fixes: Story16StateEngine preserves spawnAccumulatorSec/stage triggers mid-session and decomposes C/T08 3D socket offset', () => {
      const decomp = computeT08CarrySocketDecomposition(0.52, 0.8, 0.082);
      expect(decomp.verticalDeltaY).toBeCloseTo(0.28, 6);
      expect(decomp.forwardOffsetZ).toBeCloseTo(0.082, 6);
      expect(decomp.euclideanDistance3D).toBeCloseTo(0.291760199, 6);

      const baseRule = createRuleModuleFromExternalJson({
        ruleModuleId: 'fubuki_qa_base_session',
        isTestConfigOnly: true,
        description: 'Base rule with auto stage and periodic spawn',
        initialRemainingSeconds: 250,
        initialScore: 0,
        initialOrders: ['salad_lettuce'],
        measuredOverrides: {
          automaticStageSchedule: [{ atRemainingSeconds: 240, targetStage: 'balloon_storm' }],
          periodicOrderSpawn: {
            intervalSeconds: 20,
            maxQueueSize: 4,
            balloonPool: ['salad_lettuce_tomato'],
            restaurantPool: ['sushi_cucumber']
          }
        },
        deliveryScores: {
          salad_lettuce: { delta: 28, note: 'test' },
          salad_lettuce_tomato: { delta: 48, note: 'test' }
        }
      });

      const extRule = createRuleModuleFromExternalJson({
        ruleModuleId: 'fubuki_qa_preserve_check',
        isTestConfigOnly: true,
        description: 'Replacement rule preserving active session',
        initialRemainingSeconds: 180,
        initialScore: 0,
        initialOrders: ['salad_lettuce'],
        measuredOverrides: {
          automaticStageSchedule: [{ atRemainingSeconds: 240, targetStage: 'balloon_storm' }],
          periodicOrderSpawn: {
            intervalSeconds: 20,
            maxQueueSize: 4,
            balloonPool: ['salad_lettuce_tomato'],
            restaurantPool: ['sushi_cucumber']
          }
        },
        deliveryScores: {
          salad_lettuce: { delta: 28, note: 'test' },
          salad_lettuce_tomato: { delta: 48, note: 'test' }
        }
      });

      const engine = new Story16StateEngine(baseRule);
      engine.startCountdown('enter');
      engine.tick(15.0); // 235s remaining -> triggers balloon_storm (<=240s) and accumulates 15s towards periodic spawn
      expect(engine.getStage()).toBe('balloon_storm');
      const ordersBefore = engine.getSnapshot().orderQueue.length;

      // Replace preserving active session: must NOT wipe spawnAccumulatorSec or triggeredAutoStages
      engine.replaceRuleModule(extRule, { preserveActiveSession: true });
      engine.tick(6.0); // 15s + 6s = 21s >= 20s periodic interval -> spawns 1 order; stays balloon_storm
      const snapAfter = engine.getSnapshot();
      expect(snapAfter.remainingSeconds).toBeCloseTo(229, 3);
      expect(snapAfter.orderQueue.length).toBe(ordersBefore + 1);
      expect(snapAfter.stage).toBe('balloon_storm');

      // Explicit non-preserving replace (e.g. initial ?rules= URL load) resets cleanly even after startCountdown
      engine.replaceRuleModule(extRule, { preserveActiveSession: false });
      const snapReset = engine.getSnapshot();
      expect(snapReset.remainingSeconds).toBe(180);
      expect(snapReset.orderQueue).toHaveLength(1);
    });
  });
});
