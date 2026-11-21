# 오버쿡 2 본편 스토리 1-6 플레이 가능 웹 프로토타입 (`Gemini W` 후보 경로)

- **작성일 (KST):** 2026-11-17
- **담당 범위:** `Gemini W` (입력·게임 규칙·HUD·4단계 씬 전환 연결)
- **격리 원칙 준수:** 기존 배포/계약/원장(`T03`, `T04`, `T05`, `Q/O` 게이트 `06603f8351fa...`, `a10d525c7c50...`)을 1바이트도 수정하지 않고 별도 후보 경로(`src/visual/story16/`, `fixtures/web/story-1-6/`)에서 구현함.
- **착수 근거:** `오버쿡2_본편1-6_검증레퍼런스팩_v03.zip` (`00_먼저읽기.md`, `확대_근거/`, `원본_PS4/`, `원본_솔로/`, `story-1-6-observations.json`, `frame-index.csv` 9개 파일 SHA-256 일치 확인). 이전 **90초·배식당 +1·단일 주문** 지시는 폐기함.

---

## 1. 실행 명령 및 접속 경로

### 개발 서버 실행 (추천 · 즉시 플레이)
```powershell
node node_modules/vite/bin/vite.js --config fixtures/web/story-1-6.config.mjs
```
- **접속 주소:** `http://127.0.0.1:5176/`
- 기본 Vite 개발 서버(`npm run dev`)에서도 동일 페이지 접속 가능: `http://127.0.0.1:5173/fixtures/web/story-1-6/`
- URL 쿼리 옵션(선택): `?autostart=1`, `?mode=kitchen34&course=course_sashimi_sushi_steam|course_salad_burger_fried|course_pasta_burrito_pizza|course_dumpling_pancake_cake|course_all_34_freeplay`, `?fubuki=1`, `?stage=balloon|balloon_storm|descent|sushi_restaurant_after_crash`, `?preset=salads_3|ps4_163232|ps4_163240|coexistence_163254`, `?rules=/assets/story-1-6/story-1-6-r-observed-salad.rules.json` (또는 `rule-pack-template.json`), `?measurements=/assets/story-1-6/kitchen-measurement-register-40.partial.json`, `?sandbox=base34` (`Kitchen34AssetLibrary.load()` + `mountSandbox()`), `?pack=0` (E/M GLB 팩 자동 마운트 비활성화), `?balloonGlb=<url>`, `?restaurantGlb=<url>`, `?propsGlb=<url>`, `?quality=low|high`, `?touch=1`

### 격리 정적 빌드 (`build/assets/story-1-6/web/`)
```powershell
node node_modules/vite/bin/vite.js build --config fixtures/web/story-1-6.config.mjs
```

### 키보드·터치 조작법 & 외부 전환 · HUD 토글
- **이동:** `WASD` 또는 `방향키` (`KeyboardInput` + `MovementController`) 및 모바일·태블릿 `TouchPadOverlay`
- **집기 / 내려놓기 / 접시 담기 / 밥솥 투입·꺼내기 / 오염 접시 이동 / 배식 제출:** `Space` (또는 `E`)
- **도마 썰기 (3회) / 싱크 설거지 (`dirty_plate` 2회):** `C` (또는 `F`)
- **READY 시작 신호:** `Enter` 또는 화면 중앙 `시작 신호 보내기 (Enter)` 버튼
- **단계 전환 (개발용/키보드):** `1`(초기 열기구) · `2`(폭풍·화재) · `3`(낙하) · `4`(착지 후 스시 식당) 또는 `window.dispatchEvent(new CustomEvent('oc2:story16:command', ...))`
- **우측 HUD 제어:** `설거지 모드: OFF/ON` (`#btn-story16-toggle-wash`) · `터치패드: AUTO/ON` (`#btn-story16-toggle-touch`) · `화질: HIGH/LOW` (`#btn-story16-toggle-quality`, `QualityManager` 연동) · `자체 검증 실행` (`#btn-story16-auto-verify`)

---

