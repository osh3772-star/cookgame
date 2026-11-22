# Task: Implement KitchenAudioBus & Story16StateEngine Audio Tests

## Context
Continuing the Overcooked2 Audio Production Design work from tab `5220f6cc`.
`src/visual/audio/__tests__/audio-logic.test.ts` (42 tests) and `manifest-coverage.test.ts` (7 tests) already exist and pass.
The remaining test suites defined in `ops/dispatch/2026-11-22-audio/audio-test-plan.md` need to be implemented and verified.

## What You Own (Allowed Edits ONLY)
- Create `src/visual/audio/__tests__/kitchen-audio-bus.test.ts`
- Create `src/visual/story16/__tests__/story-1-6-audio-events.test.ts`

## Do NOT Edit
- Do NOT edit any source files in `src/visual/audio/*.ts` or `src/visual/story16/*.ts`
- Do NOT edit `tools/audio/**` or `public/assets/audio/**`
- Do NOT edit `audio-logic.test.ts` or `manifest-coverage.test.ts`
- Do NOT run git commit or git push

## Requirements
1. Read `ops/dispatch/2026-11-22-audio/audio-test-plan.md` (Sections 1, 3, 4), `src/visual/audio/KitchenAudioBus.ts`, `src/visual/story16/story16-audio-events.ts`, and `src/visual/story16/Story16StateEngine.ts`.
2. Implement `src/visual/audio/__tests__/kitchen-audio-bus.test.ts` covering the 8 integration scenarios from Section 3 of `audio-test-plan.md` using a clean lightweight Web Audio mock (compatible with Node Vitest without needing a real browser):
   - Manifest fetch failure -> oscillator fallback works without throwing
   - Duplicate `playEvent` within dedup window plays only once
   - Cooldown window ignores rapid repeated triggers
   - `startLoop` duplicate ignored; `stopLoop` allows restart
   - Voice stealing at 32-voice limit based on priority
   - `setMusic(null)` fades out and cleans up
   - `setMuted(true)` blocks playback and preserves muted state
   - `dispose()` makes all public methods no-throw
3. Implement `src/visual/story16/__tests__/story-1-6-audio-events.test.ts` covering the 10 engine audio event scenarios from Section 4 of `audio-test-plan.md`:
   - Active chef switch (`player.switch`)
   - Ingredient placement on station (`ingredient.place`)
   - Chopping progress & completion (`station.chop_*` -> `station.chop_complete`)
   - Rice insertion & boil loop start (`ingredient.insert_dry`, `cook.boil`)
   - Rice cooking complete (`cook.ready`, `loop_stop`)
   - Sink washing progress & completion (`wash.start`, `wash.water`, `wash.scrub`, `wash.complete`, `loop_stop`, `wash.stop`)
   - Round time up (`round.time_up` + all active loops stopped)
   - 30s time warning emitted once (`round.time_warning`)
   - Round restart resets time warning flag
   - `setAudioEventListener(null)` safety
   Note: Match the actual method signatures and behavior in `Story16StateEngine.ts`. If a real bug is found in the engine, do NOT edit the engine—report it clearly.

## Evidence Required
Run and report exact output & exit codes for:
1. `npx vitest run src/visual/audio src/visual/story16/__tests__/story-1-6-audio-events.test.ts` (must exit 0)
2. `npx tsc --noEmit` (must exit 0)
Non-zero exit means Task failed unless documenting an engine bug you cannot edit.
