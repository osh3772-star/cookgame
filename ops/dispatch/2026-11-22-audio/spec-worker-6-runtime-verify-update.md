# Task: Extend Playwright Audio Runtime Verifier for Full 144-Cue & 11-BGM Coverage

## Context
We now serve all 4 audio manifests on the live 5173 Vite dev server:
- `/assets/audio/metadata/audio_manifest.json` (55 P0 SFX cues)
- `/assets/audio/metadata/extended_audio_manifest.json` (89 P1/P2/DLC SFX cues)
- `/assets/audio/metadata/bgm_manifest.json` (4 P0 BGM tracks)
- `/assets/audio/metadata/bgm_themes_manifest.json` (7 theme BGM tracks MUS04-MUS10)

## What You Own (Allowed Edits ONLY)
- `tools/verify-audio-runtime.mjs`

## Do NOT Edit
- Do NOT edit `src/**`, `tools/audio/**`, `public/assets/audio/**`, `handoff/**`, or `ops/**`
- Do NOT run git commit or git push

## Requirements
1. Read `tools/verify-audio-runtime.mjs`.
2. Extend it so that in addition to its existing checks, it verifies:
   - All 4 manifests (`/assets/audio/metadata/audio_manifest.json`, `extended_audio_manifest.json`, `bgm_manifest.json`, `bgm_themes_manifest.json`) are loaded with HTTP 200 on the page (via `performance.getEntriesByType('resource')` or fetch check).
   - At least one BGM WAV (`/assets/audio/runtime/music/bgm_kitchen_base_01.wav`) loads with HTTP 200.
   - Zero audio-related console/page errors.
3. Run `node tools/verify-audio-runtime.mjs --url http://127.0.0.1:5173/fixtures/web/story-1-6/index.html` and report exact output and exit code (must be 0).
