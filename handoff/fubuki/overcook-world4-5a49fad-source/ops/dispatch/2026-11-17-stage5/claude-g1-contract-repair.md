# Astra 배정: G1 runtime 계약 잠금 복원

가장 복잡한 호환성/잠금 작업을 기존 Claude Opus에 맡긴다. 후부키의 ff997f4 1차 검수는 FAIL이다. `handoff/receipts/FUBUKI_STAGE5_FAIL_ff997f4_2026-11-17.md`를 읽는다. 테스트/게이트 재실행은 후부키 담당이며 이번에는 원인 자료 읽기와 복원 구현을 한다.

## 대상과 범위

G1의 contracts/runtime-contract.ts 기대 해시 2f489c5f…와 LF 실제 311afd93…가 다르다. 후부키는 줄바꿈 외의 차이라고 보고했다. 최신 main b85a047의 후속 구현을 보존한다. 로컬 Git에서 해당 파일 이력은 `6b51b1e Initial project snapshot`만 확인됐다. 과거 정식 입력/제안 파일은 ops/proposals/runtime-contract.proposal.ts, ops/proposals/T03-v0.1/runtime-contract.ts 등에 있다. 이들이 승인 원본이라고 추정하지 말고 ops/runs/W/T05 및 evidence/T04-roundtrip/G1의 기재를 읽어 복원 근거를 찾는다.

- 소유: `contracts/runtime-contract.ts`의 **근거 있는 승인본 복원**; 필요하면 새 `contracts/runtime-extensions.ts`로 후속 타입 추가분 분리; `ops/dispatch/2026-11-17-stage5/claude-g1-contract-repair-result.md`.
- 다른 소비자 import 수정이 필요하면 대상 경로를 Astra에 먼저 보고한다. Gemini 소유 `Kitchen34InteractiveScene.ts` 및 `.gitattributes`, 다른 워커 문서는 수정하지 않는다.
- ops/runs/**, ops/project-state.json, 수락/잠금 원장, verify-candidate의 기대 해시·비교 방식, 고정 입력 3파일 및 기타 잠금 소스는 변경 금지.

## 구현 지침

1. 기존 승인본의 출처와 변경 이유를 소스/기록에서 좁혀 찾는다. 복원 후보 식별에 필요한 **해당 파일의 개별 바이트 해시 대조**만 허용하며, 전체 검증기나 회귀 검사를 실행하지 않는다. 사용자에게 전달된 잠금 불일치 복원 요청의 일부다.
2. 정확한 승인본이 있으면 그 내용/바이트를 복원하고 이후 추가 타입은 필요 시 별도 확장 계약으로 분리한다. 필요한 기능을 버리거나 any/ts-ignore/강제 캐스팅으로 잠금 우회하지 않는다.
3. 정확한 승인본이 없거나 승인 재발행이 필요하면 기대 해시를 맞춘다고 기록을 바꾸지 않는다. 보고서에 찾은 근거, 현재 변경분, 필요한 소유자 결정과 구체적인 선택지를 적고 unresolved로 보고한다. 새 수락 판정을 내리지 않는다.
4. commit/push는 Astra 담당이다. 무관한 파일 복원/리셋/checkout 및 대규모 줄바꿈 변환 금지.

결과서에 변경 파일·복원 출처·개별 파일 식별 결과·미해결 사유·후부키 재검증 항목을 적는다. 타입체크/테스트/린트/빌드/코드 리뷰/브라우저 QA 금지. 복원을 끝내지 못하면 succeeded로 보고하지 말고 미해결을 worker_done에 명시한다.
