# 에셋 세트 노드 인벤토리 (2026-11-20)

glTF JSON 청크를 실제 파싱해 수집한 값이다. 단위는 미터(m). 괄호는 3단계까지 표기한 트리.

## w12-salad-equipment-v0.1 (Set A)

| 파일 | (a) 크기(bytes) | (b) 루트 노드 | (c) 노드 수 | (d) 메시/프리미프라이빗数 | (e) min(x,y,z) | (f) size(dx,dy,dz) |

| appliances.glb | 1,010,612 | anchor_station_blender, anchor_station_drink_dispenser, anchor_station_grill, anchor_station_sauce_dispenser, anchor_station_trash_bin, bellows, blender_pitcher, coal_bucket, fire_extinguisher, fuel_bucket, wood_log | 56 | 11 / 68 | [-0.540, 0.000, -0.380] | [1.080, 1.261, 0.787] |
| equipment.glb | 912,788 | anchor_station_chopping_board, anchor_station_counter, anchor_station_crate, anchor_station_deep_fryer, anchor_station_hob, anchor_station_oven, anchor_station_pan_hob, anchor_station_return, anchor_station_serving, anchor_station_sink, anchor_station_stand_mixer, anchor_station_steamer, bamboo_steamer, bowl, combo_tray, cup, fry_basket, mixing_bowl, mug, pan, plate, platter, pot | 46 | 23 / 98 | [-0.480, 0.000, -0.452] | [0.960, 1.081, 0.928] |
| w12_salad_props.glb | 1,369,600 | lettuce_whole, lettuce_chopped, tomato_whole, tomato_chopped, cucumber_whole, cucumber_chopped, chopping_board_surface, knife, plate | 9 | 9 / 9 | [-0.220, -0.005, -0.108] | [0.440, 0.202, 0.217] |

### 노드 트리 (상위 3단계, Set A)

#### appliances.glb

```
anchor_station_blender
  anchor_station_blender > anchor_station_blender_surface
  anchor_station_blender > blender_pitcher_dock
  anchor_station_blender > blender_restAnchor
  anchor_station_blender > blender_workPoint
anchor_station_drink_dispenser
  anchor_station_drink_dispenser > anchor_station_drink_dispenser_surface
  anchor_station_drink_dispenser > drink_dispenser_restAnchor
  anchor_station_drink_dispenser > drink_dispenser_soda_cherry
  anchor_station_drink_dispenser > drink_dispenser_soda_green
  anchor_station_drink_dispenser > drink_dispenser_soda_orange
  anchor_station_drink_dispenser > drink_dispenser_soda_red
  anchor_station_drink_dispenser > drink_dispenser_soda_yellow
  anchor_station_drink_dispenser > drink_dispenser_workPoint
anchor_station_grill
  anchor_station_grill > anchor_station_grill_surface
  anchor_station_grill > grill_fuel_bed
  anchor_station_grill > grill_restAnchor
  anchor_station_grill > grill_workPoint
anchor_station_sauce_dispenser
  anchor_station_sauce_dispenser > anchor_station_sauce_dispenser_surface
  anchor_station_sauce_dispenser > sauce_dispenser_ketchup
  anchor_station_sauce_dispenser > sauce_dispenser_mustard
  anchor_station_sauce_dispenser > sauce_dispenser_restAnchor
  anchor_station_sauce_dispenser > sauce_dispenser_workPoint
anchor_station_trash_bin
  anchor_station_trash_bin > anchor_station_trash_bin_surface
  anchor_station_trash_bin > trash_bin_restAnchor
  anchor_station_trash_bin > trash_bin_workPoint
bellows
  bellows > bellows_grip_hand_r_socket
  bellows > bellows_nozzle
  bellows > bellows_restAnchor
  bellows > bellows_surface
blender_pitcher
  blender_pitcher > blender_pitcher_grip_carry_socket
  blender_pitcher > blender_pitcher_restAnchor
  blender_pitcher > blender_pitcher_surface
coal_bucket
  coal_bucket > coal_bucket_grip_carry_socket
  coal_bucket > coal_bucket_restAnchor
  coal_bucket > coal_bucket_surface
fire_extinguisher
  fire_extinguisher > fire_extinguisher_grip_carry_socket
  fire_extinguisher > fire_extinguisher_grip_hand_r_socket
  fire_extinguisher > fire_extinguisher_nozzle
  fire_extinguisher > fire_extinguisher_restAnchor
  fire_extinguisher > fire_extinguisher_surface
fuel_bucket
  fuel_bucket > fuel_bucket_grip_carry_socket
  fuel_bucket > fuel_bucket_restAnchor
  fuel_bucket > fuel_bucket_surface
wood_log
  wood_log > wood_log_grip_carry_socket
  wood_log > wood_log_restAnchor
  wood_log > wood_log_surface
```

