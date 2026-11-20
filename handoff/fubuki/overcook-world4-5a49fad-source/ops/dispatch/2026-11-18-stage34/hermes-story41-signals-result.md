# Hermes — Story 4-1 traffic lights signals

## File created
- `src/visual/levels/Story41TrafficLights.ts`

## Public API (exact)
- `export function sampleStory41TrafficLights(elapsedSeconds: number): Story41TrafficLightState`
  - Returns `{ northbound: 'green'|'red', southbound: 'green'|'red', phaseProgress: number, phaseRemainingSeconds: number, cycleSeconds: number, currentPhaseSeconds: number }`

## Shared import sources
- `Story41KitchenCourse` export: `STORY41_TRAFFIC_LIGHT_POSITIONS_DEV` (positions: West [-2.4,0,-1.4] @ 1.7m, East [2.4,0,-1.4] @ 1.7m)
- `Story41KitchenCourse` export: `STORY41_TRAFFIC_TIMING_DEV` (lane schedules)
- `Story41KitchenCourse` export: `STORY41_MOVEMENT_BOUNDS_DEV`, `STORY41_ROAD_MARKINGS_DEV` (road geometry context)

## DEV lead/clear times
- `northboundLeadSeconds`: 8.4 (green)
- `northboundClearSeconds`: 8.8 (red)
- `southboundLeadSeconds`: 8.8 (green)
- `southboundClearSeconds`: 8.4 (red)
- Cycle: 17.2 s (8.4 + 8.8), alternating green per direction

## Frozen simulation time
- `setTrafficLightFrozenSeconds(seconds: number | null)` — sets a frozen clock; null resumes live time.
- `sampleStory41TrafficLights()` uses frozen time if set, else caller's `elapsedSeconds`.

## Status
- Implemented / pending verification (no tests/build/lint/QA/compile by this worker; Gemini owns scene placement, Copilot owns teleport mechanics)
