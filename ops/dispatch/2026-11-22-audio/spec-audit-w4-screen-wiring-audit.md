/ulw-work
# Task: Screen-by-Screen Audio Wiring Audit Script + Report (Title, Main Menu, Map Select, World Map, Campaign, Online, Story 1-6, Kitchen34)

## Context
Other workers are wiring audio into `src/visual/frontend/**`, `src/visual/campaign/CampaignSelectApp.ts`, and `src/online/OnlineLobbyOverlay.ts` right now.
We need a repeatable static + runtime audit script that inspects EVERY screen, menu, overlay, and gameplay controller across `src/` to verify no screen is left silent and every emitted cue ID exists in our 4 audio manifests (144 SFX + 11 BGM).

## What You Own (Allowed Edits ONLY)
- Create `tools/audio/audit-screen-audio-wiring.mjs`
- Generate `public/assets/audio/reports/screen_audio_wiring_audit.md`

## Do NOT Edit
- Do NOT edit `src/**`, `tools/audio/import-*.mjs`, `tools/audio/validate-*.mjs`, `tools/audio/audit-audio-quality.mjs`, or any WAV/manifest files
- Do NOT leave any temporary/debug scripts (`diag*`, `probe*`, `test-*`) behind in `tools/audio/`
- Do NOT run git commit or git push

## Requirements
1. Write `tools/audio/audit-screen-audio-wiring.mjs` (Node ESM, zero external deps) that:
   - Loads all 4 manifests (`audio_manifest.json`, `extended_audio_manifest.json`, `bgm_manifest.json`, `bgm_themes_manifest.json`) to build the complete known cue set (144 SFX + 11 BGM + aliases `music.kitchen.normal`, `music.kitchen.hurry`, `music.menu`, `music.worldmap`).
   - Scans key screen/controller files across the repo:
     - `src/visual/frontend/title.ts`
     - `src/visual/frontend/main-menu.ts`
     - `src/visual/frontend/chef-select.ts`
     - `src/visual/frontend/map-select.ts`
     - `src/visual/frontend/world-map-drive.ts`
     - `src/visual/frontend/frontend-audio.ts` (if present)
     - `src/visual/campaign/CampaignSelectApp.ts`
     - `src/online/OnlineLobbyOverlay.ts`
     - `src/online/Story16OnlineClientApp.ts`
     - `src/visual/story16/Story16PlayableApp.ts`
     - `src/visual/story16/Story16StateEngine.ts`
     - `src/visual/story16/Story16PauseOverlay.ts`
     - `src/visual/story16/Story16RoundEndOverlay.ts`
     - `src/visual/kitchen/Kitchen34PlayController.ts`
   - For each file, detects:
     - Audio bus/helper integration (`KitchenAudioBus`, `frontend-audio`, `playUi`, `playEvent`, `setMusic`, `setScreenBgm`, `emitAudioCue`, `emitAudioLoopStart`, `setAudioEventListener`, `onUiCue`).
     - Every string-literal cue ID emitted in that file, and flags any unknown/unmatched cue ID not present in the 4 manifests!
     - Any screen that has ZERO audio hooks (flagged as `SILENT`).
   - Writes `public/assets/audio/reports/screen_audio_wiring_audit.md` with a clean table (Screen/File, Wired Status, Emitted Cues, BGM Hooks, Unknown Cues) and exits 0 if zero unknown cues (printing summary of wired vs silent screens).
2. Run `node tools/audio/audit-screen-audio-wiring.mjs` and report the exact summary output and exit code.
