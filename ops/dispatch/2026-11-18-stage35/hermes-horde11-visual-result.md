# Hermes — Night of the Hangry Horde Story 1-1 soup kitchen visual

## Files changed
- `src/visual/levels/HangryHorde11KitchenVisual.ts`
- `src/visual/levels/HangryHorde11PrepStation.ts` (pre-existing, untouched)
- `ops/dispatch/2026-11-18-stage35/hermes-horde11-visual-result.md`

## Public API (exact)
- `new HangryHorde11KitchenVisual()`
- `public readonly root: THREE.Group`
- `public update(layout: { stations: typeof HANGRY_HORDE11_STATIONS }): void`
- `public reset(): void`
- `public getStationAnchor(stationId: string): THREE.Object3D | undefined`
- `public syncPrepVisual(stationId: string, state: { ingredientId: string | null; prepared: boolean }): void`
- `public syncPotVisual(stationId: string, state: { ingredientCount: number; cooked: boolean; present: boolean }): void`
- `dispose(): void`

## Constructor
- Builds floor (14x8 plane at Y0) and all stations from `HANGRY_HORDE11_STATIONS` (course data).
- Stations: ingredient crates (potato/onion/carrot/leek), hobs (soup pots), counters, serving station, return station, sink.
- Prep station from `HangryHorde11PrepStation`.

## Reset
- Clears scene hierarchy (root, prepStationGroup, station anchors) but RETAINS materials and geometries for reuse.
- Rebuilds floor, stations, and prep station.

## Sync API
- `getStationAnchor(stationId)`: returns stable anchor group for a station.
- `syncPrepVisual(stationId, state)`: mirrors prep state — ingredientId and prepared flag. Calls `prepStation.syncFromSimulation`.
- `syncPotVisual(stationId, state)`: updates pot visual (visibility, cooked/raw color) for hob stations.

## Dependencies
- `./HangryHorde11KitchenCourse` — station placements and constants
- `./HangryHorde11PrepStation` — button station visual module
- Three.js (`THREE.Group`, `THREE.PlaneGeometry`, `THREE.MeshStandardMaterial`, `THREE.BoxGeometry`, `THREE.CylinderGeometry`, etc.)

## Rendered scene
- Courtyard floor (shared plane, Y0)
- Station meshes (procedural): ingredient crates, hobs, counters, serving station, return, sink
- Prep station (from HangryHorde11PrepStation)
- Station anchors for central-scene rebind (Map keyed by stationId, populated in `reset()`)

## Usage
Center the visual into the shared scene owner's tree via `root`, then call
`update()` when layout data arrives. Call `reset()` to rebuild after layout reload.

## Sync contract
- `getStationAnchor(stationId)` returns the stable anchor group.
- `syncPrepVisual(stationId, { ingredientId, prepared })`: central scene owner calls this
  with simulation state. Ops owns ingredient identity; visual mirrors state only.
- `syncPotVisual(stationId, { ingredientCount, cooked, present })`: updates hob pot visuals.
- Flow on place: `loadRawVegetable()` → on work: `pressButton()` → on pickup: `takePrepared()`.
- The prep station is registered as `chopping_board` (simKind) in the course.
- No shared-scene edits; only authored visual assumptions.
- No tests, build, lint, or QA executed as instructed.
