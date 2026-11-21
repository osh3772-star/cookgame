# 랜딩 페이지 코스 카드 ↔ 실제 프리셋 일치 감사 보고서

- **작성 일자:** 2026-11-21
- **감사 대상:**
  - 랜딩 페이지: `index.html` (`<section id="courses">`)
  - 프리셋 정의: `src/visual/kitchen/Kitchen34PlayController.ts` (`Kitchen34CoursePresetId`, `KITCHEN34_COURSE_PRESETS`)
  - 캠페인 카탈로그: `src/visual/campaign/CampaignLevelCatalog.ts` (`BASE_CAMPAIGN_LEVELS`, `SURF_CAMPAIGN_LEVELS`, `HORDE_CAMPAIGN_LEVELS`)

---

## 1. 개요 및 요약

- `index.html` 내 `<section id="courses">`에 배치된 카드는 총 **17장**(대표 코스 1-6 1장 + 1장 5장 + 2장 6장 + 3장 1장 + 추가 코스 DLC 3장 + 자유 플레이 1장)입니다.
- 랜딩 페이지 카드 17장의 `course=` 식별자는 모두 `Kitchen34PlayController.ts`의 프리셋 레코드와 정확히 일치합니다(대표 1-6은 독립 모듈 직행 링크).
- 캠페인 카탈로그(`CampaignLevelCatalog.ts`)에는 실제 실행 경로(`launchPath`)가 연결되어 있으나, 랜딩 페이지(`index.html`)에는 카드가 등록되지 않은 코스는 총 **15건**입니다.
- 장 묶음 제목의 개수 표기(`1장 (5)`, `2장 (6)`, `3장 (1)`, `DLC (3)`, `자유 플레이 (1)`)는 실제 하위 카드 개수와 완전히 일치합니다.

---

## 2. 랜딩 페이지 카드 ↔ 프리셋 대조표 (17장)

| # | 카드 제목 | course= 값 | 프리셋 정의 위치 | 카탈로그 implementation | 일치 |
|---|---|---|---|---|---|
| 1 | 스토리 1-6 | 해당 없음 (독립 앱) | fixtures/web/story-1-6/ (독립 구동) | available | 일치 |
| 2 | 스토리 1-1 · 사시미 주방 | course_story_1_1_sashimi | Kitchen34PlayController.ts:1200 | candidate | 일치 |
| 3 | 스토리 1-2 · 물가의 초밥 주방 | course_story_1_2_sushi | Kitchen34PlayController.ts:1207 | candidate | 일치 |
| 4 | 스토리 1-3 · 두 구역의 초밥 주방 | course_story_1_3_sushi_wash | Kitchen34PlayController.ts:1214 | candidate | 일치 |
| 5 | 스토리 1-4 · 컨베이어 초밥 주방 | course_story_1_4_sushi_conveyors | Kitchen34PlayController.ts:1221 | candidate | 일치 |
| 6 | 스토리 1-5 · 곤돌라 파스타 | course_story_1_5_pasta | Kitchen34PlayController.ts:1193 | candidate | 일치 |
| 7 | 스토리 2-1 · 강 위의 튀김 주방 | course_story_2_1_river_fry | Kitchen34PlayController.ts:1228 | candidate | 일치 |
| 8 | 스토리 2-2 · 하늘 위의 파스타 주방 | course_story_2_2_sky_pasta | Kitchen34PlayController.ts:1235 | candidate | 일치 |
| 9 | 스토리 2-3 · 움직이는 전달 바구니 | course_story_2_3_shuttle_pasta | Kitchen34PlayController.ts:1242 | candidate | 일치 |
| 10 | 스토리 2-4 · 광산 부리토 주방 | course_story_2_4_mine_burrito | Kitchen34PlayController.ts:1249 | candidate | 일치 |
| 11 | 스토리 2-5 · 광산 교차 주방 | course_story_2_5_mine_burrito | Kitchen34PlayController.ts:1264 | candidate | 일치 |
| 12 | 스토리 2-6 · 회전 광산 버거 주방 | course_story_2_6_mine_burger | Kitchen34PlayController.ts:1272 | candidate | 일치 |
| 13 | 스토리 3-1 · 마법 성 피자 주방 | course_story_3_1_castle_pizza | Kitchen34PlayController.ts:1280 | candidate | 일치 |
| 14 | 모닥불 스모어 | course_dlc_campfire_smores | Kitchen34PlayController.ts:1172 | 확인 불가 (카탈로그 외 별도 보조 코스) | 일치 |
| 15 | 회전섬 팬케이크 | course_dlc_rotating_pancakes | Kitchen34PlayController.ts:1179 | 확인 불가 (카탈로그 외 별도 보조 코스) | 일치 |
| 16 | 이동 발판 만두 | course_dlc_kevin_shuttle | Kitchen34PlayController.ts:1186 | 확인 불가 (카탈로그 외 별도 보조 코스) | 일치 |
| 17 | 기본 34종 주방 | course_all_34_freeplay | Kitchen34PlayController.ts:1114 | 확인 불가 (카탈로그 외 자유 연습 코스) | 일치 |

