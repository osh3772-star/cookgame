# Story 4-1 Street Scene

- Added `Story41StreetVisual.ts` with fixed kitchen floors, road/access, raised upward-flow belts, zebra crossing, traffic signals/cars, and outside restaurant/tree dressing.
- Integrated `setStory41CourseActive` and `setStory41State` in `Kitchen34InteractiveScene`; stations use shared placements/spans, extinguisher placement, shared signal sampler, and existing ingredient GLB clones.
- Car and belt visuals update from caller state/time; no independent clocks. Teardown disposes owned visual resources and removes mounted ingredient clones without disposing shared asset resources.
- The source-pack path recorded in metadata was unavailable in this worker's filesystem; used `story41-reference-notes.md` and the shared Story41 course/layout data.
- Implementation complete / verification pending. No tests, typecheck, lint, build, browser QA, or commit performed.
