`Story16PlayableApp.ts`에 표준 index 0 패드와 지정 `GamepadHelpOverlay` API를 연결했습니다.
기존 키보드·터치 이동과 패드 축을 합산·정규화하고 A/X/LB/Start 및 READY/ENDED 처리를 추가했습니다.
통합 WorkHoldInputMux 상태를 주방 controller에 전달하고 pause/retry/round-end/mode 전환 및 취소 시 작업 입력을 초기화합니다.
`public/prototype.html`에 단일 활성 셰프용 A/X/LB/Start 도움말을 추가했습니다.
throw/target 동작은 연결하거나 안내하지 않았습니다.
구현 완료 / 검증 대기; 요청에 따라 테스트·타입체크·빌드·린트·QA 미실행.