## 2. 구현 완료 vs `UNMEASURED` 분리 목록

### 근거 확인 및 구현 완료 항목 (`story-1-6-config.ts`, `Story16StateEngine.ts`)
| 항목 | 구현 내용 | 근거 출처 |
|---|---|---|
| 초기 HUD 상태 | `READY?` 화면 **04:10 (`250초`) · 0점** 시작 (`PLAYING` 전까지 타이머 정지) | `원본_솔로/solo-ready-04-10.jpg`, `원본_PS4/163232.png` |
| 첫 배식 전 타이머 감소 | 별도 시작 신호(`Enter`·버튼·외부 이벤트) 후 첫 배식 전에도 초시계 감소 | `원본_솔로/solo-storyboard-L2-M0.jpg` (20~24s 구간 0점 유지 중 감소) |
| 샐러드 주문 3종 | ① 양상추(`lettuce`) ② 양상추+토마토(`lettuce+tomato`) ③ 양상추+토마토+오이(`lettuce+tomato+cucumber`) | `원본_PS4/163232.png`, `163240.png` |
| 확인된 초밥 주문 1종 | **김(`nori`) + 익힌 밥(`cooked_rice`) + 손질 오이(`cucumber`)** | `원본_PS4/163254.png`, `163303.png` |
| 조리·세척 루프 전체 연결 | 재료 상자 → 도마 3타 썰기(`hand_r_socket` 식칼 `knifeVisualRoot` 부착) / 밥솥 밥 짓기(`2.2초`) → 접시 담기 → 배식대 제출 → 빈/오염 접시 반납(`clean` 또는 `dirty` 모드 시 `dirty_plate` 싱크 `C` 2회 설거지) | `Story16StateEngine.ts`, `Story16StageSceneBuilder.ts` |
| 4단계 전환 및 시각 연출 | `balloon` ↔ `balloon_storm` ↔ `descent` ↔ `sushi_restaurant_after_crash` 전환 시 **남은 시간·기존 주문 ID 및 큐·점수 무초기화 보존**, 샐러드+오이 초밥 동시 표시, 폭풍 빗줄기(`storm_rain_streaks`)·곤돌라 흔들림 | `원본_PS4/163254.png`, `163303.png`, `story-1-6-visual-spec.md` |
| 규칙·외부 씬 어댑터 분리 | `IStory16RuleModule` 인터페이스 + `Story16ExternalAdapter.ts` (`createRuleModuleFromExternalJson`, `adaptExternalStageScene`, `?rules=` 런타임 핫스왑) 및 화면/코드 `[TEST 설정]` 명시 | `story-1-6-types.ts`, `Story16ExternalAdapter.ts`, `Story16HudOverlay.ts` |

### `UNMEASURED` 유지 항목 (`STORY_1_6_UNMEASURED_MANIFEST`)
- **시작 신호 정확 프레임 (`initialCountdownTrigger`):** `UNMEASURED` (조작 가능 정확한 프레임 미측정이므로 별도 시작 신호로 분리)
- **자동 추락 트리거 (`automaticCrashTriggerSeconds`):** `UNMEASURED` (`02:08` 등 단일 프레임 시각을 자동 트리거로 하드코딩하지 않음)
- **주문 생성 주기 및 랜덤 규칙 (`orderIntervalSeconds`, `orderRngRule`):** `UNMEASURED`
- **생선 초밥 카드 (`fishSushiCardStatus`):** `UNMEASURED_NEEDS_DIRECT_CARD_VERIFICATION` (확대 근거 확보 전까지 미구현 유지)
- **점수·팁·콤보 배수·벌점 산식 (`scoringFormula`, `tipFormula`, `comboMultiplierRule`, `penaltyFormula`):** `UNMEASURED` (`solo-storyboard-L2-M0.jpg`의 `0→48`, `48→76`은 테스트 설정의 고정 샘플 참조값으로만 두며 일반 산식으로 하드코딩하지 않음)

---

## 3. 원본 프레임 대응표 (`원본_PS4/`, `원본_솔로/`, `확대_근거/`)

