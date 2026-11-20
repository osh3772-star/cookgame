# Claude Opus 결과서 — W-Stage 5 런타임 통합

- 상태: **구현 완료 / 검증 대기** (후부키 판정 전)
- 작업자 실제 모델: Claude Opus 5.5 (`claude-opus-5-5`), effort high — 세션이 노출한 값 기준. Orca 메타데이터의 `claude-sonnet-5-5` 표기는 이 세션과 다름.
- 실행하지 않은 것: 타입 검사, 테스트, 린트, 검증 스크립트, 빌드, 브라우저 QA, GLB 검사. 테스트 파일은 작성·수정하지 않음. 아래 내용은 모두 **미검증**.
- 커밋·푸시하지 않음. 기존 미커밋 변경(contracts, fx, handoff 등)은 건드리지 않음.

## 1. 변경 파일 (독점 허용 범위 안)

| 파일 | 변경 요지 |
|---|---|
| `src/visual/kitchen/kitchen-catalog-data.ts` | `ALL_53_INGREDIENTS`, `INGREDIENT_CATALOG_BY_ID`, `DLC_31_INGREDIENT_ID_SET`, `SAUCE_MODIFIERS`/`SODA_MODIFIERS`/`DISPENSER_MODIFIER_LABELS`, `DispenserModifierId`. `DLC_RECIPE_CANDIDATES` 끝에 Stage 5 후보 17종 추가(기존 7종 유지, 전부 `needs_measurement`). |
| `src/visual/kitchen/kitchen-simulation.ts` | StationKind `blender`·`grill`·`sauce_dispenser`·`drink_dispenser`, ContainerKind `blender_pitcher`·`grill_rack`. blender→`blend`, grill→`grill` 공정 연결. mix·blend 배치는 다중집합(`mixture`). `containerCapacity` 정책(개발 기본: pitcher 4). 손질 규칙을 Base22+DLC31로 확장. 기계 공유 선택 상태와 `cycleDispenserSelection` / `applyDispenserToHeldVessel`(commandId 중복 방지, revision 대조) / `getDispenserState(s)`. |
| `src/visual/kitchen/Kitchen34InteractiveScene.ts` | DLC 상호작용 스테이션 4개(`KITCHEN34_DLC_INTERACTIVE_STATIONS`), 합본 `KITCHEN34_ALL_INTERACTIVE_STATIONS`, `KITCHEN34_DLC_COLLIDERS`(이제 `KITCHEN34_BOUNDS.obstacles`에 포함). `point()` 앵커 바인딩, `attachDlcIngredientLibrary`, DLC 재료 GLB 표시, 디스펜서 FX, 집계 API. |
| `src/visual/kitchen/Kitchen34PlayController.ts` | DLC 코스 4개, 재료 상자 53종, DLC 스테이션 접근 규칙, 소스·음료 기계 상호작용(Space 적용 / C 선택), blender·grill 조리 루프 연결, 스냅샷 필드 추가. |
| `src/visual/kitchen/KitchenVisualBridge.ts` | DLC31 전 종의 절차 폴백 색, `grill_rack`·`blender_pitcher` 용기 색. |
| `src/visual/kitchen/FubukiVerificationPanel.ts` | 기존 select에 `<optgroup>` 본편 22 / DLC 31 추가(기존 스타일 유지). 상태 줄에 DLC 재료 GLB 집계·앵커 집계·기계 선택값 표시. |
| `src/visual/story16/Story16PlayableApp.ts` | DLC 재료 라이브러리 로드·공유·해제 순서, `?course=` 검증, R40 장부 로드, `runFubukiFullQaSuite()` 관찰 필드 추가. |
| `ops/dispatch/2026-11-17-stage5/claude-opus-result.md` | 이 문서 |

## 2. 연결된 심볼·코스·URL

### 로딩
- `KitchenDlcIngredientLibrary.load('/assets/story-1-6/dlc-ingredients.glb')`(Gemini 공개 사본)을 먼저 시도하고, 실패하면 `load()`의 번들 경로 `build/submissions/kitchen-dlc/1/dlc-ingredients.glb`로 대체한다. 둘 다 실패하면 `null`이 되고 절차 폴백으로 표시한다. 오류 문자열은 보고서 필드에 남는다.
- R40 장부: `/assets/story-1-6/kitchen-measurement-register-40.partial.json`을 `ensureR40RegisterLoaded()`로 한 번 읽어 `KitchenMeasurementLoader.applyMeasurementPack`에 넣는다. 수치는 코드에 넣지 않고 파일에서 읽는다.
- 공유 자원 순서: 컨트롤러·씬 dispose(절차 메시만 해제) → 재료 라이브러리 dispose → 기구 라이브러리 dispose → base 라이브러리 dispose. 코스 전환은 새 시뮬레이션만 만들고 라이브러리는 재사용한다. GLB 클론은 라이브러리 지오메트리·재질을 공유하므로 씬에서 해제하지 않는다.
- Gemini의 `getAvailability()`·`hasIngredient()`는 이 시점에 아직 파일에 없었다. 보고서는 구조적 타입으로 **있으면 호출**한다(`dlcIngredientAvailability`, `dlcEquipmentAvailability`, 없으면 `null`). 수치는 내 probe 결과를 함께 낸다. 다음 통합 때 probe를 그 API로 바꿀 수 있다.

