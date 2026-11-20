# Overcooked! 2 본편 34종 재료·조리도구 5단계 시각 및 PBR 재질 명세 (`D-Next 1`)

- **작성 팀:** `Gemini D (Visual Design Lead) + W (Web Runtime Lead)`
- **기준 명세:** [`Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md`](Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md) · [`kitchen-catalog-data.ts`](../../src/visual/kitchen/kitchen-catalog-data.ts)
- **연동 모듈:** [`KitchenVisualBridge.ts`](../../src/visual/kitchen/KitchenVisualBridge.ts) (`INGREDIENT_5STATE_PALETTE`) · [`MaterialPresetApplier.ts`](../../src/visual/lighting/MaterialPresetApplier.ts) (`T21`)

---

## 1. 기본 22종 재료 5단계 상태 시각 규칙 (`whole` → `prepared` → `cooking` → `warning` → `ruined`)

원작 가독성 및 `D/D04` 색·명암·실루엣 분리 원칙(단일 회색 붕괴 금지, Principled BSDF Base Color 직접 반영)에 따라 모든 재료는 색상 + 거칠기(`roughness`) + 비색상 스케일 큐(`scale`: 손질 시 납작/세분화 실루엣, 경고 시 팽창 펄스, 탄 상태 시 수축·무광 탄화)를 동시에 가집니다.

| 상태 (`VisualState5`) | 거칠기 / 금속도 | 실루엣·스케일 큐 (`scale`) | 런타임 이벤트 연계 (`M` FX) |
|---|---|---|---|
| `whole` (초기 원형) | 재료 고유 0.45~0.75 / `0.0` | `[1.0, 1.0, 1.0]` | 상자 픽업 `PickupCommitted` |
| `prepared` (손질 완료) | +0.05 (단면 노출) / `0.0` | `[1.12, 0.58, 1.12]` (도마 썰림·납작 단면) | `PreparationCompleted` → `chop_chips` |
| `cooking` (가열/혼합 중) | -0.08 (수분·유분 광택) / `0.0` | `[1.04, 0.85, 1.04]` | `ProcessStarted` → `pot_steam` / `ProcessCompleted` |
| `warning` (과열 경고) | `0.82` / `0.05` (주황·암갈색 변색) | `[1.08, 0.92, 1.08]` (경고 점멸 대상) | `ProcessWarning` → 경고 연기·연속 펄스 |
| `ruined` (탄/폐기) | `0.95` / `0.0` (무광 숯 검정 `#241e1c`) | `[0.82, 0.48, 0.82]` (수축·탄화) | `FoodRuined` → 소화기/쓰레기통 안내 |

### 본편 22종 원형 색상 (`whole` BaseColor 기준, [`KitchenVisualBridge.ts`](../../src/visual/kitchen/KitchenVisualBridge.ts)와 1:1 동기화)
- `fish` (`#6fa8dc`), `shrimp` (`#f28482`), `rice` (`#f7f4ea`), `nori` (`#1f3a2e`), `lettuce` (`#4ca64c`), `tomato` (`#d63b2f`), `cucumber` (`#2d7a47`)
- `pasta` (`#e9c46a`), `beef` (`#8b2635`), `chicken` (`#e8a87c`), `mushroom` (`#a68a64`), `potato` (`#c9a26d`), `burger_bun` (`#d48c46`), `cheese` (`#f4c430`)
- `tortilla` (`#ebd59b`), `pizza_dough` (`#f2e2ba`), `pepperoni` (`#b22222`), `flour` (`#faf8f5`), `egg` (`#f4d35e`), `chocolate` (`#4e2a1e`), `honey` (`#e09f1f`), `carrot` (`#ed7d31`)

---

## 2. 본편 34종 확장 스테이션·조리 용기 앵커 & PBR 슬롯 (`Astra E` 반입 계약)

[`KitchenFullCatalogSandbox.ts`](../../src/visual/kitchen/KitchenFullCatalogSandbox.ts)는 아래 앵커 이름·용기 루트 ID와 정확히 일치하는 노드를 외부 GLB에서 탐색하며, 일치 시 절차형 폴백 메쉬를 자동으로 숨기고 외부 메쉬를 장착합니다.

### 2.1 스테이션 앵커 ID (12종)
`anchor_station_crate`, `anchor_station_counter`, `anchor_station_chopping_board`, `anchor_station_hob`, `anchor_station_pan_hob`, `anchor_station_deep_fryer`, `anchor_station_oven`, `anchor_station_stand_mixer`, `anchor_station_steamer`, `anchor_station_serving`, `anchor_station_return`, `anchor_station_sink`

### 2.2 용기·식기 루트 ID (9종) & `T21` 재질 매핑
| 용기 루트 ID | 용도 (Ch. 7) | 권장 `material-presets.json` 슬롯 |
|---|---|---|
| `plate` | 주 배식 접시 (1회용 아님, `cleanState` 순환) | `mat_ceramic_plate` (`#F5F4F0`, roughness `0.25`) |
| `bowl` | 일부 혼합·수프/서브 그릇 | `mat_ceramic_plate` |
| `mug` / `cup` | 음료·플로트/커피 계열 (`DLC`) | `mat_ceramic_plate` |
| `platter` | 대형 합본/로스트 접시 | `mat_ceramic_plate` / `mat_metal_brushed` |
| `pot` | 끓이기 (`boil`: `rice`, `pasta`) | `mat_metal_brushed` (metalness `0.80`, roughness `0.32`) |
| `pan` | 굽기·볶기 (`pan`: `beef`, `chicken`, `fish`, `shrimp`, `tomato`, `mushroom`) | `mat_metal_brushed` |
| `mixing_bowl` | 반죽·혼합 (`mix`: `dumpling`, `pancake`, `cake`) | `mat_metal_brushed` |
| `bamboo_steamer` | 찌기 (`steam`: `fish`, `dumpling`) | `mat_wood_cutting_board` (`#C69363`, roughness `0.60`) |
| `fry_basket` | 튀김 (`deep_fry`: `potato`, `chicken`) | `mat_metal_brushed` |

---

## 3. 외주 산출물 도착 후 4단계 합류 프로토콜 (`Stage A → Stage D`)

1. **Stage A (후부키 `R/C` 도착):** `node build/assets/story-1-6/verify-incoming-packs.mjs --chef-glb <path>` 실행 → `C/T08` 20본·3소켓·`6,000 tris` 확인 및 `computeSocketCounterOffsetAnchor()`(`0.292u` 보정) 적용 → `R` 실측 JSON을 `KitchenMeasurementLoader`(`?measurements=<url>`)로 로드해 `MEASUREMENT_REGISTER_40` 승격(`J6`).
2. **Stage B (`PC Codex O/Q/Astra E/M` 도착):** `Q`의 Story 1-6 + `E/M` 독립 검수 통과 확인 → `O` 정식 `contracts/kitchen-*.ts` 재수출 연결 → `E` 34종 GLB(`KitchenFullCatalogSandbox.mountExternalExpansionGlb`) 폴백 `0` 전환 → `M` 클립·도메인 이벤트 FX 직결.
3. **Stage C (`Gemini D + W` 통합 발행):** `D/T21` 조명·재질 캘리브레이션 확정 → `publish-asset-set.mjs` (`isProxy: false`) 및 `T09~T11`/`T17`/`T20`/`T24-W`/`T25` 승격.
4. **Stage D (`Q / O` 최종 게이트):** `G2(T18)` → `G3(T25)` → `J7` (`K001~K130` & `T30/T31` `G4`) 판정으로 전체 프로젝트 완결.
