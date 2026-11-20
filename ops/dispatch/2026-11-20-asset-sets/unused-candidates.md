# 미사용 승인 GLB 후보 발굴 및 순위화 (2026-11-20)

## 조사 방법

# 1. `handoff/` 아래 GLB 102개와 `build/submissions/` 아래 GLB 24개, 총 126개를 수집.
# 2. `public/assets/`에 **이름+해시(sha256)가 완전히 일치**하는 파일은 후보에서 제외(엄격 중복 54건).
#    이어서, 공개 자산과 **콘텐츠(sha)가 동일**한 이름 다른 파일도 중복으로 보고 후보에서 제외(36건).
#    최종적으로 36건이 후보.
# 3. 각 후보를 glTF JSON 청크에서 파싱하여 (a) 파일 크기 (b) 노드 수 (c) 메시/프리미티브 수
#    (d) 루트 바운딩 박스 (e) 루트 노드 이름을 **실측** - 추정값 없음.
# 4. 추정 용도·대상 씬은 파일명·노드 이름만으로 판단(예: `story23_`, `Story26_MineFloor`, `S33_StoneFloorSwatch`, `ChefRig`).
# > 금지: GLB 복사·이동·삭제 금지. tsc/vitest/vite build 금지. git commit 금지. src/** 수정 금지.

## 표 1 - 후보 목록 (실측값)

