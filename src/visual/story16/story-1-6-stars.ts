/**
 * Story 1-6 result-screen stars — DEVELOPMENT RULE (UNMEASURED · 개발용).
 *
 * The original star score bands are not measured yet, so the result screen uses this placeholder
 * rule based on delivered / failed order counts instead of always showing empty stars. It is
 * display-only: saved campaign progress keeps `stars: null` / `completed: false` until real rules
 * are measured. Pure functions only (no DOM / THREE).
 */

/** True while the star rule is a development placeholder (not the original's measured bands). */
export const STORY16_STAR_RULE_IS_DEV = true;

/**
 * UNMEASURED · 개발용 star rule:
 * - 0 failed and >= 6 delivered → 3
 * - <= 1 failed and >= 4 delivered → 2
 * - >= 2 delivered → 1
 * - otherwise → 0
 * Non-finite or negative inputs give 0. Always returns an integer 0..3.
 */
export function computeStory16DevStars(deliveredCount: number, expiredOrderCount: number): number {
  if (
    !Number.isFinite(deliveredCount) ||
    !Number.isFinite(expiredOrderCount) ||
    deliveredCount < 0 ||
    expiredOrderCount < 0
  ) {
    return 0;
  }
  const delivered = Math.floor(deliveredCount);
  const failed = Math.floor(expiredOrderCount);
  if (failed === 0 && delivered >= 6) return 3;
  if (failed <= 1 && delivered >= 4) return 2;
  if (delivered >= 2) return 1;
  return 0;
}
