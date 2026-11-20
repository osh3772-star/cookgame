import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  STORY_1_6_OBSERVED,
  STORY_1_6_REQUIRED_PROP_ROOT_IDS,
  STORY_1_6_UNMEASURED_MANIFEST,
  buildOrderCard,
  getStageLayout
} from '../story-1-6-config';
import {
  Story16StageFxDirector,
  adaptExternalStageScene,
  createRuleModuleFromExternalJson,
  type Story16ExternalRulePackJson
} from '../Story16ExternalAdapter';
import { Story16StageSceneBuilder } from '../Story16StageSceneBuilder';
import { Story16StateEngine } from '../Story16StateEngine';
import type { FxEmitRequest, IFxSystem } from '../../contracts-bridge';
import type { IStory16RuleModule, Story16PreparedIngredientId } from '../story-1-6-types';

function prepareChoppedIngredientOnBalloon(
  engine: Story16StateEngine,
  cratePos: readonly [number, number],
  boardPos: readonly [number, number]
): void {
  const pickup = engine.interactAtPosition(cratePos[0], cratePos[1]);
  expect(pickup.ok).toBe(true);
  expect(pickup.action).toBe('pickup_ingredient');

  const place = engine.interactAtPosition(boardPos[0], boardPos[1]);
  expect(place.ok).toBe(true);
  expect(place.action).toBe('place_on_board');

  for (let i = 0; i < 3; i++) {
    const chop = engine.chopAtPosition(boardPos[0], boardPos[1]);
    expect(chop.chopped).toBe(true);
    expect(chop.completed).toBe(i === 2);
  }
}