| 레퍼런스 파일 | 확인 사실 (`frame-index.csv`) | 웹 프로토타입 반영 모듈/상태 |
|---|---|---|
| `원본_PS4/163226.png` | 스테이지 1-6 선택 카드 (1~3성 기준 안내) | 스테이지 식별로 `OC2_STANDALONE_STORY_1_6` 정의 |
| `원본_PS4/163232.png` · `확대_근거/01_장면별_주문타이머점수.jpg` | 초기 열기구: `04:10`, `0점`, 상단 `양상추`·`양상추+토마토` 카드, 좌측 도마/접시, 우측 재료 3종, 상단 배식대, 하단 쓰레기/싱크/접시 | `stage='balloon'`, `BALLOON_STATIONS`, `RECIPE_DEFINITIONS` |
| `원본_PS4/163240.png` | 폭풍 열기구: `02:11`, `234점`, `양상추+토마토+오이` 3재료 카드 및 화재·중앙 도마 이동 | `stage='balloon_storm'` (`stormShiftPosition`, 폭풍 화염 훅) |
| `원본_PS4/163254.png` | 구름 낙하: `02:08`, `234점`, 미완료 샐러드 + `김+익힌 밥+오이` 초밥 카드 공존 | `stage='descent'` (시간·점수·주문ID 보존 + `sushi_cucumber` 공존) |
| `원본_PS4/163303.png` | 착지 후 스시 식당(`NEGI SUSHI`): `02:03`, `234점`, 바닥 목재 잔해·화재·우측 밥솥 2구, 기존+초밥 카드 유지 | `stage='sushi_restaurant_after_crash'` (`RESTAURANT_STATIONS`) |
| `원본_솔로/solo-ready-04-10.jpg` | `READY?` 배너, `04:10`, `0점` | `phase='READY'` 중앙 배너 + 시작 신호 버튼/`Enter` |
| `원본_솔로/solo-storyboard-L2-M0.jpg` · `확대_근거/02_배식전후_솔로점수.png` | 20~24s 첫 배식 전 타이머 감소, 26s `0→48`(양상추+토마토), 34s `48→76`(양상추) | `countsDownBeforeFirstDelivery: true`, `DefaultStory16TestRuleModule` 테스트 델타(`+48`, `+28`) 참고 |

---

## 4. 타 AI 연동 계약 및 비주얼 명세 (`story-1-6-handoff-contracts.json`, `story-1-6-visual-spec.md`)

