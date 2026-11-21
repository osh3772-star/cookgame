# 코스 프리셋 ↔ 레시피/재료 카탈로그 정합성 감사

본 문서는 `Kitchen34PlayController.ts`의 `KITCHEN34_COURSE_PRESETS` 39종이 정의하는 `recipeIds` 및 `crateIngredients`가 실제 카탈로그(`kitchen-catalog-data.ts` 등)에 존재하는지 전수 대조한 보고서입니다.

## 1. 프리셋 39종 정합성 목록

| 프리셋 id | recipeIds 수 | 없는 레시피 | crateIngredients 수 | 없는 재료 | 비고 |
| :--- | :---: | :--- | :---: | :--- | :--- |
| `course_sashimi_sushi_steam` | 6 | 없음 | 6 | 없음 | - |
| `course_salad_burger_fried` | 10 | 없음 | 6 | 없음 | - |
| `course_pasta_burrito_pizza` | 10 | 없음 | 6 | 없음 | - |
| `course_dumpling_pancake_cake` | 8 | 없음 | 6 | 없음 | - |
| `course_all_34_freeplay` | 34 | 없음 | 6 | 없음 | - |
| `course_dlc_blender_smoothie` | 5 | 없음 | 6 | 없음 | 재료 중복(strawberry×2, banana×2) |
| `course_dlc_grill_skewer` | 4 | 없음 | 6 | 없음 | 재료 중복(pineapple×2) |
| `course_dlc_carnival_hotdog_drink` | 7 | 없음 | 6 | 없음 | 재료 중복(hotdog_bun×3, sausage×3) |
| `course_dlc_summer_float` | 4 | 없음 | 6 | 없음 | 재료 중복(ice×2, milk×2) |
| `course_dlc_campfire_smores` | 2 | 없음 | 6 | 없음 | 재료 중복(graham_cracker×2, marshmallow×2) |
| `course_dlc_rotating_pancakes` | 2 | 없음 | 6 | 없음 | 재료 중복(flour×2, egg×2, chocolate×2) |
| `course_dlc_kevin_shuttle` | 3 | 없음 | 6 | 없음 | 재료 중복(flour×2, carrot×2) |
| `course_story_1_1_sashimi` | 2 | 없음 | 6 | 없음 | 재료 중복(fish×3, shrimp×3) |
| `course_story_1_2_sushi` | 1 | 없음 | 6 | 없음 | 재료 중복(rice×2, fish×2, nori×2) |
| `course_story_1_3_sushi_wash` | 2 | 없음 | 6 | 없음 | 재료 중복(rice×2, shrimp×2) |
| `course_story_1_4_sushi_conveyors` | 2 | 없음 | 6 | 없음 | 재료 중복(nori×2, rice×2) |
| `course_story_1_5_pasta` | 1 | 없음 | 6 | 없음 | 재료 중복(tomato×3, pasta×3) |
| `course_story_2_1_river_fry` | 3 | 없음 | 6 | 없음 | 재료 중복(chicken×3, potato×3) |
| `course_story_2_2_sky_pasta` | 2 | 없음 | 6 | 없음 | 재료 중복(beef×2, pasta×2) |
| `course_story_2_3_shuttle_pasta` | 2 | 없음 | 6 | 없음 | 재료 중복(pasta×2, mushroom×2, beef×2) |
| `course_story_2_4_mine_burrito` | 2 | 없음 | 6 | 없음 | 재료 중복(mushroom×2, tortilla×2) |
| `course_story_2_5_mine_burrito` | 2 | 없음 | 6 | 없음 | 재료 중복(tortilla×2, beef×2) |
| `course_story_2_6_mine_burger` | 2 | 없음 | 6 | 없음 | 재료 중복(burger_bun×2, beef×2, cheese×2) |
| `course_story_3_1_castle_pizza` | 1 | 없음 | 6 | 없음 | 재료 중복(pizza_dough×2, tomato×2, cheese×2) |
| `course_story_3_2_castle_portal_burger` | 3 | 없음 | 6 | 없음 | 재료 중복(burger_bun×2, beef×2) |
| `course_story_3_3_castle_orbit_pizza` | 2 | 없음 | 4 | 없음 | - |
| `course_story_3_4_castle_portal_burger` | 4 | 없음 | 5 | 없음 | - |
| `course_story_3_5_river_raft_fried` | 3 | 없음 | 6 | 없음 | 재료 중복(potato×3, chicken×3) |
| `course_story_3_6_mine_kitchen` | 2 | 없음 | 6 | 없음 | 재료 중복(tortilla×2, rice×2) |
| `course_story_4_1_traffic_sushi` | 5 | 없음 | 6 | 없음 | 재료 중복(cucumber×2) |
| `course_story_4_2_raft_kitchen` | 5 | 없음 | 6 | 없음 | 재료 중복(lettuce×2, tomato×2) |
| `course_story_4_3_conveyor_burger` | 3 | 없음 | 6 | 없음 | 재료 중복(burger_bun×2, beef×2) |
| `course_story_4_4_temple_fry` | 3 | 없음 | 6 | 없음 | 재료 중복(chicken×3, potato×3) |
| `course_story_4_5_sushi_kitchen` | 4 | 없음 | 6 | 없음 | 재료 중복(rice×2) |
| `course_story_4_6_mine_burger` | 4 | 없음 | 6 | 없음 | 재료 중복(beef×2) |
| `course_story_5_1_river_fry` | 4 | 없음 | 6 | 없음 | - |
| `course_story_5_2_fire_kitchen` | 4 | 없음 | 6 | 없음 | 재료 중복(burger_bun×2) |
| `course_surf_3_4_wave_beach` | 4 | 없음 | 6 | 없음 | 재료 중복(chicken×2) |
| `course_dlc_hangry_horde_1_1_soup` | 2 | 없음 | 6 | 없음 | 재료 중복(potato×2, onion×2) |

