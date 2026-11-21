// Story 1-6 stage transition regression: balloon → balloon_storm → descent →
// sushi_restaurant_after_crash through the engine's public transitionToStage(), checking round
// state (stage, clock, score, orders, hands, snapshot values), idempotent re-transitions, and that
// the round still runs to ENDED. Fixed dt, no DOM / real time / randomness.
import { describe, expect, it } from 'vitest';
import { Story16StateEngine } from '../Story16StateEngine';
import type { Story16StageId, Story16StateSnapshot } from '../story-1-6-types';

/** Balloon-stage interaction points (same coordinates as `story-1-6.test.ts`). */
const LETTUCE_CRATE: readonly [number, number] = [1.65, -1.2];

const FIXED_DT_SEC = 0.25;
const MAX_TICKS = 4000;
const STAGE_ORDER: readonly Story16StageId[] = [
  'balloon',
  'balloon_storm',
  'descent',
  'sushi_restaurant_after_crash'
];

function tickSeconds(engine: Story16StateEngine, seconds: number): void {
  const ticks = Math.round(seconds / FIXED_DT_SEC);
  for (let i = 0; i < ticks; i++) engine.tick(FIXED_DT_SEC);
}

/** (c)/(d): no NaN/Infinity anywhere a player-facing number lives, orders unique and non-empty. */
function expectSnapshotSane(snap: Story16StateSnapshot, label: string): void {
  expect(Number.isFinite(snap.score), `[${label}] 점수 유한값`).toBe(true);
  expect(Number.isFinite(snap.remainingSeconds), `[${label}] 남은 시간 유한값`).toBe(true);
  expect(snap.remainingSeconds, `[${label}] 남은 시간 0 이상`).toBeGreaterThanOrEqual(0);
  expect(snap.formattedTime, `[${label}] 시간 표기 mm:ss`).toMatch(/^\d{2}:\d{2}$/);
  expect(Number.isFinite(snap.comboStreak), `[${label}] 콤보 유한값`).toBe(true);
  expect(Number.isFinite(snap.expiredOrderCount), `[${label}] 만료 수 유한값`).toBe(true);
  for (const card of snap.orderQueue) {
    expect(Number.isFinite(card.createdAtRemainingSec), `[${label}] ${card.orderId} 생성 시각 유한값`).toBe(true);
    expect(card.requiredIngredients.length, `[${label}] ${card.orderId} 재료 1개 이상`).toBeGreaterThan(0);
  }
  const ids = snap.orderQueue.map((card) => card.orderId);
  expect(new Set(ids).size, `[${label}] 주문 ID 중복 없음 (${ids.join(',')})`).toBe(ids.length);
  for (const station of snap.stations) {
    const cooking = station.cookingState;
    if (cooking) {
      expect(Number.isFinite(cooking.elapsedSec), `[${label}] ${station.stationId} 조리 경과 유한값`).toBe(true);
      expect(Number.isFinite(cooking.durationSec), `[${label}] ${station.stationId} 조리 시간 유한값`).toBe(true);
    }
  }
}