#### equipment.glb

```
anchor_station_chopping_board
  anchor_station_chopping_board > anchor_station_chopping_board_surface
anchor_station_counter
  anchor_station_counter > anchor_station_counter_surface
anchor_station_crate
  anchor_station_crate > anchor_station_crate_surface
anchor_station_deep_fryer
  anchor_station_deep_fryer > anchor_station_deep_fryer_surface
anchor_station_hob
  anchor_station_hob > anchor_station_hob_surface
anchor_station_oven
  anchor_station_oven > anchor_station_oven_surface
anchor_station_pan_hob
  anchor_station_pan_hob > anchor_station_pan_hob_surface
anchor_station_return
  anchor_station_return > anchor_station_return_surface
anchor_station_serving
  anchor_station_serving > anchor_station_serving_surface
anchor_station_sink
  anchor_station_sink > anchor_station_sink_surface
anchor_station_stand_mixer
  anchor_station_stand_mixer > anchor_station_stand_mixer_surface
anchor_station_steamer
  anchor_station_steamer > anchor_station_steamer_surface
bamboo_steamer
  bamboo_steamer > bamboo_steamer_surface
bowl
  bowl > bowl_surface
combo_tray
  combo_tray > combo_tray_surface
cup
  cup > cup_surface
fry_basket
  fry_basket > fry_basket_surface
mixing_bowl
  mixing_bowl > mixing_bowl_surface
mug
  mug > mug_surface
pan
  pan > pan_surface
plate
  plate > plate_surface
platter
  platter > platter_surface
pot
  pot > pot_surface
```

#### w12_salad_props.glb

```
lettuce_whole
lettuce_chopped
tomato_whole
tomato_chopped
cucumber_whole
cucumber_chopped
chopping_board_surface
knife
plate
```

### 메시 노드 바운딩 박스 (미터)