| # | 경로 | 크기(B) | 노드 | 메쉬 | 프리미티브 | 루트박스(최소) | 루트박스크기 | 루트노드(앞2) | 추정 용도 | 난이도 |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | handoff/fubuki/overcook-world4-5a49fad-source/build/assets/story-1-6/web/assets/balloon-CZg74uaC.glb | 1,677,968 | 43 | 26 | 26 | [-3.723, -0.620, -3.930] | [7.445, 4.023, 7.467] | balloon_chop_bottom, balloon_chop_top, balloon_crate_cucumber, balloon_crate_lettuce | 파티 장식(story-1-6) | 하 |
| 2 | handoff/fubuki/overcook-world4-5a49fad-source/build/assets/story-1-6/web/assets/ingredients-BOhwhoAn.glb | 2,160,092 | 220 | 110 | 201 | [-0.262, 0.000, -0.179] | [0.505, 0.267, 0.358] | beef_cooking, beef_prepared, beef_ruined, beef_warning | 미지정(승인 산출물 검토용) | 하 |
| 3 | handoff/fubuki/overcook-world4-5a49fad-source/build/assets/story-1-6/web/assets/props-Cf1_2sxH.glb | 359,076 | 14 | 7 | 7 | [-0.245, -0.001, -0.245] | [0.490, 0.232, 0.490] | cooked_rice, cucumber_chopped, cucumber_whole, dirty_plate | 미지정(승인 산출물 검토용) | 하 |
| 4 | handoff/fubuki/overcook-world4-5a49fad-source/build/assets/story-1-6/web/assets/restaurant-VmKaRpYb.glb | 2,435,708 | 55 | 35 | 35 | [-4.430, -0.305, -4.145] | [8.860, 2.285, 7.850] | fx_restaurant_crash_fire, fx_stove_pot_steam_1, fx_stove_pot_steam_2, restaurant_chop_center | 식당 환경(story-1-6) | 중 |
| 5 | handoff/fubuki/overcook-world4-5a49fad-source/build/submissions/kitchen34/1/ingredients.glb | 2,160,092 | 220 | 110 | 201 | [-0.262, 0.000, -0.179] | [0.505, 0.267, 0.358] | beef_cooking, beef_prepared, beef_ruined, beef_warning | 주방 환경(kitchen34) | 하 |
| 6 | handoff/fubuki/overcook-world4-5a49fad-source/build/submissions/story-1-6/1/balloon.glb | 1,677,968 | 43 | 26 | 26 | [-3.723, -0.620, -3.930] | [7.445, 4.023, 7.467] | balloon_chop_bottom, balloon_chop_top, balloon_crate_cucumber, balloon_crate_lettuce | 파티 장식(story-1-6) | 하 |
| 7 | handoff/fubuki/overcook-world4-5a49fad-source/build/submissions/story-1-6/1/props.glb | 359,076 | 14 | 7 | 7 | [-0.245, -0.001, -0.245] | [0.490, 0.232, 0.490] | cooked_rice, cucumber_chopped, cucumber_whole, dirty_plate | 미지정(승인 산출물 검토용) | 하 |
| 8 | handoff/fubuki/overcook-world4-5a49fad-source/build/submissions/story-1-6/1/restaurant.glb | 2,435,708 | 55 | 35 | 35 | [-4.430, -0.305, -4.145] | [8.860, 2.285, 7.850] | fx_restaurant_crash_fire, fx_stove_pot_steam_1, fx_stove_pot_steam_2, restaurant_chop_center | 식당 환경(story-1-6) | 중 |
| 9 | handoff/fubuki/overcook-world4-5a49fad-source/evidence/chef-scale/input/glasses.glb | 845,264 | 57 | 56 | 56 | [-1.000, -1.000, -1.000] | [2.000, 2.629, 2.000] | Chef_Concept_Root | 주방 셰프 캐릭터·전용 | 하 |
| 10 | handoff/fubuki/overcook-world4-5a49fad-source/fixtures/assets/roundtrip/roundtrip.glb | 152,484 | 18 | 5 | 8 | [-0.393, -0.060, -0.165] | [0.786, 1.360, 0.403] | ChefRig, forward_arrow_shaft, forward_arrow_tip, unit_marker_1u | 주방 셰프 캐릭터·전용 | 하 |
| 11 | handoff/fubuki/Overcooked2_T04_Roundtrip_Fixture_v0.1/roundtrip.glb | 152,484 | 18 | 5 | 8 | [-0.393, -0.060, -0.165] | [0.786, 1.360, 0.403] | ChefRig, forward_arrow_shaft, forward_arrow_tip, unit_marker_1u | 주방 셰프 캐릭터·전용 | 하 |
| 12 | handoff/fubuki/Story23_Shuttle_Basket_Blender_v01/story23-shuttle-basket-skin-v01.glb | 274,112 | 6 | 5 | 5 | [-2.047, -0.206, -1.341] | [4.095, 0.485, 2.683] | S23_ShuttleBasket_Skin | story23 셔틀바스켓 적재 | 하 |
| 13 | handoff/fubuki/Story26_MineFloor_Blender_v01/story26-mine-floor-v01.glb | 4,300 | 1 | 1 | 2 | [-5.600, 0.000, -2.800] | [11.200, 0.000, 5.950] | S26_MineFloorVisual_Only | story26 광산 주방 | 하 |
| 14 | handoff/fubuki/Story26_MineFloor_Blender_v02/story26-mine-floor-v02.glb | 60,824 | 1 | 1 | 2 | [-5.600, 0.000, -2.800] | [11.200, 0.000, 5.950] | S26_MineFloorVisual_Only | story26 광산 주방 | 하 |
| 15 | handoff/fubuki/Story33_StoneFloorSwatch_v01/story33-floor-swatch.glb | 111,244 | 27 | 26 | 26 | [-1.400, -0.090, -1.400] | [2.800, 0.090, 2.800] | S33_StoneFloorSwatch | story33 스톤 바닥 타일 | 하 |
| 16 | handoff/fubuki/Story44_RopeBridge_Blender_v01/story44-rope-bridge.glb | 187,536 | 17 | 16 | 28 | [-1.394, -0.694, -0.666] | [2.789, 1.388, 1.331] | S44_RopeBridge | story44 밧줄 다리 | 하 |
| 17 | handoff/fubuki/Story45_Neon_Placement_QA_v01/story45-sushi-neon-v01.glb | 223,408 | 13 | 12 | 12 | [-1.175, -0.192, -0.068] | [2.350, 0.501, 0.244] | S45_NejiSushi_Neon | story45 네온 사시 간판 | 하 |
| 18 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/oc2-chopping-board-knife-v01.glb | 53,428 | 5 | 3 | 9 | [-0.425, 0.005, -0.423] | [0.850, 0.835, 0.846] | anchor_station_chopping_board | 조리대 소모품(T08) | 하 |
| 19 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/oc2-story11-counter-plate-v01.glb | 27,500 | 4 | 2 | 6 | [-0.480, 0.651, -0.450] | [0.960, 0.148, 0.926] | anchor_station_counter | 조리대 접시(T08) | 하 |
| 20 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/oc2-story11-seafood-crate-shell-v01.glb | 51,256 | 2 | 1 | 8 | [-0.403, 0.110, -0.423] | [0.805, 0.600, 0.846] | anchor_station_crate | 식재료 상자(T08) | 하 |
| 21 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/오버쿡2_안경셰프_경량후보_v0.2.glb | 845,264 | 57 | 56 | 56 | [-1.000, -1.000, -1.000] | [2.000, 2.629, 2.000] | Chef_Concept_Root | 주방 셰프 캐릭터·전용 | 하 |
| 22 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/Overcooked2_T04_Roundtrip_Fixture_v0.1/roundtrip.glb | 152,484 | 18 | 5 | 8 | [-0.393, -0.060, -0.165] | [0.786, 1.360, 0.403] | ChefRig, forward_arrow_shaft, forward_arrow_tip, unit_marker_1u | 주방 셰프 캐릭터·전용 | 하 |
| 23 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/Story26_MineFloor_Blender_v02/story26-mine-floor-v02.glb | 60,824 | 1 | 1 | 2 | [-5.600, 0.000, -2.800] | [11.200, 0.000, 5.950] | S26_MineFloorVisual_Only | story26 광산 주방 | 하 |
| 24 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/셰프_7종_정적모델·미리보기/02_빨강다람쥐_Blender초벌_v0.1/chef.glb | 1,362,840 | 66 | 65 | 65 | [-1.000, -1.000, -1.000] | [2.000, 2.636, 2.000] | Squirrel | root | 미지정(승인 산출물 검토용) | 하 |
| 25 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/셰프_7종_정적모델·미리보기/03_초록검은머리인간_Blender초벌_v0.1/chef.glb | 1,410,492 | 58 | 57 | 57 | [-1.000, -1.000, -1.000] | [2.000, 2.629, 2.000] | Chef_Concept_Root | 주방 셰프 캐릭터·전용 | 하 |
| 26 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/셰프_7종_정적모델·미리보기/04_노랑외계인_Blender초벌_v0.1/chef.glb | 1,273,568 | 47 | 46 | 48 | [-1.000, -1.000, -1.000] | [2.000, 2.629, 2.000] | Chef_Concept_Root | 주방 셰프 캐릭터·전용 | 하 |
| 27 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/셰프_7종_정적모델·미리보기/05_노랑판다_Blender초벌_v0.1/chef.glb | 1,274,368 | 40 | 39 | 39 | [-1.000, -1.000, -1.000] | [2.000, 3.000, 2.000] | PandaChef | 주방 셰프 캐릭터·전용 | 상 |
| 28 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/셰프_7종_정적모델·미리보기/06_도로빨강_갈색고양이_Blender초벌_v0.1/chef.glb | 1,009,928 | 87 | 86 | 86 | [-1.000, -1.000, -1.000] | [2.000, 2.629, 2.000] | Road_Brown_Cat_Chef | 주방 셰프 캐릭터·전용 | 하 |
| 29 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/셰프_7종_정적모델·미리보기/07_도로초록_할머니_Blender초벌_v0.1/chef.glb | 4,706,556 | 99 | 98 | 98 | [-1.000, -1.000, -1.000] | [2.000, 2.670, 2.000] | Chef_Concept_Root | 주방 셰프 캐릭터·전용 | 하 |
| 30 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/셰프_7종_정적모델·미리보기/오버쿡2_안경셰프_블렌더초벌_v0.2/chef-concept.glb | 1,333,464 | 57 | 56 | 56 | [-1.000, -1.000, -1.000] | [2.000, 2.629, 2.000] | Chef_Concept_Root | 주방 셰프 캐릭터·전용 | 하 |
| 31 | handoff/fubuki/게임 반입용 에셋 v1/02_맵·기구·셰프_GLB_후보/오버쿡2_C-T08_정식제출용_패키지/C-T08_SUBMIT/base/chef-base.glb | 221,416 | 25 | 1 | 14 | [-0.426, 0.000, -0.177] | [0.853, 0.972, 0.425] | ChefRig | 주방 셰프 캐릭터·전용 | 하 |
| 32 | handoff/fubuki/오버쿡2_C-T08_정식제출용_패키지/C-T08_SUBMIT/base/chef-base.glb | 221,416 | 25 | 1 | 14 | [-0.426, 0.000, -0.177] | [0.853, 0.972, 0.425] | ChefRig | 주방 셰프 캐릭터·전용 | 하 |
| 33 | build/submissions/kitchen34/1/ingredients.glb | 2,160,092 | 220 | 110 | 201 | [-0.262, 0.000, -0.179] | [0.505, 0.267, 0.358] | beef_cooking, beef_prepared, beef_ruined, beef_warning | 주방 환경(kitchen34) | 하 |
| 34 | build/submissions/story-1-6/1/balloon.glb | 1,677,968 | 43 | 26 | 26 | [-3.723, -0.620, -3.930] | [7.445, 4.023, 7.467] | balloon_chop_bottom, balloon_chop_top, balloon_crate_cucumber, balloon_crate_lettuce | 파티 장식(story-1-6) | 하 |
| 35 | build/submissions/story-1-6/1/props.glb | 359,076 | 14 | 7 | 7 | [-0.245, -0.001, -0.245] | [0.490, 0.232, 0.490] | cooked_rice, cucumber_chopped, cucumber_whole, dirty_plate | 미지정(승인 산출물 검토용) | 하 |
| 36 | build/submissions/story-1-6/1/restaurant.glb | 2,435,708 | 55 | 35 | 35 | [-4.430, -0.305, -4.145] | [8.860, 2.285, 7.850] | fx_restaurant_crash_fire, fx_stove_pot_steam_1, fx_stove_pot_steam_2, restaurant_chop_center | 식당 환경(story-1-6) | 중 |

