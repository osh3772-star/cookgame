`Story26KitchenLayout.ts` exports course/recipe IDs, grid/model target, turntable radius 2.45 and pivot, floor rectangles, and bounds.
`Story26KitchenCourse.ts` provides fixed stations plus the seven-cell pivot-local rotating row, with IDs and collision arrays separated.
Crates use catalog IDs `burger_bun`/`beef`/`cheese`; recipes are `base.burger.basic` and `base.burger.cheese`.
Metadata sets wash-on-return, return delay 4, and DEV round duration 240; four passage spawns are DEV-only.
Initial-frame 04:00 and ticket types follow the supplied observation; exact retail dimensions, cadence, and floor union remain unmeasured/unintegrated.
New files: `src/visual/levels/Story26KitchenLayout.ts`, `src/visual/levels/Story26KitchenCourse.ts`, this result.
Previous entry files remain: `CampaignLevelCatalog.ts`, `KitchenCampaignRound.ts`, `public/prototype.html`, `copilot-story26-entry-result.md`.
Implementation complete / verification pending; no tests, typecheck, lint, build, browser QA, rotation, or physics integration run.
