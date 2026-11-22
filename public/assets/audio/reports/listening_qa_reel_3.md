# 실청취 QA 보고서 — Reel 3 (Extended P1 SFX 51종, Orca 직접 청취)

- **검수자:** Orca (Multimodal Audio 직접 청취)
- **대상:** `reel_3_ext_p1.wav` (`reel_3_ext_p1.json` 기준 51종 전수 청취, 의심 클립 개별 WAV 추가 확인)
- **요약:** **PASS 50건 / WARN 0건 / REPLACE 1건**

## 1. REPLACE 목록
- **`mechanism.conveyor`** (`mechanism_conveyor_01.wav`, 37.35s - 39.15s): 컨베이어 벨트 기계·롤러 구동음이 아니라 비브라토가 걸린 신스/오르간 화음 드론(음악적 패드)으로 들림. 기계식 벨트·롤러 연속 구동음으로 교체 필요.

## 2. 전수 검수 결과 (51종)

| # | cueId | 파일 | 재생 구간 | 판정 | 실청취 메모 |
| :-: | :--- | :--- | :---: | :---: | :--- |
| 1 | `ui.tab` | `ui_tab_01.wav` | 0.11 - 0.19s | **PASS** | 짧고 명료한 UI 탭 클릭음, 잡음 없음 |
| 2 | `ui.pause_open` | `ui_pause_open_01.wav` | 0.60 - 0.74s | **PASS** | 가볍게 상승하는 2음 UI 팝, 일시정지 열기에 적합 |
| 3 | `ui.pause_close` | `ui_pause_close_01.wav` | 1.15 - 1.27s | **PASS** | 짧게 하강하는 UI 팝, 일시정지 닫기에 적합 |
| 4 | `ui.unlock` | `ui_unlock_01.wav` | 1.68 - 2.23s | **PASS** | 밝고 경쾌한 상행 아르페지오 해금 팡파르 |
| 5 | `ui.recipe_hint` | `ui_recipe_hint_01.wav` | 2.64 - 2.80s | **PASS** | 짧고 깔끔한 레시피 힌트 알림 딩 |
| 6 | `player.bump_chef` | `player_bump_chef_01.wav` | 3.21 - 3.35s | **PASS** | 부드럽고 둔탁한 셰프 간 충돌음 |
| 7 | `player.bump_world` | `player_bump_world_01.wav` | 3.76 - 3.88s | **PASS** | 짧고 단단한 벽/오브젝트 충돌음 |
| 8 | `player.slide` | `player_slide_01.wav` | 4.29 - 6.09s | **PASS** | 연속적인 마찰/미끄러짐 쉬익 루프, 대사·음악 혼입 없음 |
| 9 | `player.fall` | `player_fall_01.wav` | 6.50 - 7.05s | **PASS** | 하강 후 착지/충격이 이어지는 낙하 효과음 |
| 10 | `player.splash` | `player_splash_01.wav` | 7.46 - 7.91s | **PASS** | 선명한 물 튀김(스플래시) 효과음 |
| 11 | `player.respawn` | `player_respawn_01.wav` | 8.32 - 8.72s | **PASS** | 밝게 상승하는 쉬머/리스폰 차임 |
| 12 | `player.emote` | `player_emote_01.wav` | 9.13 - 9.35s | **PASS** | 경쾌하고 귀여운 2음 감정표현 차임 |
| 13 | `player.switch` | `player_switch_01.wav` | 9.76 - 9.88s | **PASS** | 빠르고 명료한 셰프 전환 블립 |
| 14 | `ingredient.impact` | `ingredient_impact_01.wav` | 10.29 - 10.41s | **PASS** | 가벼운 재료 착지/충돌 툭 소리 |
| 15 | `ingredient.splash` | `ingredient_splash_01.wav` | 10.82 - 11.10s | **PASS** | 짧은 액체 퐁당 스플래시 |
| 16 | `container.mount` | `container_mount_01.wav` | 11.51 - 11.67s | **PASS** | 명료한 용기 장착 클랙음 |
| 17 | `container.unmount` | `container_unmount_01.wav` | 12.08 - 12.22s | **PASS** | 가벼운 용기 분리 팝/클랙음 |
| 18 | `station.mixer_start` | `station_mixer_start_01.wav` | 12.63 - 12.85s | **PASS** | 믹서 가동 시작 기계음 |
| 19 | `station.mixer_loop` | `station_mixer_loop_01.wav` | 13.26 - 15.06s | **PASS** | 일정한 전동 믹서 회전 윙윙 루프 |
| 20 | `station.mixer_stop` | `station_mixer_stop_01.wav` | 15.47 - 15.71s | **PASS** | 믹서 정지 감속음 |
| 21 | `station.mix_complete` | `station_mix_complete_01.wav` | 16.12 - 16.38s | **PASS** | 밝고 명료한 믹싱 완료 차임 |
| 22 | `cook.deep_fry` | `cook_deep_fry_01.wav` | 16.79 - 18.59s | **PASS** | 생생한 기름 튀김 지글지글 루프 |
| 23 | `cook.steam` | `cook_steam_01.wav` | 19.00 - 20.80s | **PASS** | 일정한 스팀(증기) 분출 쉬익 루프 |
| 24 | `oven.open` | `oven_open_01.wav` | 21.21 - 21.43s | **PASS** | 금속 오븐 문 열림 래치음 |
| 25 | `oven.close` | `oven_close_01.wav` | 21.84 - 22.06s | **PASS** | 금속 오븐 문 닫힘 둔탁음 |
| 26 | `oven.run` | `oven_run_01.wav` | 22.47 - 24.27s | **PASS** | 저주파 오븐 팬/가동 험 루프, 밸런스 양호 |
| 27 | `trash.lid` | `trash_lid_01.wav` | 24.68 - 24.86s | **PASS** | 짧은 쓰레기통 뚜껑 여닫힘 클랙음 |
| 28 | `tool.recover` | `tool_recover_01.wav` | 25.27 - 25.52s | **PASS** | 밝게 상승하는 도구 복구 스파클 차임 |
| 29 | `order.urgent` | `order_urgent_01.wav` | 25.93 - 26.07s | **PASS** | 짧고 명료한 긴급 주문 경고 비프음 |
| 30 | `order.combo_change` | `order_combo_change_01.wav` | 26.48 - 26.70s | **PASS** | 상승하는 2음 콤보 변경 차임 |
| 31 | `score.tip` | `score_tip_01.wav` | 27.11 - 27.31s | **PASS** | 밝은 코인/팁 획득 딩 소리 |
| 32 | `order.combo_break` | `order_combo_break_01.wav` | 27.72 - 27.96s | **PASS** | 하행하는 콤보 끊김 부정 톤 |
| 33 | `score.count` | `score_count_01.wav` | 28.37 - 28.45s | **PASS** | 짧고 명료한 점수 카운트 틱/핍 |
| 34 | `score.penalty` | `score_penalty_01.wav` | 28.86 - 29.10s | **PASS** | 낮은 감점/패널티 부정 톤 |
| 35 | `worldmap.move` | `worldmap_move_01.wav` | 29.51 - 31.31s | **PASS** | 월드맵 밴 주행 엔진 럼블 루프, 역할 적합 |
| 36 | `worldmap.select` | `worldmap_select_01.wav` | 31.72 - 31.88s | **PASS** | 경쾌한 월드맵 선택 팝 |
| 37 | `worldmap.unlock` | `worldmap_unlock_01.wav` | 32.29 - 32.94s | **PASS** | 밝고 화려한 상행 팡파르 해금음 |
| 38 | `mechanism.button` | `mechanism_button_01.wav` | 33.35 - 33.47s | **PASS** | 탄력 있는 버튼 누름 클릭음 |
| 39 | `mechanism.platform_start` | `mechanism_platform_start_01.wav` | 33.88 - 34.10s | **PASS** | 기계식 플랫폼 가동 시작음 |
| 40 | `mechanism.platform_loop` | `mechanism_platform_loop_01.wav` | 34.51 - 36.31s | **PASS** | 일정한 기계/모터 이동 플랫폼 루프 |
| 41 | `mechanism.platform_stop` | `mechanism_platform_stop_01.wav` | 36.72 - 36.94s | **PASS** | 플랫폼 정지 기계 착지음 |
| 42 | `mechanism.conveyor` | `mechanism_conveyor_01.wav` | 37.35 - 39.15s | **REPLACE** | 컨베이어 벨트 기계음이 아닌 신스/오르간 화음 드론(음악적 패드)으로 들려 역할 부적합 |
| 43 | `mechanism.portal_enter` | `mechanism_portal_enter_01.wav` | 39.56 - 39.88s | **PASS** | SF 워프/포탈 진입 후우웅 효과음 |
| 44 | `mechanism.portal_exit` | `mechanism_portal_exit_01.wav` | 40.29 - 40.59s | **PASS** | 포탈 이탈 워프 효과음 |
| 45 | `mechanism.layout_change` | `mechanism_layout_change_01.wav` | 41.00 - 41.55s | **PASS** | 묵직한 주방 레이아웃 전환 기계 이동음 |
| 46 | `multiplayer.join` | `multiplayer_join_01.wav` | 41.96 - 42.18s | **PASS** | 친근한 상행 2음 참가 알림 차임 |
| 47 | `multiplayer.leave` | `multiplayer_leave_01.wav` | 42.59 - 42.79s | **PASS** | 하행 2음 퇴장 알림 차임 |
| 48 | `multiplayer.ready` | `multiplayer_ready_01.wav` | 43.20 - 43.44s | **PASS** | 밝은 준비 완료 차임 |
| 49 | `multiplayer.reconnecting` | `multiplayer_reconnecting_01.wav` | 43.85 - 44.09s | **PASS** | 맥동/워블이 있는 재연결 시도 신호음 |
| 50 | `multiplayer.recovered` | `multiplayer_recovered_01.wav` | 44.50 - 44.78s | **PASS** | 밝고 안정적인 연결 복구 완료 차임 |
| 51 | `multiplayer.ping` | `multiplayer_ping_01.wav` | 45.19 - 45.35s | **PASS** | 명료한 고음 핑/벨 알림음 |
