# Astra 배정: 그릴 풀무와 모닥불 연료

Stage 5 구현 완료 후의 후속 코드 작업. 현재 세션의 Claude Opus를 사용한다. 전체 총괄 Astra, 검수 후부키. 이전 결과 파일은 보존한다. 읽기와 구현만 하며 테스트·타입체크·빌드·코드 리뷰·QA를 실행하지 않는다.

## 목표

명세 `design/kitchen-logic-spec/Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md`의 10.3, 14.4~14.6에 따라 풀무 동작을 현재 그릴 코스에 연결하고, 별도 모닥불 연료 모델을 준비한다. 풀무는 연료 생성 도구가 아니며 그릴을 모닥불 장작 장치로 바꾸지 않는다.

1. 풀무를 집기·내려놓기하고 그릴을 향해 능동 작업할 때 활성화한다. 시작·유지·종료 상태를 분리하며 음식 유무와 풀무 활성 상태는 독립이다. 목표에서 벗어나거나 작업 종료·도구 교체·코스 전환 시 종료한다. 기존 풀무 GLB와 앵커를 재사용한다.
2. 기본 가열 속도·보조 배율·유지 시간은 설정 가능한 development-playable 값으로 두고 M-DLC-01 미측정임을 표시한다. 새 이벤트·상태를 현재 런타임 보고에 노출하되 PASS 판정하지 않는다.
3. 모닥불 연료는 별도 모듈로 구현한다. fuelUnits, 상한, 투입·소모·점화 상태를 음식 트리와 분리한다. 연료가 없을 때 진행 보존 후 정지는 명세가 허용한 개발 정책이다. 장작을 음식 재료에 넣지 않으며 M-DLC-02 미측정 표기를 유지한다. 이번에 모닥불 씬·코스까지 만들지는 않는다. 후속 모닥불 구현이 사용할 API로 납품하고 연결 전임을 명시한다.
4. Gemini가 getAvailability 구현을 완료했다. 기존 보고 코드의 optional 연결을 실제 export 타입/API와 맞추는 최소 연결 변경은 허용한다. 로더 파일 자체는 수정하지 않는다.

수정 범위: 새 `src/visual/kitchen/KitchenHeatSource.ts`, 기존 `kitchen-simulation.ts`, `Kitchen34InteractiveScene.ts`, `Kitchen34PlayController.ts`, `KitchenVisualBridge.ts`, `FubukiVerificationPanel.ts`, `src/visual/story16/Story16PlayableApp.ts`, 결과서 `ops/dispatch/2026-11-17-stage5/claude-heat-result.md`. 필요한 타입은 이 범위 안에 둔다. 계약·GLB·fx 라이브러리·잠금 파일·공식 원장은 수정하지 않는다.

Gemini는 별도 컵/그릴 랙 GLB 및 로더를 만드는 중이다. 해당 파일을 기다리거나 임의 작성하지 말고 이번 풀무/열원 작업을 완료한다. 완성 GLB 연결은 다음 배정으로 분리한다.

완료 보고: 변경 파일, 상호작용 키·조건, 공개 API, 미실측 설정, 구현되지 않은 부분, 후부키 검수 항목. 구현 완료 / 검증 대기로 worker_done을 보낸다. commit/push는 Astra 담당이다.
