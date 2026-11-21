// Story 1-6 result-screen stars: DEV rule (UNMEASURED) from delivered / failed order counts.
import { describe, expect, it } from 'vitest';
import { STORY16_STAR_RULE_IS_DEV, computeStory16DevStars } from '../story-1-6-stars';

describe('Story 1-6 dev star rule', () => {
  it('is flagged as a development rule', () => {
    expect(STORY16_STAR_RULE_IS_DEV).toBe(true);
  });

  it('maps delivered / failed counts to 0-3 stars', () => {
    expect(computeStory16DevStars(0, 0), '(0,0) 별 0').toBe(0);
    expect(computeStory16DevStars(2, 0), '(2,0) 별 1').toBe(1);
    expect(computeStory16DevStars(4, 1), '(4,1) 별 2').toBe(2);
    expect(computeStory16DevStars(6, 0), '(6,0) 별 3').toBe(3);
    expect(computeStory16DevStars(5, 2), '(5,2) 실패 2건 → 2성 미달 → 별 1').toBe(1);
    expect(computeStory16DevStars(100, 1), '(100,1) 실패 1건 → 3성 아님 → 별 2').toBe(2);
  });

  it('returns 0 for non-finite or negative input', () => {
    expect(computeStory16DevStars(Number.NaN, 3), '(NaN,3) 별 0').toBe(0);
    expect(computeStory16DevStars(-1, -1), '(-1,-1) 별 0').toBe(0);
    expect(computeStory16DevStars(Number.POSITIVE_INFINITY, 0), '(Infinity,0) 별 0').toBe(0);
  });

  it('always returns an integer between 0 and 3', () => {
    const samples = [-5, -1, 0, 0.5, 1, 1.9, 2, 3, 4, 5, 6, 7.5, 50, Number.NaN, Number.POSITIVE_INFINITY];
    for (const delivered of samples) {
      for (const failed of samples) {
        const stars = computeStory16DevStars(delivered, failed);
        expect(Number.isInteger(stars), `(${delivered},${failed}) 정수`).toBe(true);
        expect(stars, `(${delivered},${failed}) 0 이상`).toBeGreaterThanOrEqual(0);
        expect(stars, `(${delivered},${failed}) 3 이하`).toBeLessThanOrEqual(3);
      }
    }
  });
});
