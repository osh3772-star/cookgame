
# `handoff/fubuki` 미리보기 vs 실제 게임 맵 전수 차이 분석 보고서

- **작성일**: 2026-11-22 (캡처 기준: 2026-11-21)
- **검증 상태**: `분석 완료 / 검증 대기`
- **산출물 디렉터리**: `handoff/PREVIEW_VS_MAP_DIFF_2026-11-21/`
  - 통합 보고서: [REPORT.md](REPORT.md)
  - 섹션별 상세 분석 (6종, 총 342 KB): [S1-world1-tutorial.md](sections/S1-world1-tutorial.md) · [S2-world2.md](sections/S2-world2.md) · [S3-world3.md](sections/S3-world3.md) · [S4-world4.md](sections/S4-world4.md) · [S5-kevin5-shared-partB.md](sections/S5-kevin5-shared-partB.md) · [S6-ui-hud.md](sections/S6-ui-hud.md)
  - 실기 캡처 원본: `captures/` (57타깃 78장, 동적 `-t30` 포함, 로그 [capture-report.json](capture-report.json))
  - 좌우 대조 합성 이미지: `side-by-side/` (116장, 누락 0건)

---

## 1. 개요 및 기준 조건

| 항목 | 내용 |
|---|---|
| **기준 코드 상태** | Git HEAD `cc46c91` (`main`) + **라이브 작업 트리 미커밋 변경분 포함** (`src/visual/levels/*.ts` 23개 및 `src/visual/fx/Story16StagePack.ts` — `Oc2Glb25AssetLoader` 기반 2026-11-21 신규 25종 GLB 마운트 반영본) |
| **서비스 서버** | 로컬 Vite 개발 서버 `http://127.0.0.1:5173` (기존 실행 서버 그대로 사용, 종료/재시작 없음) |
| **캡처 방법·규격** | Headless Chrome (`--headless=new`, SwiftShader WebGL) + CDP, `1672×941` (`deviceScaleFactor: 1`), `quality=low`(런처 기본값). 모든 게임 맵은 시작 오버레이(`#kitchen-campaign-ready` / 투척 튜토리얼)를 닫고 실플레이 진입 후 촬영. 동적 기믹 맵은 주기별 경과 시점(`-t30.png`) 2차 캡처 병행. **57/57 타깃 콘솔 오류 0건 · 페이지 오류 0건.** |
| **비교 대상 전수 범위** | ① **Part A 컨셉 시트 7종** (Wave 01 16장 · Wave 02 7장 · Wave 03 12장 · Wave 04 12장 · Wave 05 13장 · Kevin 5 19장 · 원작 UI 16패널 = **95타일/패널 100% 커버**) ② **Part B 개별 Blender/GLB preview 81종 전수 목록** (`Astra 5종`, `GLB Checkpoint W1~W5/Surf/Horde + Reopened 34종`, `단독 Blender 13종 + Story12 랜턴`, `Surf/Horde Wave 22~25 4맵`, `Story 5-1~6-6 12맵`) ③ **Part C UI/HUD** (원작 16패널 + Wave 26 + `oc2-ui`/`oc2-hud` 개별 21종 + 프런트엔드 5화면 & 인게임 HUD 5종) |
| **컨셉 이미지 한계 명시** | `handoff/fubuki/오버쿡2_확장_01~05차` 및 `케빈5_도로주방_배경_이미지에셋_19장_v01`은 각 README 및 `wave-0X-source-index.csv`에 명시된 대로 `"modeling concepts / original game references, not exported assets"`(원작 스틸 기반 재구성 컨셉)이다. 따라서 **미리보기 컨셉과의 차이가 반드시 원작 게임과의 차이를 뜻하지는 않는다.** 각 섹션 상세표에서는 `wave-0X-source-index.csv`의 `confirmed` / `reference_observations` 및 `00_레퍼런스와_사용법.md`를 근거로 `[원작 확정]` 항목과 `[컨셉 해석]` 항목을 구분 표기했다. |
| **자체 감사 및 교차 검증** | ① 95개 컨셉 시트 타일/패널 누락 **0건** · `preview-list.txt` 81개 항목 누락 **0건** · 미검증 합격·수락 단정 표현 **0건** 확인. ② `1-1`, `2-6`, `4-1`, `Kevin 5` 4개 맵의 `side-by-side/*.png`를 직접 재열람해 섹션 서술 일치 확인. ③ `Story43_Conveyor_Placement_QA`에 대해 S4(4모서리 벨트 타일 결손)와 S5 간 판정 차이를 `story-4-3.png` 재확인으로 해소해 S5 표를 `중(부분)`으로 통일 정정했다. |

---

## 2. 전체 요약표 (총 558개 오브젝트·컴포넌트 비교 항목)

### 2-1. 섹션별 총괄 집계