| 파일 | 노드 | 바운딩 박스(size) |
|---|---|---|
| appliances.glb | anchor_station_blender_surface | [0.670, 0.963, 0.728] |
| appliances.glb | anchor_station_drink_dispenser_surface | [0.810, 0.342, 0.760] |
| appliances.glb | anchor_station_grill_surface | [0.770, 0.560, 0.720] |
| appliances.glb | anchor_station_sauce_dispenser_surface | [0.670, 0.400, 0.018] |
| appliances.glb | anchor_station_trash_bin_surface | [0.424, 0.210, 0.424] |
| appliances.glb | bellows_surface | [0.107, 0.032, 0.014] |
| appliances.glb | blender_pitcher_surface | [0.043, 0.032, 0.014] |
| appliances.glb | coal_bucket_surface | [1.060, 1.186, 0.720] |
| appliances.glb | fire_extinguisher_surface | [0.984, 1.196, 0.728] |
| appliances.glb | fuel_bucket_surface | [1.080, 0.412, 0.760] |
| appliances.glb | wood_log_surface | [0.150, 0.336, 0.189] |
| equipment.glb | anchor_station_chopping_board_surface | [0.522, 0.004, 0.500] |
| equipment.glb | anchor_station_counter_surface | [0.805, 0.600, 0.846] |
| equipment.glb | anchor_station_crate_surface | [0.850, 0.779, 0.830] |
| equipment.glb | anchor_station_deep_fryer_surface | [0.865, 0.070, 0.850] |
| equipment.glb | anchor_station_hob_surface | [0.210, 0.026, 0.903] |
| equipment.glb | anchor_station_oven_surface | [0.680, 0.036, 0.530] |
| equipment.glb | anchor_station_pan_hob_surface | [0.720, 0.420, 0.821] |
| equipment.glb | anchor_station_return_surface | [0.960, 0.060, 0.900] |
| equipment.glb | anchor_station_serving_surface | [0.648, 0.067, 0.035] |
| equipment.glb | anchor_station_sink_surface | [0.900, 0.680, 0.840] |
| equipment.glb | anchor_station_stand_mixer_surface | [0.750, 0.100, 0.032] |
| equipment.glb | anchor_station_steamer_surface | [0.820, 0.092, 0.760] |
| equipment.glb | bamboo_steamer_surface | [0.805, 0.600, 0.846] |
| equipment.glb | bowl_surface | [0.850, 0.779, 0.830] |
| equipment.glb | combo_tray_surface | [0.865, 0.070, 0.850] |
| equipment.glb | cup_surface | [0.740, 0.150, 0.717] |
| equipment.glb | fry_basket_surface | [0.736, 0.108, 0.670] |
| equipment.glb | mixing_bowl_surface | [0.210, 0.026, 0.903] |
| equipment.glb | mug_surface | [0.720, 0.420, 0.821] |
| equipment.glb | pan_surface | [0.560, 0.224, 0.465] |
| equipment.glb | plate_surface | [0.628, 0.204, 0.537] |
| equipment.glb | platter_surface | [0.660, 0.050, 0.690] |
| equipment.glb | pot_surface | [0.540, 0.011, 0.490] |
| w12_salad_props.glb | lettuce_whole | [0.240, 0.144, 0.154] |
| w12_salad_props.glb | lettuce_chopped | [0.240, 0.129, 0.138] |
| w12_salad_props.glb | tomato_whole | [0.230, 0.154, 0.165] |
| w12_salad_props.glb | tomato_chopped | [0.240, 0.129, 0.139] |
| w12_salad_props.glb | cucumber_whole | [0.280, 0.155, 0.166] |
| w12_salad_props.glb | cucumber_chopped | [0.250, 0.133, 0.143] |
| w12_salad_props.glb | chopping_board_surface | [0.440, 0.202, 0.217] |
| w12_salad_props.glb | knife | [0.320, 0.144, 0.154] |
| w12_salad_props.glb | plate | [0.360, 0.202, 0.217] |

## map-tools-v0.1 (Set B)

| 파일 | (a) 크기(bytes) | (b) 루트 노드 | (c) 노드 수 | (d) 메시/프리미프라이빗数 | (e) min(x,y,z) | (f) size(dx,dy,dz) |
||---|---|---|---|||
|---|---|---|---|---|---|
| story23-shuttle-basket.glb | 274,236 | S23_ShuttleBasket_Skin | 6 | 5 / 5 | [-2.047, -0.206, -1.341] | [-2.047, -0.206, -1.341] | [-4.095, 0.485, 2.683] |
| story33-floor-seam.glb | 229,704 | S33_StoneFloor_Swatch_8x4 | 55 | 54 / 54 | [-1.400, -0.090, -1.400] | [-1.400, -0.090, -1.400] | [-2.800, 0.090, 2.800] |
| story41-traffic-signal.glb | 126,608 | S41_TrafficSignal | 19 | 18 / 18 | [-0.152, -0.620, -0.102] | [-0.152, -0.620, -0.102] | [0.305, 2.454, 0.315] |
| story43-belt-tile.glb | 50,412 | S43_BeltTile | 9 | 8 / 8 | [-0.347, -0.060, -0.347] | [-0.347, -0.060, -0.347] | [0.694, 0.120, 0.694] |
| story44-rope-bridge.glb | 187,556 | S44_RopeBridge | 17 | 16 / 28 | [-1.394, -0.694, -0.665] | [-1.394, -0.694, -0.665] | [2.789, 1.388, 1.331] |
| story45-sushi-neon.glb | 170,084 | S45_NejiSushi_Neon | 13 | 12 / 12 | [-1.175, -0.193, -0.068] | [-1.175, -0.193, -0.068] | [2.350, 0.501, 0.244] |
| w12-waterside-lantern.glb | 138,736 | S12_WatersideLantern | 20 | 19 / 19 | [-0.106, -0.147, -0.106] | [-0.106, -0.147, -0.106] | [0.213, 0.040, 0.213] |

