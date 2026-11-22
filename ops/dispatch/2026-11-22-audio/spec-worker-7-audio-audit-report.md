/ulw-work
# Task: Full Audio Quality & Acoustic Telemetry Audit (144 SFX Cues + 11 BGM Tracks)

## Context
We have replaced all 74 P0 SFX, 89 Extended P1/P2/DLC SFX, and 11 BGM tracks with edited Freesound CC0 recordings.
Per `Overcooked2_Audio_Production_Design_KO.md` Chapters 13, 14, and 21, we need a deterministic acoustic quality audit script that inspects every WAV file across all 4 manifests and produces a concise report highlighting DC offset, RMS loudness, peak dBFS, clipping count, leading/trailing silence, and loop seam discontinuity.

## What You Own (Allowed Edits ONLY)
- Create `tools/audio/audit-audio-quality.mjs`
- Generate `public/assets/audio/reports/audio_quality_audit.json`
- Generate `public/assets/audio/reports/audio_quality_audit.md`

## Do NOT Edit
- Do NOT edit `src/**`, `tools/audio/import-*.mjs`, `tools/audio/validate-*.mjs`, `tools/verify-audio-runtime.mjs`, `handoff/**`, or any WAV/manifest files
- Do NOT leave any temporary/debug scripts (`diag*`, `probe*`, `test-*`) behind in `tools/audio/`
- Do NOT run git commit or git push

## Requirements
1. Read `public/assets/audio/metadata/audio_manifest.json`, `extended_audio_manifest.json`, `bgm_manifest.json`, and `bgm_themes_manifest.json`. (If `extended_audio_manifest.json` is still finishing its write, wait a few seconds before running.)
2. Write `tools/audio/audit-audio-quality.mjs` (Node ESM, zero external deps) that inspects every runtime WAV referenced by the 4 manifests and computes:
   - `sampleRate`, `bitDepth`, `channels`, `durationSec`, `fileSizeBytes`
   - `peakDbfs`, `rmsDbfs`, `dcOffset`, `clippedSamples`
   - `loopSeam` (for `mode === 'LOOP'`)
   - Flags any anomalies: `peakDbfs > -3`, `rmsDbfs < -45` (too quiet/empty), `Math.abs(dcOffset) > 0.01`, `clippedSamples > 0`, or `loopSeam > 0.02`.
3. Run `node tools/audio/audit-audio-quality.mjs` to write `public/assets/audio/reports/audio_quality_audit.json` and `public/assets/audio/reports/audio_quality_audit.md` (with summary counts, total MB, per-group stats, and any flagged anomalies).
4. Print the final summary (total files audited, total MB, anomaly count, exit code).
