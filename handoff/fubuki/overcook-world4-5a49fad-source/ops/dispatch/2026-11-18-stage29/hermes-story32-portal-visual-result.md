[Story32PortalVisual] Story 3-2 portal visual 구현 완료
- Title: src/visual/levels/Story32PortalVisual.ts — new reusable decorative portal component
- API: public readonly root: THREE.Group; setSimulationTime(seconds:number):void; flashTransit(seconds:number):void; dispose():void
- Layout: face +Z, origin at floor Y0; DEV width 0.8, height 1.2 (gold oval frame 0.55 radius, 0.13 ring, 1.2 tall)
- Visual layers: dark inset (0.48 cylinder), cyan outer swirl ring, teal inner swirl ring, subtle glow sprite
- Behavior: setSimulationTime rotates gently around Y axis; flashTransit triggers short transit flash; both safe for non-finite seconds (no-op)
- No RAF/interval/Date.now/extra timers; standard Three.js geometry + materials only; no asset download, no shader complexity, no gameplay lights
- dispose() idempotent: each instance owns/disposes its own geometry + materials; root cleared and removed from parent
- git commit/push by Astra; no tests/typecheck/lint/build/browser QA per task
