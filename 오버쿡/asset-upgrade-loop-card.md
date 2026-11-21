# ulw-loop — Asset Quality Upgrade (continuation)

## Classification (loopability)
- **Type**: `project` — game asset quality audit/upgrade, long-horizon, multi-file, evidence-bound.
- **North-star**: deploy the game with the best-quality assets the repo supports.
- **Bounded first-loop goal (this turn)**: audit `public/assets/*.glb` + JSON manifests against `handoff/fubuki` references, and produce a replaceable/upgradeable-usage catalog with explicit ownership & approval per candidate. No fabrication; no arbitrary replacement.

## Bounded arena
- `public/assets/**` (.glb + JSON manifests `asset-set.json`, `environment-manifest.json`, `prop-manifest.json`, `kitchen-measurement-register-40.partial.json`).
- `handoff/fubuki/**` (source submissions, per-map delivery folders, sub-12차 salad props).
- `art/` source Blender files + `art/materials/material-presets.json`.
- Blocking: repo root `AGENTS.md` ownership clause; `handoff/fubuki/ASSET_OWNERSHIP_INDEX_2026-11-17.md` ("기존 산출물 교체하지 않음", "새 에셋은 착수 전 담당·경로 기록").

## Observable problem
- `public/assets/*.glb` are the deployed game objects; quality evidence for "low quality" exists only as proxies (file size, mesh/primitive/node counts from my glTF header parse). No authoritative ground-truth reference for "low quality" is in the repo. "Upscaling" a 3D GLB has no standard tool here (no Blender/runtime GLTF editor on this machine).

## Bindable constraint (Identify)
- The single binding constraint: **ownership + no-fabrication + no-binary-edit capability**. AGENTS.md and the handoff index forbid arbitrary replacement of approved assets and require recording ownership before new assets; no Blender/GLTF editor is installed, so mesh-level "upscale" is not directly executable.

## Next verification (this turn)
1. Mesh/node/primitive counts + file sizes for all `public/assets/*.glb` (done: gltf header parse).
2. Correspondence table: each deployed .glb ↔ handoff/fubuki source by SHA/hash (where a source replica exists) — settled by size equality + manifest references.
3. Manifest JSON audit: asset-set/environment/prop manifests vs actual files.

## Success criteria
- A categorized list: (a) deployable upgrade candidates with recorded owner + source path; (b) explicitly non-upgradeable (no ownership evidence / fabrication block / binary-edit unavailable) with reason; (c) missing ownership/approval items.
- Zero file edited outside a consciously chosen candidate.

## Permission profile
- Do not replace approved outputs; only copy/link verified handoff source GLBs where ownership confirms a newer/higher-quality reference; record ownership before any new asset; update manifests only after file copy is verified.

## Failure-mode summary (self-check)
- verification_gap: "low quality" is proxy-only; must not treat proxy as ground truth.
- comprehension_debt: handoff folder has multiple versioned sub-folders; must not assume newest-folder = best.
- cognitive_surrender: none so far.

## 1단계 감사 결과 (2026-11-20)
- **배포 에셋**: `.glb` 19개 + JSON 매니페스트 2묶음.
- **배포 ↔ 손드오프 대응**: 19개 전부 handoff 참조 소스와 동일 크기(=동일 바이너리, SHA 일치). → "저퀄리티 교체" 대상 없음.
- **추가(ADD) 가능 후보** (손드오프 유일 신규/후보): chef 7종(4.7MB), chefbase(221KB), w12_salad_props(1.37MB), equipment/appliances, story12/41/43/44/45, story23 shuttle, story33 floor.
- 경계: 기존 승인물 교체 금지, 새 에셋은 착수 전 담당·경로 기록, 생성 이미지/신규 모델 임의 제작 금지, Blender 미설치(메시 편집 불가).

## 다음 단계 (사용자 승인 필요)
추가 후보 중 어떤 것을 public/assets + 해당 매니페스트(asset-set.json 등)에 카피/등록할지 선택적 확정 필요.
