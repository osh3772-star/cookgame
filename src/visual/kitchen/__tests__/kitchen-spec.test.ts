import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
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
      expect(report.passed).toBe(true);
      expect(report.j1SashimiLoop).toBe(true);
      expect(report.j2SushiParallelLoop).toBe(true);
      expect(report.j3DumplingAndCakeDistinction).toBe(true);
      expect(report.j4All34BaseRecipesAndRejections).toBe(true);
      expect(report.j5FullRoundTimeoutResetAndWash).toBe(true);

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
});
