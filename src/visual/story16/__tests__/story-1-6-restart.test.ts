// Story 1-6 restart regression: play a round (serve, let orders expire, run the clock out), then
// restartRound() must bring every round field back to a fresh engine's READY state, and a second
// round must play normally. Engine public API only, fixed dt, no DOM / real time / randomness.
import { describe, expect, it } from 'vitest';
import { createDefaultStory16TestRuleModule } from '../story-1-6-config';
import { Story16StateEngine } from '../Story16StateEngine';
import type { IStory16RuleModule } from '../story-1-6-types';

/** Balloon-stage interaction points (same coordinates as `story-1-6-full-round.test.ts`). */
const LETTUCE_CRATE: readonly [number, number] = [1.65, -1.2];
const BOARD_TOP: readonly [number, number] = [-1.6, -1.5];
const PLATE_MID: readonly [number, number] = [-1.6, -0.4];
const SERVICE_PASS: readonly [number, number] = [0.0, -2.35];

/** Fixed simulation step (seconds) — deterministic, same as the full-round test. */
const FIXED_DT_SEC = 0.25;
const MAX_TICKS = 4000;
/** Order lifetime for this test (the default rule module has no expiry); no penalty so scores stay comparable. */
const ORDER_LIFETIME_SEC = 20;

/** Default test rules + an order lifetime, so the expiry → `lifecycle: 'expired'` path runs. */
function createExpiringRuleModule(): IStory16RuleModule {
  const base = createDefaultStory16TestRuleModule();
  return {
    ...base,
    tipAndComboScoring: {
      tipPerOrderMax: 0,
      orderLifetimeSeconds: ORDER_LIFETIME_SEC,
      maxComboMultiplier: 1,
      expiredPenaltyPoints: 0
    }
  };
}

function createEngine(): Story16StateEngine {
  const engine = new Story16StateEngine();
  // READY with no deliveries: replaceRuleModule applies the module's initial state.
  engine.replaceRuleModule(createExpiringRuleModule());
  return engine;
}

/** Crate → board → 3 chops → plate → pick plate → service pass; returns the serve result. */
function serveLettuceSalad(engine: Story16StateEngine, round: string) {
  const pickup = engine.interactAtPosition(LETTUCE_CRATE[0], LETTUCE_CRATE[1]);
  expect(pickup.action, `[${round}] 크레이트에서 양상추 집기`).toBe('pickup_ingredient');
  const place = engine.interactAtPosition(BOARD_TOP[0], BOARD_TOP[1]);
  expect(place.action, `[${round}] 도마에 올리기`).toBe('place_on_board');
  for (let i = 0; i < 3; i++) {
    const chop = engine.chopAtPosition(BOARD_TOP[0], BOARD_TOP[1]);
    expect(chop.chopped, `[${round}] 썰기 ${i + 1}회차`).toBe(true);
  }
  const takePrepared = engine.interactAtPosition(BOARD_TOP[0], BOARD_TOP[1]);
  expect(takePrepared.ok, `[${round}] 손질된 양상추 집기`).toBe(true);
  const addToPlate = engine.interactAtPosition(PLATE_MID[0], PLATE_MID[1]);
  expect(addToPlate.action, `[${round}] 접시에 담기`).toBe('add_to_plate');
  const pickPlate = engine.interactAtPosition(PLATE_MID[0], PLATE_MID[1]);
  expect(pickPlate.action, `[${round}] 접시 집기`).toBe('pickup_plate');
  return engine.interactAtPosition(SERVICE_PASS[0], SERVICE_PASS[1]);
}

function tickSeconds(engine: Story16StateEngine, seconds: number): void {
  const ticks = Math.round(seconds / FIXED_DT_SEC);
  for (let i = 0; i < ticks; i++) engine.tick(FIXED_DT_SEC);
}