describe('Story 1-6 stage transitions', () => {
  it('walks balloon → storm → descent → restaurant keeping round state, idempotently, and still ends', () => {
    const engine = new Story16StateEngine();
    expect(engine.startCountdown('stage_transition_test'), '[a] 카운트다운 시작').toBe(true);
    expect(engine.getSnapshot().stage, '[a] 시작 단계').toBe('balloon');

    // Carry an item through the transitions (chefs keep what they hold when the stage changes).
    const pickup = engine.interactAtPosition(LETTUCE_CRATE[0], LETTUCE_CRATE[1]);
    expect(pickup.action, '[a] 크레이트에서 양상추 집기').toBe('pickup_ingredient');
    const heldBefore = engine.getSnapshot().heldItem;
    expect(heldBefore, '[a] 손에 든 재료').not.toBeNull();

    let previous = engine.getSnapshot();
    expectSnapshotSane(previous, 'a:balloon');

    for (const nextStage of STAGE_ORDER.slice(1)) {
      // Time passes inside each stage at a fixed rate (10 s per stage).
      tickSeconds(engine, 10);
      const beforeTransition = engine.getSnapshot();
      expect(beforeTransition.remainingSeconds, `[b] ${previous.stage} 10초 경과`).toBe(previous.remainingSeconds - 10);

      // (a) Transition → expected stage.
      engine.transitionToStage(nextStage, { eventSource: 'stage_transition_test' });
      const after = engine.getSnapshot();
      expect(after.stage, `[a] 전환 후 단계`).toBe(nextStage);
      expect(after.phase, `[a] ${nextStage} 진행 중 유지`).toBe('PLAYING');

      // (b) Policy: a stage change is part of ONE continuous round (balloon → storm → crash →
      // restaurant in the same 04:10 run), so the clock and score carry over unchanged — the
      // transition itself consumes no time and awards / removes no points.
      expect(after.remainingSeconds, `[b] ${nextStage} 전환 시 시간 유지`).toBe(beforeTransition.remainingSeconds);
      expect(after.score, `[b] ${nextStage} 전환 시 점수 유지`).toBe(beforeTransition.score);
      // Orders already on the board stay (same IDs, same order); descent / restaurant may only
      // ADD the confirmed cucumber sushi card (rule module onStageTransitionOrders).
      const beforeIds = beforeTransition.orderQueue.map((card) => card.orderId);
      expect(after.orderQueue.slice(0, beforeIds.length).map((card) => card.orderId), `[c] ${nextStage} 기존 주문 유지`).toEqual(beforeIds);
      expect(after.orderQueue.length, `[c] ${nextStage} 주문 0건 아님`).toBeGreaterThan(0);
      // Hands carry over too: the chef did not drop the lettuce because the stage changed.
      expect(after.heldItem, `[b] ${nextStage} 손에 든 재료 유지`).toEqual(heldBefore);

      // (d) Snapshot values stay valid.
      expectSnapshotSane(after, `d:${nextStage}`);

      // (e) Re-entering the same stage is a no-op for round state.
      engine.transitionToStage(nextStage, { eventSource: 'stage_transition_test_repeat' });
      const repeated = engine.getSnapshot();
      expect(repeated.stage, `[e] ${nextStage} 재전환 단계`).toBe(nextStage);
      expect(repeated.remainingSeconds, `[e] ${nextStage} 재전환 시간`).toBe(after.remainingSeconds);
      expect(repeated.score, `[e] ${nextStage} 재전환 점수`).toBe(after.score);
      expect(repeated.orderQueue.map((card) => card.orderId), `[e] ${nextStage} 재전환 주문(중복 추가 없음)`).toEqual(
        after.orderQueue.map((card) => card.orderId)
      );
      expect(repeated.heldItem, `[e] ${nextStage} 재전환 손`).toEqual(heldBefore);
      expectSnapshotSane(repeated, `e:${nextStage}`);

      previous = repeated;
    }

    // Descent / restaurant: the cucumber sushi card exists exactly once next to the salads.
    const sushiCards = previous.orderQueue.filter((card) => card.recipeKind === 'sushi_cucumber');
    expect(sushiCards.length, '[c] 오이 초밥 주문 정확히 1건').toBe(1);
    expect(previous.hasUnfinishedSaladAndSushiCoexistence, '[c] 샐러드·초밥 공존').toBe(true);

    // (f) The round still runs to the end in the restaurant.
    let ticks = 0;
    while (engine.getPhase() !== 'ENDED' && ticks < MAX_TICKS) {
      engine.tick(FIXED_DT_SEC);
      ticks += 1;
    }
    const ended = engine.getSnapshot();
    expect(ended.phase, `[f] ${ticks}틱 후 ENDED`).toBe('ENDED');
    expect(ended.stage, '[f] 식당 단계에서 종료').toBe('sushi_restaurant_after_crash');
    expect(ended.remainingSeconds, '[f] 남은 시간 0').toBe(0);
    expectSnapshotSane(ended, 'f:ended');
  });
});
