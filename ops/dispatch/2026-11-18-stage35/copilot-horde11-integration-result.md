Integrated Hangry Horde 1-1 activation, visual mounting/removal, and simulation-state sync in the shared scene.
Work points are exposed from `HANGRY_HORDE11_STATIONS`; stable visual anchors bind to shared station and selection maps.
`syncFromPlayState` drives prep/pot visual states; parked hob pots use the course visual while held or loose pots remain in the shared entity layer.
Scene code targets OMH-agreed `getStationAnchor`, `syncPrepVisual`, and `syncPotVisual` hooks; their visual-side implementation remains OMH-owned.
Verification pending; no tests, build, QA, or commit performed.
Files: `src/visual/kitchen/Kitchen34InteractiveScene.ts`, `ops/dispatch/2026-11-18-stage35/copilot-horde11-integration-result.md`.