| 섹션 | 담당 범위 | 캡처 타깃 | 상 | 중 | 하 | 일치 | 미확인 | 합계 | 상세 보고서 |
|---|---|---|---:|---:|---:|---:|---:|---:|---|
| **S1** | World 1 (1-1~1-6) + Tutorial + W01 #01/#02/#10/#13~16 | 10종 (1-5 `t30` 포함) | 51 | 31 | 4 | 17 | 19 | 122 | [S1-world1-tutorial.md](sections/S1-world1-tutorial.md) |
| **S2** | World 2 (2-1~2-6 전 변형) + W01 #03/#04/#09 + W03 키트·음식 | 6맵 (2-1/2-2/2-3/2-6 `t30` 포함) | 16 | 34 | 6 | 15 | 7 | 78 | [S2-world2.md](sections/S2-world2.md) |
| **S3** | World 3 (3-1~3-6 전 변형) + W01 #05/#06 + W04 키트·음식 | 6맵 (3-1/3-2/3-3/3-5/3-6 `t30` 포함) | 47 | 20 | 17 | 11 | 13 | 108 | [S3-world3.md](sections/S3-world3.md) |
| **S4** | World 4 (4-1~4-6 전 변형) + W05 #12/#13 키트 | 6맵 (전부 `t30` 포함) | 48 | 24 | 5 | 2 | 14 | 93 | [S4-world4.md](sections/S4-world4.md) |
| **S5** | Kevin 5 (19장) + W01 #07/#08/#11/#12 + Part B 전체 (W5·W6·Surf·Horde 포함) | 24맵 (5-1/5-2/Kevin5/Surf `t30` 포함) | 33 | 37 | 14 | 32 | 0 | 116 | [S5-kevin5-shared-partB.md](sections/S5-kevin5-shared-partB.md) |
| **S6** | Part C UI 원작 16패널 + Wave 26 + 개별 UI/HUD 21종 + 실화면 HUD | UI 5화면 + 인게임 5맵 교차 | 10 | 19 | 9 | 2 | 1 | 41 | [S6-ui-hud.md](sections/S6-ui-hud.md) |
| **합계** | **전 범위 (95시트 타일 + 81개별 preview + UI/HUD)** | **57타깃 78장 (완료 100%)** | **205** | **165** | **55** | **79** | **54** | **558** | — |

### 2-2. 맵·영역별 세부 집계표

