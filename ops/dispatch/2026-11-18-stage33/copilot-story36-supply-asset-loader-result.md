# Story 3-6 supply raft asset loader

- Status: implementation complete / verification pending; no QA commands or commit/push run.
- New file: `src/visual/levels/Story36SupplyRaftAsset.ts`.
- Public API: `STORY36_SUPPLY_RAFT_GLB_URL`, `STORY36_SUPPLY_RAFT_NODE_NAME`, `Story36SupplyRaftAsset`, and `loadStory36SupplyRaftAsset(url = STORY36_SUPPLY_RAFT_GLB_URL): Promise<Story36SupplyRaftAsset>`.
- The loader extracts the named nonempty root, preserves world rotation/scale and child transforms while zeroing root translation, strips descendant cameras/lights, and enables mesh shadows.
- Excluded GLB resources are released without touching resources shared with the extracted shell; `dispose()` is idempotent and uses the load-time resource snapshot so later-mounted equipment is not traversed or disposed.
- Missing/empty roots dispose loaded resources and reject with a URL-specific error; no fallback, cache, retry, or animation clock was added.
- Asset URL is `/assets/astra/story36-supply-raft-v1.glb`; GLB authoring and Gemini integration remain external.
