# Overcooked! 2 Web3D — Astra 총괄 통합 인수인계서

- 최초 작성: 2026-11-17 15:32 KST. 운영 정책 정정: 2026-11-17 사용자 지시.
- 프로젝트 루트: `C:/Users/eric5/OneDrive/Desktop/오버쿡`.
- 파일명의 `CLAUDE_ORCHESTRATOR`는 기존 경로 호환용이다. 유일한 총괄은 **Astra**다.
- 현재 운영 기준: [AGENTS.md](../AGENTS.md), [AI 조직 및 운영 구조](../ops/AI_OPERATING_MODEL.md).

## 1. 현재 역할과 검증 정책

환경은 H255 미니 PC 한 대다. 노트북은 사용하지 않는다.

| 담당 | 역할 |
|---|---|
| Astra | 전체 작업 분배·조율·결과 통합 및 후부키 검수 결과 취합 |
| Orca | Claude·Gemini·Hermes + OMH CLI 통합 운영, 현재 열린 OpenCode 보조 작업 관리 |
| Claude Opus | 가장 복잡한 설계·개발·추론을 수행하는 독립 워커 |
| Gemini | Astra가 배정한 보조 구현 |
| Hermes + OMH | 사용 가능한 라우팅·병렬 작업 및 자료 정리 |
| Fubuki | Orca 외부 독립 에셋 제작·검수팀. Muse·Meta·Pickle 직접 지휘 |
| Muse / Meta / Pickle | 각각 코드 검수·미니 PC 접근 / 코드 검수 / 이미지 검수 |

Claude와 Fubuki는 동급이고 서로 지휘하지 않는다. Astra와 구현 워커는 통상적인 코드 검증을 실행하지 않는다. 치명적인 문제가 예상되어 즉각 방지가 필요한 경우 외에는 타입체크·테스트·린트·검증용 빌드·브라우저 QA를 후부키 팀에 맡긴다. 구현 완료와 검증 통과는 구분한다. 필요한 이미지·레퍼런스·정보는 사용자에게 요청할 수 있다.

---

## 2. 프로젝트 최종 목표 및 정본 기준 문서

### 2.1 최종 목표
1. **Main Story 1-6 (열기구 추락 → 스시 레스토랑 4단계 시퀀스)** 의 3D WebGL 플레이어블 완벽 구현 (`balloon` → `balloon_storm` → `descent` → `sushi_restaurant_after_crash`, `READY 04:10 / 0점`, 첫 배식 전 타이머 감소, 식기 반환·세척, 주문 큐 유지).
2. **Overcooked! 2 본편 34종 레시피 (`Base34`)** 및 **22종 본편 재료 (`BASE_22`)** + **12종 조리대** + **9종 용기** 100% 3D 인터랙티브 플레이 지원 (`0 procedural fallbacks`, `J1~J5`·`K052` 무결성).
3. **DLC 확장 (`Kitchen-DLC`)**: DLC 기구 5종 + 소품 6종 + **DLC 재료 31종 (`DLC_31_INGREDIENTS`, 155개 GLB 루트)** + 블렌더/그릴/소스/음료 분사 FX + **DLC 후보 레시피 18종** 통합.
4. **원작 실측 기반 정밀 튜닝 (`R40` & `C/T08`)**:
   - 40개 원작 실측 레지스터(`MEASUREMENT_REGISTER_40`)가 모두 `MEASURED`(+ `videoId`, `frameRange` 근거)로 채워지기 전까지는 **반드시 `development-playable` (`원작 수치 미검증`) 프로필로 동작**하며 `reference-strict` 승격을 차단.
   - `C/T08` 공통 셰프 리그(`carry_socket` 0.52u vs 조리대 0.80u → `ΔY=0.28u`, `ΔZ=0.082u`, 3D 거리 `0.292u`)의 실측 접촉 정합.

