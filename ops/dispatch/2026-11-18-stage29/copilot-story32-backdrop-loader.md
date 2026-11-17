# Story 3-2 backdrop loader — Copilot

Implement only NEW src/visual/levels/Story32CastleAssetLoader.ts and ops/dispatch/2026-11-18-stage29/copilot-story32-backdrop-loader-result.md. Reuse the conventions of Story31CastleAssetLoader.ts by reading it, without editing it. No scene/controller/app/Course/visual/movement edits; Gemini owns current 3-2 integration. No tests/typecheck/lint/build/browser QA, no commit/push.

Target runtime URL /assets/astra/story32-castle-library-v1.glb; named root S32_CastleLibraryBackdrop only. Astra is authoring this asset now. The file may not exist yet; robust fallback must remain available. Authored game XYZ are already converted once from Blender (x,-gameZ,gameY) to GLB Y-up. Keep root at origin with original transforms; no auto-fit, recenter or extra 90 degree rotation.

Expose constructor/options + readonly root and load state methods/callback consistent with the existing Story31 loader, so Gemini can swap only decorative fallback when loaded. Do not include other exported roots such as REF_* floor/portal aids, CAM_main or LGT_* lights. On a missing named root, treat load as failed and dispose the loaded scene. On success, dispose unused scene resources while retaining all geometry/material/texture references actually used by the selected subtree. Preserve shared resources safely. Do not hide or remove gameplay floor, bridge, portal or station meshes. Loader only owns its imported root. Late loader completion after dispose must release its resources. Dispose idempotently. No retry loop, timers, RAF or network requests beyond GLTFLoader's single load.

Report API and required one-time visual integration hook; no claims that the future GLB has been seen or game rendering verified.
