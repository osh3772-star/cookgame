# 실청취 QA 리포트 — Reel 2 (P0 Kitchen & Alerts, 39 clips)

- **검수 대상 릴:** `public/assets/audio/external_raw/reels/reel_2_p0_kitchen_alerts.wav` (총 40.21초, 39클립)
- **인덱스 파일:** `public/assets/audio/external_raw/reels/reel_2_p0_kitchen_alerts.json`
- **검수 방법:** 릴 전체 실청취 + 의심/핵심 클립(`chop_complete_01`, `cook_ready_01`, `cook_warning_01`, `cook_ruined_01`, `wash_complete_01`, `order_expired_01`, `deliver_success_01`, `deliver_reject_01`, `round_countdown_01`, `round_time_warning_01`, `round_time_up_01`, `result_success_01`, `result_failure_01`) 개별 WAV 직접 청취 확인.

---

## 1. 요약 (PASS / WARN / REPLACE)

| 판정 | 클립 수 | 비율 | 비고 |
| :--- | :---: | :---: | :--- |
| **PASS** | **31** | 79.5% | 역할 적합, 잡음/음성/음악 혼입 없음, 루프 안정 |
| **WARN** | **4** | 10.3% | 사용 가능하나 역할 구분감·질감 개선 여지 있음 |
| **REPLACE** | **4** | 10.3% | 역할 불일치 또는 가청성 치명적 부족으로 교체 필요 |
| **합계** | **39** | 100.0% | Ch. 7.1 핵심 5대 역할(도마/끓기/프라이/경고/배식) 포함 |

---

## 2. 교체 필수 (`REPLACE`) 목록 (4건)

1. **`cook.warning`** (`#15`, `cook_warning_01.wav`, `13.75s - 13.84s`)
   - **사유:** 길이 0.09초의 극히 짧은 미세 클릭/블립 소리로, 실제 조리 루프(`cook.boil`, `cook.fry`)와 BGM이 믹싱된 상황에서 과열 경고음(Ch. 7.1 핵심 역할)으로 전혀 인지되지 않음. 명확하고 반복 가청성 높은 경고 비프음으로 교체 필요.
2. **`round.time_warning`** (`#35`, `round_time_warning_01.wav`, `34.17s - 34.52s`)
   - **사유:** 밝고 경쾌한 8비트 코인/파워업 상승 멜로디로, "제한시간 30초 남음" 긴급 경고 정서와 정반대임. 긴박감을 주는 경고 알람/비프음으로 교체 필요.
3. **`round.time_up`** (`#36`, `round_time_up_01.wav`, `34.98s - 35.68s`)
   - **사유:** 기계식 타이머가 째깍거리다 멈추는 소리("틱-틱-틱-딸깍")로, 라운드 종료를 즉각 알리는 휘슬/버저/종 소리가 아님. 명확한 타임업 휘슬 또는 종료 부저로 교체 필요.
4. **`result.failure`** (`#39`, `result_failure_01.wav`, `38.66s - 39.86s`)
   - **사유:** 밝은 하프/글로켄슈필 화음이 울리는 긍정적 업적/클리어 팡파르로, 실패(`result.failure`) 의미와 완전히 반대됨. 하강 톤의 실패/아쉬움 스팅어로 교체 필요.

---

## 3. 전수 청취 결과표 (39개 클립)