### 노드 트리 (상위 3단계, Set B)

#### story23-shuttle-basket.glb

```
S23_ShuttleBasket_Skin
  S23_ShuttleBasket_Skin > Bamboo_Cream
  S23_ShuttleBasket_Skin > Rope_Amber
  S23_ShuttleBasket_Skin > Weave_Darker
  S23_ShuttleBasket_Skin > Weave_Lighter
  S23_ShuttleBasket_Skin > Wicker_Base
```

#### story33-floor-seam.glb

```
S33_StoneFloor_Swatch_8x4
  S33_StoneFloor_Swatch_8x4 > East Inlay 1-1
  S33_StoneFloor_Swatch_8x4 > East Inlay 1-2
  S33_StoneFloor_Swatch_8x4 > East Inlay 1-3
  S33_StoneFloor_Swatch_8x4 > East Inlay 2-1
  S33_StoneFloor_Swatch_8x4 > East Inlay 2-2
  S33_StoneFloor_Swatch_8x4 > East Inlay 2-3
  S33_StoneFloor_Swatch_8x4 > East Inlay 3-1
  S33_StoneFloor_Swatch_8x4 > East Inlay 3-2
  S33_StoneFloor_Swatch_8x4 > East Inlay 3-3
  S33_StoneFloor_Swatch_8x4 > East Slate 1-1
  S33_StoneFloor_Swatch_8x4 > East Slate 1-2
  S33_StoneFloor_Swatch_8x4 > East Slate 1-3
  S33_StoneFloor_Swatch_8x4 > East Slate 1-4
  S33_StoneFloor_Swatch_8x4 > East Slate 2-1
  S33_StoneFloor_Swatch_8x4 > East Slate 2-2
  S33_StoneFloor_Swatch_8x4 > East Slate 2-3
  S33_StoneFloor_Swatch_8x4 > East Slate 2-4
  S33_StoneFloor_Swatch_8x4 > East Slate 3-1
  S33_StoneFloor_Swatch_8x4 > East Slate 3-2
  S33_StoneFloor_Swatch_8x4 > East Slate 3-3
  S33_StoneFloor_Swatch_8x4 > East Slate 3-4
  S33_StoneFloor_Swatch_8x4 > East Slate 4-1
  S33_StoneFloor_Swatch_8x4 > East Slate 4-2
  S33_StoneFloor_Swatch_8x4 > East Slate 4-3
  S33_StoneFloor_Swatch_8x4 > East Slate 4-4
  S33_StoneFloor_Swatch_8x4 > Grout reference base
  S33_StoneFloor_Swatch_8x4 > Seam Inlay 1
  S33_StoneFloor_Swatch_8x4 > Seam Inlay 2
  S33_StoneFloor_Swatch_8x4 > Seam Inlay 3
  S33_StoneFloor_Swatch_8x4 > West Inlay 1-1
  S33_StoneFloor_Swatch_8x4 > West Inlay 1-2
  S33_StoneFloor_Swatch_8x4 > West Inlay 1-3
  S33_StoneFloor_Swatch_8x4 > West Inlay 2-1
  S33_StoneFloor_Swatch_8x4 > West Inlay 2-2
  S33_StoneFloor_Swatch_8x4 > West Inlay 2-3
  S33_StoneFloor_Swatch_8x4 > West Inlay 3-1
  S33_StoneFloor_Swatch_8x4 > West Inlay 3-2
  S33_StoneFloor_Swatch_8x4 > West Inlay 3-3
  S33_StoneFloor_Swatch_8x4 > West Slate 1-1
  S33_StoneFloor_Swatch_8x4 > West Slate 1-2
  S33_StoneFloor_Swatch_8x4 > West Slate 1-3
  S33_StoneFloor_Swatch_8x4 > West Slate 1-4
  S33_StoneFloor_Swatch_8x4 > West Slate 2-1
  S33_StoneFloor_Swatch_8x4 > West Slate 2-2
  S33_StoneFloor_Swatch_8x4 > West Slate 2-3
  S33_StoneFloor_Swatch_8x4 > West Slate 2-4
  S33_StoneFloor_Swatch_8x4 > West Slate 3-1
  S33_StoneFloor_Swatch_8x4 > West Slate 3-2
  S33_StoneFloor_Swatch_8x4 > West Slate 3-3
  S33_StoneFloor_Swatch_8x4 > West Slate 3-4
  S33_StoneFloor_Swatch_8x4 > West Slate 4-1
  S33_StoneFloor_Swatch_8x4 > West Slate 4-2
  S33_StoneFloor_Swatch_8x4 > West Slate 4-3
  S33_StoneFloor_Swatch_8x4 > West Slate 4-4
```

