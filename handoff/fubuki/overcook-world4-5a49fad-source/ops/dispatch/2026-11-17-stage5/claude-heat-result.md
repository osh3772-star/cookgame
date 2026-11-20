# Claude Opus 결과서 — 그릴 풀무와 모닥불 연료

- 상태: **구현 완료 / 검증 대기** (후부키 판정 전)
- 작업자: Claude Opus 5.5 (`claude-opus-5-5`), effort high
- 기준 커밋: `ff997f4` 위의 작업 트리. 커밋·푸시하지 않음(Astra 담당).
- 실행하지 않은 것: 테스트, 타입 검사, 린트, 빌드, 코드 리뷰, 브라우저 QA, GLB 검사. 아래 내용은 모두 **미검증**.
- 이전 결과서 `claude-opus-result.md`는 수정하지 않음. 계약·GLB·fx 라이브러리·잠금 파일·공식 원장은 손대지 않음.

## 1. 변경 파일

| 파일 | 변경 |
|---|---|
| `src/visual/kitchen/KitchenHeatSource.ts` (신규) | `BellowsWorkTracker`(풀무 시작·유지·종료), `GrillBellowsPolicy`/`DEVELOPMENT_GRILL_BELLOWS_POLICY`/`resolveGrillBellowsPolicy`, `CampfireFuelModel`, `FuelState`(명세 14.4 필드명 그대로), `CampfireFuelPolicy`/`DEVELOPMENT_CAMPFIRE_FUEL_POLICY`, `HeatSourceEvent`, `StationHeatRateTarget`. |
| `src/visual/kitchen/kitchen-simulation.ts` | `setStationHeatRate` / `getStationHeatRate`: 스테이션별 가열 작업률. 기본 1이면 기존과 같은 경로를 탄다. 1보다 크면 가속, 0이면 진행을 보존한 채 정지한다. 소수 작업량은 다음 틱으로 넘긴다. StationKind `tool_hook` 추가. `NON_FOOD_UTILITY_OBJECTS`(장작·석탄 등)를 상자 재료나 용기 재료로 쓰면 거부한다(`NON_FOOD_NOT_INGREDIENT`). |
| `src/visual/kitchen/Kitchen34InteractiveScene.ts` | 풀무 걸이 스테이션 `k34_dlc_bellows_hook`(`BELLOWS_HOOK_STATION_ID`). 기존 풀무 GLB를 rest 앵커로 걸이에 걸고, 들면 grip 앵커로 손 소켓에 붙인다(`syncBellowsVisual`). 바닥 소품 자리의 풀무는 걸이로 옮겼다(소품 집계 수는 그대로 6). DLC 재료 probe는 Gemini의 `hasIngredient()`로 바꿨다(클론을 만들지 않음). |
| `src/visual/kitchen/Kitchen34PlayController.ts` | 풀무 들기·걸기, C로 바람 넣기, 프레임마다 유효성 검사와 가열률 적용, 코스 전환·dispose 시 종료, `setHandSocket`, `getGrillHeatSnapshot`, 스냅샷 `grillHeat`, 생성 옵션 `grillBellowsPolicy`. 같은 접근 지점을 공유하는 DLC 대상은 가장 정면인 것을 고른다. |
| `src/visual/kitchen/FubukiVerificationPanel.ts` | 상태 줄 "그릴 풀무" 추가(소지·활성·음식·가열 배율, M-DLC-01 미측정 표기). |
| `src/visual/story16/Story16PlayableApp.ts` | 손 소켓 전달, 펌프 시 칼질 클립 없음, 풀무를 집을 때 pickup 동작. 구조적 `readDlcAvailability`를 지우고 실제 `getAvailability()` 타입 API를 직접 호출한다. 보고서에 `heatSourcePolicies`, `grillHeat`를 추가했다. |
| `src/visual/kitchen/KitchenVisualBridge.ts` | 변경 없음(필요 없었음). |

## 2. 상호작용 키·조건 (그릴 풀무)

- 위치: 걸이는 (3.75, -2.55), 동쪽 벽의 hob와 그릴 사이에 있다. 접근 지점은 그릴과 같은 NE 포켓(2.55, -2.2), 반경 0.45다.
  - 포켓에서 **동쪽을 보면 걸이**, **북동 대각선을 보면 그릴**이 선택된다. 바라보는 방향의 dot가 가장 큰 대상이 이긴다.