describe('Overcooked 2 Story 1-6 Playable Prototype Engine', () => {
  it('1. Starts in READY at 04:10 (250s) and 0 score, separates countdown start signal, and counts down before first delivery', () => {
    const engine = new Story16StateEngine();
    const initial = engine.getSnapshot();

    expect(initial.phase).toBe('READY');
    expect(initial.remainingSeconds).toBe(250);
    expect(initial.formattedTime).toBe('04:10');
    expect(initial.score).toBe(0);
    expect(initial.isTestConfigOnly).toBe(true);
    expect(initial.deliveredHistory.length).toBe(0);

    // Timer must NOT run while in READY before explicit start signal
    engine.tick(5.0);
    expect(engine.getSnapshot().remainingSeconds).toBe(250);
    expect(engine.getSnapshot().formattedTime).toBe('04:10');

    // Separate start signal unlocks timer BEFORE any dish has been delivered
    expect(engine.startCountdown('test_start_signal')).toBe(true);
    engine.tick(4.0);
    const afterStart = engine.getSnapshot();
    expect(afterStart.phase).toBe('PLAYING');
    expect(afterStart.remainingSeconds).toBeCloseTo(246, 3);
    expect(afterStart.formattedTime).toBe('04:06');
    expect(afterStart.score).toBe(0);
    expect(afterStart.countsDownBeforeFirstDelivery).toBe(true);
  });

  it('2. Executes full balloon salad loop (crate -> board 3x chop -> plate -> service_pass) for all 3 confirmed salad variants', () => {
    const engine = new Story16StateEngine();
    engine.startCountdown('keyboard_enter');

    const lettuceCrate: readonly [number, number] = [1.65, -1.2];
    const tomatoCrate: readonly [number, number] = [1.65, -0.2];
    const cucumberCrate: readonly [number, number] = [1.65, 0.8];
    const boardTop: readonly [number, number] = [-1.6, -1.5];
    const plateMid: readonly [number, number] = [-1.6, -0.4];
    const plateSouth1: readonly [number, number] = [0.1, 1.65];
    const plateSouth2: readonly [number, number] = [1.1, 1.65];
    const servicePass: readonly [number, number] = [0.0, -2.35];

    const plateSpots: readonly (readonly [number, number])[] = [
      plateMid,
      plateSouth1,
      plateSouth2
    ];

    const targetVariants: readonly (readonly [string, readonly (readonly [number, number])[]])[] = [
      ['ord_test_1', [lettuceCrate]],
      ['ord_test_2', [lettuceCrate, tomatoCrate]],
      ['ord_test_3', [lettuceCrate, tomatoCrate, cucumberCrate]]
    ];

    targetVariants.forEach(([expectedOrderId, crates], idx) => {
      const targetPlate = plateSpots[idx];
      for (const crate of crates) {
        prepareChoppedIngredientOnBalloon(engine, crate, boardTop);
        const takePrepared = engine.interactAtPosition(boardTop[0], boardTop[1]);
        expect(takePrepared.ok).toBe(true);

        const addToPlate = engine.interactAtPosition(targetPlate[0], targetPlate[1]);
        expect(addToPlate.ok).toBe(true);
        expect(addToPlate.action).toBe('add_to_plate');
      }

      const pickPlate = engine.interactAtPosition(targetPlate[0], targetPlate[1]);
      expect(pickPlate.ok).toBe(true);
      expect(pickPlate.action).toBe('pickup_plate');

      const serve = engine.interactAtPosition(servicePass[0], servicePass[1]);
      expect(serve.ok).toBe(true);
      expect(serve.action).toBe('served_order');
      expect(serve.servedReceipt?.orderId).toBe(expectedOrderId);
    });

    const endSnap = engine.getSnapshot();
    expect(endSnap.orderQueue).toEqual([]);
    expect(endSnap.deliveredHistory.map((d) => d.recipeKind)).toEqual([
      'salad_lettuce',
      'salad_lettuce_tomato',
      'salad_lettuce_tomato_cucumber'
    ]);
    // 28 + 48 + 60 = 136 TEST score sum (verified against test rule config, not retail formula)
    expect(endSnap.score).toBe(136);
  });

  it('3. Preserves remaining time, order IDs/queue, and score across balloon -> storm -> descent -> restaurant transitions and coexists salad + sushi cards', () => {
    const engine = new Story16StateEngine();
    engine.startCountdown('enter');

    // Deliver just 1 lettuce salad first so score > 0 and 2 salad cards remain in queue
    prepareChoppedIngredientOnBalloon(engine, [1.65, -1.2], [-1.6, -1.5]);
    engine.interactAtPosition(-1.6, -1.5); // pick chopped lettuce
    engine.interactAtPosition(-1.6, -0.4); // add to plate
    engine.interactAtPosition(-1.6, -0.4); // pick plate
    const firstServe = engine.interactAtPosition(0.0, -2.35);
    expect(firstServe.ok).toBe(true);

    engine.tick(18.5);
    const preTransition = engine.getSnapshot();
    const preservedTime = preTransition.remainingSeconds;
    const preservedScore = preTransition.score;
    const preservedSaladIds = preTransition.orderQueue.map((c) => c.orderId);
    expect(preservedScore).toBe(28);
    expect(preservedSaladIds).toEqual(['ord_test_2', 'ord_test_3']);

    // Stage 2: storm (`balloon_storm`)
    engine.transitionToStage('balloon_storm', { eventSource: 'external_storm_event' });
    const stormSnap = engine.getSnapshot();
    expect(stormSnap.stage).toBe('balloon_storm');
    expect(stormSnap.remainingSeconds).toBe(preservedTime);
    expect(stormSnap.score).toBe(preservedScore);
    expect(stormSnap.orderQueue.map((c) => c.orderId)).toEqual(preservedSaladIds);

    // Stage 3: descent (`descent` -> introduces confirmed cucumber sushi alongside remaining salads)
    engine.transitionToStage('descent', { eventSource: 'external_descent_event' });
    const descentSnap = engine.getSnapshot();
    expect(descentSnap.stage).toBe('descent');
    expect(descentSnap.remainingSeconds).toBe(preservedTime);
    expect(descentSnap.score).toBe(preservedScore);
    expect(descentSnap.hasUnfinishedSaladAndSushiCoexistence).toBe(true);
    expect(descentSnap.orderQueue.slice(0, 2).map((c) => c.orderId)).toEqual(preservedSaladIds);
    const sushiCard = descentSnap.orderQueue.find((c) => c.recipeKind === 'sushi_cucumber');
    expect(sushiCard?.requiredIngredients).toEqual(['nori', 'cooked_rice', 'cucumber']);

    // Stage 4: landed sushi restaurant (`sushi_restaurant_after_crash`)
    engine.transitionToStage('sushi_restaurant_after_crash', { eventSource: 'external_crash_landing' });
    const landSnap = engine.getSnapshot();
    expect(landSnap.stage).toBe('sushi_restaurant_after_crash');
    expect(landSnap.remainingSeconds).toBe(preservedTime);
    expect(landSnap.score).toBe(preservedScore);
    expect(landSnap.orderQueue.slice(0, 2).map((c) => c.orderId)).toEqual(preservedSaladIds);
    expect(landSnap.hasUnfinishedSaladAndSushiCoexistence).toBe(true);

    // Complete & deliver the cucumber sushi in post-crash restaurant:
    // nori + cooked rice (stove pot 2.2s) + chopped cucumber -> plate -> service pass
    const noriCrate: readonly [number, number] = [-1.75, -1.6];
    const riceCrate: readonly [number, number] = [1.75, -1.6];
    const stovePot1: readonly [number, number] = [2.55, 0.2];
    const cucumberCrateR: readonly [number, number] = [1.85, 1.5];
    const centerBoardR: readonly [number, number] = [-1.95, -0.3];
    const southPlateR: readonly [number, number] = [0.0, 0.65];
    const servicePassR: readonly [number, number] = [0.0, -2.4];

    // 1) Nori directly to plate
    expect(engine.interactAtPosition(...noriCrate).ok).toBe(true);
    expect(engine.interactAtPosition(...southPlateR).action).toBe('add_to_plate');

    // 2) Rice into pot & cook for 2.3s
    expect(engine.interactAtPosition(...riceCrate).ok).toBe(true);
    expect(engine.interactAtPosition(...stovePot1).action).toBe('place_in_pot');
    engine.tick(2.3);
    expect(engine.interactAtPosition(...stovePot1).action).toBe('scoop_cooked_rice');
    expect(engine.interactAtPosition(...southPlateR).action).toBe('add_to_plate');

    // 3) Cucumber chopped 3x on restaurant center board -> plate -> serve
    prepareChoppedIngredientOnBalloon(engine, cucumberCrateR, centerBoardR);
    expect(engine.interactAtPosition(...centerBoardR).action).toBe('pickup_ingredient');
    expect(engine.interactAtPosition(...southPlateR).action).toBe('add_to_plate');
    expect(engine.interactAtPosition(...southPlateR).action).toBe('pickup_plate');

    const serveSushi = engine.interactAtPosition(...servicePassR);
    expect(serveSushi.ok).toBe(true);
    expect(serveSushi.servedReceipt?.recipeKind).toBe('sushi_cucumber');
  });

  it('4. Keeps all UNMEASURED mechanics explicitly separated and supports swapping replaceable IStory16RuleModule', () => {
    expect(STORY_1_6_OBSERVED.observedInitialHudRemainingSeconds).toBe(250);
    expect(STORY_1_6_OBSERVED.confirmedSushiOrder).toEqual(['nori', 'cooked_rice', 'cucumber']);
    expect(STORY_1_6_UNMEASURED_MANIFEST).toEqual({
      initialCountdownTrigger: 'UNMEASURED',
      automaticCrashTriggerSeconds: 'UNMEASURED',
      orderIntervalSeconds: 'UNMEASURED',
      orderRngRule: 'UNMEASURED',
      scoringFormula: 'UNMEASURED',
      tipFormula: 'UNMEASURED',
      penaltyFormula: 'UNMEASURED',
      comboMultiplierRule: 'UNMEASURED',
      fishSushiCardStatus: 'UNMEASURED_NEEDS_DIRECT_CARD_VERIFICATION'
    });

    // Replace rule module dynamically with custom research rule without resetting current state
    const engine = new Story16StateEngine();
    engine.startCountdown('enter');
    const customRule: IStory16RuleModule = {
      ruleModuleId: 'custom_research_rule_v1',
      isTestConfigOnly: true,
      description: 'Swapped rule test',
      initialRemainingSeconds: 250,
      initialScore: 0,
      createInitialOrderQueue: (t) => [buildOrderCard('custom_1', 'salad_lettuce', t)],
      onStageTransitionOrders: (_s, q) => [...q],
      getDeliveryScore: (k) => ({
        delta: k === 'salad_lettuce' ? 99 : 50,
        isTestConfigOnly: true,
        note: 'custom rule swap'
      })
    };
    engine.replaceRuleModule(customRule);

    prepareChoppedIngredientOnBalloon(engine, [1.65, -1.2], [-1.6, -1.5]);
    engine.interactAtPosition(-1.6, -1.5);
    engine.interactAtPosition(-1.6, -0.4);
    engine.interactAtPosition(-1.6, -0.4);
    const res = engine.interactAtPosition(0.0, -2.35);
    expect(res.servedReceipt?.scoreDelta).toBe(99);
    expect(engine.getSnapshot().ruleModuleId).toBe('custom_research_rule_v1');

    // Verify Astra E/M station & FX contracts are exposed for both stages
    const balloonLayout = getStageLayout('balloon');
    const restaurantLayout = getStageLayout('sushi_restaurant_after_crash');
    expect(balloonLayout.stations.some((s) => s.stationId === 'balloon_service_pass')).toBe(true);
    expect(balloonLayout.fxHooks.some((h) => h.fxHookId === 'fx_balloon_burner_fire')).toBe(true);
    expect(restaurantLayout.stations.some((s) => s.stationId === 'restaurant_service_pass')).toBe(
      true
    );
    expect(restaurantLayout.fxHooks.some((h) => h.fxHookId === 'fx_stove_pot_steam_1')).toBe(true);
    const sampleIng: Story16PreparedIngredientId[] = ['nori', 'cooked_rice', 'cucumber'];
    expect(sampleIng).toHaveLength(3);
  });

  it('5. Loads external R rule JSON and inspects incoming Astra E stage GLB nodes via Story16ExternalAdapter', () => {
    const handoffPath = path.resolve(process.cwd(), 'ops/domains/W/story-1-6-handoff-contracts.json');
    const handoffJson = JSON.parse(fs.readFileSync(handoffPath, 'utf8')) as {
      externalRulePackSchemaExample: Story16ExternalRulePackJson;
    };
    const extRule = createRuleModuleFromExternalJson(handoffJson.externalRulePackSchemaExample);

    const engine = new Story16StateEngine();
    engine.startCountdown('enter');
    engine.tick(3.0);
    engine.replaceRuleModule(extRule);
    expect(engine.getSnapshot().ruleModuleId).toBe('fubuki_r_story16_rules_v1');
    expect(engine.getSnapshot().remainingSeconds).toBeCloseTo(247, 3);

    // Inspect an incoming mock Astra E GLB scene root
    const mockRoot = new THREE.Group();
    const passNode = new THREE.Object3D();
    passNode.name = 'balloon_service_pass';
    const boardNode = new THREE.Object3D();
    boardNode.name = 'balloon_chop_top';
    const fxNode = new THREE.Object3D();
    fxNode.name = 'fx_balloon_burner_fire';
    mockRoot.add(passNode, boardNode, fxNode);

    const report = adaptExternalStageScene(mockRoot, getStageLayout('balloon'));
    expect(report.externalSceneAttached).toBe(true);
    expect(report.matchedStationIds).toEqual(['balloon_service_pass', 'balloon_chop_top']);
    expect(report.matchedFxHookIds).toEqual(['fx_balloon_burner_fire']);
    expect(report.missingStationIds.length).toBe(report.totalStations - 2);
  });

  it('6. Supports dirty_plate return mode -> sink placement -> 2-hit washing into a clean reusable plate', () => {
    const engine = new Story16StateEngine();
    engine.setPlateReturnMode('dirty');
    engine.startCountdown('enter');

    // Deliver lettuce salad using balloon_plate_mid_left
    prepareChoppedIngredientOnBalloon(engine, [1.65, -1.2], [-1.6, -1.5]);
    engine.interactAtPosition(-1.6, -1.5);
    engine.interactAtPosition(-1.6, -0.4);
    engine.interactAtPosition(-1.6, -0.4);
    const serve = engine.interactAtPosition(0.0, -2.35);
    expect(serve.ok).toBe(true);

    // Plate return now holds dirty_plate
    const returnStation = engine
      .getSnapshot()
      .stations.find((s) => s.stationId === 'balloon_plate_return');
    expect(returnStation?.itemOnSurface?.kind).toBe('dirty_plate');

    // Pick dirty_plate from return [1.3, -2.35] -> place in sink [-1.1, 1.65] -> wash x2
    const pickDirty = engine.interactAtPosition(1.3, -2.35);
    expect(pickDirty.action).toBe('pickup_dirty_plate');
    expect(engine.getSnapshot().heldItem?.kind).toBe('dirty_plate');

    const placeSink = engine.interactAtPosition(-1.1, 1.65);
    expect(placeSink.action).toBe('place_dirty_in_sink');

    const wash1 = engine.chopAtPosition(-1.1, 1.65);
    expect(wash1.chopped).toBe(true);
    expect(wash1.completed).toBe(false);
    expect(wash1.actionKind).toBe('wash');

    const wash2 = engine.chopAtPosition(-1.1, 1.65);
    expect(wash2.chopped).toBe(true);
    expect(wash2.completed).toBe(true);
    expect(wash2.actionKind).toBe('wash');

    const sinkAfter = engine
      .getSnapshot()
      .stations.find((s) => s.stationId === 'balloon_sink');
    expect(sinkAfter?.itemOnSurface).toEqual({ kind: 'plate', ingredients: [] });
  });

  it('7. Runs optional R-measured schedule, periodic order spawns, combo/tip bonuses, and expiry penalties when supplied via external JSON', () => {
    const measuredPack: Story16ExternalRulePackJson = {
      ruleModuleId: 'r_measured_override_test_v1',
      isTestConfigOnly: false,
      description: 'Simulated R research measurements test fixture',
      initialRemainingSeconds: 250,
      initialScore: 0,
      initialOrders: ['salad_lettuce', 'salad_lettuce_tomato'],
      appendOnCrashOrDescent: ['sushi_cucumber'],
      measuredOverrides: {
        automaticStageSchedule: [
          { atRemainingSeconds: 240, targetStage: 'balloon_storm' },
          { atRemainingSeconds: 230, targetStage: 'descent' }
        ],
        periodicOrderSpawn: {
          intervalSeconds: 8,
          maxQueueSize: 4,
          balloonPool: ['salad_lettuce_tomato_cucumber'],
          restaurantPool: ['sushi_cucumber']
        },
        tipAndComboScoring: {
          tipPerOrderMax: 10,
          orderLifetimeSeconds: 25,
          maxComboMultiplier: 3,
          expiredPenaltyPoints: 15
        }
      },
      deliveryScores: {
        salad_lettuce: { delta: 20, note: 'test' },
        salad_lettuce_tomato: { delta: 40, note: 'test' },
        salad_lettuce_tomato_cucumber: { delta: 60, note: 'test' },
        sushi_cucumber: { delta: 70, note: 'test' }
      }
    };

    const rule = createRuleModuleFromExternalJson(measuredPack);
    const engine = new Story16StateEngine(rule);
    engine.startCountdown('enter');

    // Deliver first 2 orders rapidly -> streak 1 & 2, tip multiplier applied
    prepareChoppedIngredientOnBalloon(engine, [1.65, -1.2], [-1.6, -1.5]);
    engine.interactAtPosition(-1.6, -1.5);
    engine.interactAtPosition(-1.6, -0.4);
    engine.interactAtPosition(-1.6, -0.4);
    const d1 = engine.interactAtPosition(0.0, -2.35);
    expect(d1.servedReceipt?.scoreDelta).toBe(30); // 20 base + 10 tip * 1

    prepareChoppedIngredientOnBalloon(engine, [1.65, -1.2], [-1.6, -1.5]);
    engine.interactAtPosition(-1.6, -1.5);
    engine.interactAtPosition(0.1, 1.65);
    prepareChoppedIngredientOnBalloon(engine, [1.65, -0.2], [-1.6, -1.5]);
    engine.interactAtPosition(-1.6, -1.5);
    engine.interactAtPosition(0.1, 1.65);
    engine.interactAtPosition(0.1, 1.65);
    const d2 = engine.interactAtPosition(0.0, -2.35);
    expect(d2.servedReceipt?.scoreDelta).toBe(60); // 40 base + 10 tip * 2
    expect(engine.getSnapshot().comboStreak).toBe(2);

    // Tick 10s -> 240s remaining -> automatic balloon_storm + 1 periodic spawn
    engine.tick(10);
    const after10 = engine.getSnapshot();
    expect(after10.stage).toBe('balloon_storm');
    expect(after10.orderQueue.length).toBe(1);
    expect(after10.orderQueue[0]?.recipeKind).toBe('salad_lettuce_tomato_cucumber');

    // Tick 10s -> 230s remaining -> automatic descent + sushi coexistence + another periodic spawn
    engine.tick(10);
    const after20 = engine.getSnapshot();
    expect(after20.stage).toBe('descent');
    expect(after20.hasUnfinishedSaladAndSushiCoexistence).toBe(true);

    // Tick 26s -> older card expires (> 25s lifetime) -> score penalized & comboStreak reset
    const preExpireScore = after20.score;
    engine.tick(26);
    const afterExpire = engine.getSnapshot();
    expect(afterExpire.expiredOrderCount).toBeGreaterThanOrEqual(1);
    expect(afterExpire.comboStreak).toBe(0);
    expect(afterExpire.score).toBeLessThan(preExpireScore);
  });

  it('8. Supports hybrid Astra E stage & 7-prop GLB mounting plus Story16StageFxDirector Astra M hook resolution', () => {
    const builder = new Story16StageSceneBuilder();
    const scene = new THREE.Scene();

    // Register 7 required prop roots
    const propPack = new THREE.Group();
    for (const id of STORY_1_6_REQUIRED_PROP_ROOT_IDS) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.2, 0.2),
        new THREE.MeshStandardMaterial({ color: '#ff00ff' })
      );
      mesh.name = id;
      propPack.add(mesh);
    }
    const registered = builder.registerExternalPropPack(propPack, STORY_1_6_REQUIRED_PROP_ROOT_IDS);
    expect(registered).toEqual([...STORY_1_6_REQUIRED_PROP_ROOT_IDS]);

    // Mount partial external stage (2 stations + 1 shifted FX hook anchor)
    const extBalloonRoot = new THREE.Group();
    const passMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    passMesh.name = 'balloon_service_pass';
    const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    boardMesh.name = 'balloon_chop_top';
    const burnerHook = new THREE.Object3D();
    burnerHook.name = 'fx_balloon_burner_fire';
    burnerHook.position.set(0.25, 1.15, -0.15);
    extBalloonRoot.add(passMesh, boardMesh, burnerHook);

    const balloonLayout = getStageLayout('balloon');
    builder.syncLayout(balloonLayout, scene);
    builder.mountExternalStageRoot('balloon', extBalloonRoot, balloonLayout, scene);

    const stats = builder.getMountedStationStats();
    expect(stats.externalStationCount).toBe(2);
    expect(stats.proceduralFallbackCount).toBe(10);
    expect(stats.registeredPropIds.length).toBe(7);

    // Story16StageFxDirector resolves external FX node world coords & emits pot steam during cooking
    const emitted: FxEmitRequest[] = [];
    const mockFx: IFxSystem = {
      emit: (req) => emitted.push(req),
      update: () => undefined,
      setEnabled: () => undefined,
      setQualityTier: () => undefined,
      reconstructForSeek: () => undefined,
      reset: () => undefined,
      dispose: () => undefined,
      getActiveParticleCount: () => emitted.length
    };
    const callbackHits: string[] = [];
    const fxDirector = new Story16StageFxDirector();
    fxDirector.setExternalHookHandler((hookId) => callbackHits.push(hookId));

    const engine = new Story16StateEngine();
    const resolvedBalloon = fxDirector.tickStageFx(
      0.5,
      balloonLayout,
      engine.getSnapshot(),
      mockFx,
      builder.getActiveExternalStageRoot()
    );
    expect(resolvedBalloon[0]?.source).toBe('external_node');
    expect(resolvedBalloon[0]?.worldPosition).toEqual([0.25, 1.15, -0.15]);
    expect(callbackHits).toContain('fx_balloon_burner_fire');

    // Switch to post-crash restaurant and start cooking rice -> emits pot_steam
    engine.transitionToStage('sushi_restaurant_after_crash');
    engine.interactAtPosition(1.75, -1.6); // pickup rice_raw
    engine.interactAtPosition(2.55, 0.2); // place in restaurant_stove_pot_1
    const restLayout = getStageLayout('sushi_restaurant_after_crash');
    fxDirector.tickStageFx(0.5, restLayout, engine.getSnapshot(), mockFx, null);
    expect(emitted.some((e) => e.kind === 'pot_steam' && e.sourceId === 'fx_stove_pot_steam_1')).toBe(
      true
    );

    builder.dispose();
  });
});
