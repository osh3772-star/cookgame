# D 분야 2단계 설계서 (`T07` 실측 정합 · `D04` 목표 확정 · `T21` PBR 보정 기준, `T03-v0.1`)

- **문서 소유:** `D — 비주얼 설계 리드` (Gemini / Antigravity)
- **기반 근거:** `contracts/visual-contract.json`, `evidence/T04-roundtrip/G1/result.json`, `evidence/chef-scale/model-readiness.json`, `config/{camera,look}.json`, `art/materials/material-presets.json`

---

## 1. `G1 → T07` 회색 주방 & 카메라 4뷰포트 확정 준비 (`design/map/t07-camera-greybox-report.md`)

- `T07` 절차적 회색 주방([kitchen-grey.json](../../fixtures/kitchen-grey.json))과 `E` 파일럿 주방(`build/submissions/E-layout-pilot/1/kitchen.glb`)은 모두 `D03` 좌표(`10×8` 격자, 상판 `Y = 0.80u`, 도마 `work_point = [-1.5, 0.84, -0.42]`, 조리대 투척점 `[1.5, 0.80, -0.5]`, 바닥 투척점 `[1.5, 0.0, 2.0]`)에 정렬된다.
- 4개 기준 뷰포트(`1280×720`, `1024×768`, `768×1024` 상단 74%, `390×844` 상단 74%)에서 주방 외곽 바운딩 8모서리가 모두 안전 NDC 안에 들어오며, 남/동쪽 0.15u 낮은 림 덕분에 손·칼·재료 가림이 발생하지 않는다.
- `C`의 `T04` 수락 및 `Q`의 `T06`/`G1` 판정이 기록되는 즉시 `T07`을 `ACCEPTED`로 전환한다.

---

## 2. `D04` & `T21` PBR Base Color·재질 프리셋 보정 기준 (`design/target-scene/t21-look-lighting-calibration.md`)

- **발견된 1단계 리스크 (`evidence/T04-roundtrip/G1/result.json` `material_fidelity`):**
  - `T04` `roundtrip.glb` 검사 결과 Blender 뷰포트 표시 색 6종이 glTF 내보내기 시 Principled BSDF Base Color로 연결되지 않아 단일 회색(`SIX_VIEWPORT_COLORS_TO_ONE_GLB_PBR_BASE_COLOR`)으로 뭉쳤다.
- **2단계 제작·보정 규칙 (`T08`·`T12`·`T13`·`T14`·`T21` 공통):**
  1. `C`·`E`의 모든 `.blend` 재질은 Viewport Display Color가 아니라 반드시 **Principled BSDF Base Color (또는 SRGB 텍스처 + `mat_chef_cloth_tint`/`mat_chef_shared_base` 슬롯)**로 작성해 내보낸다.
  2. 웹 `W`는 입고 셰프 검사기(`CandidateChefInspector`)에서 `hasCollapsedSingleGreyMaterial`을 자동 판정하고, [MaterialPresetApplier.ts](../../src/visual/lighting/MaterialPresetApplier.ts)로 [material-presets.json](../../art/materials/material-presets.json)의 9개 표준 슬롯(`mat_wood_counter_top`, `mat_wood_counter_body`, `mat_wood_cutting_board`, `mat_ceramic_plate`, `mat_metal_brushed`, `mat_floor_tile_light`, `mat_floor_tile_dark`, `mat_fabric_matte`, `mat_skin_stylized`) PBR 값(`roughness`, `metalness`, `baseColor`)을 런타임 정합한다.
  3. 셰프 외형 실루엣은 `DEC-D-004`(`chef-scale` 실측)에 따라 `1.30~1.36u`(`~62px @1280×720`) 및 하늘색 모자 굴곡·주황 머리 대비를 기준으로 `T21` 최종 조명(`NeutralToneMapping`, `exposure = 1.05`, 주광 1개 + 반구광 0.90) 아래 검수한다.