#### story41-traffic-signal.glb

```
S41_TrafficSignal
  S41_TrafficSignal > S41_Bezel_amber
  S41_TrafficSignal > S41_Bezel_green
  S41_TrafficSignal > S41_Bezel_red
  S41_TrafficSignal > S41_Collar
  S41_TrafficSignal > S41_FacePlate
  S41_TrafficSignal > S41_Foot
  S41_TrafficSignal > S41_FootBolt
  S41_TrafficSignal > S41_FootBolt.001
  S41_TrafficSignal > S41_FootBolt.002
  S41_TrafficSignal > S41_FootBolt.003
  S41_TrafficSignal > S41_Housing
  S41_TrafficSignal > S41_Lens_amber
  S41_TrafficSignal > S41_Lens_green
  S41_TrafficSignal > S41_Lens_red
  S41_TrafficSignal > S41_Pole
  S41_TrafficSignal > S41_Visor_amber
  S41_TrafficSignal > S41_Visor_green
  S41_TrafficSignal > S41_Visor_red
```

#### story43-belt-tile.glb

```
S43_BeltTile
  S43_BeltTile > S43_Chevron_1
  S43_BeltTile > S43_Chevron_2
  S43_BeltTile > S43_Frame
  S43_BeltTile > S43_Rivet
  S43_BeltTile > S43_Rivet.001
  S43_BeltTile > S43_Rivet.002
  S43_BeltTile > S43_Rivet.003
  S43_BeltTile > S43_Rubber
```

#### story44-rope-bridge.glb

```
S44_RopeBridge
  S44_RopeBridge > S44_Hemp_Lashing
  S44_RopeBridge > S44_Hemp_Lashing.001
  S44_RopeBridge > S44_Hemp_Spine
  S44_RopeBridge > S44_Hemp_Spine.001
  S44_RopeBridge > S44_Log_00
  S44_RopeBridge > S44_Log_01
  S44_RopeBridge > S44_Log_02
  S44_RopeBridge > S44_Log_03
  S44_RopeBridge > S44_Log_04
  S44_RopeBridge > S44_Log_05
  S44_RopeBridge > S44_Log_06
  S44_RopeBridge > S44_Log_07
  S44_RopeBridge > S44_Log_08
  S44_RopeBridge > S44_Log_09
  S44_RopeBridge > S44_Log_10
  S44_RopeBridge > S44_Log_11
```