- **기계 판독 연동 계약:** [`story-1-6-handoff-contracts.json`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/ops/domains/W/story-1-6-handoff-contracts.json) (`balloonStations` 12개 + `restaurantStations` 16개 + `dirty_plate` 포함 `requiredNewPropRootIds` 7종 + `Astra M` `fxHookId` 7종 + `후부키 R`용 `externalRulePackSchemaExample` 및 `unmeasuredFieldsRemainingForR` 정의)
- **공통 주방 로직 기준서 & 팀 오케스트레이션 원장:** [`Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/design/kitchen-logic-spec/Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md) · [`Base34_Visual_Material_Spec.md`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/design/kitchen-logic-spec/Base34_Visual_Material_Spec.md) · [`Kitchen34_Interactive_Layout_Spec.md`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/design/kitchen-logic-spec/Kitchen34_Interactive_Layout_Spec.md) ([`README.md`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/design/kitchen-logic-spec/README.md)) · [`kitchen-logic-orchestration.json`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/ops/domains/W/kitchen-logic-orchestration.json) · 핵심 엔진 [`kitchen-core.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/kitchen/kitchen-core.ts) · [`kitchen-catalog-data.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/kitchen/kitchen-catalog-data.ts) · [`kitchen-simulation.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/kitchen/kitchen-simulation.ts)
- **본편 34종 인터랙티브 주방 · 후부키 검수 패널 (`W-Stage 3`):** [`Kitchen34InteractiveScene.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/kitchen/Kitchen34InteractiveScene.ts) (`?mode=kitchen34`, 21스테이션·12조리대/9용기·폴백 0) · [`Kitchen34PlayController.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/kitchen/Kitchen34PlayController.ts) (5대 코스·22종 재료 전환·`Space`/`C` 직결) · [`FubukiVerificationPanel.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/kitchen/FubukiVerificationPanel.ts) (`0.292u` 소켓 슬라이더·QA 원클릭)
- **외주 합류 선행 브리지·샌드박스·실측 로더·검수 CLI (`W-Next 1~4`):** [`KitchenVisualBridge.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/kitchen/KitchenVisualBridge.ts) (`C/T08` `0.292u` 보정 포함) · [`KitchenFullCatalogSandbox.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/kitchen/KitchenFullCatalogSandbox.ts) (34종·12스테이션·9용기 하이브리드 샌드박스) · [`KitchenMeasurementLoader.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/kitchen/KitchenMeasurementLoader.ts) · [`measurement-register-template.json`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/public/assets/story-1-6/measurement-register-template.json) · [`verify-incoming-packs.mjs`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/build/assets/story-1-6/verify-incoming-packs.mjs)
- **런타임 연동 어댑터 & 실측 규칙:** [`Story16ExternalAdapter.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/story16/Story16ExternalAdapter.ts) (`createRuleModuleFromExternalJson` + `STORY_1_6_VISUAL_CANDIDATE_12_SLOTS`, `adaptExternalStageScene`, `Story16StageFxDirector`) · [`Story16StagePack.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/fx/Story16StagePack.ts) (`loadStory16StagePack()` 기본 자동 마운트) · [`story-1-6-r-observed-salad.rules.json`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/public/assets/story-1-6/story-1-6-r-observed-salad.rules.json) · [`rule-pack-template.json`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/public/assets/story-1-6/rule-pack-template.json) · [`verify-story16-handoff.mjs`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/build/assets/story-1-6/verify-story16-handoff.mjs)
- **`D` 비주얼 명세:** [`story-1-6-visual-spec.md`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/ops/domains/D/story-1-6-visual-spec.md) (4단계 하늘·배경 팔레트 `#4a90d9`/`#4a5568`/`#64748b`/`#1f2937` 대비 및 양상추·토마토·오이·마키·`dirty_plate`·식칼 식별 규칙)

E/M이 정식 열기구/식당 GLB 및 폭풍/낙하/불 연출을 납품할 때 맞출 작업대 ID·좌표·FX 훅 정의 (현재 씬 미도착 상태이므로 `Story16StageSceneBuilder`가 임시 프레임 기반 배치 제공 중):

### Phase A: 열기구 (`balloon`, `balloon_storm`)
| `stationId` | 종류 | 위치 `[x, y, z]` (폭풍 이동 좌표) | 근거/비고 |
|---|---|---|---|
| `balloon_service_pass` | `service_pass` | `[0.0, 0.8, -3.2]` | 북쪽 배식 컨베이어 (`163232`) |
| `balloon_plate_return` | `plate_return` | `[1.3, 0.8, -3.2]` | 보라색 접시 반납 패드 (`163232`) |
| `balloon_chop_top` | `chopping_board` | `[-2.4, 0.8, -1.5]` (폭풍 `[-1.1, 0.8, -1.4]`) | 좌측 상단 도마 (`163232`·`163240`) |
| `balloon_plate_mid_left` | `plate_spawn` | `[-2.4, 0.8, -0.4]` (폭풍 `[-1.1, 0.8, -0.3]`) | 좌측 도마 사이 접시 |
| `balloon_chop_bottom` | `chopping_board` | `[-2.4, 0.8, 0.7]` (폭풍 `[-1.1, 0.8, 0.8]`) | 좌측 하단 도마 |
| `balloon_crate_lettuce` / `tomato` / `cucumber` | `crate` | `[2.5, 0.8, -1.2]` / `[2.5, 0.8, -0.2]` / `[2.5, 0.8, 0.8]` | 우측 재료 상자 3종 |
| `balloon_trash` / `sink` | `trash` / `sink` | `[-2.4, 0.8, 2.5]` / `[-1.1, 0.8, 2.5]` | 하단 좌측 쓰레기통·싱크 |
| `balloon_plate_south_1` / `south_2` | `plate_spawn` | `[0.1, 0.8, 2.5]` / `[1.1, 0.8, 2.5]` | 하단 접시 2종 |

