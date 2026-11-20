# Story 3-4 implementation reference

Source: Voxel Voice, https://www.youtube.com/watch?v=G-_IWcA4ltQ (original base Story 3-4, 2018-08-06).
Native source captures: `C:/Users/eric5/.aside/u/0/sessions/2026-11-18_pSWWcS8oqsyifV6V/artifacts/overcooked2_story_3-4/` (README and manifest give exact decoded timestamps).

- Fixed left/right outer kitchens and enclosed centre service area. Four upright portals: outer-left cyan ↔ centre-left cyan, centre-right purple ↔ outer-right purple. No moving floor, crate or counter observed. South centre gap separates the outer wings; no stair or bridge into the centre.
- Left: two chopping boards along the centre exterior wall, three pans along the south row, initial plates along the outer edge. Right: washing basin/drainer against the centre wall, trash and plates along the outer edge, five south ingredient bins (tomato, cheese, beef, burger bun, lettuce).
- Centre: purple dirty-plate return immediately left of the serving hatch, front work-counter row, both inner portals. Return pad is distinct from purple portal.
- Frame 03 at 64.998266s shows basic, cheese and lettuce/tomato burgers. Frame 10 at 97.997900s additionally clearly shows bun + lettuce + cooked beef + cheese: include `base.burger.cheese_lettuce` as the fourth recipe.
- Frame 06 at 79.996583s shows successful service (+48 and +8 tip). Frames 07–09 show dirty return/carry. Frame 10 visibly shows washing at the right exterior basin, splash and a progress bar. Source clock already counts down before first service; use normal round-start countdown.
- Source establishes arrangement and observed actions only. Grid, centre elevation, trigger radius, exit coordinates, cooldown, wash/return delay and collision remain authored DEV values. Red prop near left plates remains unclassified; its extinguisher behavior is DEV.
- Shared implementation data: `src/visual/levels/Story34KitchenLayout.ts` and `Story34KitchenCourse.ts`. Four unique plates, three unique pans, four recipes. Fixed `center` floor Y=0.7 is an explicit unmeasured authoring choice.

Fubuki follow-up after playable integration: both portal pairs with held plate/pan/ingredient and four actors; dirty return→purple portal→sink→clean plate; blocked exits; pause/retry/course switch; throwing across the centre wall and south gap. No local-game QA performed by Astra.
