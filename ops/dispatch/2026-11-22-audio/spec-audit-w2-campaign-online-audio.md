# Task: Wire Audio to CampaignSelectApp & OnlineLobbyOverlay / Online Client Lobby

## Context
An audit revealed that `src/visual/campaign/CampaignSelectApp.ts` and `src/online/OnlineLobbyOverlay.ts` have ZERO `KitchenAudioBus` audio connected, even though `bgm.worldmap`, `worldmap.select`, `ui.hover`, `ui.click`, `ui.confirm`, `ui.back`, `ui.tab`, `multiplayer.join`, `multiplayer.leave`, and `multiplayer.ready` are already built and validated.

## What You Own (Allowed Edits ONLY)
- Edit `src/visual/campaign/CampaignSelectApp.ts`
- Edit `src/online/OnlineLobbyOverlay.ts`
- Edit `src/online/Story16OnlineClientApp.ts`

## Do NOT Edit
- Do NOT edit `src/visual/frontend/**`, `src/visual/audio/**`, `src/visual/story16/**`, `tools/**`, or `public/assets/audio/**`
- Do NOT run git commit or git push

## Requirements
1. Read `src/visual/campaign/CampaignSelectApp.ts`, `src/online/OnlineLobbyOverlay.ts`, and the lobby/join/ready/leave sections of `src/online/Story16OnlineClientApp.ts`.
2. In `src/visual/campaign/CampaignSelectApp.ts`:
   - Attach a `KitchenAudioBus` (reading `overcook.s16.audioMuted` from localStorage), unlock on first `pointerdown`/`keydown`, start `bgm.worldmap` BGM, and play `ui.hover`, `ui.tab`, `worldmap.select`, `ui.confirm`, `ui.back` on user interactions.
   - Cleanly stop loops / fade BGM / dispose on teardown or stage launch.
3. In `src/online/OnlineLobbyOverlay.ts` & `src/online/Story16OnlineClientApp.ts`:
   - Add an optional `onUiCue?: (cueId: string) => void` callback to `OnlineLobbyOverlay` (or wire through `Story16OnlineClientApp`'s existing `this.audio`) so button clicks/hover/back/ready emit `ui.click`, `ui.confirm`, `ui.back`, `ui.hover`.
   - In `Story16OnlineClientApp.ts`, emit `multiplayer.join` when room join succeeds, `multiplayer.ready` when ready toggles on, `multiplayer.leave` on intentional leave, and start `bgm.kitchen_base` when the online match transitions into active play (`PLAYING`).
4. Keep all existing tests and TypeScript types 100% green.

## Evidence Required
Run and report exact output & exit codes for:
1. `npx tsc --noEmit` (must exit 0)
2. `npx vitest run src/online src/visual/campaign` (if tests exist; otherwise `npx vitest run src/visual/audio`) (must exit 0)
3. Exact list of modified files and newly wired cues.
