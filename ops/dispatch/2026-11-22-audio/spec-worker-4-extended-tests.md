# Task: Write Extended 144-Cue / 11-BGM Integrity & Multiplayer/Theme Audio Tests

## Context
All 144 SFX cues (55 P0 in `audio_manifest.json` + 89 P1/P2/DLC in `extended_audio_manifest.json`) and 11 BGM tracks (4 P0 in `bgm_manifest.json` + 7 themes in `bgm_themes_manifest.json`) are now imported from Freesound CC0 recordings, and `audio-logic.ts` / `KitchenAudioBus.ts` now expose `resolveThemeBgmForCourse`, `multiplayerEventId`, and `reconcileLoops`.

## What You Own (Allowed Edits ONLY)
- Create `src/visual/audio/__tests__/audio-extended-integrity.test.ts`
- Create `src/visual/audio/__tests__/audio-multiplayer-theme.test.ts`

## Do NOT Edit
- Do NOT edit any source files in `src/**`
- Do NOT edit existing test files (`audio-logic.test.ts`, `manifest-coverage.test.ts`, `kitchen-audio-bus.test.ts`, `audio-assets-integrity.test.ts`)
- Do NOT edit `tools/**`, `public/assets/audio/**`, or `handoff/**`
- Do NOT run git commit or git push

## Requirements
1. In `src/visual/audio/__tests__/audio-extended-integrity.test.ts`:
   - Verify `audio_manifest.json` (55 cues) + `extended_audio_manifest.json` (89 cues) yield exactly 144 unique SFX cues matching `Overcooked2_Audio_Production_Design_KO.md` Ch. 6.
   - Verify `bgm_manifest.json` (4 tracks) + `bgm_themes_manifest.json` (7 tracks) yield 11 BGM tracks (`bgm.menu`, `bgm.worldmap`, `bgm.kitchen_base`, `bgm.kitchen_hurry`, `bgm.magic`, `bgm.water`, `bgm.beach`, `bgm.camp`, `bgm.horde`, `bgm.carnival`, `bgm.winter`).
   - Verify every variant URI in `extended_audio_manifest.json` and `bgm_themes_manifest.json` exists on disk under `public/` with valid RIFF/WAVE 48kHz 16-bit mono header and matching sha256.
   - Verify `extended_source_ledger.csv` has header + 89 rows all marked `freesound_cc0` and `CC0 1.0`.
2. In `src/visual/audio/__tests__/audio-multiplayer-theme.test.ts`:
   - Test `resolveThemeBgmForCourse` across all 8 theme buckets (`bgm.beach`, `bgm.camp`, `bgm.horde`, `bgm.carnival`, `bgm.winter`, `bgm.magic`, `bgm.water`, `bgm.kitchen_base` default).
   - Test `multiplayerEventId(matchEpoch, eventSeq, cueId)` determinism and distinctness across epochs/seqs/cues.
   - Test `KitchenAudioBus.reconcileLoops` with a lightweight Web Audio mock (starts missing loops, stops removed loops, does not duplicate already-active loops, no-throw after `dispose()`).

## Evidence Required
Run and report exact output & exit codes for:
1. `npx vitest run src/visual/audio` (must exit 0)
2. `npx tsc --noEmit` (must exit 0)
