# Astra Story 3-1 Castle Backdrop v1

Revision 2. Author: Astra. Static decorative backdrop; Fubuki-owned assets are separate.

Exact project: https://higgsfield.ai/3d-jutsu/b646da93-29ef-481f-8d75-32515c3fdded
Source: https://www.youtube.com/watch?v=fZiXZrCJRAQ . Dimensions are authored DEV values, not original measurements.

- `castle-backdrop.blend`: editable source. `blockout.py` and `finish.py`: authored Blender operations. `castle-backdrop.glb`: portable export. `preview.png`: final render inspected for composition only.
- Runtime copy: `public/assets/astra/story31-castle-backdrop-v1.glb`, consumed by Story31CastleAssetLoader.
- Import ONLY `S31_CastleBackdrop`, preserving child transforms, origin and scale. Blender (x,-gameZ,gameY) becomes GLB Y-up once. No extra 90-degree correction, fit-to-bounds or recentering.
- Thirteen material-batched meshes contain stone walls, two arched windows, timber, green banners, vegetable emblems, books, framed paintings, torch flames and a decorative upper-right dining area with table/benches/candles. Semantic vertex groups remain editable in the blend file. This is not a measured draw-call or performance claim.
- Exclude `REF_PlayArea_EXCLUDE`, `CAM_main` and every `LGT_*` preview light. No playable floors, stairs, stations, sliding board bank, chefs, collisions or gameplay are included. The runtime scene owns them.
- The lower main floor and the upper-left service deck/stairs come from Story31 shared geometry. Decorative dining front wall is at game z=0.52 with its inner face at 0.7; decorative dining floor ends at z=0.7. Do not use it as a walkable surface.
- Export and final render completed. Actual H255 rendering, alignment, camera occlusion, runtime fallback/disposal and performance remain Fubuki QA. No game/code QA was run and no acceptance is claimed.
