> **[폐기됨 / DEPRECATED — 2026-11-22 사용자 지시]**
> 순수 코드 합성 BGM 제작 방침은 **폐기**되었습니다. 실제 BGM은 외부에서 제작하여 `public/assets/audio/runtime/music/`에 교체 반영합니다. 기존 합성 BGM은 임시 플레이스홀더로만 취급합니다.

/ulw-work
# [폐기] Task: Synthesize P0 Loopable BGM Tracks (4 Tracks) + Manifest & Validator

## Context
P0 74 SFX assets (`tools/audio/build-audio.mjs`, `validate-audio.mjs`) are complete and PASS.
Next phase from `Overcooked2_Audio_Production_Design_KO.md` Chapter 11 (배경음악과 짧은 음악 신호): build a separate, deterministic, zero-cost pure-code BGM synthesis pipeline producing 4 loopable original BGM tracks.

## What You Own (Allowed Edits ONLY)
- Create `tools/audio/bgm-recipes.mjs`
- Create `tools/audio/build-bgm.mjs`
- Create `tools/audio/validate-bgm.mjs`
- Generate `public/assets/audio/runtime/music/*.wav` (4 WAV files)
- Generate `public/assets/audio/metadata/bgm_manifest.json`
- Generate `public/assets/audio/reports/bgm_validation.json`

## Do NOT Edit
- Do NOT modify `tools/audio/dsp.mjs`, `recipes.mjs`, `build-audio.mjs`, `validate-audio.mjs` (you may import helper functions from `dsp.mjs` read-only)
- Do NOT modify `public/assets/audio/runtime/{ui,foley,kitchen,alerts}/**` or `public/assets/audio/metadata/audio_manifest.json`
- Do NOT modify `src/**`, `package.json`, `index.html`, or run git commit/push

## Requirements
1. Read `Overcooked2_Audio_Production_Design_KO.md` Chapter 11 for tone/role guidance (and use `tools/audio/dsp.mjs` read-only for WAV writing / seeded PRNG if helpful; ensure valid RIFF/WAVE/fmt/data headers).
2. Synthesize 4 original, pleasant, non-fatiguing, seamlessly loopable BGM WAV files (48kHz, 16-bit PCM mono, deterministic seeded PRNG — NO `Math.random()`, NO `Date.now()` in sample generation, peak target around -9 to -6 dBFS, never exceeding -3 dBFS, 0 clipping samples, loop boundary discontinuity <= 0.02 via crossfade):
   - `bgm_menu_01.wav` (cueId: `bgm.menu`, upbeat light marimba/plucked menu loop, ~12–16s)
   - `bgm_worldmap_01.wav` (cueId: `bgm.worldmap`, cheerful travel groove loop, ~12–16s)
   - `bgm_kitchen_base_01.wav` (cueId: `bgm.kitchen_base`, energetic ~128 BPM cooking groove, ~12–16s)
   - `bgm_kitchen_hurry_01.wav` (cueId: `bgm.kitchen_hurry`, urgent faster-tempo final-30s variation, ~10–14s)
   - Total size of all 4 BGM WAVs should stay under 8 MB.
3. Generate `public/assets/audio/metadata/bgm_manifest.json` (same schema shape as `audio_manifest.json`, with `bus: "MUSIC"`, `mode: "LOOP"`, `sha256`, `durationSec`, `peakDbfs`, `loop: { startSec: 0, endSec: durationSec }`).
4. Write `tools/audio/validate-bgm.mjs` checking existence, RIFF/WAVE 48kHz 16-bit mono header, sha256 match, peak <= -3 dBFS, 0 clipping, and loop seam <= 0.02, writing `public/assets/audio/reports/bgm_validation.json` and exiting 0 on PASS.

## Evidence Required
Run and report exact output & exit codes for:
1. `node tools/audio/build-bgm.mjs` (exit 0)
2. `node tools/audio/validate-bgm.mjs` (exit 0, PASS)
3. File sizes, durations, peak dBFS, and loop seam values for all 4 tracks.
