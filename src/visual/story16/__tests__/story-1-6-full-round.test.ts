// Story 1-6 local single-player full round: start → cook & serve one order → time runs out →
// round ends → retry. Engine public API only, fixed dt, no DOM / real time / randomness.
import { describe, expect, it } from 'vitest';
import { Story16StateEngine } from '../Story16StateEngine';

/** Balloon-stage interaction points (same coordinates as `story-1-6.test.ts` loop test). */
const LETTUCE_CRATE: readonly [number, number] = [1.65, -1.2];
const BOARD_TOP: readonly [number, number] = [-1.6, -1.5];
const PLATE_MID: readonly [number, number] = [-1.6, -0.4];
const SERVICE_PASS: readonly [number, number] = [0.0, -2.35];

/** Fixed simulation step (seconds) — deterministic, no wall clock. */
const FIXED_DT_SEC = 0.25;
/** Safety bound: 250 s round / 0.25 s = 1000 ticks; anything beyond means the clock never ends. */
const MAX_TICKS = 4000;

/** Crate → board → 3 chops → prepared ingredient back in hand (step labels on every expect). */
function prepareChoppedIngredient(
  engine: Story16StateEngine,
  cratePos: readonly [number, number],
  boardPos: readonly [number, number]
): void {
  const pickup = engine.interactAtPosition(cratePos[0], cratePos[1]);
  expect(pickup.ok, '[재료 획득] 크레이트에서 집기 실패').toBe(true);
  expect(pickup.action, '[재료 획득] 크레이트 동작').toBe('pickup_ingredient');

  const place = engine.interactAtPosition(boardPos[0], boardPos[1]);
  expect(place.ok, '[도마] 재료 내려놓기 실패').toBe(true);
  expect(place.action, '[도마] 내려놓기 동작').toBe('place_on_board');

  for (let i = 0; i < 3; i++) {
    const chop = engine.chopAtPosition(boardPos[0], boardPos[1]);
    expect(chop.chopped, `[썰기] ${i + 1}회차 썰기 실패`).toBe(true);
    expect(chop.completed, `[썰기] ${i + 1}회차 완료 여부`).toBe(i === 2);
  }

  const takePrepared = engine.interactAtPosition(boardPos[0], boardPos[1]);
  expect(takePrepared.ok, '[도마] 손질된 재료 집기 실패').toBe(true);
}

describe('Story 1-6 full local round', () => {
  it('starts, serves one order, runs the clock to 0, ends, and restarts to a clean READY round', () => {
    // 1. Engine + countdown + initial orders
    const engine = new Story16StateEngine();
    const initial = engine.getSnapshot();
    expect(initial.phase, '[시작] 초기 phase').toBe('READY');
    expect(initial.score, '[시작] 초기 점수').toBe(0);
    expect(engine.startCountdown('full_round_test'), '[시작] 카운트다운 시작 신호').toBe(true);
    const started = engine.getSnapshot();
    expect(started.phase, '[시작] 카운트다운 후 phase').toBe('PLAYING');
    expect(started.orderQueue.length, '[시작] 주문 3건').toBe(3);
    const lettuceOrder = started.orderQueue.find((card) => card.recipeKind === 'salad_lettuce');
    expect(lettuceOrder, '[시작] 양상추 샐러드 주문 존재').toBeDefined();

    // 2. One order: crate → board → 3 chops → plate → service pass
    prepareChoppedIngredient(engine, LETTUCE_CRATE, BOARD_TOP);
    const addToPlate = engine.interactAtPosition(PLATE_MID[0], PLATE_MID[1]);
    expect(addToPlate.ok, '[접시] 담기 실패').toBe(true);
    expect(addToPlate.action, '[접시] 담기 동작').toBe('add_to_plate');

    const pickPlate = engine.interactAtPosition(PLATE_MID[0], PLATE_MID[1]);
    expect(pickPlate.ok, '[접시] 집기 실패').toBe(true);
    expect(pickPlate.action, '[접시] 집기 동작').toBe('pickup_plate');

    const scoreBeforeServe = engine.getSnapshot().score;
    const serve = engine.interactAtPosition(SERVICE_PASS[0], SERVICE_PASS[1]);
    // Public equivalent of the engine's internal `matched === true`: a served_order with a receipt.
    const matched = serve.ok && serve.action === 'served_order' && serve.servedReceipt !== undefined;
    expect(matched, `[서빙] 주문 매칭 실패 (${serve.message})`).toBe(true);
    expect(serve.servedReceipt?.orderId, '[서빙] 매칭된 주문 ID').toBe(lettuceOrder?.orderId);

    // 3. Score increased by the receipt's delta
    const afterServe = engine.getSnapshot();
    const scoreDelta = serve.servedReceipt?.scoreDelta ?? 0;
    expect(scoreDelta, '[점수] 배식 점수 증가분 > 0').toBeGreaterThan(0);
    expect(afterServe.score, '[점수] 배식 후 점수').toBe(scoreBeforeServe + scoreDelta);
    expect(afterServe.deliveredHistory.length, '[점수] 배식 기록 1건').toBe(1);
    expect(afterServe.orderQueue.length, '[점수] 남은 주문 2건').toBe(2);

    // 4. Run the clock to 0 with a fixed dt → ENDED
    let ticks = 0;
    while (engine.getPhase() !== 'ENDED' && ticks < MAX_TICKS) {
      engine.tick(FIXED_DT_SEC);
      ticks += 1;
    }
    const ended = engine.getSnapshot();
    expect(ended.phase, `[종료] ${ticks}틱 후 phase (남은 시간 ${ended.remainingSeconds})`).toBe('ENDED');
    expect(ended.remainingSeconds, '[종료] 남은 시간 0').toBe(0);
    const summary = engine.getRoundSummary();
    expect(summary.deliveredCount, '[종료] 요약 배식 수').toBe(1);
    expect(summary.roundEndSeq, '[종료] 라운드 종료 순번').toBeGreaterThan(0);

    // ENDED freezes the round: further ticks change nothing.
    engine.tick(FIXED_DT_SEC);
    expect(engine.getPhase(), '[종료] 종료 후 tick에도 ENDED 유지').toBe('ENDED');

    // 5. Retry → clean READY round
    engine.restartRound();
    const restarted = engine.getSnapshot();
    expect(restarted.phase, '[재시작] phase').toBe('READY');
    expect(restarted.score, '[재시작] 점수 0').toBe(0);
    expect(restarted.orderQueue.length, '[재시작] 초기 주문 3건').toBe(3);
    expect(restarted.deliveredHistory.length, '[재시작] 배식 기록 초기화').toBe(0);
    expect(restarted.expiredOrderCount, '[재시작] 만료 수 초기화').toBe(0);
    expect(restarted.remainingSeconds, '[재시작] 타이머 초기값 복귀').toBe(initial.remainingSeconds);
    expect(restarted.heldItem, '[재시작] 빈손').toBeNull();
    expect(engine.getRoundSummary().roundEndSeq, '[재시작] 종료 순번 초기화').toBe(0);

    // READY does not run the clock until a new start signal.
    engine.tick(FIXED_DT_SEC);
    expect(engine.getSnapshot().remainingSeconds, '[재시작] READY에서는 시간 정지').toBe(initial.remainingSeconds);
    expect(engine.startCountdown('full_round_retry'), '[재시작] 새 카운트다운 시작').toBe(true);
    expect(engine.getPhase(), '[재시작] 새 라운드 진행').toBe('PLAYING');
  });
});
