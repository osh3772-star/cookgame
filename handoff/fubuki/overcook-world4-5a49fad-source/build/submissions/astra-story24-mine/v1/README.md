# Astra Story 2-4 Mine Shell v1

Project https://higgsfield.ai/3d-jutsu/72574e38-1482-48b9-9fbe-3e8f9ee3ba4f, revision 2. Author: Astra. Static decorative shell; Fubuki-owned assets are separate. Source reference: https://www.youtube.com/watch?v=Crpxcpu0nlQ, corrected 12/90-second native frames. Metric dimensions are authored DEV, not retail measurements.

- `mine-shell.blend`: editable source. `blockout.py` and `finish.py`: authored Blender operations. `mine-shell.glb`: portable export. `preview.png`: render inspected by Astra for asset composition only; no game/code QA.
- Runtime copy: `public/assets/astra/story24-mine-shell-v1.glb`.
- Import ONLY `S24_MineEnvironment`, keeping authored child transforms, rotation and scale. It is at origin, metre scale. Blender(x,-worldZ,worldY) exports to GLB Y-up once. Do not add a 90-degree correction or recenter the bounds.
- Left/right floors: centers x=-2.8/+2.8, z=0, 3.5 by6.3; topY=0. Bottom bridge: center(0,2.8),2.1 by.7. Root also includes recessed abyss backdrop, exterior rock faces, outside dining tables, rear railway, lantern housings, ropes and timber supports.
- Exclude CAM_main and all LGT_* preview lights. No stations, ingredients, chefs, collisions or gameplay state are included. The 25 semantic mesh groups contain15 material definitions; this is not a measured draw-call/performance claim.
- Scene export and one final render completed. Actual H255 GLB rendering, alignment with stations, mesh contact, bridge traversal and runtime disposal are still Fubuki QA. Neither the asset nor original likeness is marked accepted.
