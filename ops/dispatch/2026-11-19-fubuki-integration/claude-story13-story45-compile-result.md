# Claude Opus — 1-3 duplicate declaration + 4-5 option compile fix (implemented / awaiting verification)
Isolated checkout `C:/Users/eric5/orca/workspaces/오버쿡/fubuki-story-integration-1119`, branch `osh3772-star/fubuki-story-integration-1119`, HEAD `d77b0582e84c1e01712937d88e54441ff9b2e3ff` (uncommitted).

**Scope:**
- No commit, no model/GLB edits, no root/main checkout edits.
- 1-1/1-2 files (`Story11KitchenVisual.ts`, `Story12KitchenVisual.ts`) belong to other workers and were not touched.
- Typecheck/build were run under the user's explicit authorization for this branch. No tests, no browser, and the candidate's `verify.mjs` was not run.

## Completed files
| File | Base blob | Working blob | Change |
|---|---|---|---|
| `src/visual/levels/Story13KitchenVisual.ts` | `65a81784300474fb616bca6cdc30e40f2de673dd` | `3e9adc2b4fdcb632a3e02c02db79535aa0253558` | Fubuki candidate patch, plus 1 integration line |
| `src/visual/kitchen/Kitchen34InteractiveScene.ts` | (d77b058) | (working tree) | 4-5: removed only `showFallbackStations: false,` |

## 1-3: candidate applied and compared
- **Source:** `C:/Users/eric5/AppData/Local/Temp/overcook-drive-4-1-20261118/Story13_GLB_Mount_QA/candidate.patch`, sha256 `638429f7cd2d77ac1d5ddda1f6f2a471434d9987b5d8c13a63bb41fdef0386a2`.
  - The candidate's base blob `65a81784…` equals this branch's file.
  - `git apply` applied cleanly. CRLF was preserved; the patched blob is `8aad7bd60d34b3cc2cb35be92087615a02166513`.
- **What the candidate does:**
  - **Duplicate fix:** renames the second, used `plantMat` (0x6a9a3a) to `bambooPotMat`.
  - **`persistentDetails` group:** the sign and the extinguisher now live in a separate group, so they are not hidden with the fallback.
  - **Load status:** `loaded` is set only after the GLB is attached; a missing `floorPatch` node is treated as `failed`.
  - **Dispose order:** the environment group and instances are detached first, then the library is released.
- **Compared with the main H255 copy** (blob `a26669441bb2…`, guided by Muse's audit in `handoff/DUPLICATE_DECLARATION_CAUTION_2026-11-18.md`):
  - The main copy deletes the first, unused `plantMat` (0x2e7d32) instead.
  - Applied alone, the candidate leaves that first declaration unused. The diagnostic typecheck reported `Story13KitchenVisual.ts(308,11): error TS6133: 'plantMat' is declared but its value is never read` (`noUnusedLocals`).
- **Integration line (my only change beyond the candidate):** deleted that unused first declaration, following the main copy and Muse's audit. Visual result is unchanged: it was never read.
  - The final file = candidate patch + this one-line removal. It no longer has either `plantMat`, only `bambooPotMat`.
  - Fubuki should confirm or fold this line into the candidate.

## 4-5
- In `buildStory45Layout`, only `showFallbackStations: false,` was removed.
- `stationLibrary: null` and the shared `mountStaticCourseStations(story45CourseGroup, STORY45_STATIONS_DEV, STORY45_GRID_STEP_DEV)` are kept unchanged.

## Command results (logs in `ops/dispatch/2026-11-19-fubuki-integration/logs/`)
| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` (tsc 5.9.3) | 2 | 7 parse errors, all in `src/visual/levels/Story24MineShellAssetLoader.ts` lines 198–207 (missing `return {`). Parse errors stop tsc before semantic checks. |
| `npm run build` (`tsc --noEmit && vite build`) | 2 | Same 7 tsc errors; vite not reached. |
| `npx vite build` alone | 0 | Builds only the root `index.html` entry (38 modules), which does not import the Story 1-6/Kitchen34 game code. **Not evidence that the game compiles.** |

Log sha256:
- `typecheck.txt` `b56c3f55…98c1`
- `build.txt` `a8afb3b6…cdd90`
- `vite-build-only.txt` `9d298580…8467`
- `typecheck-diagnostic-story24-overlay.txt` `8f5e79b7…af91`

## Remaining errors (diagnostic, not a branch result)
To see what lies behind the Story24 parse block, tsc 5.9.3 ran on a **scratch copy**: this branch's sources, with only the audit's Story24 `return {` inserted. That insert is **not applied to the branch**. Story11/12 are at their base versions there; the other workers' in-flight 1-1/1-2 edits are not included.
- **1-3 and 4-5 are clear:** no Story13 errors, no Story45 errors, no TS2353.
- **Before these fixes:** the duplicate `plantMat` (TS2451/parse) and TS2353 at the 4-5 call (per Fubuki's report).
- **Still remaining: 135 errors in 27 files.**
  - Story22SkyVisual 26, RiverEnvironmentVisual 20, Story23SkyVisual 14;
  - Story24MineShellAssetLoader 13 (`loadStatus`/`loadError` undeclared, per the audit), Story24MineVisual 12;
  - Story11KitchenVisual 10 (base version), ChefPlayerBadge 8;
  - Story33KitchenCourse 4 (duplicate `STORY33_DOUBLE_SPAN_STATION_HALF_XZ_DEV` / `STORY33_COURSE_METADATA`), Story14KitchenVisual 4, Story32PortalVisual 3;
  - Story35KitchenCourse 2 (missing `STORY35_INITIAL_WATER_GAP_DEV` import, `'trash_bin'` not an `EquipmentKey`);
  - Story34CastleAssetLoader 2, Story32CastleAssetLoader 2, Story26MineVisual 2;
  - 1 each: SurfStory34WaveVisual, Story46MineKitchenVisual, Story41TrafficLights, Story41StreetTrafficController, Story36KitchenCourse, Story34KitchenCourse, Story33/32FloorGeometry, Story21RiverVisual, ShuttlePlatformState, KitchenVisualBridge, GamepadHelpOverlay;
  - Kitchen34InteractiveScene 1: `STORY26_DOUBLE_SPAN_MODELS_DEV` is not exported by Story26KitchenCourse.
  - By code: TS6133 ×45, TS2304 ×26, TS2345 ×19, others.
- **The main H255 working copy may already have fixes for most of these.** Most of these files show as modified there (uncommitted per `git status`), and Muse's audit reports 155 → 0. They are not in d77b058 and were not imported here, which was out of scope.

## Not done / for Fubuki
- The branch still does not typecheck or build until Story24 and the files above are fixed or merged from the corrected sources.
- Candidate `verify.mjs` was not run (tests not authorized).
- No real loader, browser or H255 play.
- Fubuki checks for 1-3:
  - normal GLB: 9 floors plus environment; sign and extinguisher stay visible;
  - load failure keeps the fallback floor;
  - a missing floor node gives `failed`;
  - leaving mid-load, then re-entering, releases once.
- Fubuki check for 4-5: 16 stations mount via the shared path with no fallback duplicates.