### DLC 스테이션 (`KITCHEN34_DLC_INTERACTIVE_STATIONS`)
| stationId | simKind | 위치 / rotY | 초기 용기 | 접근 지점(반경 0.45, 바라보기 dot ≥ 0.6) | FX 앵커 |
|---|---|---|---|---|---|
| `k34_dlc_sauce` | sauce_dispenser | (-3.4, -3.0) / π/4 | — | (-2.6, -2.2) | `sauce_dispenser_ketchup`, `sauce_dispenser_mustard` → CondimentSquirt |
| `k34_dlc_grill` | grill | (3.4, -3.0) / -π/4 | `grill_rack_1` | (2.55, -2.2) | `grill_workPoint` → ApplianceCookingLoop(grill), 화재·소화 |
| `k34_dlc_blender` | blender | (-2.55, 2.9) / π | `blender_pitcher_1` | (-2.55, 2.1) | `blender_pitcher_dock` → ApplianceCookingLoop(blender) |
| `k34_dlc_drink` | drink_dispenser | (3.35, 3.15) / -3π/4 | `cup_1` | (2.6, 2.1) | `drink_dispenser_soda_red/yellow/green/orange/cherry` → PourDrinkStream |

- workPoint는 `build/submissions/kitchen-dlc/1/manifest.json`의 root-local workPoint를 회전·이동해 계산한다.
- 앵커는 `KitchenDlcAssetLibrary.point(id, instance, name)`의 GLB 노드다. 찾지 못하면 같은 이름(`<id>_<point>`)의 절차 프레임을 manifest 좌표에 둔다. 그래서 FX의 `mustard`/`soda_*` 색 규칙이 그대로 적용된다.
- 기존 base 21개 배치·점수식은 바꾸지 않았다. DLC 기구는 접근 지점 반경 안에서 해당 기구를 바라볼 때만 선택된다(모서리 기구가 base 대상 선택을 가로채지 않게).
- 소화기 바닥 소품만 (2.95, 2.95) → (-3.35, 3.2)으로 옮겼다(음료 기계 자리). 블렌더 피처는 블렌더 위에 있을 때 도킹 소품으로 보이고, 들고 다닐 때는 피처 GLB 인스턴스로 보이며 도킹 소품은 숨긴다.

### 코스 (`KITCHEN34_COURSE_PRESETS`, URL `?mode=kitchen34&course=<id>`)
| id | 레시피 | 기구 |
|---|---|---|
| `course_dlc_blender_smoothie` | `surf.smoothie.strawberry/banana/watermelon/banana_pineapple/tropical` | blender, cup_1·cup_2 |
| `course_dlc_grill_skewer` | `surf.skewer.pineapple_mushroom_tomato/pineapple_mushroom_beef/tomato_chicken_beef/tomato_chicken` | grill, plate |
| `course_dlc_carnival_hotdog_drink` | `carnival.hotdog.plain/ketchup/mustard/ketchup_mustard`, `carnival.drink.soda_red/yellow/green` | hob(소시지 삶기), 소스·음료 기계 |
| `course_dlc_summer_float` | `summer.float.vanilla_orange/vanilla_cherry/chocolate_orange/chocolate_cherry` | blender + 음료 기계 |

- 컵이 필요한 코스는 `k34_counter_prep`의 `plate_3` 대신 `cup_2`를 둔다(`containerOverrides`).
- 알 수 없는 `?course=` 값은 무시하고 현재·기본 코스를 유지한다(fixture는 수정 금지라 앱 쪽에서 막음).

### 상호작용
- Space(빈 손, 기계 슬롯 비어 있음): 현재 선택값 안내. 빈 손이고 슬롯에 컵이 있으면 컵을 집는다.
- Space(접시·컵을 든 상태): 선택된 소스·음료를 추가하고 해당 출구에서 FX를 재생한다.
- C(기계 앞): 공유 선택값을 순환한다(revision +1). 칼질 클립은 재생하지 않는다.
- 블렌더·그릴은 기존 냄비 흐름과 같다. 재료 투입 → 공정 → 피처·랙에서 컵·접시로 옮겨 담기(4A/4B).
- 디스펜서 출력은 계약 `FoodNode`를 바꾸지 않고 `ingredient` 노드(`ketchup`, `soda_red` …)로 음식 트리에 들어간다.

