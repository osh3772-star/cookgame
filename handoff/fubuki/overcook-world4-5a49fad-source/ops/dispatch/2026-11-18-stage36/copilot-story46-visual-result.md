# Story 4-6 mine kitchen visual

Added `src/visual/levels/Story46MineKitchenVisual.ts`.

Exports `Story46MineKitchenVisual` with public `root`, west/east bank, north/south span, channel, and shared station-anchor roots; methods include `mount`, `activate`/`setStory46CourseActive`, `mountStations`, `getStationAnchor`, `update`, and `dispose`.

The visual mounts two bank floors and the central channel from `Story46KitchenCourse`/`Story46KitchenLayout`, creates both observed span poses as fixed geometry, and exposes stable station work-point anchors for real shared stations. It does not add moving-surface paths or timers because the source stills do not prove span motion.
