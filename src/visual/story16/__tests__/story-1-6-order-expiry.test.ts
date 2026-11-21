// Story 1-6 order expiry regression:
// - a ticket expires (count + penalty + combo reset) exactly once, never again on later lifetimes;
// - a new ticket expiring afterwards is counted separately;
// - the app's DEV round fill supplies an order lifetime / tip / combo only when the rule module has
//   none, and never overwrites a rule module's own tipAndComboScoring.
// Engine public API only, fixed 0.25 s steps, no DOM / real time / randomness.
import { describe, expect, it } from 'vitest';
import { createDefaultStory16TestRuleModule } from '../story-1-6-config';
import { describeStory16PlaySchedule, withStory16DevPlaySchedule } from '../Story16PlayableApp';
import { Story16StateEngine } from '../Story16StateEngine';
import type { IStory16RuleModule, Story16TipAndComboScoringConfig } from '../story-1-6-types';

const FIXED_DT_SEC = 0.25;
const LIFETIME_SEC = 10;
const PENALTY = 15;
const START_SCORE = 100;

function tickSeconds(engine: Story16StateEngine, seconds: number): void {
  const steps = Math.round(seconds / FIXED_DT_SEC);
  for (let i = 0; i < steps; i++) engine.tick(FIXED_DT_SEC);
}

/** Default rules with a single opening ticket, a short lifetime and a fixed penalty (no spawns). */
function createSingleTicketExpiringModule(): IStory16RuleModule {
  const base = createDefaultStory16TestRuleModule();
  return {
    ...base,
    initialScore: START_SCORE,
    createInitialOrderQueue: (remainingSec) => base.createInitialOrderQueue(remainingSec).slice(0, 1),
    tipAndComboScoring: {
      tipPerOrderMax: 0,
      orderLifetimeSeconds: LIFETIME_SEC,
      maxComboMultiplier: 1,
      expiredPenaltyPoints: PENALTY
    }
  };
}

describe('Story 1-6 order expiry', () => {
  it('counts and penalises each ticket exactly once, and counts a new ticket separately', () => {
    const engine = new Story16StateEngine(createSingleTicketExpiringModule());
    expect(engine.startCountdown('order_expiry_test'), '시작').toBe(true);
    const start = engine.getSnapshot();
    expect(start.orderQueue.length, '시작 주문 1건').toBe(1);
    expect(start.score, '시작 점수').toBe(START_SCORE);
    const firstId = start.orderQueue[0]!.orderId;

    // 1. The ticket reaches its lifetime -> expired once, one penalty.
    tickSeconds(engine, LIFETIME_SEC);
    const afterFirst = engine.getSnapshot();
    expect(afterFirst.expiredOrderCount, '[1] 만료 1건').toBe(1);
    expect(afterFirst.score, '[1] 벌점 1회').toBe(START_SCORE - PENALTY);
    expect(afterFirst.comboStreak, '[1] 콤보 초기화').toBe(0);
    expect(afterFirst.orderQueue.find((c) => c.orderId === firstId)?.lifecycle, '[1] 만료 상태').toBe('expired');

    // 2. Another full lifetime (and more) on the same ticket -> nothing more.
    tickSeconds(engine, LIFETIME_SEC * 2);
    const afterSecond = engine.getSnapshot();
    expect(afterSecond.expiredOrderCount, '[2] 같은 티켓 재집계 없음').toBe(1);
    expect(afterSecond.score, '[2] 추가 벌점 없음').toBe(START_SCORE - PENALTY);
    expect(afterSecond.orderQueue.find((c) => c.orderId === firstId)?.lifecycle, '[2] 만료 상태 유지').toBe('expired');

    // 3. A new ticket (descent injects the cucumber sushi card now) expires -> counted separately.
    engine.transitionToStage('descent', { eventSource: 'order_expiry_test' });
    const withNew = engine.getSnapshot();
    const newCard = withNew.orderQueue.find((c) => c.orderId !== firstId);
    expect(newCard, '[3] 새 티켓 추가').toBeDefined();
    expect(newCard?.lifecycle ?? 'waiting', '[3] 새 티켓 대기').toBe('waiting');
    tickSeconds(engine, LIFETIME_SEC);
    const afterNew = engine.getSnapshot();
    expect(afterNew.expiredOrderCount, '[3] 만료 2건').toBe(2);
    expect(afterNew.score, '[3] 새 티켓 벌점 1회').toBe(START_SCORE - PENALTY * 2);
    expect(afterNew.orderQueue.find((c) => c.orderId === newCard?.orderId)?.lifecycle, '[3] 새 티켓 만료').toBe('expired');
    expect(afterNew.orderQueue.find((c) => c.orderId === firstId)?.lifecycle, '[3] 첫 티켓 만료 유지').toBe('expired');

    // And later lifetimes still add nothing for either ticket.
    tickSeconds(engine, LIFETIME_SEC * 2);
    expect(engine.getSnapshot().expiredOrderCount, '[3] 이후 재집계 없음').toBe(2);
    expect(engine.getSnapshot().score, '[3] 이후 추가 벌점 없음').toBe(START_SCORE - PENALTY * 2);
  });

  it('fills a DEV order lifetime / tip / combo only when the rule module has none', () => {
    // Default rules (no tipAndComboScoring) through the app's DEV round fill.
    const filled = withStory16DevPlaySchedule(createDefaultStory16TestRuleModule());
    expect(filled.tipAndComboScoring, '[4] DEV 값 채움').toBeDefined();
    expect(new Story16StateEngine(filled).getSnapshot().orderLifetimeSeconds, '[4] 기본 라운드 주문 수명').toBe(30);
    expect(describeStory16PlaySchedule(filled).tip, '[4] 출처 dev_fill').toBe('dev_fill');

    // A rule module's own scoring is kept as-is (same object, same lifetime).
    const own: Story16TipAndComboScoringConfig = {
      tipPerOrderMax: 4,
      orderLifetimeSeconds: 12,
      maxComboMultiplier: 2,
      expiredPenaltyPoints: 5
    };
    const kept = withStory16DevPlaySchedule({ ...createDefaultStory16TestRuleModule(), tipAndComboScoring: own });
    expect(kept.tipAndComboScoring, '[4] 규칙 모듈 값 유지').toBe(own);
    expect(new Story16StateEngine(kept).getSnapshot().orderLifetimeSeconds, '[4] 규칙 모듈 수명').toBe(12);
    expect(describeStory16PlaySchedule(kept).tip, '[4] 출처 rule_module').toBe('rule_module');
  });
});