---

## 3. 랜딩 페이지에 없는 launchPath 보유 코스 목록 (15건)

카탈로그(`src/visual/campaign/CampaignLevelCatalog.ts`)에는 유효한 `launchPath`가 등록되어 있으나 `index.html`의 `<section id="courses">`에 카드가 존재하지 않는 코스 목록입니다.

| course= 값 | 카탈로그 제목 | implementation | launchPath 존재 |
|---|---|---|---|
| course_story_3_2_castle_portal_burger | 스토리 3-2 · 성 내부 포털 버거 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_3_2_castle_portal_burger&quality=low) |
| course_story_3_3_castle_orbit_pizza | 스토리 3-3 · 성 안의 회전 피자 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_3_3_castle_orbit_pizza&quality=low) |
| course_story_3_4_castle_portal_burger | 스토리 3-4 · 두 포털의 버거 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_3_4_castle_portal_burger&quality=low) |
| course_story_3_5_river_raft_fried | 스토리 3-5 · 강 위의 튀김 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_3_5_river_raft_fried&quality=low) |
| course_story_3_6_mine_kitchen | 스토리 3-6 · 광산 수상 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_3_6_mine_kitchen&quality=low) |
| course_story_4_1_traffic_sushi | 스토리 4-1 · 교통 체증 스시 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_1_traffic_sushi&quality=low) |
| course_story_4_2_raft_kitchen | 스토리 4-2 · 두 뗏목 튀김·샐러드 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_2_raft_kitchen&quality=low) |
| course_story_4_3_conveyor_burger | 스토리 4-3 · 컨베이어 버거 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_3_conveyor_burger&quality=low) |
| course_story_4_4_temple_fry | 스토리 4-4 · 늪지 사원 튀김 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_4_temple_fry&quality=low) |
| course_story_4_5_sushi_kitchen | 스토리 4-5 · 초밥 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_5_sushi_kitchen&quality=low) |
| course_story_4_6_mine_burger | 스토리 4-6 · 광산 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_6_mine_burger&quality=low) |
| course_story_5_1_kitchen | 스토리 5-1 · 운하 뗏목 주방 | candidate | 존재 (`STORY51_COURSE_ID` 템플릿 보간, /fixtures/web/story-1-6/?mode=kitchen34&course=course_story_5_1_kitchen&quality=low) |
| course_story_5_2_kitchen | 스토리 5-2 · 화염 분출 주방 | candidate | 존재 (`STORY52_COURSE_ID` 템플릿 보간, /fixtures/web/story-1-6/?mode=kitchen34&course=course_story_5_2_kitchen&quality=low) |
| course_surf_3_4_wave_beach | Surf 'n' Turf 3-4 · 파도가 바꾸는 해변 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_surf_3_4_wave_beach&quality=low) |
| course_dlc_hangry_horde_1_1_soup | 배고픈 무리의 밤 1-1 · 수프 주방 | candidate | 존재 (/fixtures/web/story-1-6/?mode=kitchen34&course=course_dlc_hangry_horde_1_1_soup&quality=low) |

---

## 4. 장 묶음 제목의 개수 표기 대조

- `1장 · 사시미와 스시 (5)`: 하위 카드 5개 (1-1, 1-2, 1-3, 1-4, 1-5) $\rightarrow$ **일치**
- `2장 · 강과 하늘과 광산 (6)`: 하위 카드 6개 (2-1, 2-2, 2-3, 2-4, 2-5, 2-6) $\rightarrow$ **일치**
- `3장 · 성과 뱃길 (1)`: 하위 카드 1개 (3-1) $\rightarrow$ **일치**
- `추가 코스 · DLC (3)`: 하위 카드 3개 (모닥불 스모어, 회전섬 팬케이크, 이동 발판 만두) $\rightarrow$ **일치**
- `자유 플레이 (1)`: 하위 카드 1개 (기본 34종 주방) $\rightarrow$ **일치**
- 상단 대표 코스 카드 1개 (`스토리 1-6`) 포함 총 카드 수: **17개**

---

## 5. 검수 정정 (Astra, 2026-11-21)

- 3절의 Story 5-1/5-2 코스 ID 두 개를 바로잡았다. 원래 보고서에는 `course_story_5_1_canal_raft`,
  `course_story_5_2_fire_spurt`로 적혀 있었으나 실제 값은 `course_story_5_1_kitchen`,
  `course_story_5_2_kitchen`이다(`Story51KitchenLayout.ts:7`, `Story52KitchenLayout.ts:8`의
  `STORY51_COURSE_ID`/`STORY52_COURSE_ID`). 카탈로그는 이 상수를 템플릿으로 보간하므로 문자열을
  직접 적으면 틀리기 쉽다.
- 2절의 프리셋 정의 줄 번호는 표본 확인 결과 일치한다(`course_dlc_campfire_smores`:1172,
  `course_story_1_5_pasta`:1193).
- 미등록 코스 건수 15건은 그대로 유효하다.
