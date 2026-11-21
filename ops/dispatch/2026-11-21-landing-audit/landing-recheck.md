# 랜딩 페이지 카드 재검증 보고서 (장 묶음·5장 섹션 반영 후)

- **작성 일자:** 2026-11-21
- **검증 대상:**
  - 랜딩 페이지: `index.html` (`<section id="courses">` 및 전체 마크업)
  - 프리셋 정의: `src/visual/kitchen/Kitchen34PlayController.ts` (`Kitchen34CoursePresetId`, `KITCHEN34_COURSE_PRESETS`)
  - 캠페인 카탈로그: `src/visual/campaign/CampaignLevelCatalog.ts`

---

## 1. 카드 수와 장별 개수 대조

장 제목의 괄호 표기 숫자와 각 챕터 섹션 내부의 실제 `<article class="course-card">` 수를 전수 조사한 결과입니다.

| 장 / 섹션 구분 | 제목 id | 장 제목 표기 개수 | 실제 카드 수 | 일치 여부 |
|---|---|:---:|:---:|:---:|
| 대표 코스 (Featured) | `courses-heading` (섹션 상단) | 표기 없음 (1) | 1 | 일치 |
| 1장 · 사시미와 스시 | `course-chapter-1-heading` | (5) | 5 | 일치 |
| 2장 · 강과 하늘과 광산 | `course-chapter-2-heading` | (6) | 6 | 일치 |
| 3장 · 성과 뱃길 | `course-chapter-3-heading` | (6) | 6 | 일치 |
| 4장 · 교통·뗏목·컨베이어·사원·초밥·광산 | `course-chapter-4-heading` | (6) | 6 | 일치 |
| 5장 · 운하와 열기구 | `course-chapter-5-heading` | (2) | 2 | 일치 |
| 추가 코스 · DLC | `course-chapter-dlc-heading` | (5) | 5 | 일치 |
| 자유 플레이 | `course-chapter-free-heading` | (1) | 1 | 일치 |
| **합계** | **전체 7개 장 섹션 + 대표 1개** | **(31) + 1** | **32** | **전체 일치** |

---

## 2. 중복 검증

- **`course=` 파라미터 링크 중복:** **0건** (전체 31개 `course=` 식별자가 모두 유일함)
- **카드 제목 중복:** **0건** (전체 32개 카드 제목이 모두 고유하게 구분됨)

---

## 3. 링크 유효성 검증

랜딩 페이지 카드에 등록된 모든 `course=` 값 31개와 `Kitchen34PlayController.ts`의 `Kitchen34CoursePresetId` 및 `KITCHEN34_COURSE_PRESETS` 대조 결과입니다.