*(※ `course_story_5_1_river_fry`와 `course_story_5_2_fire_kitchen`은 코드상 변수명 `STORY51_COURSE_ID` 및 `STORY52_COURSE_ID`로 선언된 코스의 실제 ID 값입니다.)*

## 2. 레시피 및 재료 참조 정합성 검증

1. **레시피 참조 정합성 (프리셋 → 카탈로그)**
   - 39개 프리셋이 참조하는 모든 `recipeIds`가 베이스 레시피(34종), DLC 레시피(26종), 호드 레시피(2종) 카탈로그에 100% 온전히 존재합니다.
   - 없는 레시피를 참조하는 프리셋: **0개**

2. **재료 참조 정합성 (프리셋 → 카탈로그)**
   - 39개 프리셋이 참조하는 모든 `crateIngredients`가 53종의 재료 카탈로그(`ALL_53_INGREDIENTS`)에 100% 온전히 존재합니다.
   - 없는 재료를 참조하는 프리셋: **0개**

3. **역방향 미참조 레시피 (카탈로그 → 프리셋)**
   - 카탈로그에 정의되어 있으나 39개 프리셋 중 어디에서도 사용하지 않는 레시피는 총 **4개**입니다.
     - `cny.hotpot.shrimp_single` (새우 훠궈 싱글 - 중국 춘절 DLC 후보)
     - `cny.hotpot.shrimp_double` (새우 훠궈 더블 - 중국 춘절 DLC 후보)
     - `horde.pie.apple_blackberry_conflict` (사과·블랙베리 파이 - 호드 DLC 표기 충돌 검증용 후보)
     - `moon.mooncake.chocolate_candidate` (초콜릿 월병 - 중추절 DLC 카탈로그 후보)

4. **프리셋 내 ID 중복 검증**
   - **`recipeIds` 중복:** 단일 프리셋 내에서 동일한 레시피 ID가 중복 등록된 경우는 **없음(0건)**입니다.
   - **`crateIngredients` 중복:** 여러 프리셋에서 의도적으로 복수의 재료 상자를 맵의 양쪽 구역 등에 분산 배치하기 위해 재료 ID를 중복 등록한 사례가 확인되었습니다. 이는 오류가 아닌 레벨 디자인 의도(예: 1-5의 토마토 3상자, 파스타 3상자)에 따른 정상적인 중복입니다. (비고란에 세부 수량 표기함)

## 3. 요약

- **총 프리셋 수:** 39개
- **없는 레시피 (오류):** 0건
- **없는 재료 (오류):** 0건
- **미참조 레시피 (카탈로그 잉여):** 4개
- **프리셋 내 레시피 중복:** 0건