### Phase B: 착지 후 스시 식당 (`sushi_restaurant_after_crash`, `163303.png`)
| `stationId` | 종류 | 위치 `[x, y, z]` | 근거/측정 구분 |
|---|---|---|---|
| `restaurant_service_pass` / `plate_return` / `plate_north` | 배식·반납·접시 | `[0.0, 0.8, -3.3]` / `[1.2, 0.8, -3.3]` / `[-1.2, 0.8, -3.3]` | `FRAME_OBSERVED_APPROX_XZ` |
| `restaurant_chop_center` / `chop_south_1` / `chop_south_2` | `chopping_board` | `[-1.1, 0.8, -0.3]` / `[-0.6, 0.8, 2.7]` / `[0.6, 0.8, 2.7]` | `FRAME_OBSERVED_APPROX_XZ` |
| `restaurant_crate_lettuce` / `tomato` / `cucumber` | `crate` | `[1.0, 0.8, -0.3]` / `[1.0, 0.8, 0.6]` / `[1.0, 0.8, 1.5]` | `FRAME_OBSERVED_APPROX_XZ` |
| `restaurant_crate_nori` / `rice` | `crate` | `[-2.6, 0.8, -1.6]` / `[2.6, 0.8, -1.6]` | `UNSEEN_BACK_ESTIMATED` (화면 외곽 추정) |
| `restaurant_stove_pot_1` / `pot_2` | `stove_pot` | `[3.4, 0.8, 0.2]` / `[3.4, 0.8, 1.3]` | 우측 벽 밥솥 2구 (`163303`) |
| `restaurant_plate_south` / `sink` / `trash` | 접시·싱크·쓰레기통 | `[0.0, 0.8, 1.5]` / `[-1.4, 0.8, 1.5]` / `[-2.4, 0.8, 1.5]` | `FRAME_OBSERVED_APPROX_XZ` |

### `Astra M` FX 훅 (`STORY_1_6_FX_HOOKS`)
- `fx_balloon_burner_fire` (`[0, 0.85, 0]`): 열기구 중앙 버너 불꽃 (`balloon`, `balloon_storm`)
- `fx_storm_corner_fire_nw` (`[-3.2, 0.9, -3.2]`), `fx_storm_corner_fire_ne` (`[3.2, 0.9, -3.2]`): 폭풍 화재 (`balloon_storm`)
- `fx_descent_envelope_fire` (`[0, 1.4, 0]`): 구름 낙하 연기·불꽃 (`descent`)
- `fx_stove_pot_steam_1` (`[3.4, 1.08, 0.2]`), `fx_stove_pot_steam_2` (`[3.4, 1.08, 1.3]`): 밥솥 증기 (`sushi_restaurant_after_crash`)
- `fx_restaurant_crash_fire` (`[-2.6, 0.25, 0.4]`): 착지 후 식당 화재 (`sushi_restaurant_after_crash`)

---

## 5. 테스트 및 실브라우저 키보드 E2E 재현 결과 (`2026-11-17 14:33 KST`)

