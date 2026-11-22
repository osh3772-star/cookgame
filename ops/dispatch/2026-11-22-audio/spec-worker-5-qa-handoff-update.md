# Task: Update Fubuki Audio QA Handoff & Cue Integration Matrix for Full 144-Cue / 11-BGM CC0 Delivery

## Context
We have completed full 144/144 SFX cues (55 P0 + 89 P1/P2/OPT/DLC) and 11/11 BGM tracks (4 P0 + 7 theme BGMs MUS04-MUS10) using real Freesound CC0 1.0 recordings collected via `ego-browser`, plus full runtime wiring in `KitchenAudioBus.ts`, `Story16PlayableApp.ts`, `Kitchen34PlayController.ts`, and `Story16OnlineClientApp.ts`.

## What You Own (Allowed Edits ONLY)
- `handoff/FUBUKI_AUDIO_QA_HANDOFF_2026-11-22.md`
- `ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md`

## Do NOT Edit
- Do NOT edit `src/**`, `tools/**`, or `public/assets/audio/**`
- Do NOT run git commit or git push

## Requirements
1. Read `public/assets/audio/reports/asset_validation.json`, `public/assets/audio/reports/bgm_validation.json`, `public/assets/audio/reports/extended_validation.json`, and `public/assets/audio/metadata/source_ledger.csv` (head) + `extended_source_ledger.csv` (head).
2. Update `handoff/FUBUKI_AUDIO_QA_HANDOFF_2026-11-22.md`:
   - State clearly: `구현·외부 CC0 음원 교체·자동 검증 완료 / 후부키 실청취 QA 대기` (never claim human listening QA PASS).
   - Document the complete Freesound CC0 1.0 inventory: 55 P0 cues (74 WAV) + 89 Extended P1/P2/DLC cues (89 WAV) = **144/144 SFX cues** + **11/11 BGM tracks** (4 P0 + 7 themes).
   - Document all automated verification commands (`validate-audio.mjs`, `validate-bgm.mjs`, `validate-extended-audio.mjs`, `npx vitest run src/visual/audio`, `node tools/verify-audio-runtime.mjs`).
   - Keep the structured human listening QA checklist (Ch. 22 & 23) for Fubuki/Pickle/Muse, noting which cues may benefit from individual sample swaps after human listening review.
3. Update `ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md`:
   - Update the 10 Kitchen34 rows (`cook.sizzle_contact`, `cook.fry`, `cook.warning`, `cook.ruined`, `fire.ignite`, `fire.loop`, `fire.extinguished`, `tool.extinguisher_start/loop/stop`) from `N/A-ENGINE` to `WIRED` referencing `Kitchen34PlayController.ts` (`syncAudioEventsNow`) + `Story16PlayableApp.ts` (`kitchen34Controller.setAudioEventListener`), updating the summary counts to **50/55 P0 WIRED (90.9%)** plus note the 89 extended cues and 11 BGM tracks now loaded by `KitchenAudioBus`.

## Evidence Required
Report exact updated file paths and summary counts verified against the JSON reports on disk.