describe('Story 1-6 restartRound', () => {
  it('returns every round field to the fresh READY state and plays a second round normally', () => {
    const engine = createEngine();
    // Reference: a fresh engine with the same rules (what "initial value" means for every field).
    const fresh = createEngine().getSnapshot();
    expect(fresh.orderQueue.length, '[기준] 새 엔진 주문 3건').toBe(3);

    // (a) Start → 3 orders, all waiting.
    expect(engine.startCountdown('restart_test'), '[a] 카운트다운 시작').toBe(true);
    const started = engine.getSnapshot();
    expect(started.phase, '[a] phase').toBe('PLAYING');
    expect(started.orderQueue.length, '[a] 주문 3건').toBe(3);
    for (const card of started.orderQueue) {
      expect(card.lifecycle ?? 'waiting', `[a] ${card.orderId} 초기 상태`).toBe('waiting');
    }

    // (b) Serve one order → score rises.
    const scoreBefore = engine.getSnapshot().score;
    const serve = serveLettuceSalad(engine, 'b');
    expect(serve.action, `[b] 서빙 결과 (${serve.message})`).toBe('served_order');
    const afterServe = engine.getSnapshot();
    expect(afterServe.score, '[b] 서빙 후 점수 증가').toBeGreaterThan(scoreBefore);
    expect(afterServe.deliveredHistory.length, '[b] 배식 기록 1건').toBe(1);
    expect(afterServe.orderQueue.length, '[b] 남은 주문 2건').toBe(2);

    // (c) Let time pass past the order lifetime → at least one order expired.
    tickSeconds(engine, ORDER_LIFETIME_SEC + 1);
    const afterExpiry = engine.getSnapshot();
    expect(afterExpiry.phase, '[c] 아직 진행 중').toBe('PLAYING');
    const expiredCards = afterExpiry.orderQueue.filter((card) => card.lifecycle === 'expired');
    expect(expiredCards.length, '[c] 만료된 주문 1건 이상').toBeGreaterThanOrEqual(1);
    expect(afterExpiry.expiredOrderCount, '[c] 만료 수 증가').toBeGreaterThanOrEqual(1);

    // (d) Run the clock out → ENDED.
    let ticks = 0;
    while (engine.getPhase() !== 'ENDED' && ticks < MAX_TICKS) {
      engine.tick(FIXED_DT_SEC);
      ticks += 1;
    }
    const ended = engine.getSnapshot();
    expect(ended.phase, `[d] ${ticks}틱 후 phase`).toBe('ENDED');
    expect(ended.remainingSeconds, '[d] 남은 시간 0').toBe(0);

    // The round's own leftovers (returned / used plates, expired cards, score, history) are what
    // restart must clear — interaction is refused after ENDED.
    expect(engine.getRoundSummary().roundEndSeq, '[d] 라운드 종료 순번').toBeGreaterThan(0);

    // (e) restartRound → everything back to the fresh READY state.
    engine.restartRound();
    const restarted = engine.getSnapshot();
    const summary = engine.getRoundSummary();
    expect(restarted.score, '[e] 점수 0').toBe(0);
    expect(restarted.phase, '[e] phase READY').toBe('READY');
    expect(restarted.stage, '[e] 단계 초기화').toBe(fresh.stage);
    expect(restarted.orderQueue.length, '[e] 주문 3건').toBe(3);
    expect(
      restarted.orderQueue.map((card) => card.recipeKind),
      '[e] 주문 구성이 새 엔진과 동일'
    ).toEqual(fresh.orderQueue.map((card) => card.recipeKind));
    for (const card of restarted.orderQueue) {
      expect(card.lifecycle ?? 'waiting', `[e] ${card.orderId} 상태 waiting`).toBe('waiting');
    }
    expect(restarted.expiredOrderCount, '[e] 만료 수 0').toBe(0);
    expect(summary.expiredOrderCount, '[e] 요약 만료 수 0').toBe(0);
    expect(summary.deliveredCount, '[e] 배식 수 0').toBe(0);
    expect(restarted.deliveredHistory.length, '[e] 배식 기록 비움').toBe(0);
    expect(restarted.comboStreak, '[e] 콤보 0').toBe(0);
    expect(summary.roundEndSeq, '[e] 종료 순번 0').toBe(0);
    expect(restarted.remainingSeconds, '[e] 타이머가 라운드 길이로 복귀').toBe(fresh.remainingSeconds);
    expect(restarted.heldItem, '[e] 활성 셰프 빈손').toBeNull();
    for (const [actorId, item] of Object.entries(restarted.heldItemsByActor)) {
      expect(item, `[e] ${actorId} 빈손`).toBeNull();
    }
    expect(restarted.activeActorId, '[e] 첫 셰프 선택').toBe(fresh.activeActorId);
    for (const station of restarted.stations) {
      expect(station.cookingState ?? null, `[e] ${station.stationId} 조리 상태 초기값`).toBeNull();
      const surface = station.itemOnSurface;
      if (surface === null) continue;
      // A fresh round starts with one clean empty plate on each plate spawn and nothing else anywhere.
      expect(surface, `[e] ${station.stationId} 위에는 빈 깨끗한 접시만 허용`).toEqual({ kind: 'plate', ingredients: [] });
    }
    expect(restarted.stations, '[e] 모든 작업대 상태가 새 엔진과 동일').toEqual(fresh.stations);

    // READY keeps the clock still until the next start signal.
    engine.tick(FIXED_DT_SEC);
    expect(engine.getSnapshot().remainingSeconds, '[e] READY에서는 시간 정지').toBe(fresh.remainingSeconds);

    // (f) Second round: 3 orders and serving works again.
    expect(engine.startCountdown('restart_test_round_2'), '[f] 두 번째 카운트다운 시작').toBe(true);
    const round2 = engine.getSnapshot();
    expect(round2.phase, '[f] phase').toBe('PLAYING');
    expect(round2.orderQueue.length, '[f] 주문 3건').toBe(3);
    const serve2 = serveLettuceSalad(engine, 'f');
    expect(serve2.action, `[f] 두 번째 라운드 서빙 (${serve2.message})`).toBe('served_order');
    const afterServe2 = engine.getSnapshot();
    expect(afterServe2.score, '[f] 두 번째 라운드 점수 증가').toBeGreaterThan(0);
    expect(afterServe2.deliveredHistory.length, '[f] 두 번째 라운드 배식 1건').toBe(1);
    expect(afterServe2.orderQueue.length, '[f] 남은 주문 2건').toBe(2);
  });
});