| 영역 / 맵 ID | 대응 미리보기 | 캡처 상태 | 상 | 중 | 하 | 일치 | 미확인 | 섹션 |
|---|---|---|---:|---:|---:|---:|---:|---|
| **Tutorial** (`course_tutorial_onion_castle`) | W02 `story-tutorial-clean` | `tutorial.png` | 8 | 2 | 0 | 1 | 1 | S1 |
| **Story 1-1** (`course_story_1_1_sashimi`) | W01 `13`, `15` | `story-1-1.png` | 4 | 3 | 2 | 3 | 2 | S1 |
| **Story 1-2** (`course_story_1_2_sushi`) | W01 `14`, `16`, `10` | `story-1-2.png` | 3 | 4 | 0 | 3 | 2 | S1 |
| **Story 1-3** (`course_story_1_3_sushi_wash`) | W02 `story-1-3-clean` | `story-1-3.png` | 5 | 2 | 0 | 3 | 2 | S1 |
| **Story 1-4** (`course_story_1_4_sushi_conveyors`) | W02 `story-1-4-clean` | `story-1-4.png` | 7 | 2 | 0 | 1 | 2 | S1 |
| **Story 1-5** (`course_story_1_5_pasta`) | W02 `story-1-5-clean`, W01 `01` | `story-1-5.png`, `-t30` | 4 | 5 | 0 | 2 | 1 | S1 |
| **Story 1-6 Balloon** (`?stage=balloon`) | W02 `story-1-6-clean`, W01 `02` | `story-1-6-balloon.png` | 4 | 4 | 1 | 2 | 1 | S1 |
| **Story 1-6 Storm** (`?stage=balloon_storm`) | W02 `story-1-6-storm` | `story-1-6-storm.png` | 6 | 4 | 0 | 1 | 1 | S1 |
| **Story 1-6 After-Crash** (`?stage=sushi_restaurant_after_crash`) | W02 `story-1-6-after-crash` | `story-1-6-after-crash.png` | 9 | 1 | 0 | 1 | 1 | S1 |
| **Story 1-6 Descent** (`?stage=descent`, 보충) | 대응 미리보기 없음 | `story-1-6-descent.png` | 1 | 4 | 1 | 0 | 6 | S1 |
| **Story 2-1** (`course_story_2_1_river_fry`) | W03 `01`, W01 `03`, `04` | `story-2-1.png`, `-t30` | 3 | 3 | 2 | 3 | 1 | S2 |
| **Story 2-2** (`course_story_2_2_sky_pasta`) | W03 `02`, `12` (displaced) | `story-2-2.png`, `-t30` | 2 | 7 | 1 | 1 | 1 | S2 |
| **Story 2-3** (`course_story_2_3_shuttle_pasta`) | W03 `03` | `story-2-3.png`, `-t30` | 3 | 5 | 0 | 3 | 1 | S2 |
| **Story 2-4** (`course_story_2_4_mine_burrito`) | W03 `04` | `story-2-4.png` | 2 | 6 | 0 | 3 | 1 | S2 |
| **Story 2-5** (`course_story_2_5_mine_burrito`) | W03 `05`, `07` | `story-2-5.png` | 2 | 5 | 2 | 2 | 1 | S2 |
| **Story 2-6** (`course_story_2_6_mine_burger`) | W03 `06`, `08`, `09`, W01 `09` | `story-2-6.png`, `-t30` | 2 | 6 | 1 | 2 | 1 | S2 |
| **W03 음식 2종** (파스타·광산 버거) | W03 `10`, `11` | `story-2-2`/`2-6` 교차 | 2 | 2 | 0 | 1 | 1 | S2 |
| **W01 05/06 마법 성채 스테이지·키트** | W01 `05`, `06` | `story-3-1`~`3-4` 교차 | 7 | 6 | 0 | 0 | 0 | S3 |
| **Story 3-1** (`course_story_3_1_castle_pizza`) | W04 `01` | `story-3-1.png`, `-t30` | 6 | 2 | 2 | 2 | 2 | S3 |
| **Story 3-2** (`course_story_3_2_castle_portal_burger`) | W04 `02` | `story-3-2.png`, `-t30` | 6 | 3 | 2 | 2 | 2 | S3 |
| **Story 3-3** (`course_story_3_3_castle_orbit_pizza`) | W04 `03` | `story-3-3.png`, `-t30` | 6 | 2 | 3 | 1 | 2 | S3 |
| **Story 3-4** (+ W04 `10` 포털 키트) | W04 `04`, `10` | `story-3-4.png` | 6 | 5 | 3 | 2 | 2 | S3 |
| **Story 3-5** (`course_story_3_5_river_raft_fried`) | W04 `05` (side), `06` (stacked) | `story-3-5.png`, `-t30` | 6 | 0 | 3 | 2 | 1 | S3 |
| **Story 3-6** (+ W04 `11` 진자·`12` 부리토) | W04 `07`, `08`, `09`, `11`, `12` | `story-3-6.png`, `-t30` | 10 | 2 | 4 | 2 | 4 | S3 |
| **Story 4-1** (+ W05 `12` 신호등 키트) | W05 `01`, `07`, `12` | `story-4-1.png`, `-t30` | 8 | 6 | 1 | 1 | 3 | S4 |
| **Story 4-2** (뗏목 4종 변형) | W05 `02`, `08`, `09`, `10` | `story-4-2.png`, `-t30` | 8 | 7 | 1 | 0 | 3 | S4 |
| **Story 4-3** (+ W05 `13` 컨베이어 키트) | W05 `03`, `13` | `story-4-3.png`, `-t30` | 9 | 3 | 2 | 0 | 2 | S4 |
| **Story 4-4** (`course_story_4_4_temple_fry`) | W05 `04` | `story-4-4.png`, `-t30` | 6 | 3 | 1 | 1 | 2 | S4 |
| **Story 4-5** (`course_story_4_5_sushi_kitchen`) | W05 `05` | `story-4-5.png`, `-t30` | 7 | 3 | 0 | 0 | 2 | S4 |
| **Story 4-6** (`course_story_4_6_mine_burger`) | W05 `06`, `11` | `story-4-6.png`, `-t30` | 10 | 2 | 0 | 0 | 2 | S4 |
| **Kevin 5 도로주방** (`course_kevin_5_road_kitchen`) | Kevin 5 19장 (`00`~`18`) | `kevin-5.png`, `-t30` | 7 | 9 | 5 | 0 | 0 | S5 |
| **W01 07/08 외계 행성** | W01 `07`, `08` | **해당 맵 없음** (전 맵 확인) | 2 | 0 | 0 | 0 | 0 | S5 |
| **W01 11/12 공용 조리기구·기본 재료** | W01 `11`, `12` | 다수 맵 캡처 교차 | 0 | 4 | 5 | 3 | 0 | S5 |
| **Part B-1 Astra 5종** (`15/22/24/31/32`) | Astra 개별 preview 5종 | 각 대응 맵 캡처 | 0 | 0 | 0 | 5 | 0 | S5 |
| **Part B-2 GLB Checkpoint + Reopened 34종** | W1~W5·Surf·Horde·Reopened 34종 | 각 대응 맵 캡처 | 8 | 12 | 3 | 11 | 0 | S5 |
| **Part B-3 단독 Blender 13종 + Story12 랜턴** | Story 12/23/26/33/41/43/44 14종 | 각 대응 맵 캡처 | 0 | 1 | 0 | 13 | 0 | S5 |
| **Surf 3-4 / Surf Kevin 1 / Horde 1-1 / Horde 1-2** | Wave 22~25 4맵 시안 | `surf-*`, `horde-*` | 11 | 4 | 1 | 0 | 0 | S5 |
| **Story 5-1 ~ 6-6 전체 맵 구성** (12맵) | Checkpoint·Reopened 대조 | `story-5-1`~`6-6` | 5 | 7 | 0 | 0 | 0 | S5 |
| **프런트엔드 UI 5화면 + 원작 16패널 + Wave 26** | 원작 UI 16패널 + Wave 26 | `ui-title`~`ui-map` | 5 | 6 | 5 | 1 | 1 | S6 |
| **인게임 HUD + 개별 UI/HUD 에셋 21종** | `oc2-hud-*`, `oc2-ui-*` 21종 | 인게임 5맵 캡처 교차 | 5 | 13 | 4 | 1 | 0 | S6 |