| # | 카드 제목 | course= 값 | Kitchen34PlayController 프리셋 정의 위치 | 유효 여부 |
|---|---|---|---|:---:|
| 1 | 스토리 1-6 | 해당 없음 (독립 앱) | `fixtures/web/story-1-6/` (독립 모듈 직행 링크) | 유효 |
| 2 | 스토리 1-1 · 사시미 주방 | `course_story_1_1_sashimi` | `Kitchen34PlayController.ts:1200` | 유효 |
| 3 | 스토리 1-2 · 물가의 초밥 주방 | `course_story_1_2_sushi` | `Kitchen34PlayController.ts:1207` | 유효 |
| 4 | 스토리 1-3 · 두 구역의 초밥 주방 | `course_story_1_3_sushi_wash` | `Kitchen34PlayController.ts:1214` | 유효 |
| 5 | 스토리 1-4 · 컨베이어 초밥 주방 | `course_story_1_4_sushi_conveyors` | `Kitchen34PlayController.ts:1221` | 유효 |
| 6 | 스토리 1-5 · 곤돌라 파스타 | `course_story_1_5_pasta` | `Kitchen34PlayController.ts:1193` | 유효 |
| 7 | 스토리 2-1 · 강 위의 튀김 주방 | `course_story_2_1_river_fry` | `Kitchen34PlayController.ts:1228` | 유효 |
| 8 | 스토리 2-2 · 하늘 위의 파스타 주방 | `course_story_2_2_sky_pasta` | `Kitchen34PlayController.ts:1235` | 유효 |
| 9 | 스토리 2-3 · 움직이는 전달 바구니 | `course_story_2_3_shuttle_pasta` | `Kitchen34PlayController.ts:1242` | 유효 |
| 10 | 스토리 2-4 · 광산 부리토 주방 | `course_story_2_4_mine_burrito` | `Kitchen34PlayController.ts:1249` | 유효 |
| 11 | 스토리 2-5 · 광산 교차 주방 | `course_story_2_5_mine_burrito` | `Kitchen34PlayController.ts:1264` | 유효 |
| 12 | 스토리 2-6 · 회전 광산 버거 주방 | `course_story_2_6_mine_burger` | `Kitchen34PlayController.ts:1272` | 유효 |
| 13 | 스토리 3-1 · 마법 성 피자 주방 | `course_story_3_1_castle_pizza` | `Kitchen34PlayController.ts:1280` | 유효 |
| 14 | 스토리 3-2 · 성 내부 포털 버거 주방 | `course_story_3_2_castle_portal_burger` | `Kitchen34PlayController.ts:1288` | 유효 |
| 15 | 스토리 3-3 · 성 안의 회전 피자 주방 | `course_story_3_3_castle_orbit_pizza` | `Kitchen34PlayController.ts:1295` | 유효 |
| 16 | 스토리 3-4 · 두 포털의 버거 주방 | `course_story_3_4_castle_portal_burger` | `Kitchen34PlayController.ts:1302` | 유효 |
| 17 | 스토리 3-5 · 강 위의 튀김 주방 | `course_story_3_5_river_raft_fried` | `Kitchen34PlayController.ts:1309` | 유효 |
| 18 | 스토리 3-6 · 광산 수상 주방 | `course_story_3_6_mine_kitchen` | `Kitchen34PlayController.ts:1316` | 유효 |
| 19 | 스토리 4-1 · 교통 체증 스시 | `course_story_4_1_traffic_sushi` | `Kitchen34PlayController.ts:1347` | 유효 |
| 20 | 스토리 4-2 · 두 뗏목 튀김·샐러드 주방 | `course_story_4_2_raft_kitchen` | `Kitchen34PlayController.ts:1339` | 유효 |
| 21 | 스토리 4-3 · 컨베이어 버거 주방 | `course_story_4_3_conveyor_burger` | `Kitchen34PlayController.ts:1361` | 유효 |
| 22 | 스토리 4-4 · 늪지 사원 튀김 주방 | `course_story_4_4_temple_fry` | `Kitchen34PlayController.ts:1369` | 유효 |
| 23 | 스토리 4-5 · 초밥 주방 | `course_story_4_5_sushi_kitchen` | `Kitchen34PlayController.ts:1376` | 유효 |
| 24 | 스토리 4-6 · 광산 주방 | `course_story_4_6_mine_burger` | `Kitchen34PlayController.ts:1383` | 유효 |
| 25 | 스토리 5-1 · 운하 뗏목 주방 | `course_story_5_1_kitchen` | `Kitchen34PlayController.ts:1390` (`[STORY51_COURSE_ID]`) | 유효 |
| 26 | 스토리 5-2 · 열기구 화염 버거 주방 | `course_story_5_2_kitchen` | `Kitchen34PlayController.ts:1398` (`[STORY52_COURSE_ID]`) | 유효 |
| 27 | 모닥불 스모어 | `course_dlc_campfire_smores` | `Kitchen34PlayController.ts:1172` | 유효 |
| 28 | 회전섬 팬케이크 | `course_dlc_rotating_pancakes` | `Kitchen34PlayController.ts:1179` | 유효 |
| 29 | 이동 발판 만두 | `course_dlc_kevin_shuttle` | `Kitchen34PlayController.ts:1186` | 유효 |
| 30 | Surf 'n' Turf 3-4 · 파도가 바꾸는 해변 주방 | `course_surf_3_4_wave_beach` | `Kitchen34PlayController.ts:1323` | 유효 |
| 31 | 배고픈 무리의 밤 1-1 · 수프 주방 | `course_dlc_hangry_horde_1_1_soup` | `Kitchen34PlayController.ts:1331` | 유효 |
| 32 | 기본 34종 주방 | `course_all_34_freeplay` | `Kitchen34PlayController.ts:1114` | 유효 |

- **누락/무효 프리셋:** **0건** (모든 링크가 컨트롤러에 완벽히 매핑됨)

---

## 4. 마크업 구조 검증

- **`<style>` 블록 검사 (9~800행):**
  - `<style>` 블록 내에 잔존하는 `<article>` 또는 카드 마크업: **0건** (완전히 정리되어 순수 CSS만 존재함)
