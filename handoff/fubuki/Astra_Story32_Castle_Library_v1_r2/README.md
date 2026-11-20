# Astra Story 3-2 Castle Library Backdrop v1

Project https://higgsfield.ai/3d-jutsu/c95c8752-7bf8-4bb5-ad49-bd0d6aaf0ab9 , revision 2. Author: Astra. Reference: https://www.youtube.com/watch?v=2qd_0O5dg-w , native Story3-2 frames04/10. Static decorative asset, separate from Fubuki-owned assets. All dimensions are authored DEV values, not retail measurements.

- `castle-library.blend`: editable source. `blockout.py` and `finish.py`: authored Blender operations. `castle-library.glb`: portable export. `preview.png`: inspected final composition render, not game/code QA.
- Runtime copy: `public/assets/astra/story32-castle-library-v1.glb`. Loader: `Story32CastleAssetLoader`.
- Import ONLY `S32_CastleLibraryBackdrop`, at the authored origin and scale. Blender (x,-gameZ,gameY) becomes GLB Y-up once. No extra quarter-turn, recentering or fit-to-bounds.
- Fourteen material batches retain 62 semantic vertex groups in the editable blend source. Included: rear and exterior walls, below-floor island foundations, raised rear dining gallery, table/benches/tableware, arch windows, bookcases/books, framed reliefs, timber braces and sconces. This is not a measured draw-call/performance claim.
- The grey floors in the preview are separate `REF_Left_Floor_EXCLUDE`, `REF_Center_Floor_EXCLUDE`, `REF_Right_Floor_EXCLUDE` roots. Exclude them, all `CAM_*` cameras and all `LGT_*` preview lights when loading the game.
- No playable floor, moving bridge stones, portal rings/swirl, station, chef, collision or gameplay logic belongs to this asset. Runtime code owns those. Decorative gallery floor is not walkable.
- Shared alignment: outer floors x=+-5.6,z=-0.7,size2.8x4.2; centre x=0,z=-0.35,size5.6x4.9; playable topsY0. The foundations end below those floors. Rear wall and gallery sit north of z=-2.8. Portal locations remain free near x=+-5.25,z=-2.55.
- Export and final scene render completed. H255 GLB display, alignment, camera occlusion, collision separation, loader cleanup and performance remain Fubuki QA. No accepted/original-identical claim.
