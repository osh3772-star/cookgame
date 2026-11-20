# Story 1-5 gondola shell — Astra v1

Editable Blender asset candidate, 2026-11-17. Geometry and material work completed; game contact/performance and original-game fidelity remain for Fubuki review. This package is an exterior shell, not a complete kitchen or a full original level.

Source: GameSpot four-player original gameplay, 108.750–127.500s and the 112.500s frame, recorded in `ops/dispatch/2026-11-17-stage12/story15-reference-notes.md`. Layout matches the authored `Story15KitchenCourse.ts` development coordinates. No source-video pixels are included as game textures. Original dimensions and motion timing remain unmeasured.

Higgsfield Blender project: https://higgsfield.ai/3d-jutsu/92645bca-7d02-4060-9fd6-1eda874f494a (revision 3).

Files: `story15-gondola.blend` editable source, `story15-gondola.glb` runtime export, `preview.png` delivery render. `blockout.py`, `finish.py`, `frame.py` are successive authoring scripts for the Higgsfield Blender bpy/artifacts environment. They are not standalone runtime game scripts.

## Runtime contract

- glTF Y-up, unit scale 1. Import only `S15_MainDeck`, `S15_ServingDeck`, `S15_PrepBench`; camera and lights belong to the authoring preview.
- Three roots use identity origins. X coordinates are already laid out inside their children; serving/prep start at local Z=0. Parent groups in the game provide their independent Z motion. Do not recenter the small basket or apply another 90-degree rotation.
- Main deck x[-3.9,1.05], z[-3.4,3.4]. Serving deck x[1.15,3.85], local z[-1.58,1.58]. Floor upper surface y=0. Open joint edges stay low.
- Prep carrier x[-3.72,-1.56], local z[-.27,.27], top y=.72. Runtime chopping boards/trash remain separate existing assets.
- Shell contains timber planks, basket walls, ropes, flags, low decorative rotor and prep cabinet only. No hobs, sink, ingredient crates, dishes, food, chef, balloon canopy or gameplay animation.
- Geometry grouped by material into 19 mesh objects (main9, serving6, prep4), with 9 materials. Editable loose mesh islands preserve part geometry. These counts are an authoring result, not measured H255 performance.

## Review handoff

Render was viewed to correct clipping of the suspension rope tips. No code tests, browser play, collision checks or H255 performance measurements were performed. Fubuki should inspect fallback replacement, independent motion roots, seam crossing, carrier/station height, visibility and contact in the actual game. Existing Fubuki concepts/T08 files were not changed.