---

## 3. 전 맵 공통 반복 차이 (Cross-Cutting Issues)

개별 맵의 결함 이전에, 프로젝트 전역의 아키텍처·카메라·공용 에셋 파이프라인에서 반복적으로 나타나는 7가지 구조적 차이다.

1. **카메라 구도 및 사방 짙은 남색 허공 여백 (`KitchenCameraRig.ts`)**
   - 원작/미리보기는 **정면 수평(Yaw ≈ 0°)에 가까운 탑다운 부감 구도**로 배경 거리·수면·동굴·성벽이 16:9 화면 전체를 꽉 채운다.
   - 우리 게임은 **Pitch 50° / Yaw 35°~45° 대각선 아이소메트릭 직교 카메라**로 유한한 직사각 바닥판만 중앙에 작게 비추며, 사방 40~60%에 단색 다크 네이비(`#1a2233` 계열) 공허가 노출된다. `1-5`·`2-2`·`2-3`에서는 하늘 평면(`skyMesh`)이 대각선으로 잘려 네이비 삼각형이 드러난다.
2. **외곽 건축·배경 환경 부재 (유한 바닥판 고립 현상)**
   - `1-1`, `1-2`, `1-3`, `1-4`, `2-6`, `3-3`, `4-1`, `4-3`, `4-4`, `4-5`, `4-6`, `Kevin 5`, `Horde 1-1/1-2`, `Surf Kevin 1` 등 대다수 맵에서 외곽 벽돌 식당·야간 거리·벚꽃나무·광산 갱도 벽·성채 흉벽·열대 해변이 없거나 단순 박스 몇 개로 대체되어 주방이 허공에 섬처럼 떠 있다.
   - 반대로 `Tutorial`, `Story 5-6`, `Story 6-1~6-6`은 기존 `story31/32/34-castle-backdrop` GLB를 그대로 재사용하면서 좌표·크기를 맞추지 않아 성채 방이 북동쪽 허공에 동떨어져 부유한다.
3. **전 맵 공용 스테이션 다크 청록·차콜 팔레트 고정 (`Story16StationGlbLibrary.ts`, `Kitchen34AssetLibrary.ts`)**
   - 원작/미리보기는 테마별로 따뜻한 꿀색 원목 카운터, 빨간 가스화구 본체, 붉은 2구 램프 배식대 후드, 초록 테두리 사각 폐기구, 주황 튀김기, 보라 스탠드 믹서를 사용해 스테이션 기능과 색 대비가 즉각 읽힌다.
   - 현재 전 맵은 `oc2-story11-counter-plate-v01.glb` + `equipment.glb` 기반의 **어두운 슬레이트 상판 + 짙은 청록 캐비닛** 단일 톤으로 고정되어 있으며, `1-6`에서는 갈색 팩 스테이션과 청록 v1 오버라이드가 한 데크에 혼재한다.
4. **2026-11-21 신규 25종 GLB 라이브 적용 재검증 결과 (구 적용표 §4 대비)**
   - 구 적용표(`오버쿡2_GLB_25개_적용표_2026-11-21_최종.md` §4) 시점 이후 미커밋 작업으로 25종 중 상당수가 이미 마운트되었으나, **실기 캡처 육안 대조 결과 정상 시인 15종 vs 결함/미적용/차폐 10종**으로 갈렸다:
     - **정상 시인 (15종)**: `s11-crate-fish`, `s11-crate-shrimp`, `s21-river-bank`(직선 배열 어색), `s25-crystal-blue/green`, `s26-turntable-rail-trim`, `s34-portal-brass-frame`, `s35-raft-deck-seam`, `s41-street-edge`, `s42-swamp-bank-stakes`(이음 틈), `s45-lavender-mosaic`, `s51-plank-lanes`, `s53-mine-crossing-deck`, `surf34-boardwalk-trim`(북측 1면만), `horde12-oven-cabinet`(무발광·소형).
     - **결함·미연결·차폐·오배치 (10종)**:
       - `s16-airborne-study-v02.glb`: `Story16StagePack.ts:17` 기본 URL이 구 `balloon.glb` 유지 → **미적용**
       - `s22-roof-steam-vent-v01.glb`: 건물 없이 파란 하늘 허공 `[6.8, 0.2, -3.6]`에 단독 **부유** + 증기 FX 미연결
       - `s23-dining-checkered-v01.glb`: 남쪽 셔틀이 아닌 북쪽 구름 허공 `(-0.35, 0, -3.65)`에 극소 스케일로 **오배치**
       - `s36-timber-lattice-v01.glb`: 기존 갈색 절차 절벽 박스 내부에 본체가 **파묻혀 차폐**
       - `s43-moss-wall-v01.glb`: 주방과 떨어진 북측 외곽 허공에 2조각만 **고립**
       - `s46-chasm-rope-v01.glb`: 어두운 검은 수로 속 `y=0.02`에 놓여 **육안 식별 극저**
       - `s52-burner-housing-v01.glb`: 화염/상자 겹침 + 주변 열기구 갑판 바닥 **전면 누락**
       - `s54-join-seam-swatch-v01.glb`: 중앙 7칸 카운터 바로 아래에 놓여 **0% 노출(완전 차폐)**
       - `s65-shared-hall-runner-v01.glb` (`6-5`/`6-6`): 4면 테두리 타일을 11×3 / 12×4 반복해 연속 카펫이 아닌 **격자 와플 깨짐**
       - `horde11-moss-cobbles-v01.glb`: 코드 로드 호출에도 실기 캡처에서 단색 보라 바닥만 보임 (**미노출**)
     - *(추가 발견)* 기존 `kevin-platform-v1.glb`가 정작 대상인 `surf-kevin-1`에는 미장착되고 `kevin-3`/`6`/`8` 북동 배경에 오용됨.