- **Space @ 걸이**
  - 손이 비어 있으면 풀무를 집는다(`bellows_pick_up`).
  - 풀무를 들고 있으면 걸이에 건다(`bellows_put_down`). 이때 작업은 `tool_changed`로 끝난다.
  - 음식이나 용기를 들고 있으면 거부한다.
- **풀무를 든 동안의 Space**: 다른 작업은 하지 않고 안내 메시지만 낸다. 시뮬레이션 손은 비어 있고, 도구 소유는 컨트롤러가 관리한다.
- **C @ 그릴(풀무 소지)**
  - 처음 누르면 `BellowsWorkStarted`, 유지 시간 안에 다시 누르면 `BellowsWorkSustained`가 된다.
  - 그릴 가열률은 `baseHeatRate × bellowsBoostMultiplier`가 된다.
  - 키 누름 지속 API가 입력 모듈에 없고 입력 파일은 수정 범위 밖이라, "능동 작업"은 반복 펌프 입력으로 구현했다. 한 번 누르면 `pumpHoldSec` 동안 유지된다.
- **종료(`BellowsWorkEnded`, `detail`에 사유)**
  - `work_released`: 유지 시간 경과
  - `target_lost`: 근접 대상이 그릴이 아니게 됨, 또는 그릴이 아닌 곳에서 C
  - `tool_changed`: 걸기
  - `course_changed`: 코스 전환 시 풀무도 걸이로 돌아감
  - `disposed`
- **음식과 독립**: `bellowsActive`와 `grillContainsFood`는 따로 보고한다. 빈 그릴에서도 작업은 활성화된다. 음식이 없으면 시뮬레이션은 원래대로 가열을 진행하지 않는다.
- 풀무는 연료를 만들지 않고, 그릴을 장작 장치로 바꾸지 않는다. 그릴은 여전히 항상 가열 상태이고 연료 장부가 없다.

## 3. 공개 API

```ts
// KitchenHeatSource.ts
new BellowsWorkTracker(policy?)        // pump(nowSec, actorId, grillStationId) → 'started'|'sustained'
  .update(nowSec, targetStillValid)    // hold-window / target check
  .end(nowSec, reason)                 // BellowsEndReason
  .heatRateFor(grillStationId) / .applyToSimulation(sim, grillStationId)
  .getState() / .getEvents() / .getPolicy() / .setPolicy()
resolveGrillBellowsPolicy({ baseHeatRate?, bellowsBoostMultiplier?, pumpHoldSec? })

new CampfireFuelModel(campfireId, policy?) // 모닥불 연료 장부 — 아직 연결 전
  .insertFuel(itemId, actorId, commandId)  // 'chopped_wood'만 연료. wood_log→RAW_WOOD_NEEDS_PREP, 음식 ID→FOOD_IS_NOT_FUEL, 상한→FUEL_FULL. commandId 중복 방지
  .ignite() / .extinguish()
  .advance(dtSec)                          // 점화 중에만 소모. 0이 되면 heatEnabled=false (FuelDepleted)
  .heatRateFor(base) / .applyToSimulation(sim, stationId, base?)  // 꺼지면 rate 0 = 진행 보존 후 정지
  .getState(): FuelState / .getEvents() / .getPolicy()

// kitchen-simulation.ts
sim.setStationHeatRate(stationId, rate) / sim.getStationHeatRate(stationId)

// Kitchen34PlayController.ts
controller.setHandSocket(socket) / controller.getGrillHeatSnapshot()
new Kitchen34PlayController({ ..., grillBellowsPolicy: { bellowsBoostMultiplier: 2 } })
snapshot.grillHeat: Kitchen34GrillHeatSnapshot
```

`CampfireFuelModel`은 음식 트리·시뮬레이션 용기를 참조하지 않는다. 후속 모닥불 구현은 매 프레임 `advance(dt)` 후 `applyToSimulation(sim, campfireStationId)`를 호출하면 된다. **이번 배정에서는 어떤 씬·코스·스테이션에도 연결하지 않았다**(보고서 `campfireFuelConnected: false`).

## 4. 미실측 설정 (development-playable)

