# 실청취 QA 보고서 — Reel 4 (Extended Env & DLC SFX 38종, 직접 청취)

- **검수자:** Gemini (Multimodal Audio 직접 청취)
- **대상:** `reel_4_ext_env_dlc.wav` (38종, `46.79s`) + 의심 개별 WAV 직접 확인 (`ambient_room_01.wav`, `ambient_wind_01.wav`, `ambient_traffic_01.wav`, `hazard_vehicle_01.wav`, `tool_bellows_release_01.wav`, `tool_watergun_start_01.wav`, `tool_watergun_hit_01.wav`, `station_blender_start_01.wav`, `station_drink_finish_01.wav`, `cannon_fire_01.wav`, `horde_approach_01.wav`, `horde_wave_clear_01.wav`)
- **요약:** **PASS 33건 / WARN 2건 / REPLACE 3건** (총 38건)

## REPLACE 목록 (즉시 교체 필요 3건)

1. **`ambient.room`** (`public/assets/audio/runtime/extended/env/ambient_room_01.wav`) — 배경에 희미한 사람 말소리/대화 중얼거림이 섞여 있어 무인 실내 앰비언스로 부적합.
2. **`ambient.wind`** (`public/assets/audio/runtime/extended/env/ambient_wind_01.wav`) — 바람 소리가 아니라 신스 패드/화음 음악 트랙이 수록됨. 순수 바람 앰비언스로 교체 필요.
3. **`tool.bellows_release`** (`public/assets/audio/runtime/extended/dlc/tool_bellows_release_01.wav`) — 풀무 이완 공기음이 아니라 여성 보이스 감탄/신음("아!") 소리임. 기계식 공기 흡입음으로 교체 필요.

## WARN 목록 (주의 / 조건부 교체 권장 2건)

1. **`ambient.traffic`** (`public/assets/audio/runtime/extended/env/ambient_traffic_01.wav`) — 차량 엔진/주행 소음은 역할에 맞으나 루프 시작 지점에 문 닫힘/둔탁한 틱 노이즈가 있어 루프 연결 시 튀는 감이 있음.
2. **`cannon.fire`** (`public/assets/audio/runtime/extended/dlc/cannon_fire_01.wav`) — 화포/서커스 대포 발사음이라기보다 SF 레이저/플라즈마 블라스트 음색에 가까움. 테마 정합성을 위해 화포 폭발음으로 교체 권장.

---

## 전수 청취 판정표 (38건)