- **정적 검사·검증 및 빌드 (`exit 0`):**
  - `node build/assets/story-1-6/verify-incoming-packs.mjs --base34-glb build/submissions/kitchen34/1/equipment.glb --measurements handoff/fubuki/kitchen-measurement-register-40.partial.json`: PASS (`incoming_packs_verified: true`, `optional_base34_expansion_check.valid: true` 21/21, `measurement_pack_check` 40행 중 `PARTIAL_OBSERVATION: 9` · `NOT_RUN: 31`)
  - `node build/assets/story-1-6/verify-story16-handoff.mjs`: PASS (`handoff_verified: true`, `src/visual/story16` + `src/visual/kitchen` `18`개 파일 단일 RAF 위반 0건, `em_manifest_pinned_inputs_intact: true`, 병렬 게이트 `G1 PASSED` / `D_T07 ACCEPTED` 확인)
  - `node node_modules/vite-node/vite-node.mjs fixtures/scenarios/kitchen34/verify-heat-steps.ts`: PASS (`caseId: "K052"`, `singleWarning [6] == splitWarning [4,2]`, `singleRuined [7] == splitRuined [4,2,1]`)
  - `npm test`: PASS (`7`개 파일, `84/84` 테스트 통과 — [`kitchen-spec.test.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/kitchen/__tests__/kitchen-spec.test.ts) `50`건[`W-Stage 3` 인터랙티브 34종 주방 12조리대/9용기/폴백 0·사시미 배식·쌀 끓여 담기·소켓 보정 + `K052` 회귀 + 후부키 부분 실측 9/31 + 5종 `KitchenCue` 포함] + [`assets.test.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/fixtures/scenarios/kitchen34/assets.test.ts) `4`건 + [`story-1-6.test.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/story16/__tests__/story-1-6.test.ts) `8`건 + [`pilot.test.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/__tests__/pilot.test.ts) `5`건 + [`measure.test.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/__tests__/measure.test.ts) `1`건 + [`assets.test.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/fixtures/scenarios/story16/assets.test.ts) `3`건 + [`runtime-verification.test.ts`](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/__tests__/runtime-verification.test.ts) `13`건)
  - `npm run typecheck`: Gemini 소유 경로(`src/visual/kitchen/**`, `src/visual/story16/**`, `fixtures/web/**`) 오류 `0`건 (`src/visual/fx/KitchenApplianceFx.ts(8,7)`에 Codex 병렬 추가 파일의 미사용 `tau` `TS6133` 1건 존재 — 경계 규칙상 W에서 미수정)
  - `node node_modules/vite/bin/vite.js build --config fixtures/web/story-1-6.config.mjs`: PASS (`build/assets/story-1-6/web/index.html 0.84 kB`, `index-CQNUijE8.js 869.24 kB`, SHA-256 `077d24a2c65433e60eb1c62b72da3f27ac34654140887bd7cdeabb434da47ed3`)
  - `node fixtures/scenarios/t04/verify-candidate.mjs --require-acceptance`: PASS (`EXIT_CODE=0`, `38`파일 `source_sha256: 06603f8351faeea451bd5f2e5eb8f767bf169790e00ae27feeded2e2cb19b562`, `5`파일 `stage2_sha256: a10d525c7c5015552c404b638185d9f51887fbdc9d16f752bed059abfe2132ed` 무변경)
  - Chrome CDP `?mode=kitchen34&course=course_sashimi_sushi_steam&fubuki=1`: PASS (`matchedStationTypes: 12`, `matchedVesselTypes: 9`, `proceduralFallbackCount: 0`, `k052Passed: true`, `j1ToJ5Passed: true`, 생선 사시미 실조리+배식 `+28`점, `0.280u` 소켓 조정, `consoleErrors: []`, `exceptions: []`, `failedRequests: []`) → [k34_interactive_mode.png](file:///C:/Users/eric5/.gemini/antigravity/brain/c2c745d4-5a6a-4616-b68e-88e749319407/scratch/screenshots/k34_interactive_mode.png)
  - Chrome CDP `?sandbox=base34&measurements=/assets/story-1-6/kitchen-measurement-register-40.partial.json`: PASS (`matchedStations: 12`, `matchedContainers: 9`, `proceduralFallbackCount: 0`, `J1~J5: true`, `cuesTriggered: 5` [`PreparationImpact`, `DishReturned`, `WashCompleted`, `ProcessWarning`, `FoodRuined`], `partialObservationCount: 6`, `canPromoteToReferenceStrict: false`, `consoleErrors: []`, `exceptions: []`, `failedRequests: []`)

- **Headless Chrome WebGL CDP 실키보드 플레이 (`http://127.0.0.1:5176/`, `1280×720`, `exit 0`):**
  - **READY → 시작 신호 → 첫 배식 전 타이머 감소:** 초기 `READY?` `04:10`(`250s`) · `0점` 정지 유지 → `Enter` 입력으로 `PLAYING` 전환 → 배식 전 `248.474s` (`countsDownBeforeFirstDelivery: true`) 확인 → [s16_01_ready_04_10.png](file:///C:/Users/eric5/.gemini/antigravity/brain/c2c745d4-5a6a-4616-b68e-88e749319407/scratch/screenshots/s16_01_ready_04_10.png)
  - **열기구 샐러드 3종 키보드(`WASD`+`Space`+`C` 3타) 배식:** `salad_lettuce` → `salad_lettuce_tomato` → `salad_lettuce_tomato_cucumber` 3종 모두 재료상자→도마 3타→접시→배식대 완료 (`score: 136 [TEST]`, 잔여 큐 `0`) → [s16_02_balloon_salads_delivered.png](file:///C:/Users/eric5/.gemini/antigravity/brain/c2c745d4-5a6a-4616-b68e-88e749319407/scratch/screenshots/s16_02_balloon_salads_delivered.png)
  - **외부 이벤트 4단계 전환 및 샐러드+초밥 공존:** `balloon` → `balloon_storm` → `descent` → `sushi_restaurant_after_crash` 전환 전후 **남은 시간·`score: 136`·기존 주문 ID(`ord_test_1`, `ord_test_2`, `ord_test_3`) 무초기화 보존**, 새 `ord_test_11` (`김+익힌 밥+오이 초밥`) 동시 표시(`coexistenceInDescent: true`, `coexistenceInRestaurant: true`) → [s16_03_storm_and_descent_coexistence.png](file:///C:/Users/eric5/.gemini/antigravity/brain/c2c745d4-5a6a-4616-b68e-88e749319407/scratch/screenshots/s16_03_storm_and_descent_coexistence.png)
  - **착지 후 식당에서 오이 초밥 완성 배식:** 김 + 밥솥(`2.2s` 조리 `cooked_rice`) + 도마 손질 오이(`3`타) → 접시 → `restaurant_service_pass` 배식(`score: 208 [TEST]`, 잔여 샐러드 3장 유지) → [s16_04_restaurant_after_crash_sushi.png](file:///C:/Users/eric5/.gemini/antigravity/brain/c2c745d4-5a6a-4616-b68e-88e749319407/scratch/screenshots/s16_04_restaurant_after_crash_sushi.png)
  - **`Astra E/M` 팩 자동 마운트·명세 자가검증·R 규칙 초기화· Stage 2 어댑터(`stage2AdapterChecks`):** `balloonExternalStations: 12` (`fallback: 0`), `restaurantExternalStations: 16` (`fallback: 0`), `registeredPropIdsCount: 7`, `resolvedFxHooksCount: 3`, `kitchenSpecPassed: true`, `?rules=/assets/story-1-6/story-1-6-r-observed-salad.rules.json` 로드 시 `READY` 주문·점수 초기화 확인(`rRulesReadyInitialized: true`), 빈 접시 제출 거부(`emptyPlateRejectedCleanly: true`), `#btn-story16-auto-verify` (`autoVerifyPassed: true`), `#btn-story16-toggle-wash` (`washModeDirtyActive: true`), `loadExternalRuleJson` (`ruleSwapId: "cdp_swapped_rule_v1"`), HTTP `loadExternalRuleUrl('/assets/story-1-6/rule-pack-template.json')` (`urlRuleTemplateLoaded: true`), `#btn-story16-toggle-touch` (`touchPadToggledOn: true`), `#btn-story16-toggle-quality` (`qualityToggledLow: true` → `qualityRestoredHigh: true`)
  - **브라우저 오류:** `consoleErrors: []`, `exceptions: []`, `failedRequests: []`