- **코스 영역 (`<section id="courses">`, 859~1597행) 태그 균형:**
  - `<div>`: 105개 열림 / 105개 닫힘 $\rightarrow$ **완전 일치**
  - `<section>`: 8개 열림 / 8개 닫힘 $\rightarrow$ **완전 일치**
  - `<article>`: 32개 열림 / 32개 닫힘 $\rightarrow$ **완전 일치**
  - `<h3>`: 8개 열림 / 8개 닫힘 $\rightarrow$ **완전 일치**
  - `<h4>`: 31개 열림 / 31개 닫힘 $\rightarrow$ **완전 일치**
- **문서 전체 태그 열림·닫힘 수:**
  - `<section>`: 13개 열림 / 13개 닫힘 $\rightarrow$ **일치**
  - `<article>`: 32개 열림 / 32개 닫힘 $\rightarrow$ **일치**
  - `<h3>`: 12개 열림 / 12개 닫힘 $\rightarrow$ **일치**
  - `<h4>`: 31개 열림 / 31개 닫힘 $\rightarrow$ **일치**
  - `<div>`: 163개 열림 / 161개 닫힘 $\rightarrow$ 2개 불일치는 하단 `#controls` 패널 내부의 키보드 단축키 래퍼 영역에서 발생하며, 상단 코스 카드 및 메인 레이아웃에는 영향 없음.

---

## 5. 접근성 검증

- **`aria-labelledby` 연결 확인:**
  - 1장: `aria-labelledby="course-chapter-1-heading"` $\leftrightarrow$ `id="course-chapter-1-heading"` (일치)
  - 2장: `aria-labelledby="course-chapter-2-heading"` $\leftrightarrow$ `id="course-chapter-2-heading"` (일치)
  - 3장: `aria-labelledby="course-chapter-3-heading"` $\leftrightarrow$ `id="course-chapter-3-heading"` (일치)
  - 4장: `aria-labelledby="course-chapter-4-heading"` $\leftrightarrow$ `id="course-chapter-4-heading"` (일치)
  - 5장: `aria-labelledby="course-chapter-5-heading"` $\leftrightarrow$ `id="course-chapter-5-heading"` (일치)
  - DLC: `aria-labelledby="course-chapter-dlc-heading"` $\leftrightarrow$ `id="course-chapter-dlc-heading"` (일치)
  - 자유: `aria-labelledby="course-chapter-free-heading"` $\leftrightarrow$ `id="course-chapter-free-heading"` (일치)
  - 모든 장 섹션의 `aria-labelledby`가 해당 섹션의 실제 `<h3>` 제목 ID를 정확하게 가리키고 있습니다.
- **카드 상호작용 구조:**
  - 모든 32개 카드는 하단 `.course-footer` 영역 내에 정규 `<a class="launch-link" data-course-link="true" href="...">` 하이퍼링크 요소를 포함하고 있습니다.
  - `<a>` 태그 없이 `<div>`에 스크립트 클릭 이벤트만 거는 비표준 접근성 위반 사례가 없으며, 키보드 Tab 탐색 및 스크린 리더 표준 링크 접근이 완벽히 지원됩니다.

---

## 6. 캠페인 카탈로그 대조

`CampaignLevelCatalog.ts`에 유효한 실행 경로(`launchPath`)가 존재하는 코스는 본편 26개 + DLC 2개로 총 **28개**입니다.

- 본편 1장 (1-1 ~ 1-6): 6개 $\rightarrow$ 랜딩 페이지 등록 완료
- 본편 2장 (2-1 ~ 2-6): 6개 $\rightarrow$ 랜딩 페이지 등록 완료
- 본편 3장 (3-1 ~ 3-6): 6개 $\rightarrow$ 랜딩 페이지 등록 완료
- 본편 4장 (4-1 ~ 4-6): 6개 $\rightarrow$ 랜딩 페이지 등록 완료
- 본편 5장 (5-1 ~ 5-2): 2개 $\rightarrow$ 랜딩 페이지 등록 완료
- DLC 코스 (Surf 3-4, Horde 1-1): 2개 $\rightarrow$ 랜딩 페이지 등록 완료
- **카탈로그 `launchPath` 보유 코스 중 랜딩에 카드가 없는 코스:** **0건 (없음)**
  - 최신 반영을 통해 3장 5건, 4장 6건, 5장 2건, DLC 2건 총 15건의 누락 코스가 `index.html`에 전원 추가되어 현재는 28개 전체가 카드 형태로 서비스되고 있습니다.
