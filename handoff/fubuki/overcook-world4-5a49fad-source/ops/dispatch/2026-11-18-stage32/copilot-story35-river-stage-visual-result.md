# Story 3-5 river stage visual

- Status: implementation complete / verification pending; no QA commands or commit/push run.
- New file: `src/visual/levels/Story35RiverStageVisual.ts`.
- Public API: `Story35RiverStageVisual.root`, stable `raftRoots.fryer/prep`, `setRaftPose`, `setSimulationTime`, `dispose`, `Story35RiverGlbLoadStatus`, and GLB status/error getters.
- Uses shared Story35 floor dimensions, initial offsets, movement bounds and view bounds; fallback decks have top Y=0, open ends, low side rope, and no fixtures or walkable obstructions.
- Adds turquoise water with externally-timed streak/foam motion and faceted ochre banks with broad foliage outside the movement envelope.
- Visual direction follows the provided frames 03/04/05 reference; the shared floor dimensions and all added geometry remain DEV-authored, not measured.
- Loads `Story35RaftAsset` asynchronously; success hides only fallback shells, failure preserves them, and late completion after disposal releases the asset.
- Cleanup snapshots owned geometry/material/texture sets and never traverses or disposes later-mounted host equipment.
