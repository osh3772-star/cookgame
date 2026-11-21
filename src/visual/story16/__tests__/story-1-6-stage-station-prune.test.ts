// Story 1-6 stage transition: station states of stations that are not in the new stage layout are
// dropped (no invisible "ghost" plate keeps counting for order readiness), stations shared by the
// balloon stages keep their state, and chef hands are untouched.
// Engine public API only (station positions come from the read-only stage layout config), fixed
// 0.25 s steps, no DOM / real time / randomness.
import { describe, expect, it } from 'vitest';
import { createDefaultStory16TestRuleModule, getStageLayout } from '../story-1-6-config';
import { Story16StateEngine } from '../Story16StateEngine';
import type { IStory16RuleModule, Story16StageId } from '../story-1-6-types';

const FIXED_DT_SEC = 0.25;
const PLATE_STATION = 'balloon_plate_mid_left';

/** Chef stands on the station's own position (distance 0), so that station is the one targeted. */
function at(stage: Story16StageId, stationId: string): readonly [number, number] {
  const spec = getStageLayout(stage).stations.find((s) => s.stationId === stationId);
  expect(spec, `${stage} 레이아웃에 ${stationId}`).toBeDefined();
  return [spec!.position[0], spec!.position[2]];
}

function tickSeconds(engine: Story16StateEngine, seconds: number): void {
  const steps = Math.round(seconds / FIXED_DT_SEC);
  for (let i = 0; i < steps; i++) engine.tick(FIXED_DT_SEC);
}

/**
 * Default rules opening with one lettuce + tomato salad only (a lettuce-only plate matches nothing
 * on the balloon), and a restaurant-only order arrival of plain lettuce salads (1 s interval) so a
 * new order that the lettuce plate WOULD match appears after landing.
 */
function createModule(): IStory16RuleModule {
  const base = createDefaultStory16TestRuleModule();
  return {
    ...base,
    createInitialOrderQueue: (remainingSec) =>
      base.createInitialOrderQueue(remainingSec).filter((c) => c.recipeKind === 'salad_lettuce_tomato'),
    periodicOrderSpawn: {
      intervalSeconds: 1,
      maxQueueSize: 5,
      balloonPool: [],
      restaurantPool: ['salad_lettuce']
    }
  };
}

describe('Story 1-6 stage transition station prune', () => {
  it('drops balloon station states on landing so a left-behind plate never makes a restaurant order ready', () => {
    const engine = new Story16StateEngine(createModule());
    expect(engine.startCountdown('station_prune_test'), '시작').toBe(true);
    engine.transitionToStage('balloon_storm', { eventSource: 'station_prune_test' });
    const stage: Story16StageId = 'balloon_storm';

    // 1. Storm: chop a lettuce and put it on the plate sitting on a balloon_* plate station.
    const crate = at(stage, 'balloon_crate_lettuce');
    const board = at(stage, 'balloon_chop_top');
    const plate = at(stage, PLATE_STATION);
    expect(engine.interactAtPosition(crate[0], crate[1]).action, '[1] 양상추 집기').toBe('pickup_ingredient');
    expect(engine.interactAtPosition(board[0], board[1]).action, '[1] 도마에 올리기').toBe('place_on_board');
    for (let i = 0; i < 3; i++) {
      expect(engine.chopAtPosition(board[0], board[1]).chopped, `[1] 썰기 ${i + 1}`).toBe(true);
    }
    expect(engine.interactAtPosition(board[0], board[1]).action, '[1] 손질 양상추 집기').toBe('pickup_ingredient');
    expect(engine.interactAtPosition(plate[0], plate[1]).action, '[1] 작업대 접시에 담기').toBe('add_to_plate');
    const storm = engine.getSnapshot();
    expect(storm.heldItem, '[1] 빈손(접시는 작업대 위)').toBeNull();
    expect(storm.stations.find((s) => s.stationId === PLATE_STATION)?.itemOnSurface, '[1] 작업대 위 양상추 접시').toEqual({
      kind: 'plate',
      ingredients: ['lettuce']
    });
    expect(storm.orderQueue.map((c) => c.lifecycle ?? 'waiting'), '[1] 양상추 접시로는 서빙 가능 주문 없음').toEqual(['waiting']);

    // 4. Storm -> descent: same balloon_* layout, so the plate stays where it was.
    engine.transitionToStage('descent', { eventSource: 'station_prune_test' });
    const descent = engine.getSnapshot();
    expect(descent.stations.find((s) => s.stationId === PLATE_STATION)?.itemOnSurface, '[4] 하강에서도 접시 유지').toEqual({
      kind: 'plate',
      ingredients: ['lettuce']
    });

    // 2. Landing: only restaurant_* stations, and they start fresh (clean plates on plate spawns).
    engine.transitionToStage('sushi_restaurant_after_crash', { eventSource: 'station_prune_test' });
    const landed = engine.getSnapshot();
    expect(landed.stations.length, '[2] 식당 작업대 있음').toBeGreaterThan(0);
    expect(landed.stations.every((s) => s.stationId.startsWith('restaurant_')), '[2] restaurant_* 작업대만').toBe(true);
    expect(landed.stations.some((s) => s.stationId.startsWith('balloon_')), '[2] balloon_* 작업대 없음').toBe(false);
    const restaurantPlateSpawns = getStageLayout('sushi_restaurant_after_crash').stations.filter((s) => s.kind === 'plate_spawn');
    for (const spawn of restaurantPlateSpawns) {
      expect(landed.stations.find((s) => s.stationId === spawn.stationId)?.itemOnSurface, `[2] ${spawn.stationId} 새 접시`).toEqual({
        kind: 'plate',
        ingredients: []
      });
    }
    for (const st of landed.stations) {
      if (st.itemOnSurface?.kind === 'plate') {
        expect(st.itemOnSurface.ingredients, `[2] ${st.stationId}에 양상추 접시 없음`).toEqual([]);
      }
    }

    // 3. A plain lettuce salad order arrives in the restaurant: the balloon plate is gone, so it waits.
    tickSeconds(engine, 1);
    const after = engine.getSnapshot();
    const lettuceOrders = after.orderQueue.filter((c) => c.recipeKind === 'salad_lettuce');
    expect(lettuceOrders.length, '[3] 식당 양상추 샐러드 주문 도착').toBeGreaterThanOrEqual(1);
    for (const card of lettuceOrders) {
      expect(card.lifecycle ?? 'waiting', `[3] ${card.orderId}는 유령 접시로 서빙 가능이 되지 않음`).toBe('waiting');
    }
  });

  it('keeps what a chef is holding across the landing transition', () => {
    const engine = new Story16StateEngine();
    expect(engine.startCountdown('station_prune_hand_test'), '시작').toBe(true);
    engine.transitionToStage('balloon_storm', { eventSource: 'station_prune_hand_test' });
    const plate = at('balloon_storm', PLATE_STATION);

    // 5. Pick the clean plate up, then land: the hand is unchanged.
    expect(engine.interactAtPosition(plate[0], plate[1]).action, '[5] 접시 집기').toBe('pickup_plate');
    const held = engine.getHeldItem();
    expect(held, '[5] 들고 있는 접시').toEqual({ kind: 'plate', ingredients: [] });
    engine.transitionToStage('sushi_restaurant_after_crash', { eventSource: 'station_prune_hand_test' });
    expect(engine.getHeldItem(), '[5] 전환 후에도 같은 접시').toEqual(held);
    expect(engine.getSnapshot().heldItem, '[5] 스냅샷 손 유지').toEqual(held);
  });
});
