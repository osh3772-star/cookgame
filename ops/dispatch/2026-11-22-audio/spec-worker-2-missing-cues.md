# Task: Wire Missing Story16 P0 Audio Cues

## Context
Continuing the Overcooked2 Audio Production Design work from tab `5220f6cc`.
38 of 55 P0 cues are already wired (`ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md`).
Your job is to wire the remaining Story16-applicable MISSING cues cleanly without breaking any existing behavior or tests.

## What You Own (Allowed Edits ONLY)
- `src/visual/story16/Story16PlayableApp.ts`
- `src/visual/story16/Story16StateEngine.ts`
- `src/visual/story16/Story16PauseOverlay.ts`
- `src/visual/story16/Story16RoundEndOverlay.ts`
- `ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md`

## Do NOT Edit
- Do NOT edit `src/visual/audio/**`
- Do NOT edit `src/visual/story16/__tests__/**`
- Do NOT edit `tools/**` or `public/assets/audio/**`
- Do NOT run git commit or git push

## Requirements
1. Read `ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md` (especially Table B) and inspect the target hooks in the 4 Story16 files.
2. Wire all Story16 MISSING cues that have an existing gameplay/UI trigger in Story16:
   - `ui.confirm` — pause overlay / round-end overlay / menu confirm actions
   - `container.pickup` & `container.place` — pot/cooking container pickup & placement (distinct from raw ingredient pickup/place)
   - `plate.stack` — clean plate stacking / drying rack placement (if Story16 has a clean plate stack branch)
   - `ingredient.insert_wet` — wet ingredient insertion into cooking container (if Story16 has wet ingredients inserted into pot/pan)
   - `ingredient.catch` — thrown ingredient caught by another chef (if Story16 supports catching thrown items)
   - Do NOT invent large new gameplay mechanics (e.g., do not rewrite round start flow to add a 3-second blocking countdown unless a countdown state already exists; if it doesn't, keep `round.countdown` documented as needing a countdown state).
   - Kitchen34 `N/A-ENGINE` cues are out of scope for this task.
3. Update `ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md` with the exact new `file:line` references and updated summary counts for every cue you wired.

## Evidence Required
Run and report exact output & exit codes for:
1. `npx tsc --noEmit` (must exit 0)
2. `npx vitest run src/visual/audio src/visual/story16/__tests__/story-1-6-stars.test.ts` (must exit 0)
3. Exact list of newly wired cues with `file:line` and any cues left unwired with reason.
