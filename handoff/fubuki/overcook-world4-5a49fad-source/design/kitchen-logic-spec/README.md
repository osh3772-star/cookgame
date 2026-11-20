# Overcooked! 2 주방·재료·레시피·게임 로직 기준 폴더

> 운영 정정(2026-11-17): Astra가 유일한 총괄이다. 아래 JSON의 과거 역할·PASS 기록과 별개로 현재 역할 및 검증 정책은 [최신 운영 구조](../../ops/AI_OPERATING_MODEL.md)를 따른다. 구현 워커는 검증을 실행하지 않고 후부키 팀에 인계한다.

이 폴더는 사용자가 전달한 정식 로직 명세서([Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md](Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md))를 기준으로 전체 주방 게임 규칙·데이터 구조·다중 AI 오케스트레이션을 고정 관리하는 폴더입니다.

## 핵심 파일
- [Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md](Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md): 29장 전체 명세 원문 (`v1.0.0`, 본편 34개 레시피·DLC 확장·원자적 전송·주문/점수/식기 순환·TypeScript 참조 코드·130개 검증 계획·40개 실측 계획)
- [Base34_Visual_Material_Spec.md](Base34_Visual_Material_Spec.md): 본편 22종 재료 5단계 상태 시각 규칙·34종 조리대/용기 앵커 & PBR 매핑·외주 도착 후 4단계(`Stage A~D`) 합류 프로토콜 (`D-Next 1`)
- [Kitchen34_Interactive_Layout_Spec.md](Kitchen34_Interactive_Layout_Spec.md): 본편 34종 3D 인터랙티브 주방 18-스테이션 배치·5대 코스·후부키 검수 패널 규격 (`D-Stage 3`)
- [kitchen-logic-orchestration.json](../../ops/domains/W/kitchen-logic-orchestration.json): 병렬 AI(`PC Codex [O/Q/Astra E/M]`, `후부키 [R/C]`, `Gemini [D/W]`) 상태 검수 및 합류 마일스톤(`J1~J7`)·역할 경계표

## 구현 코드 매핑 (`src/visual/kitchen/` + `src/visual/story16/` + `build/assets/story-1-6/`)
| 명세 구분 | 구현 파일 | 상태 |
|---|---|---|
| Ch.26 참조 코어 & 34종 본편 레시피 | `src/visual/kitchen/kitchen-core.ts` | IMPLEMENTED_AND_TESTED (90 cases) |
| Ch.6·7·10·22 카탈로그 & 40종 실측 장부 | `src/visual/kitchen/kitchen-catalog-data.ts` | IMPLEMENTED (UNMEASURED 명시 유지) |
| Ch.2·5·11–17·23 통합 시뮬레이터 (`J1~J5`, `K052`) | `src/visual/kitchen/kitchen-simulation.ts` | IMPLEMENTED_AND_TESTED |
| `W-Next 1` 3D 브리지 & `0.292u` 소켓 오프셋 보정 | `src/visual/kitchen/KitchenVisualBridge.ts` | IMPLEMENTED_AND_TESTED |
| `W-Next 2` 본편 34종 & 12스테이션 하이브리드 샌드박스 | `src/visual/kitchen/KitchenFullCatalogSandbox.ts` | IMPLEMENTED_AND_TESTED |
| `W-Next 3` 40종 실측 로더 & `reference-strict` 게이트 | `src/visual/kitchen/KitchenMeasurementLoader.ts` | IMPLEMENTED_AND_TESTED |
| `W-Next 4` 외주 GLB/실측 JSON 무결성 검수 CLI | `build/assets/story-1-6/verify-incoming-packs.mjs` | IMPLEMENTED_AND_TESTED |
| `W-Stage 3A` 본편 34종 3D 인터랙티브 씬 | `src/visual/kitchen/Kitchen34InteractiveScene.ts` | IMPLEMENTED_AND_TESTED |
| `W-Stage 3B` 본편 34종 플레이 컨트롤러 & 5코스 | `src/visual/kitchen/Kitchen34PlayController.ts` | IMPLEMENTED_AND_TESTED |
| `W-Stage 3C` 후부키 검수·소켓 튜닝 UI 패널 | `src/visual/kitchen/FubukiVerificationPanel.ts` | IMPLEMENTED_AND_TESTED |
| Ch.18·Story 1-6 연결 & `Astra E/M` 팩 마운트 | `src/visual/story16/Story16StateEngine.ts`, `Story16PlayableApp.ts`, `fixtures/web/story-1-6/main.ts` | CONNECTED (`development-playable` 표기 유지) |

## 불변 경계 원칙
- `MovementController`, `ChefVisual`, `TrajectorySystem`, `src/visual/fx/**`는 재작성하지 않으며 기존 소켓(`hand_r_socket`, `carry_socket`, `hat_pivot`)과 `AttachmentSystem`·`IFxSystem` 경계를 유지한다.
- 단일 RAF 원칙 준수: `src/visual/kitchen/**` 및 `src/visual/story16/**`에서는 별도의 애니메이션 루프를 생성하지 않으며 `SceneHost` 단일 루프 안에서만 실행한다.
- 실행 프로필 구분: 미측정 수치가 포함된 상태에서는 반드시 `development-playable` (`원작 수치 미검증`)로 동작하고, `reference-strict`는 `UNMEASURED`/`CONFLICT` 항목이 있으면 실행을 차단한다.
