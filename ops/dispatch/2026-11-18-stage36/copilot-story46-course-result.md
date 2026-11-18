# Story 4-6 course data
Added `src/visual/levels/Story46KitchenLayout.ts` and `Story46KitchenCourse.ts`; integration exports include `STORY46_COURSE_METADATA`, `STORY46_STATIONS_DEV`, `STORY46_COLLISION_BOXES_DEV`, `STORY46_FLOOR_RECTS_DEV`, `STORY46_MOVING_SURFACES_DEV`, `STORY46_SPAWN_POSES_DEV`, `getStory46CourseSpawnPose`, and `STORY46_RECIPE_CANDIDATE_IDS`.
The data records west/east kitchen banks, central channel, two observed crossing spans, candidate burger recipe/supply roles, station workpoints, bounds, and DEV spawns.
Cross-span motion and path, recipe variants, station/item mapping, dimensions, and opening state remain unresolved where stills do not establish them; no controller, QA, tests, build, or commit was added.
