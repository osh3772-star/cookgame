# Task: Wire Kitchen34 Structured Audio Event Listener (Cooking, Warning, Fire, Extinguisher)

## Context
In `ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md`, 10 P0 audio cues are marked `N/A-ENGINE` because `src/visual/kitchen/Kitchen34PlayController.ts` currently only exposes a legacy 5-cue `setCueListener` without structured audio/loop events for frying, overheating warnings, ruined food, fire, and extinguisher.

## What You Own (Allowed Edits ONLY)
- `src/visual/kitchen/Kitchen34PlayController.ts`
- `src/visual/kitchen/kitchen34-audio-events.ts` (new, optional helper type module modeled after `src/visual/story16/story16-audio-events.ts`)

## Do NOT Edit
- Do NOT edit `src/visual/story16/**`
- Do NOT edit `src/visual/audio/**`
- Do NOT edit `tools/**` or `public/assets/audio/**`
- Do NOT edit `ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md` (another worker owns it right now)
- Do NOT run git commit or git push

## Requirements
1. Read `src/visual/story16/story16-audio-events.ts` (to match the structured event shape: `cue`, `loop_start`, `loop_stop`) and inspect `src/visual/kitchen/Kitchen34PlayController.ts` (and any imported simulation state types read-only).
2. Add a structured audio event listener API (`setAudioEventListener`) to `Kitchen34PlayController` while keeping full backward compatibility with existing `setCueListener`.
3. Wire every one of the 10 Kitchen34 P0 cues that corresponds to an actual state/action in `Kitchen34PlayController`:
   - `cook.sizzle_contact` (one-shot when fry ingredient enters pan)
   - `cook.fry` (loop start/stop for active frying pans)
   - `cook.warning` (one-shot on overheat warning transition)
   - `cook.ruined` (one-shot on burnt/ruined transition)
   - `fire.ignite` (one-shot on fire start)
   - `fire.loop` (loop start/stop while fire hazard is active)
   - `fire.extinguished` (one-shot when fire is put out)
   - `tool.extinguisher_start`, `tool.extinguisher_loop`, `tool.extinguisher_stop` (extinguisher spray start/loop/stop)
   - Ensure all active loops are cleanly stopped on round end, reset, and `dispose()` to prevent loop leaks.
   - If any of the 10 cues truly has no corresponding mechanic in `Kitchen34PlayController`, do not fabricate fake mechanics—document clearly which cues were wired (`file:line`) and which remain unimplemented in the engine.

## Evidence Required
Run and report exact output & exit codes for:
1. `npx tsc --noEmit` (exit 0)
2. `npx vitest run src/visual/kitchen` (exit 0)
3. Exact list of wired cues with `file:line` and any unwired cues with reason.