#### story45-sushi-neon.glb

```
S45_NejiSushi_Neon
  S45_NejiSushi_Neon > Glyph_E
  S45_NejiSushi_Neon > Glyph_G
  S45_NejiSushi_Neon > Glyph_H
  S45_NejiSushi_Neon > Glyph_I_left
  S45_NejiSushi_Neon > Glyph_I_right
  S45_NejiSushi_Neon > Glyph_N
  S45_NejiSushi_Neon > Glyph_S_left
  S45_NejiSushi_Neon > Glyph_S_right
  S45_NejiSushi_Neon > Glyph_U
  S45_NejiSushi_Neon > Housing_Rounded
  S45_NejiSushi_Neon > Inset_Face
  S45_NejiSushi_Neon > Inset_Rim
```

#### w12-waterside-lantern.glb

```
S12_WatersideLantern
  S12_WatersideLantern > Foot
  S12_WatersideLantern > Interior
  S12_WatersideLantern > Panel_X
  S12_WatersideLantern > Panel_X.001
  S12_WatersideLantern > Panel_Y
  S12_WatersideLantern > Panel_Y.001
  S12_WatersideLantern > Top
  S12_WatersideLantern > Wood_Edge_X
  S12_WatersideLantern > Wood_Edge_X.001
  S12_WatersideLantern > Wood_Edge_X.002
  S12_WatersideLantern > Wood_Edge_X.003
  S12_WatersideLantern > Wood_Edge_Y
  S12_WatersideLantern > Wood_Edge_Y.001
  S12_WatersideLantern > Wood_Edge_Y.002
  S12_WatersideLantern > Wood_Edge_Y.003
  S12_WatersideLantern > Wood_Post
  S12_WatersideLantern > Wood_Post.001
  S12_WatersideLantern > Wood_Post.002
  S12_WatersideLantern > Wood_Post.003
```

### 메시 노드 바운딩 박스 (미터)

