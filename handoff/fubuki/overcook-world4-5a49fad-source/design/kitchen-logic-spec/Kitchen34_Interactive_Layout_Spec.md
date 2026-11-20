# Overcooked! 2 본편 34종 3D 인터랙티브 주방 레이아웃·코스 명세 (`D-Stage 3`)

- **작성 팀:** `Gemini D (Visual Design Lead) + W (Web Runtime Lead)`
- **접속 경로:** `?mode=kitchen34` (`?mode=kitchen34&course=course_sashimi_sushi_steam|...&fubuki=1`)
- **런타임 구현:** [`Kitchen34InteractiveScene.ts`](../../src/visual/kitchen/Kitchen34InteractiveScene.ts) · [`Kitchen34PlayController.ts`](../../src/visual/kitchen/Kitchen34PlayController.ts) · [`FubukiVerificationPanel.ts`](../../src/visual/kitchen/FubukiVerificationPanel.ts)

---

## 1. 외곽 21-스테이션 격자 배치 및 중앙 보행 동선 (`KITCHEN34_BOUNDS`)

중앙 보행 구역(`X: [-2.3, 2.3]`, `Z: [-2.0, 2.0]`)을 완전히 비워 4방향 키보드·터치 이동 충돌을 없애고, 외곽 둘레(`X: [-3.8, 3.8]`, `Z: [-3.2, 3.2]`)에 12종 전체 조리대 유형(`crate`, `counter`, `chopping_board`, `hob`, `pan_hob`, `deep_fryer`, `oven`, `stand_mixer`, `steamer`, `serving`, `return`, `sink`) + 폐기(`trash_bin`)를 1:1 배치합니다.

| 구역 | 스테이션 ID (`stationId`) | 유형 (`equipmentKey` / `simKind`) | 좌표 `[x, 0, z]` | 초기 용기 / 기본 상자 재료 |
|---|---|---|---|---|
| **북쪽 (배식/서빙)** | `k34_serving` | `serving` / `serving_station` | `[0.0, 0, -3.0]` | 배식 컨베이어 (점수·식기 반환 큐) |
| 북동 | `k34_return` | `return` / `return_station` | `[1.2, 0, -3.0]` | 반납 오염 접시 대기 슬롯 |
| 북동 | `k34_sink` | `sink` / `sink` | `[2.4, 0, -3.0]` | 설거지 (`C`키 진행률 바) |
| 북서 | `k34_counter_plate_1` | `counter` / `counter` | `[-1.2, 0, -3.0]` | `plate_1` (`plate`) |
| 북서 | `k34_counter_plate_2` | `counter` / `counter` | `[-2.4, 0, -3.0]` | `plate_2` (`plate`) |
| **서쪽 (재료 상자 6종)** | `k34_crate_1` ~ `k34_crate_6` | `crate` / `ingredient_crate` | `[-3.4, 0, -2.0 ~ +2.2]` | 활성 코스의 핵심 6재료 + 패널에서 22종 즉시 교체 가능 |
| **동쪽 (조리 기구 6종)** | `k34_hob` | `hob` / `hob` | `[3.4, 0, -2.0]` | `pot_1` (`pot`, `boil`) |
| 동쪽 | `k34_pan_hob` | `pan_hob` / `hob` | `[3.4, 0, -1.1]` | `pan_1` (`pan`, `pan`) |
| 동쪽 | `k34_deep_fryer` | `deep_fryer` / `deep_fryer` | `[3.4, 0, -0.2]` | `fry_basket_1` (`fry_basket`, `deep_fry`) |
| 동쪽 | `k34_oven` | `oven` / `oven` | `[3.4, 0, +0.7]` | `oven_plate_1` / `bake` 용기 슬롯 |
| 동쪽 | `k34_stand_mixer` | `stand_mixer` / `stand_mixer` | `[3.4, 0, +1.6]` | `mixing_bowl_1` (`mixing_bowl`, `mix`) |
| 동쪽 | `k34_steamer` | `steamer` / `steamer` | `[3.4, 0, +2.5]` | `bamboo_steamer_1` (`bamboo_steamer`, `steam`) |
| **남쪽 (손질·보조·폐기)** | `k34_board_1`, `k34_board_2` | `chopping_board` / `chopping_board` | `[-1.4, 0, +2.9]`, `[-0.2, 0, +2.9]` | 도마 3타(`chop_impact`) |
| 남쪽 | `k34_counter_prep` | `counter` / `counter` | `[1.0, 0, +2.9]` | `plate_3` (`tray`/`platter` 보조 슬롯) |
| 남쪽 | `k34_trash` | `counter` / `trash_bin` | `[2.2, 0, +2.9]` | 오조립·탄 음식 폐기 (재사용 용기는 빈 상태로 보존) |