| # | cueId | 파일 | 모드 | 판정 | 실청취 메모 |
| :-: | :--- | :--- | :---: | :---: | :--- |
| 1 | `cup.handle` | `cup_handle_01.wav` | ONE_SHOT | **PASS** | 짧은 도자기/유리 컵 부딪히는 클링크음, 역할 적합 |
| 2 | `tray.handle` | `tray_handle_01.wav` | ONE_SHOT | **PASS** | 가벼운 쟁반 접촉/달그락 소리, 볼륨·음색 적절 |
| 3 | `station.blender_start` | `station_blender_start_01.wav` | ONE_SHOT | **PASS** | 블렌더 모터 가동 시 회전수 상승음, 깔끔함 |
| 4 | `station.blender_loop` | `station_blender_loop_01.wav` | LOOP | **PASS** | 연속적인 블렌더 모터 작동 루프, 이질감 없음 |
| 5 | `station.blender_stop` | `station_blender_stop_01.wav` | ONE_SHOT | **PASS** | 블렌더 정지 시 짧은 멎는 감속음, 자연스러움 |
| 6 | `cook.grill` | `cook_grill_01.wav` | LOOP | **PASS** | 그릴 위 지글거리는 조리 루프, 선명하고 적합 |
| 7 | `ambient.room` | `ambient_room_01.wav` | LOOP | **REPLACE** | 배경에 희미한 사람 말소리/대화 중얼거림 혼입 — 무인 실내 톤으로 교체 필요 |
| 8 | `ambient.water` | `ambient_water_01.wav` | LOOP | **PASS** | 맑게 흐르고 출렁이는 물소리 루프, 볼륨 균형 양호 |
| 9 | `ambient.wind` | `ambient_wind_01.wav` | LOOP | **REPLACE** | 바람 소리가 아닌 신스 패드 코드 음악 트랙 — 순수 바람 소리로 교체 필요 |
| 10 | `ambient.forest` | `ambient_forest_01.wav` | LOOP | **PASS** | 새 지저귐이 어우러진 숲 앰비언스, 잡음 없이 깔끔 |
| 11 | `ambient.rain` | `ambient_rain_01.wav` | LOOP | **PASS** | 고르게 내리는 빗소리 루프, 편안한 밸런스 |
| 12 | `ambient.traffic` | `ambient_traffic_01.wav` | LOOP | **WARN** | 엔진/교통 소음이나 루프 시작부 문 닫힘/틱 노이즈로 이음새 거침 |
| 13 | `hazard.vehicle` | `hazard_vehicle_01.wav` | ONE_SHOT | **PASS** | 묵직한 차량 통과 휙/충격음, 위험 요소 SFX로 적합 |
| 14 | `tool.bellows_compress` | `tool_bellows_compress_01.wav` | ONE_SHOT | **PASS** | 풀무 압축 시 바람 빠지는 짧은 공기 분사음 |
| 15 | `tool.bellows_release` | `tool_bellows_release_01.wav` | ONE_SHOT | **REPLACE** | 풀무 이완음이 아닌 여성 보이스 신음/감탄("아!") — 공기 흡입음으로 교체 필요 |
| 16 | `tool.watergun_start` | `tool_watergun_start_01.wav` | ONE_SHOT | **PASS** | 물총 발사 시작 트리거/분사음, 깔끔함 |
| 17 | `tool.watergun_loop` | `tool_watergun_loop_01.wav` | LOOP | **PASS** | 연속적인 물줄기 분사 루프, 역할에 잘 맞음 |
| 18 | `tool.watergun_stop` | `tool_watergun_stop_01.wav` | ONE_SHOT | **PASS** | 물총 분사 정지 시 짧은 컷/밸브음 |
| 19 | `tool.watergun_hit` | `tool_watergun_hit_01.wav` | ONE_SHOT | **PASS** | 물줄기 명중 시 짧은 물 튀김음, 선명함 |
| 20 | `backpack.equip` | `backpack_equip_01.wav` | ONE_SHOT | **PASS** | 배낭 착용 시 천/스트랩 스치는 둔탁한 소리 |
| 21 | `backpack.take` | `backpack_take_01.wav` | ONE_SHOT | **PASS** | 배낭에서 물건 꺼내는 짧은 천/집기음 |
| 22 | `fuel.wood_chop` | `fuel_wood_chop_01.wav` | ONE_SHOT | **PASS** | 장작 패는 날카로운 나무 타격음, 타격감 양호 |
| 23 | `fuel.insert_wood` | `fuel_insert_wood_01.wav` | ONE_SHOT | **PASS** | 화덕에 나무 투입 시 묵직한 목재 달그락 소리 |
| 24 | `fuel.insert_coal` | `fuel_insert_coal_01.wav` | ONE_SHOT | **PASS** | 석탄 투입 시 자갈/광물 부딪히는 바스락 소리 |
| 25 | `fuel.fire_change` | `fuel_fire_change_01.wav` | LOOP | **PASS** | 타오르는 불길/화력 변화 루프, 음질 양호 |
| 26 | `station.guillotine` | `station_guillotine_01.wav` | ONE_SHOT | **PASS** | 단두대/대형 칼날이 내려찍는 묵직한 금속 절단음 |
| 27 | `station.sauce` | `station_sauce_01.wav` | ONE_SHOT | **PASS** | 소스 짜기/뿌리기 시 젖은 질퍽한 효과음 |
| 28 | `station.drink_fill` | `station_drink_fill_01.wav` | LOOP | **PASS** | 컵에 음료가 차오르며 거품 일는 액체 루프 |
| 29 | `station.drink_finish` | `station_drink_finish_01.wav` | ONE_SHOT | **PASS** | 음료 완성 알림용 맑은 유리/벨 딩~ 소리 |
| 30 | `station.tray_add` | `station_tray_add_01.wav` | ONE_SHOT | **PASS** | 쟁반 추가 시 가벼운 금속 접촉음 |
| 31 | `cannon.enter` | `cannon_enter_01.wav` | ONE_SHOT | **PASS** | 대포 탑승 시 묵직한 쿵/걸쇠 소리 |
| 32 | `cannon.aim` | `cannon_aim_01.wav` | LOOP | **PASS** | 대포 각도 조준 시 톱니/기계 삐걱임 루프 |
| 33 | `cannon.fire` | `cannon_fire_01.wav` | ONE_SHOT | **WARN** | SF 레이저/플라즈마 발사음 성향 — 일반 화포 폭발음으로 교체 권장 |
| 34 | `cannon.land` | `cannon_land_01.wav` | ONE_SHOT | **PASS** | 착지 시 묵직한 둔탁한 충격음 |
| 35 | `horde.approach` | `horde_approach_01.wav` | ONE_SHOT | **PASS** | 호드 접근을 알리는 낮은 괴수/좀비 신음음 |
| 36 | `horde.attack` | `horde_attack_01.wav` | ONE_SHOT | **PASS** | 호드 공격 시 거친 타격/물기 효과음 |
| 37 | `horde.repair` | `horde_repair_01.wav` | ONE_SHOT | **PASS** | 바리케이드 수리 시 망치/목재 두드리는 소리 |
| 38 | `horde.wave_clear` | `horde_wave_clear_01.wav` | ONE_SHOT | **PASS** | 웨이브 클리어 축하용 경쾌한 브라스 팡파르 스팅어 |
