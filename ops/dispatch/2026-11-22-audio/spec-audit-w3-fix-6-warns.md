# Task: Upgrade Remaining 6 Listening-QA WARN Audio Cues and Re-Validate All 174 WAVs

## Context
During full 174-file listening QA, all 9 REPLACE cues were fixed, leaving 6 minor WARN cues in Reels 2 and 4:
1. `station.chop_complete` (`chop_complete_01.wav`) — sounded too similar to a plain wood knock; needs a crisp chop + bright bell/chime completion accent (per design doc R22).
2. `wash.scrub` (`wash_scrub_01.wav`, `wash_scrub_02.wav`) — sounded like dry wood taps instead of wet sponge scrubbing; should use `scrub` candidate index 2 (`Intense Scrubbing`) or a wet scrub slice.
3. `wash.complete` (`wash_complete_01.wav`) — sounded like an 8-bit blip that clashed with realistic water; should use a clean bell/chime sparkle accent (per design doc R22).
4. `ambient.traffic` (`ambient_traffic_01.wav`) — had a faint door-close tick near the start; start extraction deeper into the loop (e.g. offset 30%+) or use a smoother candidate.
5. `cannon.fire` (`cannon_fire_01.wav`) — sounded like a sci-fi laser blast instead of a classic cannon boom; switch to another `cannon_fire` CC0 candidate (pick 1, 2, or 3 in `freesound_extended_catalog.json`).

## What You Own (Allowed Edits ONLY)
- `tools/audio/import-freesound-cc0.mjs`
- `tools/audio/import-extended-cc0.mjs`
- Regenerated outputs under `public/assets/audio/{masters,runtime,metadata,reports}/**`

## Do NOT Edit
- Do NOT edit `src/**`, `tools/audio/validate-*.mjs`, `tools/audio/audit-audio-quality.mjs`, or `handoff/**`
- Do NOT run git commit or git push

## Requirements
1. Read `public/assets/audio/external_raw/freesound_catalog.json` (`scrub`, `bell_ding`) and `freesound_extended_catalog.json` (`cannon_fire`, `engine_car`, `ambient_traffic`).
2. Update `tools/audio/import-freesound-cc0.mjs`:
   - `station.chop_complete`: layer/blend a crisp bright completion chime (or `bell_ding` onset + clean harmonic ping) so it clearly distinguishes completion from a normal chop hit.
   - `wash.scrub`: pick `scrub` index `2` (`Intense Scrubbing`) for variants 0 and 1 (different clean slices) so it sounds genuinely wet/scrubby.
   - `wash.complete`: use a clean soft acoustic bell/sparkle chime (not 8-bit blip).
3. Update `tools/audio/import-extended-cc0.mjs`:
   - `cannon.fire`: pick a realistic cannon boom candidate from `cannon_fire` (inspect titles in `freesound_extended_catalog.json` and pick non-laser/classic boom).
   - `ambient.traffic`: ensure smooth steady road/engine hum with no start-of-loop door-close tick.
4. Run all importers and ALL 4 validators + audio vitest:
   - `node tools/audio/import-freesound-cc0.mjs` (exit 0)
   - `node tools/audio/import-extended-cc0.mjs` (exit 0)
   - `node tools/audio/validate-audio.mjs` (exit 0, failures 0)
   - `node tools/audio/validate-bgm.mjs` (exit 0)
   - `node tools/audio/validate-extended-audio.mjs` (exit 0, 144/144 + 7/7)
   - `node tools/audio/audit-audio-quality.mjs` (exit 0, 174 files, 0 anomalies, 0 errors)
   - `npx vitest run src/visual/audio/` (exit 0)

## Evidence Required
Report exact command exit codes and which candidates/changes were applied for all 6 WARN cues.