5. **완성 요리 수직 적층 및 전용 3D 메시 부재 (`Kitchen34InteractiveScene.ts:5806-5934`)**
   - `ingredients.glb`에 개별 재료 5상태는 있으나 파스타·치즈버거·말림 부리토 전용 완성 GLB가 없고, `layoutDishContents()`가 스모어를 제외한 모든 접시 내용물을 **동일 높이 수평 원형 링**으로 나열해 수직 적층 버거·토핑 파스타·말림 부리토 실루엣을 구현하지 못한다.
6. **조명·수면·FX 저대비**
   - 연못(`1-2`), 강(`2-1`, `3-5`, `3-6`), 늪(`4-2`, `4-4`), 해변(`Surf 3-4`)이 단색 평면과 막대 선분 폴백이며 물결/코스틱 셰이더가 없다. 랜턴·네온·화덕·포털·신호등의 주변광(포인트 라이트/바닥 반사)과 차량 배기 연기·화재광 대비가 부족하다.
7. **UI·HUD 이원화, 개발자 문구 노출 및 에셋 미반입 (`S6`)**
   - `Story16HudOverlay`와 `KitchenCampaignHud`가 이원화되어 있으며 전 맵 HUD에 `TEST`, `_DEV`, `임시 제한시간`, `개발 점수`가 노출된다.
   - `ingredient-icon-atlas.ts`에 `파스타 면`, `양파`, `감자`, `리크` 아이콘이 빠져 남색 텍스트 칩으로 폴백된다.
   - `handoff/fubuki`에 제작된 `oc2-hud-*`/`oc2-ui-*` 20종 중 `map-preview-focus-frame.png` 1종만 `public/assets/frontend/`에 반입되었고 나머지 19종(화재 경고 타일, 오븐/냄비/팬 단계 아이콘, 호드 전용 HUD 5종 등)은 미반입 상태다.

---

## 4. 섹션별 상세 분석 링크 및 핵심 요약

