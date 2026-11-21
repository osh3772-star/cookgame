// Story 1-6: an order expiry plays the existing 'reject' sound cue once per tick (however many
// tickets expire together) and never again for already-expired tickets.
// Engine public API only (setCueListener), fixed 0.25 s steps, no DOM / real time / randomness.
import { describe, expect, it } from 'vitest';
import type { KitchenAudioCue } from '../../audio/KitchenAudioBus';
import { createDefaultStory16TestRuleModule } from '../story-1-6-config';
import { Story16StateEngine } from '../Story16StateEngine';
import type { IStory16RuleModule } from '../story-1-6-types';

const FIXED_DT_SEC = 0.25;
const LIFETIME_SEC = 10;

/** Two opening tickets created together; lifetime 10 s, no penalty, no tip, no spawns. */
function createModule(): IStory16RuleModule {
  const base = createDefaultStory16TestRuleModule();
  return {
    ...base,
    createInitialOrderQueue: (remainingSec) => base.createInitialOrderQueue(remainingSec).slice(0, 2),
    tipAndComboScoring: {
      tipPerOrderMax: 0,
      orderLifetimeSeconds: LIFETIME_SEC,
      maxComboMultiplier: 1,
      expiredPenaltyPoints: 0
    }
  };
}

function tickSeconds(engine: Story16StateEngine, seconds: number): void {
  const steps = Math.round(seconds / FIXED_DT_SEC);
  for (let i = 0; i < steps; i++) engine.tick(FIXED_DT_SEC);
}

const rejects = (cues: readonly KitchenAudioCue[]): number => cues.filter((c) => c === 'reject').length;

describe('Story 1-6 order expiry sound cue', () => {
  it('plays reject once when two tickets expire together, never before, and never again after', () => {
    const engine = new Story16StateEngine(createModule());
    const cues: KitchenAudioCue[] = [];
    engine.setCueListener((cue) => cues.push(cue));
    expect(engine.startCountdown('expiry_cue_test'), '시작').toBe(true);
    expect(engine.getSnapshot().orderQueue.length, '티켓 2장').toBe(2);

    // 2. Half the lifetime: nothing expired, no reject.
    tickSeconds(engine, LIFETIME_SEC / 2);
    expect(engine.getSnapshot().expiredOrderCount, '[2] 아직 만료 없음').toBe(0);
    expect(rejects(cues), '[2] 만료 전 reject 0').toBe(0);

    // 1. The rest of the lifetime: both tickets expire in the same tick -> exactly one reject.
    tickSeconds(engine, LIFETIME_SEC / 2);
    const expired = engine.getSnapshot();
    expect(expired.expiredOrderCount, '[1] 두 장 동시 만료').toBe(2);
    expect(expired.orderQueue.every((c) => c.lifecycle === 'expired'), '[1] 모두 만료 상태').toBe(true);
    expect(rejects(cues), '[1] reject 정확히 1회').toBe(1);

    // 3. More lifetimes on the already-expired tickets: no further reject.
    tickSeconds(engine, LIFETIME_SEC * 2);
    expect(engine.getSnapshot().expiredOrderCount, '[3] 만료 재집계 없음').toBe(2);
    expect(rejects(cues), '[3] 추가 reject 없음').toBe(1);
  });
});