---

## 2. 5대 레시피 코스 프리셋 & 22종 재료 전환 (`Kitchen34PlayController`)

1. **`course_sashimi_sushi_steam` (사시미·초밥·생선찜 · `J1·J2`):**
   - 레시피: `base.sashimi.fish`, `base.sashimi.shrimp`, `base.sushi.fish`, `base.sushi.cucumber`, `base.sushi.mixed`, `base.steam.fish`
   - 기본 상자 6종: `fish`, `shrimp`, `rice`, `nori`, `cucumber`, `lettuce`
2. **`course_salad_burger_fried` (샐러드·버거·튀김):**
   - 레시피: `base.salad.lettuce`, `base.salad.tomato`, `base.salad.cucumber`, `base.burger.basic`, `base.burger.cheese`, `base.burger.cheese_lettuce`, `base.burger.lettuce_tomato`, `base.fried.potato`, `base.fried.chicken`, `base.fried.combo`
   - 기본 상자 6종: `lettuce`, `tomato`, `cucumber`, `beef`, `burger_bun`, `cheese` (감자·닭고기는 패널 드롭다운으로 `k34_crate_1` 즉시 변경)
3. **`course_pasta_burrito_pizza` (파스타·부리토·피자):**
   - 레시피: `base.pasta.tomato`, `base.pasta.beef`, `base.pasta.mushroom`, `base.pasta.seafood`, `base.burrito.beef`, `base.burrito.chicken`, `base.burrito.mushroom`, `base.pizza.cheese`, `base.pizza.pepperoni`, `base.pizza.chicken`
   - 기본 상자 6종: `pasta`, `tomato`, `beef`, `tortilla`, `rice`, `pizza_dough`
4. **`course_dumpling_pancake_cake` (만두·팬케이크·케이크 · `J3`):**
   - 레시피: `base.dumpling.beef`, `base.dumpling.carrot`, `base.dumpling.shrimp`, `base.pancake.plain`, `base.pancake.chocolate`, `base.cake.honey`, `base.cake.chocolate`, `base.cake.carrot`
   - 기본 상자 6종: `flour`, `egg`, `honey`, `chocolate`, `carrot`, `beef`
5. **`course_all_34_freeplay` (본편 34종 전수 자유 조리):**
   - `buildBaseCatalog()` 34종 전체 활성화 + 22종 재료 상자 자유 전환

---

## 3. 후부키 전용 실시간 검수·소켓 튜닝 패널 (`FubukiVerificationPanel`)

- **`#btn-kitchen34-toggle-mode`**: Story 1-6 모드 ↔ 본편 34종 인터랙티브 주방(`?mode=kitchen34`) 전환
- **`#select-kitchen34-course`**: 위 5대 레시피 코스 즉시 전환
- **`#select-kitchen34-crate-ing`**: `BASE_22_INGREDIENTS` 22종 중 선택해 `k34_crate_1` 재료를 즉시 교체
- **`#input-fubuki-carry-offset`**: `C/T08` `carry_socket` 높이차(`-0.10u ~ +0.50u`, 기본 `0.292u`)를 슬라이더로 조절하고 `PropAnchorSpec.gripAnchor.position[1]` 및 손 바닥 정합 높이(`0.800u`)를 실시간 확인
- **`#btn-fubuki-run-qa`**: `K052`, `J1~J5`, `Kitchen34AssetLibrary` (`12` 조리대 · `9` 용기 · 폴백 `0`), 후부키 `6/34` 부분 실측 장부 상태를 1클릭 JSON 리포트로 출력