- **[S1: World 1 (1-1~1-6) · Tutorial · Wave 01 #01/#02/#10/#13~16](sections/S1-world1-tutorial.md)** (`상 51 / 중 31 / 하 4 / 일치 17 / 미확인 19`)
  - `1-3` 북/남 배경벽 Z축 부호 반전 버그(`Story13KitchenVisual.ts:350-374`)로 화면 좌하단을 검은 벽이 가림.
  - `Tutorial`이 묘지 석조 안뜰 대신 성 주방 간이 배치+오이 누락+공중 성채 부유로 전면 괴리.
  - `1-6` `s16-airborne-study-v02.glb` 미연결(구 `balloon.glb` 미니 풍선·천막 잔존), `after-crash` 외곽 컨베이어·연보라 타일+전역 목재 잔해·다발 화재 누락.
  - `1-4` 청회색 체크 대신 베이지 타일·빨간 원뿔(`ConeGeometry`) 화덕·화살표 없는 벨트·허공 `SUSHI NIGHT` 판.
- **[S2: World 2 (2-1~2-6 전 변형) · W01 #03/#04/#09 · W03 키트·음식](sections/S2-world2.md)** (`상 16 / 중 34 / 하 6 / 일치 15 / 미확인 7`)
  - `2-1` `Story21RiverVisual._enhanceWaterContrast()`의 `PlaneGeometry` 일괄 순회 버그로 연잎 8장이 청록 사각형으로 변색.
  - `2-2` 중앙 덱 Z왕복(`t30`)은 작동하나 `s22-roof-steam-vent` 허공 부유 및 `skyMesh` 대각 절단.
  - `2-3` `s23-dining-checkered`가 남쪽 셔틀이 아닌 북쪽 구름 위 미니어처로 오배치 + `hill1/hill2` 갈색 원반이 하늘 가로막음.
  - `2-5` 동측 터널 밖 허공에 `story25RightCartGroup` 오프스테이지 상자 3개 노출; `2-6` 턴테이블 GLB·+90° 회전 작동 확인이나 직선 철로·광차 바퀴(`y<0` 매몰) 및 광산 벽/식당 0%.
- **[S3: World 3 (3-1~3-6 전 변형) · W01 #05/#06 · W04 키트·음식](sections/S3-world3.md)** (`상 47 / 중 20 / 하 17 / 일치 11 / 미확인 13`)
  - `3-1`/`3-2` Astra 성채 GLB는 정합되나 우측·남측 외벽/바닥 조명 대비 및 기믹 시각화 약화.
  - `3-3` 팔각 석판 GLB는 정합되나 성벽·창문·남쪽 발코니가 절차 박스이며 남측 성벽 누락.
  - `3-4` `s34-portal-brass-frame` 4곳 장착 확인(석조 외곽 아치·받침대 부재).
  - `3-5` `s35-raft-deck-seam` 적용 및 병렬↔수직 적층(`t30`) 작동 확인; `3-6` `s36-timber-lattice`가 절차 절벽 박스 내부에 매몰, 진자 로프(`11`) 미구현, 수상 페이즈(`waterfallStartSeconds=120`) 미캡처.
- **[S4: World 4 (4-1~4-6 전 변형) · W05 #12/#13 키트](sections/S4-world4.md)** (`상 48 / 중 24 / 하 5 / 일치 2 / 미확인 14`)
  - `4-1` `s41-street-edge`·`story41-traffic-signal` GLB 적용 확인; 반면 절차 박스 차량·신호-차량 미연동·쓰레기통 2기 누락·벚꽃/콘/소화전/상점가 부재.
  - `4-2` `s42-swamp-bank-stakes` 3모듈 적용 확인; 단 Z축 1D 왕복만 존재해 `08`(나란히)·`09`(대각선) 미구현, 북동 도마·남중앙 소화기 누락.
  - `4-3` `story43-belt-tile` 4모서리 코너 타일 결손 + `s43-moss-wall` 2조각 허공 고립; `4-4` 닭고기/감자/튀김기/반환대 오배치 + 돌풍 기믹 미구현.
  - `4-5` H자 컨베이어·반전 스위치·외벽 전무(네온/식탁 허공 부양); `4-6` 좌/우 광차 레일·크리스탈 좌우 전환 미구현 + 절차 플린스/GLB 스테이션 이중 중첩.
- **[S5: Kevin 5 (19장) · W01 #07/#08/#11/#12 · Part B 전체 (W5·W6·Surf·Horde)](sections/S5-kevin5-shared-partB.md)** (`상 33 / 중 37 / 하 14 / 일치 32 / 미확인 0`)
  - `Kevin 5` 식당-보도 미분리·동측 배식창 누락·차량/이동 작업대 미구현·스시 네온 & 4-1 신호등 오배치·객석 가구/거리 소품 전무.
  - `W01 07/08` 외계 행성 스테이지·키트: 전 맵 확인 결과 **`해당 맵 없음`**(원작 5-4~5-6이 타 테마로 대체됨).
  - `Story 5-1` 양안 둑 바닥 누락, `Story 5-2` 열기구 갑판 바닥·배경 전면 누락(화염 런타임 미연결), `Story 5-4` `s54` 이음매 GLB 완전 차폐, `Story 5-6`/`6-1~6-6` 성채 배경 북동 허공 부유.
  - `Surf Kevin 1` 이동 발판·레버·컨베이어 미구현 및 `kevin-platform-v1.glb` 미장착; `Horde 1-1` `horde11-moss-cobbles` 비가시·성벽/버튼 손질 부스 부재; `Horde 1-2` 성벽·석탄 운반 기믹 미구현.
- **[S6: Part C UI 원작 16패널 · Wave 26 · 개별 UI/HUD 21종 · 실화면 HUD](sections/S6-ui-hud.md)** (`상 10 / 중 19 / 하 9 / 일치 2 / 미확인 1`)
  - `ui-slots` 세이브 슬롯 화면: `save-slots.css:3-10` `.oc2-slots`의 `grid-template-columns: minmax(0, 1fr)` 누락으로 암묵적 트랙이 `2792.34px`로 팽창해 `SLOT 02/03`·`뒤로` 버튼이 우측 잘림(실측 검증).
  - `ui-chef` 2D 청록 모달로 푸드트럭 3D 창틀과 단절 + 1인 프리뷰 한정; `ui-map` 2D 카드 목록으로 3D 오버월드/트럭/맵 썸네일 카드 부재.
  - `oc2-hud-*`/`oc2-ui-*` 19종 미반입(화재 경고 타일, 호드 전용 HUD 5종, 주문 단계 실루엣 3종 등).

---

## 5. 전체 우선순위 Top 15

심각도(`상`), 플레이·시각 파급력, 코드 수정 난이도 대비 효과를 종합해 전 영역에서 선정한 우선 수정 과제다.

| 순위 | 대상 | 핵심 결함 요약 | 관련 코드·에셋 |
|---:|---|---|---|
| **1** | **UI 세이브 슬롯 (`ui-slots`)** | `.oc2-slots`의 `grid-template-columns: minmax(0, 1fr)` 누락으로 `SLOT 02/03`·`뒤로` 버튼·상단 리본이 우측 화면 밖으로 잘림 (1줄 CSS 수정으로 즉시 복구) | `src/visual/frontend/save-slots.css:3-10` |
| **2** | **Story 1-3 북/남 벽 반전 버그** | `_createNorthBackground()`(`z=+4.6`)와 `_createLowerCurb()`(`z=-4.0`)의 Z축 부호 반전으로 거대한 검은 벽이 화면 좌하단 시야를 차단 | `src/visual/levels/Story13KitchenVisual.ts:350-374` |
| **3** | **Story 5-1 · 5-2 바닥 전면 누락** | `5-1` 좌우 고정 둑 바닥 누락, `5-2` 열기구 갑판 바닥·배경 전면 누락으로 전 스테이션이 남색 허공에 부유 (`5-2` 화염 런타임 미연결 병행) | `Story51RaftSceneAdapter.ts`, `Story52FireSceneAdapter.ts` |
| **4** | **Story 1-6 `s16` GLB 미연결 + After-Crash 누락** | `Story16StagePack.ts:17`이 구 `balloon.glb`를 로드 중(미니 풍선·줄무늬 천막 잔존); `after-crash` 외곽 컨베이어·잔해·다발 화재·도시 배경 누락 | `Story16StagePack.ts:14-20`, `story-1-6-config.ts`, `s16-airborne-study-v02.glb` |
| **5** | **신규 GLB 비가시·차폐·오배치 7종 교정** | `horde11-moss-cobbles`(미노출), `s54-join-seam`(7카운터 아래 차폐), `s36-timber-lattice`(갈색 절벽 박스 내부 매몰), `s22-roof-steam-vent`·`s23-dining-checkered`(허공 부유·극소 스케일), `s43-moss-wall`(허공 2조각 고립), `s65-shared-hall-runner`(격자 와플 깨짐) | `Oc2Glb25AssetLoader.ts`, `HangryHorde11/Story54/36/22/23/43/65/66*Visual.ts` |
| **6** | **Story 4-5 H자 컨베이어·외벽 & Story 4-6 광차 레일·이중 중첩** | `4-5` H자 벨트·반전 스위치·외벽 전무(네온/식탁 허공 부양); `4-6` 좌/우 광차 레일·크리스탈 전환 미구현 및 절차 플린스+GLB 스테이션 이중 렌더링 | `Story45Kitchen*.ts`, `Story46MineKitchenVisual.ts`, `Story46KitchenCourse.ts` |
| **7** | **Kevin 5 도로주방 구조·배식창·차량·오배치 소품** | 식당-보도 미분리, 동측 배식창 누락, 차량(`03`/`04`) 및 이동 아일랜드 미구현, 무관한 Story 4-5 스시 네온·4-1 신호등 오배치 | `Kevin5KitchenLayout.ts`, `Kevin5KitchenCourse.ts`, `Kevin5KitchenVisual.ts` |
| **8** | **Story 2-1 연잎 변색 · Story 2-5 오프스테이지 상자 · Story 4-3 벨트 4코너 결손** | `2-1` `_enhanceWaterContrast()` `PlaneGeometry` 순회로 연잎 8장 청록 변색; `2-5` 동측 허공 상자 3개 노출; `4-3` 벨트 4모서리 타일 결손 | `Story21RiverVisual.ts`, `Story25MineVisual.ts`, `Story43KitchenLayout.ts` |
| **9** | **Story 4-4 스테이션 오배치/돌풍 & Story 4-2 2D 드리프트** | `4-4` 닭고기/감자/튀김기/반환대 오배치·소화기 누락·돌풍 미구현; `4-2` Z축 1D 왕복 한계로 나란히(`08`)·대각선(`09`) 변형 불가 및 도마·소화기 누락 | `Story44KitchenCourse.ts`, `Story42RaftMotion.ts`, `Story42KitchenCourse.ts` |
| **10** | **Tutorial & World 5 후반(5-4~5-6) 테마 정합 + `6-1~6-6` 성채 부유 해소** | `Tutorial` 묘지 석조 안뜰·오이 누락; `W01 07/08` 외계 행성 테마 전무(5-4~5-6 대체); `5-6`/`6-1~6-6` `story31/32/34` 성채 배경 북동 허공 단절 부유 | `TutorialKitchen*.ts`, `Story54~66KitchenVisual.ts` |
| **11** | **Surf Kevin 1 이동 발판(`kevin-platform-v1.glb`) & Horde 1-1/1-2 고유 기믹·성채** | `surf-kevin-1`에 기존 `kevin-platform-v1.glb` 미장착(타 케빈 맵 배경 오용) 및 레버·컨베이어 미구현; `horde-1-1/1-2` 고딕 성벽·버튼 손질 부스·석탄 화덕·호드 전용 HUD 5종 미구현 | `SurfKevin1Kitchen*.ts`, `HangryHorde11/12*.ts`, `oc2-ui-horde-*` |
| **12** | **전 맵 공통 카메라 구도(정면 부감) 및 외곽 배경·허공 여백 해소** | 35°~45° 대각 원경과 유한 바닥판으로 전 맵 사방에 남색 허공(1-5/2-2/2-3은 하늘 절단) 노출. `1-1/1-2/1-4/2-6/4-1` 등 대표 맵 외곽 배경 확장 필요 | `KitchenCameraRig.ts`, `Kitchen34InteractiveScene.ts`, 각 `Story*Visual.ts` |
| **13** | **전 맵 공용 카운터/화구 테마 팔레트 & 완성 요리 수직 적층 3D 모델** | 공용 차콜·청록 카운터 대신 테마별 원목/빨간 화구/2램프 배식 후드 스킨 분기 + `layoutDishContents()` 수평 링 대신 버거·파스타·부리토 완성/적층 모델 지원 | `Story16StationGlbLibrary.ts`, `Kitchen34AssetLibrary.ts`, `Kitchen34InteractiveScene.ts:5806-5934` |
| **14** | **Story 4-1 차량 GLB/신호 연동 & Story 2-6 직선 철로·광차 바퀴 노출** | `4-1` 절차 박스 차량→시안 차량 모델+신호등 연동+쓰레기통 2기 추가; `2-6` `y<0`에 매몰된 직선 철로·광차 바퀴 상향 노출 및 광산 배경 보강 | `Story41StreetVisual.ts`, `Story41TrafficLights.ts`, `Story26MineVisual.ts:296-466` |
| **15** | **UI/HUD 에셋 19종 반입 · `ui-chef` 3D 통합 · 누락 재료 아이콘 & 개발 문구 정리** | 화재 경고 타일(`oc2-hud-station-fire-warning-tile`)·단계 아이콘 3종·호드 HUD 반입, `파스타 면`/`양파`/`감자`/`리크` 아이콘 추가, `TEST`/`_DEV`/`임시 제한시간` 제거, `ui-chef` 푸드트럭 3D 창틀 연속화 | `ingredient-icon-atlas.ts`, `KitchenCampaignHud.ts`, `Story16HudOverlay.ts`, `chef-select.ts` |

---

## 6. 미캡처·확인 불가 목록 (54건 유형별 요약)

본 분석에서는 추정을 배제하고, 초기 정지 프레임·캡처 시간 창·미리보기 부재로 확인이 불가능한 항목을 `미캡처/확인 불가`로 명확히 분리 기록했다.

1. **초기 정지 캡처의 조리·플레이팅 3D 상태 (W1~W4·Kevin 5·W01 #11/#12·W03 #10/#11·W04 #12)**
   - 시작 직후 정지 캡처라 썬 사시미, 조리 중 냄비·화구 불꽃, 완성 파스타·치즈버거·부리토의 실기 3D 렌더링 외형은 화면으로 미확인(단, 코드 `Kitchen34InteractiveScene.ts:5806-5934`의 `layoutDishContents()` 수평 링 배치 한계는 정적 코드로 검증 완료).
2. **캡처 시간(`t30`)보다 늦게 발동하는 동적 스테이지 전환**
   - **Story 3-6 수상 페이즈(`08`/`09`)**: `waterfallStartSeconds = 120` 설정으로 인해 `t0`(04:09)·`t30`(03:56) 캡처에서는 광산 초기 페이즈만 포착됨.
   - **Story 4-2 근접 적층 접안 상태(`10`)**: `separatedHoldSeconds = 25`로 인해 `t30`(14초 경과) 시점까지 분리 대기 상태 유지.
   - **Surf 3-4 파도 2~4단계 배치 전환**: `t30`(15초 경과)까지 1단계 분단 배치 유지.
   - **Story 4-1 신호등 황색 과도 상태**: 적/녹 2상태만 정지 프레임에서 확인.
   - **Story 3-1/3-2/3-3/3-4 기믹 작동 중 상태**: 계단·교대 돌다리·포털 이동·회전 궤도 동적 프레임 추가 촬영 필요.
3. **클린 플레이트 미리보기의 셰프·HUD 부재 (S1~S4 각 맵 2항목씩)**
   - `오버쿡2_확장_01~05차` 클린 플레이트 시안은 의도적으로 셰프와 HUD를 제거한 배경 시안이므로, 각 맵의 셰프·HUD 행은 비교 대상 부재(`미확인`)로 기록(대신 셰프 선택·HUD 전용 비교는 S6에서 전수 수행).
4. **대응 미리보기 이미지 자체가 부재한 구간**
   - **Story 1-6 `descent` 단계**: `handoff/fubuki` 내 전용 미리보기 PNG 부재(6항목 `미확인`; 단 좌측 스테이션 위치 튀김·구 `balloon.glb` 잔존·저폴리 구름 등 실기 결함 6항목은 기록).
   - **W01 07/08 외계 행성 스테이지·키트**: 대응하는 우리 게임 맵 자체가 존재하지 않음(`해당 맵 없음`).
5. **인터랙션 펼침 UI 상태 (S6 1건)**
   - **`main-story-submenu`**: `ui-menu.png`는 초기 비펼침 캡처라 실화면 서브메뉴 미노출(코드 `main-menu.ts`/`main-menu.css`에서 CSS 남색 드롭다운 폴백 구현 확인).

---

**최종 보고 상태**: `분석 완료 / 검증 대기` (소스 코드·에셋·`ops/`·기존 `handoff/fubuki/` 파일 무수정, git 커밋·푸시 미수행)
