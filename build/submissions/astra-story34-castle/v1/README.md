# Astra Story 3-4 castle backdrop v1

Project: https://higgsfield.ai/3d-jutsu/e397004f-671f-4170-97d8-c1a0a8d9f1b6
Final revision: **3**, operation `s34-castle-unique-meshes-01`.

Original visual reference: Voxel Voice base Story 3-4, https://www.youtube.com/watch?v=G-_IWcA4ltQ ; source frame `10_washing_action.png` at decoded97.997900s. This is a newly authored approximation for the existing project. Exact original measurements/materials remain unverified.

## Contents and ownership

- `castle-backdrop.blend`: editable Blender source,17 material batches with252 named semantic vertex groups.
- `castle-backdrop.glb`: final portable scene export,1,838,548 bytes.
- `preview.png`:1120×808 construction preview. Grey floor/enclosure and teal water are excluded reference context, not final gameplay graphics.
- `blockout.py`, `finish.py`, `rebuild-corrected.py`: creation scripts. Corrected rebuild makes shared meshes single-user before joining by material.
- Runtime copy: `public/assets/astra/story34-castle-backdrop-v1.glb`.

Only **`S34_CastleBackdrop`** is game-owned asset content: stepped rear masonry, exterior flank walls, timber braces, fork-pattern windows, shelf books, sconces and small framed reliefs. Astra ownership is separate from Fubuki assets and prior accepted locks.

**Exclude `REF_GameplayContext_EXCLUDE`, all `CAM_*` and `LGT_*` from runtime.** No gameplay floor, central collision wall, station, portal, chef, inventory or movement behavior is supplied by this asset. The dedicated loader extracts only the named asset root and disposes excluded resources while preserving shared retained materials.

## Coordinates and integration

Root origin=(0,0,0). Blender uses `(gameX,-gameZ,gameY)` in metres; glTF exports Y-up once. No fit-to-bounds, recenter, post-import scale or extra axis conversion. Rear and side surfaces follow Story34KitchenLayout's authored coordinate frame, including the DEV centre floor elevation0.7.

Story34CastleVisual starts with procedural decor. Successful `Story34CastleAssetLoader.load()` hides only `fallbackBackdropGroup`. Its floor, centre wall geometry, chasm edge ropes and four portal effects remain separate. Failed loading preserves fallback; scene disposal releases owned resources and ignores a late load. Central Story3-4 campaign integration is handled separately by Gemini.

The final construction render was inspected and the duplicated masonry in revision2 was corrected before this export. No game tests, typecheck, lint, build or browser QA were run. Fubuki should check camera framing, source fidelity, actual GLB alignment, duplicate decor, portal access and retry/course-switch cleanup after integration.