### 2.2 정본 명세 폴더 (`design/kitchen-logic-spec/`)
모든 로직·데이터·머터리얼·배치 규칙의 단일 진실 원천(SSOT):
- [README.md](file:///c:/Users/eric5/OneDrive/Desktop/%EC%98%A4%EB%B2%84%EC%BF%A1/design/kitchen-logic-spec/README.md) — 명세-구현 매핑표 및 불변 경계 원칙
- [Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md](file:///c:/Users/eric5/OneDrive/Desktop/%EC%98%A4%EB%B2%84%EC%BF%A1/design/kitchen-logic-spec/Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md) — 29장 전체 명세 (`v1.0.0`, 본편 34종 + DLC 확장, 원자적 전송, 주문/점수/식기 순환, Ch.26 참조 코어, 130 검증 계획, 40 실측 계획)
- [Base34_Visual_Material_Spec.md](file:///c:/Users/eric5/OneDrive/Desktop/%EC%98%A4%EB%B2%84%EC%BF%A1/design/kitchen-logic-spec/Base34_Visual_Material_Spec.md) — 본편 22종 재료 5단계(`whole`/`prepared`/`cooking`/`warning`/`ruined`) 컬러·PBR 테이블 및 앵커 규약
- [Kitchen34_Interactive_Layout_Spec.md](file:///c:/Users/eric5/OneDrive/Desktop/%EC%98%A4%EB%B2%84%EC%BF%A1/design/kitchen-logic-spec/Kitchen34_Interactive_Layout_Spec.md) — 34종 주방 21-스테이션 배치도, 5대 코스 프리셋, 후부키 검수 패널 UI 규격

---

## 3. 절대 불가침 잠금 파일 & 하드 가드레일

어떤 에이전트에게 지시를 내릴 때도 아래 잠금·가드레일은 **프롬프트에 명시해 1바이트도 손상되지 않도록** 해야 합니다.

1. **`W/T05` (38파일) 및 `Stage 2` (5파일) 수락 잠금** — 검증 스크립트: `node fixtures/scenarios/t04/verify-candidate.mjs --require-acceptance`
   - `source_files: 38` (`source_sha256`: `06603f8351faeea451bd5f2e5eb8f767bf169790e00ae27feeded2e2cb19b562`)
   - `stage2_files: 5` (`stage2_sha256`: `a10d525c7c5015552c404b638185d9f51887fbdc9d16f752bed059abfe2132ed`)
   - 예: `index.html`, `src/main.ts`, `src/visual/assets/AssetStore.ts`, `src/visual/contracts-bridge.ts`, `src/visual/fx/KitchenFxSystem.ts`, `src/visual/host/SceneHost.ts` 등 포함 → **수정 절대 금지**.
2. **`build/submissions/story-1-6/1/manifest.json` 고정 입력 3파일** — 검증 스크립트: `node build/assets/story-1-6/verify-story16-handoff.mjs` (`em_manifest_pinned_inputs_intact: true`)
   - `ops/domains/W/story-1-6-handoff-contracts.json` (`29ee2a1b8e0f311b1566a1d5a34adda88ec2ea3b4d275898c70d76b083d47119`)
   - `ops/domains/D/story-1-6-visual-spec.md` (`259528626ed58290fe32c2df2c62f64bc34ed1b6faebfe63c6815c27c31987ac`)
   - `design/palette.json` (`cdd031501e203c03eb49c59876b7806b20a090929480682b79fe15dd3c6049b7`)
3. **관리 원장 보호**: `ops/project-state.json`, `ops/runs/**` (`ACCEPTED` 원장) 임의 수정 금지.
4. **단일 RAF(RequestAnimationFrame) 가드**:
   - `src/visual/**` 하위 어떤 파일에도 리터럴 문자열 `requestAnimationFrame`이 들어가면 안 됨(`SceneHost.ts` 단일 루프만 허용). `verify-story16-handoff.mjs`가 `single_raf_violations: []`로 자동 검사함.
5. **Windows PowerShell 5.1 터미널 규칙**:
   - 명령 체이닝에 `&&` 사용 금지. 반드시 `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE };` 사용.
6. **과거 도메인별 쓰기 범위 (`ops/resource-locks.json` 기준 요약)**
   - 아래는 기존 분담 이력이다. 현재 Stage 5는 [Astra 배정 작업서](../ops/dispatch/2026-11-17-stage5/)의 파일별 배정을 우선한다. 잠금 파일은 그대로 보호한다.
   - **Gemini (`D/W`)**: `design/kitchen-logic-spec/**`, `src/visual/kitchen/**`, `src/visual/story16/**`, `fixtures/web/story-1-6/**`, `public/assets/story-1-6/**`, `build/assets/story-1-6/**` (단, `src/visual/fx/**`·`contracts/**` 제외)
   - **PC Codex (`Astra E/M` + `O-Contract`)**: `contracts/**`, `src/visual/fx/**`, `build/submissions/kitchen34/**`, `build/submissions/kitchen-dlc/**`, `ops/domains/E/**` (단, `src/visual/kitchen/**`·`src/visual/story16/**`·`W/T05` 제외)
   - **후부키 (`R/C` + `QA`)**: `handoff/fubuki/**`, 격리된 QA 스크립트/리포트, `C/T08` 및 `W12` 제출 후보 패키지

---

## 4. 과거 인계 시점의 디스크 상태 (2026-11-17 15:32 KST 기록)

아래 파일 크기·해시·PASS·미통합 표시는 당시 기록이며 이번 변경에 대한 검증 결과가 아니다. 현재 R40 로컬 인계본은 부분 관찰 11 / 미측정 29를 기재하고 있으므로 아래 v3 9/31을 최신 값으로 복사하거나 하드코딩하지 않는다.

### 4.1 완료된 마일스톤 (`W-Stage 1 ~ 4`)
- **Stage 1 (`W-Next 1~4`, `K052`)**:
  - `src/visual/kitchen/kitchen-core.ts` (`21,005 B`): Ch.26 참조 코어, 본편 34종 정규화 카탈로그, 원자적 전달·점수
  - `src/visual/kitchen/kitchen-catalog-data.ts` (`26,507 B`): `BASE_22_INGREDIENTS`, `DLC_31_INGREDIENTS`, `DLC_RECIPE_CANDIDATES`(18종), `DISPENSER_MODIFIERS`(7종), `NON_FOOD_UTILITY_OBJECTS`(8종), `MEASUREMENT_REGISTER_40`
  - `src/visual/kitchen/kitchen-simulation.ts` (`37,924 B`): 상태 머신, `J1~J5` 마일스톤, **`K052` 순차 열 단계 랭크 수정 완료** (`verify-heat-steps.ts` PASS)
  - `src/visual/kitchen/KitchenVisualBridge.ts` (`13,474 B`): 5상태 팔레트, 12 도메인 이벤트→FX 브리지, `computeT08CarrySocketDecomposition(0.52, 0.80, 0.082)`(`ΔY=0.28u`, `ΔZ=0.082u`, `3D=0.291760199u`)
  - `src/visual/kitchen/KitchenFullCatalogSandbox.ts` (`21,842 B`): Base34 하이브리드 샌드박스(12 조리대·9 용기·5종 `KitchenPresentationFx` 큐)
  - `src/visual/kitchen/KitchenMeasurementLoader.ts` (`9,687 B`): `entries[]` + 후부키 `rows{}` 파싱, `MEASURED` 100% + `evidenceRef` 충족 전 `reference-strict` 차단
- **Stage 2 (`Story 1-6` + `Astra E/M`)**:
  - `src/visual/story16/Story16StateEngine.ts` (`38,348 B`): `replaceRuleModule` mid-session 보존(`spawnAccumulatorSec`/`triggeredAutoStages` 유지) + `?rules=` 초기 로드 시 `preserveActiveSession: false` 명시 리셋 수정 완료
  - `src/visual/story16/Story16PlayableApp.ts` (`43,894 B`), `Story16StageSceneBuilder.ts` (`28,025 B`), `Story16HudOverlay.ts` (`16,030 B`), `Story16ExternalAdapter.ts` (`14,192 B`)
  - `build/submissions/story-1-6/1/`: `balloon.glb`, `restaurant.glb`, `props.glb` 마운트 완료
- **Stage 3 (`Base34` 3D 인터랙티브 주방 + 후부키 검수 패널)**:
  - `src/visual/kitchen/Kitchen34InteractiveScene.ts` (`25,724 B`): 21개 외곽 스테이션, 12 스테이션 타입 + 9 용기 (`0` 폴백)
  - `src/visual/kitchen/Kitchen34PlayController.ts` (`28,757 B`): `WASD`/`Space`/`C`, 5코스 프리셋, 22종 상자 재료 변경, C/T08 소켓 보정
  - `src/visual/kitchen/FubukiVerificationPanel.ts` (`13,023 B`): `#btn-fubuki-panel-toggle`, `#btn-fubuki-run-qa`, C/T08 `ΔY`/`ΔZ`/`3D` 표시
- **Stage 4 (`kitchen-dlc-v1` 기구 5종·소품 6종·FX·작업클립 3종 통합 + 후부키 QA 2건 수정)**:
  - `build/submissions/kitchen-dlc/1/appliances.glb` (`1,010,612 B`, SHA-256 `207374DBCD19BA27BBD71C591F962000BDAEADF193E22B7D9E22911A22744FA9`) + `manifest.json` (`8,660 B`) 연동 완료 (`k34_trash` 실모델 대체 + DLC 5기구/6소품 도크 배치 + `ApplianceCookingLoop` 4종/`StationFireLoop`/`ExtinguisherSpray`/`TrashDisposePuff`/`ServeSuccessSparkle` + `extinguish`/`mix_stir`/`plate_stack` 클립 연결)
  - 정적 빌드 산출물: `build/assets/story-1-6/web/assets/index-BVcFQiRQ.js` (`896.52 kB`, SHA-256 `19B0AB2D3806B38267B37CB6B07E0F33D55FF8DDC56D4D3506F65F5E5E48DCD6`)
  - 테스트 상태: `npm run typecheck` exit `0`, `npm test` **7파일 86/86 PASS** (`kitchen-spec.test.ts` SHA-256 `31238375689bb0daa2abdfbec2ef78764fd23be87c1d4774ed43f772e59157b1`).

---

### 4.2 방금 도착한 신규 미통합 산출물 (Astra가 `W-Stage 5`로 배정할 대상)

#### A. PC Codex 신규 구현 산출물 (DLC 재료 31종 & FX 확장 — 아직 `src/visual/kitchen/**`·웹 번들에 미통합!)
1. **`build/submissions/kitchen-dlc/1/dlc-ingredients.glb`** (`5,842,012 B`, SHA-256 `B35C293BDA6BAFE8B556E0180B898408B5D24BFCDE263484C5FE32823FC6574F`)
2. **`build/submissions/kitchen-dlc/1/ingredients-manifest.json`** (`5,957 B`, SHA-256 `CA64FA4D9598ACE896C93DF99A0528ED95E2BE6442870BA5FC494FD8284BBBF1`)
   - `DLC_31_INGREDIENTS` 정확히 **31종** (`milk`, `cream`, `marshmallow`, `mixed_fruit`, `strawberry`, `banana`, `watermelon`, `pineapple`, `orange`, `peach`, `grape`, `noodles`, `bok_choy`, `graham_cracker`, `bacon`, `sausage`, `beans`, `blueberry`, `olive`, `onion`, `broccoli`, `leek`, `pork`, `apple`, `blackberry`, `cherry`, `hotdog_bun`, `raspberry`, `corn`, `ice`, `vanilla`) × 5상태 = **155개 루트 노드**.
   - 제작 스크립트: `ops/domains/E/build_dlc_ingredients.py`
3. **`src/visual/fx/KitchenDlcIngredientLibrary.ts`** (`1,751 B`):
   - `KitchenDlcIngredientLibrary.load(glbUrl?)`
   - `createIngredient(id: DlcIngredientId, state: IngredientLook): Object3D`
   - `dispose()`
4. **`contracts/kitchen-contract.ts` 확장**:
   - `CookingAppliance`: 기존 4종 + **`'blender' | 'grill'`** 추가 (총 6종)
   - `KitchenApplianceBurst`: 기존 2종 + **`'CondimentSquirt' | 'PourDrinkStream'`** 추가 (총 4종)
5. **`src/visual/fx/KitchenApplianceFx.ts` 확장** (`14,530 B`):
   - `blender`(와류/거품) 및 `grill`(숯불 불씨/연기) `ApplianceCookingLoop` 구현
   - `CondimentSquirt`(anchor.name이 `mustard`로 끝나면 머스타드색, 아니면 케첩색) 및 `PourDrinkStream`(anchor.name `drink_dispenser_soda_*` 기준 탄산 컬러 스트림) 구현

#### B. 후부키 Stage 4 QA & R/C 인계 산출물 (미반영 사항 포함)
인계 문서: [GEMINI_STAGE4_QA_DELIVERY.md](file:///c:/Users/eric5/OneDrive/Desktop/%EC%98%A4%EB%B2%84%EC%BF%A1/handoff/fubuki/GEMINI_STAGE4_QA_DELIVERY.md) / [GEMINI_STAGE4_QA_HANDOFF_2026-11-17.md](file:///c:/Users/eric5/OneDrive/Desktop/%EC%98%A4%EB%B2%84%EC%BF%A1/handoff/fubuki/GEMINI_STAGE4_QA_HANDOFF_2026-11-17.md)

1. **`R40 v3` 최신 측정 JSON 동기화 필요**:
   - 정본 파일: `handoff/fubuki/kitchen-measurement-register-40.partial.json` (`22,744 B`, SHA-256 `FE8751A9CF1964F5908605161598D01A8919E3A43E4C61AC3C61412A24F6FBA2`)
   - 신규 내용: 본편 1-5 원작 영상(`videoId: loyfiqm6`, 60fps) 파스타 가열→완료 `12.20~12.30초`, 완료→경고 `3.35~3.55초` 관측 추가 (**9 PARTIAL / 31 NOT_RUN / 0 MEASURED** 유지).
   - **현재 괴리**: `public/assets/story-1-6/kitchen-measurement-register-40.partial.json`은 아직 이전 v2(`18,310 B`, SHA-256 `7D841E69618B511BB6BCBA4515107D1C5184772596BD90CFD30CEB2C4EECB858`)임 → 웹 공개 경로 동기화 및 재빌드 필요!
2. **후부키 QA 미검증/보강 요청 4건 (공식 PASS 전까지 미완료 항목)**:
   - **항목 1 (`?rules=` 지연 중 `Enter` 재현 로그)**: `?rules=` 응답 지연 상태에서 `Enter` 선입력 시 응답 전후 `ruleModuleId`·`orderQueue`·`remainingSeconds` 전이 계측이 실제 브라우저 실기 로그로 확보되지 않음.
   - **항목 2 (`btn-fubuki-run-qa` JSON 및 DLC 실물 렌더·폴백 0 확인)**: 현재 `runFubukiFullQaSuite()` 결과에 Base34 폴백(`base34ProceduralFallbacks`)만 있고 `dlcProceduralFallbacks` / `dlcIngredientsMatched` 등이 없으며, 실제 Chrome/Edge에서 `btn-fubuki-run-qa` 전체 JSON을 저장한 공식 증빙 로그가 아직 없음.
   - **항목 3 (`C/T08` 후보 공식 경로 반입 전 프리뷰·실물 접촉 관측)**: [QA_C_R_2026-11-17.md](file:///c:/Users/eric5/OneDrive/Desktop/%EC%98%A4%EB%B2%84%EC%BF%A1/handoff/fubuki/QA_C_R_2026-11-17.md)의 `c-t08-submission-candidate.zip`(SHA `027e1002...`, 4,976 tris, 일반 관절 20개, 소켓 3개)은 **아직 `public/assets`·서버 공식 경로에 반입되지 않았으며 `T04` 잠금이 기본 셰프**임. URL 파라미터(`?chefGlb=`) 등으로만 옵셔널 프리뷰하거나 정식 C/T08 GLB 반입 절차를 밟아 실제 손잡이/조리대 접촉(`ΔY=0.28u`, `ΔZ=0.082u`), 칼질·세척·그립을 관측해야 함.
   - **항목 4 (`W12 소품 GLB` 성격 구분)**: `w12-salad-props-glb-v1.zip`(ID 9개, 경사 2D 카드)은 **시각 참고/반입 후보**일 뿐 기존 `Kitchen34` 3D 모델 교체나 물리 충돌 판정 대상이 아님.

---

## 5. 후부키 전담 검증

검증 명령·브라우저 시나리오·이미지 확인 항목은 [후부키 검수 요청서](FUBUKI_QA_REQUEST_2026-11-17.md)에 모았다. 예전의 “Gemini가 7가지 검증 명령을 실행한 뒤 보고” 지시는 폐기한다. 워커는 변경 파일, 구현 내용, 미검증 항목을 보고하고 후부키가 검증을 실행한다.

## 6. W-Stage 5 현재 배정

- **Claude Opus**: [런타임 통합 작업서](../ops/dispatch/2026-11-17-stage5/claude-opus.md). DLC31 재료·조리기구·FX·기존 패널 연결을 구현한다.
- **Gemini**: [공개 경로 동기화 작업서](../ops/dispatch/2026-11-17-stage5/gemini.md). 현재 R40와 DLC 재료를 지정 경로로 복사한다.
- **Hermes + OMH**: [이미지·레퍼런스 요청 목록](../ops/dispatch/2026-11-17-stage5/hermes.md)을 작성한다.
- **OpenCode**: [후부키 검수 시나리오 작업서](../ops/dispatch/2026-11-17-stage5/opencode.md)를 작성한다. 검수 자체를 실행하지 않는다.
- **Astra**: 결과를 취합하고 후부키 검수 요청과 사용자에게 필요한 입력을 정리한다.

공유 파일의 동시 수정은 금지한다. 이후 완성 접시·캐릭터·스테이지 제작은 실제 누락 자료와 후부키 요청을 바탕으로 Astra가 별도 배정한다.

## 7. 보고와 인계

각 워커는 본인 `*-result.md`에 수정 파일·변경 내용·남은 제약·검수 요청을 적고 Orca를 통해 Astra에 보고한다. 검증을 실행하지 않았으면 `구현 완료 / 검증 대기`로 쓴다. 과거 PASS나 파일 복사 성공으로 새 기능을 수락하지 않는다. 후부키는 Muse·Meta·Pickle에 검수를 직접 배정하고 Astra에 결과를 전달한다.
