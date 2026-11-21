// Story 1-6: expired tickets stay on the board (retention rule) but no longer block periodic order
// spawns, and an expired ticket can still be served.
// Engine public API only (station positions from the read-only stage layout), fixed 0.25 s steps,
// no DOM / real time / randomness.
import { describe, expect, it } from 'vitest';
import { createDefaultStory16TestRuleModule, getStageLayout } from '../story-1-6-config';
import { Story16StateEngine } from '../Story16StateEngine';
import type { IStory16RuleModule, Story16StateSnapshot } from '../story-1-6-types';

const FIXED_DT_SEC = 0.25;
const LIFETIME_SEC = 10;
const MAX_QUEUE = 5;
const MAX_STEPS = 400;

/** Default rules (3 opening salads) + lifetime 10 s, no penalty, a lettuce salad every 1 s up to 5 live. */
function createModule(): IStory16RuleModule {
  return {
    ...createDefaultStory16TestRuleModule(),
    periodicOrderSpawn: {
      intervalSeconds: 1,
      maxQueueSize: MAX_QUEUE,
      balloonPool: ['salad_lettuce'],
      restaurantPool: ['salad_lettuce']
    },
    tipAndComboScoring: {
      tipPerOrderMax: 0,
      orderLifetimeSeconds: LIFETIME_SEC,
      maxComboMultiplier: 1,
      expiredPenaltyPoints: 0
    }
  };
}

function expiredCards(snap: Story16StateSnapshot) {
  return snap.orderQueue.filter((c) => c.lifecycle === 'expired');
}

function stationXZ(stationId: string): readonly [number, number] {
  const spec = getStageLayout('balloon').stations.find((s) => s.stationId === stationId);
  expect(spec, `balloon 레이아웃에 ${stationId}`).toBeDefined();
  return [spec!.position[0], spec!.position[2]];
}

/** Crate → board → 3 chops → onto the plate sitting on the plate station. */
function addChoppedToPlate(engine: Story16StateEngine, crateId: string, label: string): void {
  const crate = stationXZ(crateId);
  const board = stationXZ('balloon_chop_top');
  const plate = stationXZ('balloon_plate_mid_left');
  expect(engine.interactAtPosition(crate[0], crate[1]).action, `${label} 재료 집기`).toBe('pickup_ingredient');
  expect(engine.interactAtPosition(board[0], board[1]).action, `${label} 도마에 올리기`).toBe('place_on_board');
  for (let i = 0; i < 3; i++) {
    expect(engine.chopAtPosition(board[0], board[1]).chopped, `${label} 썰기 ${i + 1}`).toBe(true);
  }
  expect(engine.interactAtPosition(board[0], board[1]).action, `${label} 손질 재료 집기`).toBe('pickup_ingredient');
  expect(engine.interactAtPosition(plate[0], plate[1]).action, `${label} 접시에 담기`).toBe('add_to_plate');
}

describe('Story 1-6 expired tickets and order spawns', () => {
  it('keeps spawning new orders while expired tickets fill the board, and still serves an expired ticket', () => {
    const engine = new Story16StateEngine(createModule());
    expect(engine.startCountdown('expired_spawn_test'), '시작').toBe(true);

    // 1. Let tickets expire until at least MAX_QUEUE expired cards sit on the board.
    let steps = 0;
    while (expiredCards(engine.getSnapshot()).length < MAX_QUEUE && steps < MAX_STEPS) {
      engine.tick(FIXED_DT_SEC);
      steps += 1;
    }
    const full = engine.getSnapshot();
    const expiredBefore = expiredCards(full);
    expect(expiredBefore.length, `[1] ${steps}스텝 후 만료 티켓 ${MAX_QUEUE}장 이상`).toBeGreaterThanOrEqual(MAX_QUEUE);
    expect(full.expiredOrderCount, '[1] 만료 집계').toBe(expiredBefore.length);
    const idsBefore = new Set(full.orderQueue.map((c) => c.orderId));

    // 2. One more second: a new order is still added (expired tickets do not block the spawn).
    for (let i = 0; i < 1 / FIXED_DT_SEC; i++) engine.tick(FIXED_DT_SEC);
    const after = engine.getSnapshot();
    const added = after.orderQueue.filter((c) => !idsBefore.has(c.orderId));
    expect(added.length, '[2] 새 주문 추가').toBeGreaterThanOrEqual(1);
    expect(expiredCards(after).length, '[2] 만료 티켓 수 유지(제거 안 됨)').toBeGreaterThanOrEqual(expiredBefore.length);
    for (const card of expiredBefore) {
      expect(after.orderQueue.some((c) => c.orderId === card.orderId), `[2] ${card.orderId} 보드에 남음`).toBe(true);
    }
    expect(after.orderQueue.length, '[2] 전체 큐는 최대 장수를 넘을 수 있음').toBeGreaterThan(MAX_QUEUE);
    const live = after.orderQueue.filter((c) => c.lifecycle !== 'expired');
    expect(live.length, '[2] 살아 있는 티켓은 최대 장수 이하').toBeLessThanOrEqual(MAX_QUEUE);

    // 3. The new cards are waiting and are not counted as expired.
    for (const card of added) {
      expect(card.lifecycle ?? 'waiting', `[3] ${card.orderId} 대기 상태`).toBe('waiting');
    }
    // Older cards may expire during that second too; every expiry is counted once and the new
    // cards are not among them.
    expect(after.expiredOrderCount, '[3] 만료 집계 = 보드의 만료 티켓 수').toBe(expiredCards(after).length);
    expect(added.some((c) => c.lifecycle === 'expired'), '[3] 새 카드는 만료 아님').toBe(false);

    // 4. Serve the expired lettuce + tomato salad (only opening card of that recipe; spawns are lettuce only).
    const expiredTarget = expiredCards(after).find((c) => c.recipeKind === 'salad_lettuce_tomato');
    expect(expiredTarget, '[4] 만료된 양상추+토마토 샐러드 티켓').toBeDefined();
    addChoppedToPlate(engine, 'balloon_crate_lettuce', '[4] 양상추');
    addChoppedToPlate(engine, 'balloon_crate_tomato', '[4] 토마토');
    const plate = stationXZ('balloon_plate_mid_left');
    expect(engine.interactAtPosition(plate[0], plate[1]).action, '[4] 접시 집기').toBe('pickup_plate');
    const scoreBefore = engine.getSnapshot().score;
    const pass = stationXZ('balloon_service_pass');
    const serve = engine.interactAtPosition(pass[0], pass[1]);
    expect(serve.action, `[4] 만료 티켓 배식 (${serve.message})`).toBe('served_order');
    expect(serve.servedReceipt?.orderId, '[4] 배식된 티켓').toBe(expiredTarget?.orderId);
    const served = engine.getSnapshot();
    expect(served.orderQueue.some((c) => c.orderId === expiredTarget?.orderId), '[4] 큐에서 빠짐').toBe(false);
    expect(served.score, '[4] 점수 증가(벌점 0 규칙)').toBeGreaterThan(scoreBefore);
    expect(served.expiredOrderCount, '[4] 만료 집계 그대로').toBe(after.expiredOrderCount);
  });
});
