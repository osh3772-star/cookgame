# Story 4-1 fixed kitchen course data

- Status: implementation complete / verification pending; no QA commands or commit/push run.
- New files: `src/visual/levels/Story41KitchenLayout.ts`, `src/visual/levels/Story41KitchenCourse.ts`.
- Exports `STORY41_COURSE_METADATA`, source/course/recipe and inventory constants, static floor rectangles, bounds, stable station IDs, local/world station data, colliders and double-span extents.
- Adds the source-visible two hobs/pots, two boards, left sink, cucumber crate, three plate locations, right serving/dirty return, and separate extinguisher stand; no guessed trash station or extra fixed crates.
- Defines fixed road and south-access floor regions plus raised static belt regions with rice/nori and fish/shrimp DEV cycle metadata; belts are not chef platforms and direct traversal remains unconfirmed.
- Provides four interior spawns, road markings, traffic-light positions, and green northbound / blue southbound `KitchenTrafficLane` descriptors with authored DEV timing/model keys.
- Evidence: `story41-reference-notes.md`, source README/manifest, and frames 02, 07, 08, 09.
- Observed: 180-second countdown, required dirty-plate return to the right and washing at the left sink, five listed recipes, two pots and three visible plate locations.
- Unresolved: dimensions/heights, belt crossing and mouth behavior, spawn/cycle timings, plate stack sizes, washing timing, traffic schedule/collision outcomes, and standalone bin count; numerical geometry/timings remain explicitly DEV.
