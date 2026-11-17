# D04 · T21 재질·조명 및 GLB PBR 색상 보정 명세 (`design/target-scene/t21-look-lighting-calibration.md`)

- **작성:** `D — 비주얼 설계 리드` (Gemini)
- **연동 파일:** `config/look.json`, `art/materials/material-presets.json`, `src/visual/lighting/KitchenLighting.ts`, `src/visual/lighting/MaterialPresetApplier.ts`

## 1. GLB 내보내기 PBR Base Color 체크리스트 (`T04` 관찰 교훈 반영)

`T04` 검수([G1/result.json](../../evidence/T04-roundtrip/G1/result.json))에서 확인된 `SIX_VIEWPORT_COLORS_TO_ONE_GLB_PBR_BASE_COLOR` 현상을 `T08`/`T12`/`T13`/`T14` 정식 자산에서 재발 방지하기 위한 제작·검수 규칙:

1. **Principled BSDF 필수 연결:** Blender 오브젝트 Viewport Display Color가 아니라 셰이더 노드의 `Principled BSDF → Base Color`에 색상/텍스처를 직접 연결하고 glTF Exporter PBR 머티리얼 내보내기를 활성화한다.
2. **인스턴스 색상 분리 유지:** 셰프는 팀 색상 재킷/단추 부위에 `mat_chef_cloth_tint` 슬롯을, 공통 피부·모자·신발 부위에 `mat_chef_shared_base` 슬롯을 분리 적용한다.
3. **자동 회귀 검출 (`CandidateChefInspector`):** 웹 로더 검사 시 `distinctBaseColorHexes.length <= 1`이면 `hasCollapsedSingleGreyMaterial: true` 경고를 발생시켜 색상 누락을 즉시 식별한다.

## 2. 런타임 공통 재질 프리셋 매핑 (`MaterialPresetApplier.ts`)

`art/materials/material-presets.json`의 9개 표준 슬롯을 `KitchenLighting` (`NeutralToneMapping`, 노출 `1.05`, `Key Light #FFF6E8 1.85`, `Hemi #EBF3FF / #C7B299 0.90`) 환경에서 아래 기준으로 정규화한다:

| 재질 슬롯 | Base Color | Roughness | Metalness | 적용 대상 |
|---|---|---:|---:|---|
| `mat_fabric_matte` | 모델 원본 유지 | `0.85` | `0.00` | 셰프 앞치마·모자·복장 |
| `mat_skin_stylized` | 모델 원본 유지 | `0.70` | `0.00` | 셰프 얼굴·손·귀 |
| `mat_wood_counter_top` | `#D7B38C` | `0.58` | `0.00` | 조리대 상판 (명도 우위 확보) |
| `mat_wood_counter_body` | `#8F6543` | `0.65` | `0.00` | 조리대 몸통 (상판과 대비) |
| `mat_wood_cutting_board` | `#C69363` | `0.60` | `0.00` | 도마 표면 |
| `mat_ceramic_plate` | `#F5F4F0` | `0.25` | `0.00` | 접시 |
| `mat_metal_brushed` | `#C4CBD0` | `0.32` | `0.80` | 칼날·싱크 수도꼭지 |
| `mat_floor_tile_light` / `_dark` | `#C8BFB2` / `#B9B0A2` | `0.78` | `0.00` | `10×8` 바닥 (저대비 배경 유지) |
