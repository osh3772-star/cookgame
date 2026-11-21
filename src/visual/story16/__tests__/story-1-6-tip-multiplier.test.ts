// Story 1-6 tip multiplier in the snapshot: min(maxComboMultiplier, max(1, comboStreak)), 1 without
// tip/combo scoring, back to 1 when a mismatched serve resets the combo.
// Engine public API only (station positions from the read-only stage layout), no DOM / real time /
// randomness.
import { describe, expect, it } from 'vitest';
import { createDefaultStory16TestRuleModule, getStageLayout } from '../story-1-6-config';
import { Story16StateEngine } from '../Story16StateEngine';
import type { IStory16RuleModule } from '../story-1-6-types';

const ORDER_COUNT = 6;

/** Default rules with six plain lettuce salad orders (+ tip/combo scoring when `withTip`). */
function createModule(withTip: boolean): IStory16RuleModule {
  const base = createDefaultStory16TestRuleModule();
  return {
    ...base,
    createInitialOrderQueue: (remainingSec) => {
      const lettuce = base.createInitialOrderQueue(remainingSec).find((c) => c.recipeKind === 'salad_lettuce');
      if (!lettuce) throw new Error('default rules have no salad_lettuce order');
      return Array.from({ length: ORDER_COUNT }, (_, i) => ({ ...lettuce, orderId: `ord_tip_${i + 1}` }));
    },
    ...(withTip
      ? {
          tipAndComboScoring: {
            tipPerOrderMax: 8,
            orderLifetimeSeconds: 0, // no expiry in this test
            maxComboMultiplier: 3,
            expiredPenaltyPoints: 0
          }
        }
      : {}) // the default rules define no tipAndComboScoring
  };
}

function stationXZ(stationId: string): readonly [number, number] {
  const spec = getStageLayout('balloon').stations.find((s) => s.stationId === stationId);
  expect(spec, `balloon 레이아웃에 ${stationId}`).toBeDefined();
  return [spec!.position[0], spec!.position[2]];
}

/** Picks up an empty clean plate from whichever plate spawn / return spot currently has one. */
function pickEmptyPlate(engine: Story16StateEngine, label: string): void {
  const snap = engine.getSnapshot();
  const spot = getStageLayout('balloon').stations.find((spec) => {
    if (spec.kind !== 'plate_spawn' && spec.kind !== 'plate_return') return false;
    const item = snap.stations.find((s) => s.stationId === spec.stationId)?.itemOnSurface;
    return item?.kind === 'plate' && item.ingredients.length === 0;
  });
  expect(spot, `${label} 빈 접시 위치`).toBeDefined();
  const pick = engine.interactAtPosition(spot!.position[0], spot!.position[2]);
  expect(pick.action, `${label} 접시 집기`).toBe('pickup_plate');
}

/** Crate → board → 3 chops → plate picked up → board adds lettuce to the held plate → serve. */
function serveLettuce(engine: Story16StateEngine, label: string): void {
  const crate = stationXZ('balloon_crate_lettuce');
  const board = stationXZ('balloon_chop_top');
  const pass = stationXZ('balloon_service_pass');
  expect(engine.interactAtPosition(crate[0], crate[1]).action, `${label} 양상추 집기`).toBe('pickup_ingredient');
  expect(engine.interactAtPosition(board[0], board[1]).action, `${label} 도마에 올리기`).toBe('place_on_board');
  for (let i = 0; i < 3; i++) {
    expect(engine.chopAtPosition(board[0], board[1]).chopped, `${label} 썰기 ${i + 1}`).toBe(true);
  }
  pickEmptyPlate(engine, label);
  expect(engine.interactAtPosition(board[0], board[1]).action, `${label} 들고 있는 접시에 담기`).toBe('add_to_plate');
  expect(engine.interactAtPosition(pass[0], pass[1]).action, `${label} 배식`).toBe('served_order');
}

describe('Story 1-6 tip multiplier', () => {
  it('follows min(maxComboMultiplier, max(1, comboStreak)) and drops back to 1 on a mismatched serve', () => {
    const engine = new Story16StateEngine(createModule(true));
    expect(engine.startCountdown('tip_multiplier_test'), '시작').toBe(true);

    // 1. Start: no combo yet.
    expect(engine.getSnapshot().tipMultiplier, '[1] 시작 배수').toBe(1);

    // 2. One serve: combo 1, no multiplier yet.
    serveLettuce(engine, '[2]');
    expect(engine.getSnapshot().comboStreak, '[2] 콤보 1').toBe(1);
    expect(engine.getSnapshot().tipMultiplier, '[2] 1콤보 배수 1').toBe(1);

    // 3. Two serves: x2.
    serveLettuce(engine, '[3]');
    expect(engine.getSnapshot().comboStreak, '[3] 콤보 2').toBe(2);
    expect(engine.getSnapshot().tipMultiplier, '[3] 배수 2').toBe(2);

    // 4. Four serves with maxComboMultiplier 3: capped at 3.
    serveLettuce(engine, '[4a]');
    serveLettuce(engine, '[4b]');
    const capped = engine.getSnapshot();
    expect(capped.comboStreak, '[4] 콤보 4').toBe(4);
    expect(capped.tipMultiplier, '[4] 최대 배수 3에서 멈춤').toBe(3);

    // 5. A mismatched serve (empty plate) resets the combo -> x1.
    pickEmptyPlate(engine, '[5]');
    const pass = stationXZ('balloon_service_pass');
    const reject = engine.interactAtPosition(pass[0], pass[1]);
    expect(reject.ok, '[5] 불일치 배식 거부').toBe(false);
    const afterReject = engine.getSnapshot();
    expect(afterReject.comboStreak, '[5] 콤보 초기화').toBe(0);
    expect(afterReject.tipMultiplier, '[5] 배수 1 복귀').toBe(1);
  });

  it('stays at 1 when the rule module has no tip/combo scoring', () => {
    const engine = new Story16StateEngine(createModule(false));
    expect(engine.startCountdown('tip_multiplier_no_tip_test'), '시작').toBe(true);
    expect(engine.getSnapshot().tipMultiplier, '[6] 시작 배수').toBe(1);
    serveLettuce(engine, '[6a]');
    serveLettuce(engine, '[6b]');
    const snap = engine.getSnapshot();
    expect(snap.comboStreak, '[6] 콤보는 계속 셈').toBe(2);
    expect(snap.tipMultiplier, '[6] 팁 규칙 없음 → 배수 1').toBe(1);
  });
});