### 보고 필드 (`runFubukiFullQaSuite()` 추가분, 판정 없음)
`dlcIngredientLibraryLoaded`, `dlcIngredientSource`, `dlcIngredientLoadError`, `dlcIngredientIdsExpected`, `dlcIngredientIdsFullyLoaded`, `dlcIngredientRootsExpected`, `dlcIngredientRootsLoaded`, `dlcIngredientRootsFallback`, `dlcIngredientFallbackRootNames`, `dlcIngredientAvailability`, `dlcEquipmentAvailability`, `dlcInteractiveStationsPlaced`, `dlcInteractiveGlbAnchors`, `dlcInteractiveFallbackAnchors`, `dlcInteractiveFallbackAnchorNames`, `measurementLedger`(`source`, `loadError`, `appliedPackIds`, `totalRows`, 로더 기준 `statusCounts`, 파일 기재 `declaredStatusCounts`·`declaredContractReady`, `dlcRows`). 기존 `measurementTotal`/`measurementPartial`도 장부 로드 이후 값이다. 성공 상수나 9/31·11/29 같은 숫자는 코드에 없다. 이 함수는 호출하지 않았다.

## 3. 개발 정책·남은 제약 (원작 미실측)
- 시간: grill 4틱, blend 3틱 등은 `development-playable` 임시값이다. DLC 코스 전환 메시지와 패널에 "시간·용량 미실측 개발값"이라고 표시한다. 확정값으로 다루지 않는다.
- 블렌더 용량 4는 개발 기본값이다(Ch.10.2의 최소 요구). 원작 상한은 측정이 필요하다. 블렌더 과열 없음은 기존 정책을 유지한다(M-COOK-06 미측정).
- 소스는 종류별 1회, 음료는 컵당 1종, 소스는 음식이 담긴 그릇에만, 음료는 `cup`에만 넣는다. 모두 M-DLC-07 측정 전 개발 정책이다. 탄산 투입 순서는 자유다(assembly 정규화).
- 그릴 연료·풀무(M-DLC-01/02)는 구현하지 않았다. 그릴은 항상 가열 상태이고 장작·풀무는 전시 소품이다.
- 세트 트레이 슬롯, 튀긴 양파 핫도그(M-DLC-06), 스모어·아침 식사·훠궈 등은 이번 범위 밖이다. 훠궈·파이·월병 기존 후보는 그대로 둔다.
- 컵·그릴 랙 GLB 루트는 현재 팩에 없어 절차 폴백으로 표시한다. `mug` 모델로 대체하지 않았다.
- 시뮬레이션에 들어간 재료(CONSUMED)는 기존 방식대로 그리지 않는다. DLC 재료 GLB는 들고 있거나 작업대에 놓인 재료에만 보인다.
- Base22 이외 재료가 GLB로 보이려면 DLC 재료 라이브러리 로드가 필요하다. 없으면 브리지 팔레트 색의 절차 상자로 그린다.

## 4. 후부키 검수 항목
1. 타입 검사·기존 테스트 회귀. 특히 `kitchen-spec.test.ts`의 W-Stage 3/4: 스테이션 21개, mountSummary `toEqual`(DLC 재료 미연결 시 필드가 추가되지 않아야 함), 모든 코스 순회에 DLC 코스 포함, 기존 좌표의 `interactAt`/`workAt` 대상이 바뀌지 않는지.
2. `?mode=kitchen34&course=course_dlc_blender_smoothie` 등 4개 코스 진입. 각 DLC 기구 접근 지점에서 선택 링이 해당 기구로 가는지, 이동 충돌이 막히지 않는지.
3. DLC 재료 31종 × 5상태 GLB 표시(패널 상자 1번 DLC optgroup → 집기·도마 손질). `dlcIngredientRootsLoaded/Expected` 값, 폴백 루트 이름.
4. 블렌더: 피처 도킹/들기 전환 시 이중 표시가 없는지, `blender_pitcher_dock`의 ApplianceCookingLoop 위치, 4재료 스무디, 5번째 투입 시 `CONTAINER_FULL` 거부.
5. 그릴: `grill_workPoint` 루프, 경고 → 탄 → StationFireLoop → C 소화.
6. 소스: ketchup은 빨강, mustard는 노랑 CondimentSquirt 출구 위치. 같은 소스 재적용 거부, 케첩+머스터드 핫도그 배식.
7. 음료: soda_red/yellow/green/orange/cherry 출구별 색, PourDrinkStream 위치, 두 번째 음료 거부, 플로트(블렌더 → 컵 → 탄산) 배식.
8. 코스 전환·모드 전환·앱 dispose 이후 GLB 공유 자원 오류(이미 해제된 지오메트리 사용)나 누수가 없는지.
9. `runFubukiFullQaSuite()` JSON: 장부 집계가 공개 R40 파일 기재값과 같은지, 로드 실패 시 `loadError`가 남는지, Gemini `getAvailability()` 도입 후 해당 필드가 채워지는지.
10. 레시피 후보 17종의 재료·수량·공정이 명세 10.2/10.3/10.13/10.15/10.16과 맞는지(이미지·원작 레퍼런스 대조).
