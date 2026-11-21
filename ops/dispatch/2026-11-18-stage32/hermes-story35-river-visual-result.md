# Hermes — Story 3-5 river visual

## Files created
- `src/visual/levels/Story35RiverVisual.ts`
- `ops/dispatch/2026-11-18-stage32/hermes-story35-river-visual-result.md` (this file)

## Public API (exact)
- `new Story35RiverVisual()`
- `public readonly root: THREE.Group`
- `public readonly raftRoots: Readonly<Record<Story35RaftId, THREE.Group>>`
- `setRaftPose(raftId: Story35RaftId, pose: { x:number, y:number, z:number }): void`
- `setSimulationTime(seconds: number): void`
- `dispose(): void`

## Import from Story35KitchenLayout
- `Story35RaftId`, `Story35RaftOffset` (type)
- `STORY35_RAFT_INITIAL_OFFSETS_DEV`, `STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV` (values, no duplicate literals)

## Implementation notes
- Bamboo deck top, rounded cylinder edge rails, rope lashings, bamboo support columns below Y0.
- All geometry inside shared floor footprint; supports below Y0; no raised collision-like blockers.
- Water plane + foam driven by `setSimulationTime` only (color tint + opacity ripple); deck Y never moves.
- Background (rock bank, broad leaves, lily pads) is separate from `raftRoots`, outside movement envelope.
- No timers, no RAF, no Date.now, no GLB assets, no network.
- `dispose()` is idempotent; non-finite pose/time is a no-op.