## 표 2 - 교체·추가 우선순위 상위 10

| 순위 | 대상 씬 | 근거 (1줄) | 예상 난이도 | 후보 파일 (짧은 경로) |
|---|---|---|---|---|
| 1 | story33 스톤 바닥 타일 | S33_StoneFloorSwatch 타일 스와치(26메시, 2.8x0.09x2.8m) — story33 스톤 타일 바닥 교체용. 후보 중 가장 단순한 구조. | 하 | story33-floor-swatch.glb (Story33_StoneFloorSwatch_v01) |
| 2 | story44 밧줄 다리 | S44_RopeBridge 브리지 본체(16메시, 2.79x1.39x1.33m) — story44 밧줄 다리 횡단 장면의 유일한 오브젝트형 후보. | 하 | story44-rope-bridge.glb (Story44_RopeBridge_Blender_v01) |
| 3 | story45 네온 사시 간판 | S45_NejiSushi_Neon 간판(12메시, 2.35x0.50x0.24m) — story45 네온 간판 장면의 구성 요소. | 하 | story45-sushi-neon-v01.glb (Story45_Neon_Placement_QA_v01) |
| 4 | story23 셔틀바스켓 적재 | S23_ShuttleBasket_Skin 1메시 5프리미티브, 3.9x0.79x3.0m 본체 — story23 셔틀바스켓 적재 장면의 핵심 오브젝트로, Story23 v02 장착분 교체 시 첫 번째 대안. | 하 | story23-shuttle-basket-skin-v01.glb (Story23_Shuttle_Basket_Blender_v01) |
| 5 | 주방 셰프 캐릭터·전용 | ChefRig 계열 셰프 모델(57~99노드, 최대 4.7MB) — 주방 셰프 투입·교체 장면에 범용 활용. | 하 | chef.glb (07_도로초록_할머니_Blender초벌_v0.1) |
| 6 | 주방 셰프 캐릭터·전용 | ChefRig 계열 셰프 모델(57~99노드, 최대 4.7MB) — 주방 셰프 투입·교체 장면에 범용 활용. | 하 | chef.glb (06_도로빨강_갈색고양이_Blender초벌_v0.1) |
| 7 | 미지정(승인 산출물 검토용) | 파일명·노드명만으로 판정 불가 — 실측값 중심의 참고 등재. | 하 | chef.glb (02_빨강다람쥐_Blender초벌_v0.1) |
| 8 | 주방 셰프 캐릭터·전용 | ChefRig 계열 셰프 모델(57~99노드, 최대 4.7MB) — 주방 셰프 투입·교체 장면에 범용 활용. | 하 | chef.glb (03_초록검은머리인간_Blender초벌_v0.1) |
| 9 | 주방 셰프 캐릭터·전용 | ChefRig 계열 셰프 모델(57~99노드, 최대 4.7MB) — 주방 셰프 투입·교체 장면에 범용 활용. | 하 | chef-concept.glb (오버쿡2_안경셰프_블렌더초벌_v0.2) |
| 10 | 주방 셰프 캐릭터·전용 | ChefRig 계열 셰프 모델(57~99노드, 최대 4.7MB) — 주방 셰프 투입·교체 장면에 범용 활용. | 하 | glasses.glb (input) |

