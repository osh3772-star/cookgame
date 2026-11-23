# Task: Wire Audio (BGM + UI/WorldMap SFX) to All Frontend Screens (Title, Main Menu, Chef Select, Map Select, World Map)

## Context
An audit revealed that `src/visual/frontend/**` (`title.ts`, `main-menu.ts`, `chef-select.ts`, `map-select.ts`, `world-map-drive.ts`, `main.ts`) currently has ZERO `KitchenAudioBus` audio connected, even though all 144 SFX cues and 11 BGM tracks (`bgm.menu`, `bgm.worldmap`, `worldmap.move`, `worldmap.select`, `ui.hover`, `ui.click`, `ui.confirm`, `ui.back`, `ui.tab`, `ui.invalid`, `player.switch`) exist and are validated.

## What You Own (Allowed Edits ONLY)
- Create `src/visual/frontend/frontend-audio.ts`
- Edit `src/visual/frontend/main.ts`
- Edit `src/visual/frontend/title.ts`
- Edit `src/visual/frontend/main-menu.ts`
- Edit `src/visual/frontend/chef-select.ts`
- Edit `src/visual/frontend/map-select.ts`
- Edit `src/visual/frontend/world-map-drive.ts`

## Do NOT Edit
- Do NOT edit `src/visual/audio/**`, `src/visual/story16/**`, `src/visual/campaign/**`, `src/online/**`, `tools/**`, or `public/assets/audio/**`
- Do NOT run git commit or git push

## Requirements
1. Read `src/visual/frontend/main.ts`, `title.ts`, `main-menu.ts`, `chef-select.ts`, `map-select.ts`, `world-map-drive.ts` and `src/visual/audio/KitchenAudioBus.ts` (public API).
2. Create `src/visual/frontend/frontend-audio.ts` exporting a clean shared frontend audio helper wrapping `KitchenAudioBus`:
   - Syncs mute state with `window.localStorage.getItem('overcook.s16.audioMuted') === '1' || === 'true'`.
   - Arms a one-time `pointerdown` / `keydown` unlock listener on `window` so browser autoplay rules are respected and pending screen BGM starts cleanly on first gesture.
   - Exposes `setScreenBgm('bgm.menu' | 'bgm.worldmap' | null)`, `playUi(cueId)`, `setWorldMapDriving(moving: boolean)` (starts/stops `worldmap.move` loop with key `'worldmap:van'`), and `stopAllForStageLaunch()` (stops loops + fades out BGM when navigating into a playable kitchen stage).
   - Fully Node/SSR safe (never throws when `window` or `AudioContext` is absent).
3. Wire every frontend screen cleanly:
   - **Title (`title.ts`)**: `setScreenBgm('bgm.menu')` on mount; `playUi('ui.confirm')` on Start / Press Any Key.
   - **Main Menu (`main-menu.ts`)**: `setScreenBgm('bgm.menu')`; `playUi('ui.hover')` on card focus/hover; `playUi('ui.confirm')` or `playUi('ui.click')` on mode select; `playUi('ui.back')` on back; `playUi('ui.invalid')` on disabled/unavailable mode.
   - **Chef Select (`chef-select.ts`)**: `setScreenBgm('bgm.menu')`; `playUi('player.switch')` when changing chef; `playUi('ui.confirm')` on confirm; `playUi('ui.back')` on back.
   - **Map Select (`map-select.ts`) & World Map Drive (`world-map-drive.ts`)**: `setScreenBgm('bgm.worldmap')`; `setWorldMapDriving(isMoving)` while driving on the world map (stopped on unmount/blur); `playUi('worldmap.select')` on stage select; `playUi('ui.tab')` on world/DLC tab switch; `playUi('ui.back')` on back; `stopAllForStageLaunch()` when entering a stage.
4. Keep all existing exports, DOM structure, and tests intact.

## Evidence Required
Run and report exact output & exit codes for:
1. `npx tsc --noEmit` (must exit 0)
2. `npx vitest run src/visual/frontend` (or if no tests exist there, `npx vitest run src/visual/audio`) (must exit 0)
3. Exact list of modified files and wired audio cues/BGMs per screen.