| 파일 | 노드 | 바운딩 박스(size) |
|---|---|---|
| story23-shuttle-basket.glb | Bamboo_Cream | [3.984, 0.432, 2.615] |
| story23-shuttle-basket.glb | Rope_Amber | [4.008, 0.168, 2.013] |
| story23-shuttle-basket.glb | Weave_Darker | [4.095, 0.206, 2.683] |
| story23-shuttle-basket.glb | Weave_Lighter | [4.095, 0.208, 2.683] |
| story23-shuttle-basket.glb | Wicker_Base | [4.065, 0.256, 2.655] |
| story33-floor-seam.glb | East Inlay 1-1 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | East Inlay 1-2 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | East Inlay 1-3 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | East Inlay 2-1 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | East Inlay 2-2 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | East Inlay 2-3 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | East Inlay 3-1 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | East Inlay 3-2 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | East Inlay 3-3 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | East Slate 1-1 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 1-2 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 1-3 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 1-4 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 2-1 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 2-2 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 2-3 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 2-4 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 3-1 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 3-2 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 3-3 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 3-4 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 4-1 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 4-2 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 4-3 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | East Slate 4-4 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | Grout reference base | [2.800, 0.047, 2.800] |
| story33-floor-seam.glb | Seam Inlay 1 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | Seam Inlay 2 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | Seam Inlay 3 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | West Inlay 1-1 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | West Inlay 1-2 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | West Inlay 1-3 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | West Inlay 2-1 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | West Inlay 2-2 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | West Inlay 2-3 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | West Inlay 3-1 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | West Inlay 3-2 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | West Inlay 3-3 | [0.178, 0.046, 0.178] |
| story33-floor-seam.glb | West Slate 1-1 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 1-2 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 1-3 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 1-4 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 2-1 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 2-2 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 2-3 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 2-4 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 3-1 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 3-2 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 3-3 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 3-4 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 4-1 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 4-2 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 4-3 | [0.688, 0.052, 0.688] |
| story33-floor-seam.glb | West Slate 4-4 | [0.688, 0.052, 0.688] |
| story41-traffic-signal.glb | S41_Bezel_amber | [0.174, 0.018, 0.174] |
| story41-traffic-signal.glb | S41_Bezel_green | [0.174, 0.018, 0.174] |
| story41-traffic-signal.glb | S41_Bezel_red | [0.174, 0.018, 0.174] |
| story41-traffic-signal.glb | S41_Collar | [0.126, 0.120, 0.126] |
| story41-traffic-signal.glb | S41_FacePlate | [0.274, 0.669, 0.029] |
| story41-traffic-signal.glb | S41_Foot | [0.190, 0.085, 0.190] |
| story41-traffic-signal.glb | S41_FootBolt | [0.026, 0.009, 0.026] |
| story41-traffic-signal.glb | S41_FootBolt.001 | [0.026, 0.009, 0.026] |
| story41-traffic-signal.glb | S41_FootBolt.002 | [0.026, 0.009, 0.026] |
| story41-traffic-signal.glb | S41_FootBolt.003 | [0.026, 0.009, 0.026] |
| story41-traffic-signal.glb | S41_Housing | [0.305, 0.715, 0.205] |
| story41-traffic-signal.glb | S41_Lens_amber | [0.134, 0.023, 0.134] |
| story41-traffic-signal.glb | S41_Lens_green | [0.134, 0.023, 0.134] |
| story41-traffic-signal.glb | S41_Lens_red | [0.134, 0.023, 0.134] |
| story41-traffic-signal.glb | S41_Pole | [0.098, 1.240, 0.098] |
| story41-traffic-signal.glb | S41_Visor_amber | [0.194, 0.121, 0.081] |
| story41-traffic-signal.glb | S41_Visor_green | [0.194, 0.121, 0.081] |
| story41-traffic-signal.glb | S41_Visor_red | [0.194, 0.121, 0.081] |
| story43-belt-tile.glb | S43_Chevron_1 | [0.237, 0.003, 0.316] |
| story43-belt-tile.glb | S43_Chevron_2 | [0.237, 0.003, 0.316] |
| story43-belt-tile.glb | S43_Frame | [0.694, 0.120, 0.694] |
| story43-belt-tile.glb | S43_Rivet | [0.030, 0.009, 0.030] |
| story43-belt-tile.glb | S43_Rivet.001 | [0.030, 0.009, 0.030] |
| story43-belt-tile.glb | S43_Rivet.002 | [0.030, 0.009, 0.030] |
| story43-belt-tile.glb | S43_Rivet.003 | [0.030, 0.009, 0.030] |
| story43-belt-tile.glb | S43_Rubber | [0.621, 0.036, 0.621] |
| story44-rope-bridge.glb | S44_Hemp_Lashing | [2.788, 0.058, 0.131] |
| story44-rope-bridge.glb | S44_Hemp_Lashing.001 | [2.788, 0.058, 0.131] |
| story44-rope-bridge.glb | S44_Hemp_Spine | [2.770, 0.049, 0.028] |
| story44-rope-bridge.glb | S44_Hemp_Spine.001 | [2.770, 0.049, 0.028] |
| story44-rope-bridge.glb | S44_Log_00 | [0.226, 1.361, 0.232] |
| story44-rope-bridge.glb | S44_Log_01 | [0.217, 1.370, 0.223] |
| story44-rope-bridge.glb | S44_Log_02 | [0.226, 1.370, 0.232] |
| story44-rope-bridge.glb | S44_Log_03 | [0.217, 1.379, 0.223] |
| story44-rope-bridge.glb | S44_Log_04 | [0.226, 1.379, 0.232] |
| story44-rope-bridge.glb | S44_Log_05 | [0.217, 1.388, 0.223] |
| story44-rope-bridge.glb | S44_Log_06 | [0.226, 1.361, 0.232] |
| story44-rope-bridge.glb | S44_Log_07 | [0.217, 1.370, 0.223] |
| story44-rope-bridge.glb | S44_Log_08 | [0.226, 1.370, 0.232] |
| story44-rope-bridge.glb | S44_Log_09 | [0.217, 1.379, 0.223] |
| story44-rope-bridge.glb | S44_Log_10 | [0.226, 1.379, 0.232] |
| story44-rope-bridge.glb | S44_Log_11 | [0.217, 1.388, 0.223] |
| story45-sushi-neon.glb | Glyph_E | [0.185, 0.163, 0.022] |
| story45-sushi-neon.glb | Glyph_G | [0.185, 0.164, 0.022] |
| story45-sushi-neon.glb | Glyph_H | [0.200, 0.152, 0.022] |
| story45-sushi-neon.glb | Glyph_I_left | [0.104, 0.240, 0.022] |
| story45-sushi-neon.glb | Glyph_I_right | [0.121, 0.237, 0.022] |
| story45-sushi-neon.glb | Glyph_N | [0.249, 0.190, 0.022] |
| story45-sushi-neon.glb | Glyph_S_left | [0.198, 0.175, 0.022] |
| story45-sushi-neon.glb | Glyph_S_right | [0.194, 0.178, 0.022] |
| story45-sushi-neon.glb | Glyph_U | [0.147, 0.155, 0.022] |
| story45-sushi-neon.glb | Housing_Rounded | [2.350, 0.385, 0.136] |
| story45-sushi-neon.glb | Inset_Face | [2.267, 0.306, 0.022] |
| story45-sushi-neon.glb | Inset_Rim | [2.306, 0.336, 0.029] |
| w12-waterside-lantern.glb | Foot | [0.213, 0.040, 0.213] |
| w12-waterside-lantern.glb | Interior | [0.146, 0.266, 0.146] |
| w12-waterside-lantern.glb | Panel_X | [0.008, 0.256, 0.145] |
| w12-waterside-lantern.glb | Panel_X.001 | [0.008, 0.256, 0.145] |
| w12-waterside-lantern.glb | Panel_Y | [0.145, 0.256, 0.008] |
| w12-waterside-lantern.glb | Panel_Y.001 | [0.145, 0.256, 0.008] |
| w12-waterside-lantern.glb | Top | [0.213, 0.040, 0.213] |
| w12-waterside-lantern.glb | Wood_Edge_X | [0.029, 0.029, 0.178] |
| w12-waterside-lantern.glb | Wood_Edge_X.001 | [0.029, 0.029, 0.178] |
| w12-waterside-lantern.glb | Wood_Edge_X.002 | [0.029, 0.029, 0.178] |
| w12-waterside-lantern.glb | Wood_Edge_X.003 | [0.029, 0.029, 0.178] |
| w12-waterside-lantern.glb | Wood_Edge_Y | [0.178, 0.029, 0.029] |
| w12-waterside-lantern.glb | Wood_Edge_Y.001 | [0.178, 0.029, 0.029] |
| w12-waterside-lantern.glb | Wood_Edge_Y.002 | [0.178, 0.029, 0.029] |
| w12-waterside-lantern.glb | Wood_Edge_Y.003 | [0.178, 0.029, 0.029] |
| w12-waterside-lantern.glb | Wood_Post | [0.035, 0.295, 0.035] |
| w12-waterside-lantern.glb | Wood_Post.001 | [0.035, 0.295, 0.035] |
| w12-waterside-lantern.glb | Wood_Post.002 | [0.035, 0.295, 0.035] |
| w12-waterside-lantern.glb | Wood_Post.003 | [0.035, 0.295, 0.035] |

## 요약

| 세트 | GLB 수 | 총 노드 수 | 총 메시 수 | 총 프리미티브 수 |
|---|---|---|---|---|
| w12-salad-equipment-v0.1 | 3 | 111 | 43 | 175 |
| map-tools-v0.1 | 7 | 139 | 132 | 144 |
