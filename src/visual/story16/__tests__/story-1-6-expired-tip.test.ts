// Story 1-6: serving an expired ticket pays the base score only (no tip), while a live ticket still
// earns its tip. Engine public API only (station positions from the read-only stage layout), fixed
// 0.25 s steps, no DOM / real time / randomness.
import { describe, expect, it } from 'vitest';
import { createDefaultStory16TestRuleModule, getStageLayout } from '../story-1-6-config';
import { Story16StateEngine } from '../Story16StateEngine';
import type { IStory16RuleModule } from '../story-1-6-types';

const FIXED_DT_SEC = 0.25;
const LIFETIME_SEC = 10;

/** One plain lettuce salad ticket; lifetime 10 s, tip up to 20, no penalty, no combo multiplier. */
function createModule(): IStory16RuleModule {
  const base = createDefaultStory16TestRuleModule();
  return {
    ...base,
    createInitialOrderQueue: (remainingSec) =>
      base.createInitialOrderQueue(remainingSec).filter((c) => c.recipeKind === 'salad_lettuce'),
    tipAndComboScoring: {
      tipPerOrderMax: 20,
      orderLifetimeSeconds: LIFETIME_SEC,
      maxComboMultiplier: 1,
      expiredPenaltyPoints: 0
    }
  };
}

function stationXZ(stationId: string): readonly [number, number] {
  const spec = getStageLayout('balloon').stations.find((s) => s.stationId === stationId);
  expect(spec, `balloon 레이아웃에 ${stationId}`).toBeDefined();
  return [spec!.position[0], spec!.position[2]];
}

/** Crate → board → 3 chops → plate on the plate station → pick plate → serve; returns the score gain. */
function serveLettuceSalad(engine: Story16StateEngine, label: string): number {
  const crate = stationXZ('balloon_crate_lettuce');
  const board = stationXZ('balloon_chop_top');
  const plate = stationXZ('balloon_plate_mid_left');
  const pass = stationXZ('balloon_service_pass');
  expect(engine.interactAtPosition(crate[0], crate[1]).action, `${label} 양상추 집기`).toBe('pickup_ingredient');
  expect(engine.interactAtPosition(board[0], board[1]).action, `${label} 도마에 올리기`).toBe('place_on_board');
  for (let i = 0; i < 3; i++) {
    expect(engine.chopAtPosition(board[0], board[1]).chopped, `${label} 썰기 ${i + 1}`).toBe(true);
  }
  expect(engine.interactAtPosition(board[0], board[1]).action, `${label} 손질 양상추 집기`).toBe('pickup_ingredient');
  expect(engine.interactAtPosition(plate[0], plate[1]).action, `${label} 접시에 담기`).toBe('add_to_plate');
  expect(engine.interactAtPosition(plate[0], plate[1]).action, `${label} 접시 집기`).toBe('pickup_plate');
  const before = engine.getSnapshot().score;
  const serve = engine.interactAtPosition(pass[0], pass[1]);
  expect(serve.action, `${label} 배식 (${serve.message})`).toBe('served_order');
  const gain = engine.getSnapshot().score - before;
  expect(serve.servedReceipt?.scoreDelta, `${label} 영수증 증가분 = 실제 증가분`).toBe(gain);
  return gain;
}

describe('Story 1-6 expired ticket tip', () => {
  it('pays only the base score for an expired ticket, and a tip for a live one', () => {
    const module = createModule();
    const baseScore = module.getDeliveryScore('salad_lettuce').delta;

    // 1-3. Expire the only ticket, then serve it: gain is exactly the base score (tip 0).
    const expiredEngine = new Story16StateEngine(module);
    expect(expiredEngine.startCountdown('expired_tip_test'), '시작').toBe(true);
    for (let i = 0; i < LIFETIME_SEC / FIXED_DT_SEC; i++) expiredEngine.tick(FIXED_DT_SEC);
    const expired = expiredEngine.getSnapshot();
    expect(expired.orderQueue.length, '[1] 티켓 1장').toBe(1);
    expect(expired.orderQueue[0]?.lifecycle, '[1] 만료').toBe('expired');
    expect(expired.expiredOrderCount, '[1] 만료 1건').toBe(1);
    const expiredGain = serveLettuceSalad(expiredEngine, '[2]');
    expect(expiredGain, '[3] 만료 티켓은 기본 점수만(팁 0)').toBe(baseScore);
    const afterServe = expiredEngine.getSnapshot();
    expect(afterServe.orderQueue.length, '[3] 배식으로 큐에서 빠짐').toBe(0);
    expect(afterServe.deliveredHistory.length, '[3] 배식 기록 1건').toBe(1);
    expect(afterServe.expiredOrderCount, '[3] 만료 집계 그대로').toBe(1);

    // 4. Control: same rules, live ticket served at once -> base score + tip.
    const liveEngine = new Story16StateEngine(createModule());
    expect(liveEngine.startCountdown('expired_tip_control'), '대조군 시작').toBe(true);
    const liveGain = serveLettuceSalad(liveEngine, '[4]');
    expect(liveGain, '[4] 만료 전 티켓은 팁이 붙어 기본 점수보다 큼').toBeGreaterThan(baseScore);
  });
});