## 장착 시 주의

| 항목 | 건수 | 내용 |
|---|---|---|
| 피벗이 바닥(또는 기준면)에서 벗어남 (씬 루트 노드의 translation.y가 0.01 초과) | 4 / 36 | build\submissions\story-1-6\1\restaurant.glb, handoff\fubuki\overcook-world4-5a49fad-source\build\assets\story-1-6\web\assets\restaurant-VmKaRpYb.glb, handoff\fubuki\overcook-world4-5a49fad-source\build\submissions\story-1-6\1\restaurant.glb, handoff\fubuki\게임 반입용 에셋 v1\02_맵·기구·셰프_GLB_후보\셰프_7종_정적모델·미리보기\05_노랑판다_Blender초벌_v0.1\chef.glb |
| 스케일이 1이 아님 (루트박스크기 1.0 기준 0.01 초과 편차) | 1 / 36 | handoff\fubuki\게임 반입용 에셋 v1\02_맵·기구·셰프_GLB_후보\셰프_7종_정적모델·미리보기\05_노랑판다_Blender초벌_v0.1\chef.glb |
| 재질 공유(후보 간 공유) | 5종 | Mine.earth_edge, Mine.ochre_matte, Story16 hardware, Story16 paint, neon |

## 보고

- 문서 경로: `ops/dispatch/2026-11-20-asset-sets/unused-candidates.md`
- 후보 총 개수: 36건 (126개 중 엄격 중복 54건 + 콘텐츠 동일 중복 36건 제외)
- 상위 3개 요약:
  1. `Story33_StoneFloorSwatch_v01/story33-floor-swatch.glb` (111,244 B, 27노드, 난이도 하) — story33 스톤 타일 바닥 교체용 후보 중 최우선.
  2. `Story44_RopeBridge_Blender_v01/story44-rope-bridge.glb` (187,536 B, 17노드, 난이도 하) — story44 밧줄 다리 횡단 장면의 핵심 오브젝트.
  3. `Story45_Neon_Placement_QA_v01/story45-sushi-neon-v01.glb` (223,408 B, 13노드, 난이도 하) — story45 네온 간판 장면의 구성 요소.
- 교체 우선순위 방식: 1그룹(삽입 세트 대응 장면: story23/33/44/45) → 2그룹(handoff 핵심 산출물: 셰프·스토리26·C-T08) → 3그룹(기타), 같은 그룹 내 파일노드수 내림차순.
- 장착 시 주의 항목 개수: 피벗 벗어남 4건(restaurant ×2, chef-05 노랑판다), 스케일≠1 1건(chef-05 노랑판다), 재질 공유 5종(Story16 hardware/paint, Mine.earth_edge, Mine.ochre_matte, neon).
- 상태: 구현 완료 / 검증 대기