| 설정 | 개발값 | R40 |
|---|---|---|
| 그릴 기본 가열률 `baseHeatRate` | 1.0 | M-DLC-01 미측정 |
| 풀무 보조 배율 `bellowsBoostMultiplier` | 1.5 | M-DLC-01 미측정 |
| 펌프 1회 유지 시간 `pumpHoldSec` | 0.6초 | M-DLC-01 미측정 |
| 모닥불 상한 `capacityUnits` | 4 | M-DLC-02 미측정 |
| 연소율 `burnRatePerSecond` | 0.05/초 | M-DLC-02 미측정 |
| 손질 장작 1개당 연료 `unitsPerChoppedWood` | 1 | M-DLC-02 미측정 |
| 연료 소진 정책 | `preserve_then_stop` (명세 14.4가 허용한 개발 정책, 원작 사실 아님) | M-DLC-02 미측정 |
| 투입 시 자동 점화 | true | M-DLC-02 미측정 |

정책 객체마다 `measurementId`, `evidenceGrade: 'UNMEASURED'`, `profile: 'development-playable'`가 붙는다. `reference-strict` 모닥불 정책에서 상한이나 연소율이 null이면 `STRICT_UNMEASURED`로 거부한다. 보고 필드에는 PASS 판정이나 성공 상수가 없다.

## 5. 구현하지 않은 부분
- 모닥불 씬·스테이션·코스, 장작 손질(`wood_log → chopped_wood`) 경로와 장작 소지·투입 상호작용. API만 납품했다.
- 석탄 화로(14.5): 같은 `FuelState`를 쓸 수 있지만 숫자를 복사하지 않기 위해 만들지 않았다.
- 풀무 바람 FX: fx 라이브러리에 해당 효과가 없고 fx는 수정 범위 밖이다. 상태는 패널·보고서로만 보인다. 노즐 앵커(`bellows_nozzle`)는 GLB에 있어 후속 FX에 쓸 수 있다.
- 풀무를 든 셰프의 정지 강제 여부, 목표 선택 범위(명세 14.6의 확인 항목): 정지는 강제하지 않고, 대상 선택 규칙만 적용한다.
- 키 누름 지속 입력: 입력 모듈 변경이 필요해 반복 펌프로 대신했다.
- 컵·그릴 랙 GLB 연결: Gemini가 진행 중이며 다음 배정으로 분리했다.

## 6. 후부키 검수 항목
1. 타입 검사와 기존 테스트 회귀. 특히 W-Stage 3/4의 `mountSummary` `toEqual`(DLC 소품 6, 기구 5 유지), 기존 좌표의 `interactAt`/`workAt` 대상, K052 가열 이벤트 순서(기본 가열률 1 경로 불변).
2. NE 포켓 (2.55, -2.2): 동쪽을 보면 걸이, 대각선을 보면 그릴이 선택되는지, 선택 링 위치.
3. 풀무 들기·걸기 시 GLB가 손 소켓 grip과 걸이 rest 위치에 올바르게 붙는지. 이중 표시나 사라짐이 없는지. 코스 전환·모드 전환 뒤 손에 남지 않는지.
4. C 반복 시 Started 1회 후 Sustained가 이어지는지, 0.6초 무입력 시 `work_released`, 그릴에서 벗어나면 `target_lost`, 걸면 `tool_changed`, 코스 전환 시 `course_changed`.
5. 꼬치 굽기 중 풀무 활성 시 완료·경고·탄 시점이 배율만큼 빨라지는지(개발값 기준, 원작 비교 아님). 빈 그릴에서 `bellowsActive=true`, `grillContainsFood=false`가 함께 보고되는지.
6. 풀무 소지 중 다른 Space 작업이 막히는지. 손에 음식을 든 상태에서 풀무를 집지 못하는지.
7. `CampfireFuelModel` API 단위 검수: 장작 원물과 음식 거부, 상한, commandId 중복, 소진 시 heatEnabled=false, rate 0에서 시뮬레이션 진행이 보존되는지.
8. `runFubukiFullQaSuite()`의 `heatSourcePolicies`, `grillHeat`, `dlcEquipmentAvailability`/`dlcIngredientAvailability`(이제 실제 API 값) 출력.
