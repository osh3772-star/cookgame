# Astra 배정: DLC 용기 GLB를 런타임에 연결

현재 담당: **Claude Opus**. Gemini가 계정 한도 소진으로 읽기 단계에서 중단되어 기존 Dispatch `ctx_de15c3a73f93`를 종료 처리하고 같은 Task `task_d45e9d64d9d9`를 Claude에게 재배정한다. 파일명의 gemini는 기존 작업서 경로 호환용이며 결과서에는 실제 작업자를 기록한다. Gemini의 CLI 프로세스는 종료하지 않았다.

Claude 풀무·열원 작업은 완료됐다. 이제 동일 세션에서 기존 열원 코드를 보존하고 cup/grill_rack 자산 연결만 구현한다. 검증은 후부키 담당이며 테스트·타입체크·빌드·린트·코드 리뷰·GLB 검사·브라우저 실행은 하지 않는다.

입력: `gemini-vessels-result.md`, `claude-heat-result.md`, `src/visual/fx/KitchenDlcVesselLibrary.ts`, `build/submissions/kitchen-dlc-vessels/1/manifest.json`와 `vessels.glb`.

## 수정 범위

- `src/visual/kitchen/Kitchen34InteractiveScene.ts`
- `src/visual/kitchen/Kitchen34PlayController.ts`
- `src/visual/kitchen/FubukiVerificationPanel.ts`
- `src/visual/story16/Story16PlayableApp.ts`
- `public/assets/story-1-6/dlc-vessels.glb` 및 `dlc-vessels-manifest.json` (원본 복사)
- 결과서 `ops/dispatch/2026-11-17-stage5/gemini-vessel-integration-result.md`

## 구현

1. 앱에서 `KitchenDlcVesselLibrary`를 공유 로드하고 컨트롤러·씬에 전달한다. 공개 경로를 먼저 쓰고 실패하면 기존 번들 기본 경로를 사용할 수 있다. 두 경로 실패 시 실제 오류와 미로딩 상태를 보고한다.
2. 시뮬레이션의 cup·grill_rack을 실제 GLB로 표시한다. 용기 들기·내려놓기·그릴 위 놓기·담긴 음식 표시에서 manifest의 grip/rest/contents 앵커를 사용한다. 기존 Base34 용기, blender_pitcher 및 풀무 동작을 유지한다.
3. 기존 절차 대체 표시는 로딩 실패/루트 누락일 때만 허용하고 실패·폴백 개수를 관측값으로 보고한다. `dlcVesselAvailability`, 실제 표시 중 cup/grill_rack GLB 수·폴백 수, 로딩 오류를 기존 후부키 보고에 추가한다. 성공 상수나 PASS 판정을 넣지 않는다.
4. 코스 전환은 라이브러리를 재사용한다. 씬의 공유 GLB clone이 geometry/material을 dispose하지 않게 소유권을 지키고 앱 최종 종료 시 라이브러리를 한 번 해제한다.
5. 기존 UI 구조에 필요한 상태 정보만 추가한다. 디자인 개편·새 라이브러리 도입·레시피 변경은 하지 않는다.

수정 금지: 기존 fx 로더들, contracts, kitchen-simulation.ts, KitchenHeatSource.ts, 잠금 파일, 공식 수락 원장. 필요할 경우 Astra에 구체 경로를 요청한다. commit/push는 Astra가 수행한다.

완료 시 변경 파일·새 공개 심볼·보고 필드·자원 해제 순서·미검증 사항을 결과서에 적고 worker_done으로 보고한다. 상태는 구현 완료 / 검증 대기다.
