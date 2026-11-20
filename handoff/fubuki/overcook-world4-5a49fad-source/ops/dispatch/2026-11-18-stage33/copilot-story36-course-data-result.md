# Story 3-6 kitchen data

- Files: `src/visual/levels/Story36KitchenLayout.ts`, `src/visual/levels/Story36KitchenCourse.ts`.
- Layout exports: `STORY36_COURSE_ID`, `STORY36_RECIPE_IDS`, `STORY36_INITIAL_ORDER_RECIPE_IDS`, `STORY36_CRATE_INGREDIENTS`, `STORY36_GROUP_IDS`, `STORY36_STATION_IDS`, DEV floor/offset/bounds constants, and `story36FloorRectAt`.
- Course exports: `STORY36_COURSE_METADATA`, local/initial station and collider data, `story36GroupStationsAt`, `story36GroupCollidersAt`, `story36CourseStationsAt`, `story36CourseCollidersAt`, `story36VisualPropMarkersAt`, `getStory36SpawnForIndex`, and `getStory36CourseSpawnPose`.
- Evidence: source frames 01-06; READY identifies north/south kitchens and a separate supply raft; gameplay cards/crates show beef/chicken burritos and tortilla/rice/beef/chicken inputs, with timer samples recorded separately. Coordinator reports all three rafts move, a waterfall transition, and plate carry across the small raft.
- Exact opening order seed, route/timing, transition trigger, geometry, and dirty-plate return policy remain unresolved; no motion path or bridge is authored.
- Implementation complete / verification pending; no tests, typecheck, lint, build, browser QA, hash check, or commit performed.
