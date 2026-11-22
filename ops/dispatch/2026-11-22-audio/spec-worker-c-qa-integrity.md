# Task: Audio Asset Integrity Vitest Suite + Fubuki Audio QA Handoff Report

## Context
The P0 74-file SFX synthesis pipeline (`public/assets/audio/**`), `KitchenAudioBus`, `audio-logic`, and Story 1-6 audio integration + Playwright runtime verification are now in place.
We need:
1. A permanent Vitest integrity test verifying the generated P0 audio manifest, WAV headers, and metadata ledgers stay consistent in CI.
2. A concise, actionable Fubuki Audio QA handoff report per `Overcooked2_Audio_Production_Design_KO.md` Chapters 22 & 23 and `AGENTS.md`.

## What You Own (Allowed Edits ONLY)
- Create `src/visual/audio/__tests__/audio-assets-integrity.test.ts`
- Create `handoff/FUBUKI_AUDIO_QA_HANDOFF_2026-11-22.md`

## Do NOT Edit
- Do NOT edit any existing source or test files (`src/visual/audio/*.ts`, `audio-logic.test.ts`, `manifest-coverage.test.ts`, `kitchen-audio-bus.test.ts`, `src/visual/story16/**`, `src/visual/kitchen/**`)
- Do NOT edit `tools/**` or `public/assets/audio/**`
- Do NOT run git commit or git push

## Requirements
1. Read `public/assets/audio/metadata/audio_manifest.json`, `public/assets/audio/reports/audio_inventory.md`, `public/assets/audio/reports/asset_validation.json`, and `ops/dispatch/2026-11-22-audio/p0-sfx-spec.json`.
2. Create `src/visual/audio/__tests__/audio-assets-integrity.test.ts` using Vitest (`node:fs`, `node:path`) verifying:
   - `public/assets/audio/metadata/audio_manifest.json` parses cleanly and has 55 cues and 74 total variants matching `p0-sfx-spec.json`.
   - Every variant's `uri` (`/assets/audio/...`) resolves to an existing WAV file under `public/assets/audio/` with valid RIFF/WAVE PCM header (48000 Hz, 16-bit, 1 channel, non-empty `data` chunk).
   - `public/assets/audio/metadata/source_ledger.csv` has header + 74 data rows, and `generation_log.jsonl` has 74 valid JSON lines.
3. Create `handoff/FUBUKI_AUDIO_QA_HANDOFF_2026-11-22.md` (in Korean) summarizing:
   - Current state (`구현 완료 / 청취·QA 검증 대기` — do NOT claim Fubuki listen-QA PASS)
   - Automated verification commands and results (`validate-audio.mjs`, Vitest audio suites, `verify-audio-runtime.mjs`)
   - Listening QA checklist for Fubuki/Pickle/Muse (Ch. 22 & 23): chopping repetition fatigue, 5 loop seams (`cook.boil`, `cook.fry`, `fire.loop`, `wash.water`, `tool.extinguisher_loop`), alert/warning audibility (`cook.warning`, `round.time_warning`, `round.time_up`), material distinction (wood/ceramic/metal/water), and mix balance.

## Evidence Required
Run and report exact output & exit codes for:
1. `npx vitest run src/visual/audio/__tests__/audio-assets-integrity.test.ts` (exit 0)
2. `npx tsc --noEmit` (exit 0)
3. Exact path to `handoff/FUBUKI_AUDIO_QA_HANDOFF_2026-11-22.md`.