| # | cueId | variantId | 구간 (sec) | 판정 | 실청취 소견 |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | `station.chop_crisp` | `chop_crisp_01` | 0.11 - 0.24 | **PASS** | 도마 위 단단한 채소 썰기 타격음 명료함 (잡음 없음) |
| 2 | `station.chop_crisp` | `chop_crisp_02` | 0.70 - 0.84 | **PASS** | 1번과 미세 톤 차이가 있는 깔끔한 도마 칼질음 |
| 3 | `station.chop_crisp` | `chop_crisp_03` | 1.30 - 1.45 | **PASS** | 어택이 또렷한 채소 썰기 변형, 라운드로빈 자연스러움 |
| 4 | `station.chop_crisp` | `chop_crisp_04` | 1.91 - 2.04 | **PASS** | 단단한 도마 타격감 양호, 기계총 피로도 낮음 |
| 5 | `station.chop_wet` | `chop_wet_01` | 2.50 - 2.64 | **PASS** | crisp 대비 약간 묵직하고 젖은 질감의 칼질음 |
| 6 | `station.chop_wet` | `chop_wet_02` | 3.10 - 3.26 | **PASS** | 습식 재료 손질 톤 유지, 잡음·음성 혼입 없음 |
| 7 | `station.chop_soft` | `chop_soft_01` | 3.72 - 3.85 | **PASS** | 무른 재료용 가볍고 부드러운 칼질 타격음 |
| 8 | `station.chop_soft` | `chop_soft_02` | 4.31 - 4.45 | **PASS** | 부드러운 도마 터치감, 변형 간 톤 일관성 양호 |
| 9 | `station.chop_soft` | `chop_soft_03` | 4.91 - 5.06 | **PASS** | 가벼운 손질 타격감 자연스러움 |
| 10 | `station.chop_complete` | `chop_complete_01` | 5.52 - 5.70 | **WARN** | 짧은 나무 노크음으로 일반 썰기 1타와 구분감이 약함 (완료 악센트 보강 권장) |
| 11 | `cook.boil` | `cook_boil_loop_01` | 6.16 - 8.66 | **PASS** | 안정적인 물 끓는 보글거림 루프, 음성/음악 혼입·클릭 없음 |
| 12 | `cook.sizzle_contact` | `cook_sizzle_contact_01` | 9.12 - 9.57 | **PASS** | 달궈진 팬에 재료 닿는 순간의 선명한 치익 소리 |
| 13 | `cook.fry` | `cook_fry_loop_01` | 10.03 - 12.53 | **PASS** | 일정하고 자연스러운 프라이팬 지글거림 루프, 연결부 매끄러움 |
| 14 | `cook.ready` | `cook_ready_01` | 12.99 - 13.29 | **PASS** | 조리 완료를 명확히 알리는 맑은 벨 딩 소리 |
| 15 | `cook.warning` | `cook_warning_01` | 13.75 - 13.84 | **REPLACE** | 0.09초 미세 클릭/블립으로 조리 중 마스킹되어 경고 인지 불가 |
| 16 | `cook.ruined` | `cook_ruined_01` | 14.30 - 14.60 | **PASS** | 날카롭게 타들어가는 치익 파열음, 탄 요리 상태와 부합 |
| 17 | `fire.ignite` | `fire_ignite_01` | 15.06 - 15.46 | **PASS** | 불길이 확 붙는 펀치감 있는 발화 스우시 |
| 18 | `fire.loop` | `fire_loop_01` | 15.92 - 18.42 | **PASS** | 안정적인 화염 연소·타닥거림 루프, 잡음/음성 없음 |
| 19 | `fire.extinguished` | `fire_extinguished_01` | 18.88 - 19.18 | **PASS** | 불이 꺼지며 김이 빠지는 짧은 쉬익 소리, 역할 적합 |
| 20 | `tool.extinguisher_start` | `extinguisher_start_01` | 19.64 - 19.82 | **PASS** | 소화기 밸브 개방 및 분사 시작 압력음 자연스러움 |
| 21 | `tool.extinguisher_loop` | `extinguisher_loop_01` | 20.28 - 22.28 | **PASS** | 일정한 고압 분사 히스 루프, 루프 경계 안정적 |
| 22 | `tool.extinguisher_stop` | `extinguisher_stop_01` | 22.74 - 22.94 | **PASS** | 분사 정지 및 잔압 차단음 깔끔함 |
| 23 | `wash.start` | `wash_start_01` | 23.40 - 23.58 | **PASS** | 수돗물·설거지 개시 물소리 자연스러움 |
| 24 | `wash.water` | `wash_water_loop_01` | 24.04 - 26.54 | **PASS** | 연속 흐르는 싱크대 물줄기 루프, 연결부 매끄러움 |
| 25 | `wash.scrub` | `wash_scrub_01` | 27.00 - 27.20 | **WARN** | 거품/수세미 마찰보다 마른 나무 톡 치는 소리에 가까움 |
| 26 | `wash.scrub` | `wash_scrub_02` | 27.66 - 27.88 | **WARN** | 25번과 유사하게 다소 건조한 탭 질감 (세척감 약함) |
| 27 | `wash.stop` | `wash_stop_01` | 28.34 - 28.52 | **PASS** | 수도/설거지 중단 컷오프 톤 무난함 |
| 28 | `wash.complete` | `wash_complete_01` | 28.98 - 29.16 | **WARN** | 아주 짧은 8비트 상승 블립으로 실사풍 물소리(`wash.water`)와 톤 이질감 |
| 29 | `order.new` | `order_new_01` | 29.62 - 29.87 | **PASS** | 신규 주문 유입을 알리는 또렷한 짧은 알림 차임 |
| 30 | `order.expired` | `order_expired_01` | 30.33 - 30.73 | **PASS** | 하강하는 8비트 아르페지오로 주문 만료·실패감 명확 |
| 31 | `order.deliver_success` | `deliver_success_01` | 31.19 - 31.79 | **PASS** | Ch. 7.1 핵심 배식 종소리 — 맑고 경쾌한 서비스 벨 딩, 가청성 최상 |
| 32 | `order.deliver_reject` | `deliver_reject_01` | 32.25 - 32.47 | **PASS** | 즉각적인 오답/거부 인지 가능한 날카로운 에러 버즈 |
| 33 | `round.countdown` | `round_countdown_01` | 32.93 - 33.03 | **PASS** | 3-2-1 카운트다운 핍으로 사용하기 깔끔한 짧은 비프 |
| 34 | `round.go` | `round_go_01` | 33.49 - 33.71 | **PASS** | 시작 신호로 쓰기 좋은 밝은 상승 차임 |
| 35 | `round.time_warning` | `round_time_warning_01` | 34.17 - 34.52 | **REPLACE** | 밝고 행복한 8비트 코인/보상 상승음으로 30초 긴급 경고와 정서 불일치 |
| 36 | `round.time_up` | `round_time_up_01` | 34.98 - 35.68 | **REPLACE** | 타이머 태엽/초침 틱틱 소리여서 라운드 종료 휘슬·부저 역할 불가 |
| 37 | `result.star` | `result_star_01` | 36.14 - 36.34 | **PASS** | 별 획득 연출용 밝은 딩/차임 악센트 적합 |
| 38 | `result.success` | `result_success_01` | 36.80 - 38.20 | **PASS** | 경쾌한 브라스/밴드 승리 팡파르, 클리어 연출과 잘 어울림 |
| 39 | `result.failure` | `result_failure_01` | 38.66 - 39.86 | **REPLACE** | 화사한 하프/실로폰 장조 업적 팡파르로 실패 결과와 정반대 음원 |
