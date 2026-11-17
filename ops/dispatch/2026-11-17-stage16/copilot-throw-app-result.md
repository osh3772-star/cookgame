Kitchen34의 선택적 `throwHeldIngredientAt` API를 pose/socket 동기화 후 Q/T·패드 Y·터치 투척 입력에 연결했습니다.
성공 시 기존 필수 `throw` 셰프 클립만 재생하며, 실패 피드백은 컨트롤러의 actionMessage/HUD 동기화에 맡깁니다.
투척은 Kitchen34 API가 있을 때만 활성화되고 Story 1-6 및 toggle_throw_target에는 연결하지 않았습니다.
READY/ENDED/pause/결과 프레임은 기존 입력 게이트로 차단되며 입력 초기화가 터치 명령 큐도 비웁니다.
게임패드 Y 안내와 주방 공통 Q/T·Y 재료 투척 설명을 추가했습니다. 목표 전환 버튼은 비활성화 상태로 유지합니다.
후부키에 투척 실기 검수를 인계합니다.
구현 완료 / 검증 대기; 코드 검증·테스트·타입체크·빌드·린트·브라우저 QA 미실행. TouchPadOverlay.clearAllInput의 readonly commandQueue 재할당은 OMH 보완 필요.
