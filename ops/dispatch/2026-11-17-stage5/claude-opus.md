
# Astra 배정: Claude Opus — W-Stage 5 런타임 통합

프로젝트: `C:/Users/eric5/OneDrive/Desktop/오버쿡`. 현재 Opus 5.5 / high 세션을 그대로 사용한다. 너는 고난도 구현 워커이고 총괄은 Astra다. 이전 메모리의 Claude 총괄 지시는 현재 사용자 지시로 대체되었다. 기존 Claude 마스터 인수인계서는 읽을 필요 없다. 다른 워커·후부키를 지휘하지 않는다.

## 목표

기존 Base34 및 Story 1-6에 DLC 31종 재료와 블렌더·그릴·소스·음료 동작을 실제로 연결한다. 기존 미커밋 변경을 보존하고 필요한 구현만 수행한다. 루트 `AGENTS.md`와 `ops/AI_OPERATING_MODEL.md`를 따른다.

읽기 전용 입력:
- `contracts/kitchen-contract.ts`: CookingAppliance의 blender/grill, KitchenApplianceBurst의 CondimentSquirt/PourDrinkStream.
- `src/visual/fx/KitchenDlcIngredientLibrary.ts`: load(), createIngredient(id, state), dispose(). 31종 × whole/prepared/cooking/warning/ruined.
- `src/visual/fx/KitchenDlcAssetLibrary.ts`, `KitchenApplianceFx.ts`와 기존 팩.
- `build/submissions/kitchen-dlc/1/ingredients-manifest.json`, `dlc-ingredients.glb`, `appliances.glb`, `manifest.json`.
- `design/kitchen-logic-spec/`의 규칙 명세, `handoff/fubuki/kitchen-measurement-register-40.partial.json`.

## 독점 수정 허용 파일

- `src/visual/kitchen/Kitchen34InteractiveScene.ts`
- `src/visual/kitchen/Kitchen34PlayController.ts`
- `src/visual/kitchen/FubukiVerificationPanel.ts`
- `src/visual/kitchen/KitchenVisualBridge.ts`
- `src/visual/kitchen/kitchen-core.ts`
- `src/visual/kitchen/kitchen-simulation.ts`
- `src/visual/kitchen/kitchen-catalog-data.ts`
- `src/visual/story16/Story16PlayableApp.ts`
- `ops/dispatch/2026-11-17-stage5/claude-opus-result.md`

추가 파일이 꼭 필요하면 Astra에 ask로 요청한다. Gemini는 공개 에셋 복사만 담당하므로 위 구현 파일을 수정하지 않는다.

## 구현 범위

1. DLC 재료 라이브러리를 로드하고 씬/컨트롤러에 전달해 기존 Base22 이외 재료를 실제 GLB로 표시. 코스 전환과 dispose에서 공유 자원을 안전하게 관리.
2. 기존 조리기구 모델을 유지하며 blender/grill/sauce_dispenser/drink_dispenser의 상호작용과 DLC 코스 진입을 연결. 명세에 맞는 레시피·재료·조리 상태 전이를 사용하고 원작 미실측 시간은 확정값으로 표시하지 않음.
3. blender/grill의 ApplianceCookingLoop, CondimentSquirt/PourDrinkStream을 기존 point() 앵커에 연결. mustard 및 soda_* 앵커 이름별 색 규칙 유지.
4. 기존 후부키 패널의 재료 선택을 Base22 + DLC31로 확장. 기존 UI 구조와 스타일을 유지한다. 새로운 디자인·새 컴포넌트 라이브러리는 도입하지 않는다.
5. `runFubukiFullQaSuite()` 및 관련 보고 필드에 실제 DLC 로딩 수·폴백 수·현재 측정 장부 요약을 노출하는 구현을 추가한다. 보고 코드 구현은 가능하지만 실제 QA 함수를 호출하거나 합격 판정하지 않는다. 성공 상수를 하드코딩하지 않는다. R40 구 v3의 9/31을 넣지 말고 입력 데이터에서 읽는다.

## 금지 및 보고

테스트·타입체크·린트·검증 스크립트·빌드·브라우저 QA·GLB 검증을 실행하지 않는다. 테스트 파일 작성도 이번 배정에 포함되지 않는다. 읽기와 편집만으로 구현하고 `구현 완료 / 검증 대기`로 보고한다. 후부키가 검증을 담당한다.

수정 금지: `contracts/**`, `src/visual/fx/**`, `handoff/fubuki/**`, `public/**`, `build/**`, `fixtures/**`, 잠금 T04/T05 38파일 및 Stage 2 5파일, `ops/project-state.json`, `ops/runs/**`. 고정 입력 `ops/domains/W/story-1-6-handoff-contracts.json`, `ops/domains/D/story-1-6-visual-spec.md`, `design/palette.json`도 유지. 새 requestAnimationFrame 루프 금지. git commit/push/reset/clean 금지.

완료 시 본인 결과서에 변경 파일, 연결된 심볼/코스/URL, 남은 제약, 후부키 검수 항목을 기록하고 Orca worker_done으로 Astra에 보고한다. 실행하지 않은 테스트를 통과했다고 쓰지 않는다.
