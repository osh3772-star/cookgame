# Story 3-6 station layout finish

- Status: implementation complete / verification pending; no QA commands or commit/push run.
- Files: `src/visual/levels/Story36KitchenCourse.ts`, `src/visual/levels/Story36KitchenLayout.ts`.
- Added stable-ID blank counter cells around the visible north/south equipment, preserving open approaches and avoiding duplicate counters under fixtures.
- Aligned the two-cell serving hatch to DEV center X=2.45; its model/collider extent is 1.4 by 0.7. Trash uses the existing `trash_bin` model key.
- Kept supply crates staggered: tortilla/rice on the north-right edge and beef/chicken on the south-left edge, leaving the two source-visible approach openings.
- Updated `STORY36_SOURCE_METADATA` with the mechanism addendum, decoded evidence times, qualified group motion, and the plate route without claiming chef disembarkation onto A.
- Evidence: source pack frames 02, 03, 10, 11, 15, 16 and `mechanism-clarification.md`; all station/floor dimensions remain authored DEV geometry.
- Unresolved: movement paths/periods, exact plate-return mechanism/timing, and full chef disembarkation onto A are not established by the reviewed source.
