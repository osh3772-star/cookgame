Story 3-5 course data is implemented; all authored metrics, initial offsets, and bounds are explicitly DEV, not measured source geometry.
Exports include `STORY35_COURSE_ID`, `STORY35_RECIPE_IDS` (chicken, potato, combo), `STORY35_INITIAL_ORDER_RECIPE_IDS` (chicken, potato), `STORY35_COURSE_TITLE_KO`, and `STORY35_COURSE_METADATA`; no recipe definitions were added.
Rafts use stable functional IDs `fryer` and `prep`; `STORY35_LOCAL_STATIONS_BY_RAFT`, `story35RaftStationsAt`, `story35RaftCollidersAt`, `story35CourseStationsAt`, `story35CourseCollidersAt`, `story35InitialWorldStations`, and `story35InitialWorldColliders` keep station/collision coordinates transformable.
`story35RaftFloorRectAt` transforms either local floor; initial water gap is unsupported. Four spawn poses split two per raft via `getStory35SpawnForIndex` / `getStory35CourseSpawnPose`.
240-second DEV round; wash-on-return is true from frame07 dirty-plate evidence, while wash/return timing remains unmeasured (2/4 tick DEV placeholders).
Source update confirms raft position exchange while upright (fryer right/prep left in frame07; fryer north of prep in frame10); route and timing remain unmeasured, and no movement is invented.
Source pack final README/manifest remains pending; opening notes/PNG03 and coordinator-supplied frame07/frame10 observations informed the data.
Changed files: `src/visual/levels/Story35KitchenLayout.ts`, `src/visual/levels/Story35KitchenCourse.ts`, and this report.
Implementation complete / verification pending; no QA commands were run.
