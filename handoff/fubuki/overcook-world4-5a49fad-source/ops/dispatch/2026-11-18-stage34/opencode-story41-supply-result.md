# Story 4-1 ingredient supply result

- Status: implementation complete / verification pending; no test/typecheck/lint/build/browser QA or commit run.
- New file: `src/visual/levels/Story41IngredientSupply.ts` only.
- API: `new Story41IngredientSupply()`, `update(dt)`, `reset()`, `getSnapshot()`, and `tryPickup(id, accept)`.
- Belts derive start/end and height from `STORY41_BELT_REGIONS_DEV` world values: left rice/nori, right fish/shrimp, moving north (`z` decreasing).
- Both belts share one deterministic cycle clock; each cycle alternates its own ingredient list; 3.6 s spawn, 6.8 s travel, max 2 visible per belt. Reset starts cycle 0 on both belts.
- Tokens use stable `beltId:cycle` IDs; consumed or expired tokens leave the active map, so retained state stays bounded.
- `tryPickup` calls `accept(token)` once; rejection leaves the token available, acceptance removes it and returns true only once.
- Limits: cadence/geometry remain DEV course policy, belt spawn order and end behavior are unmeasured; central integration is not done.
- Report path: `ops/dispatch/2026-11-18-stage34/opencode-story41-supply-result.md`.
