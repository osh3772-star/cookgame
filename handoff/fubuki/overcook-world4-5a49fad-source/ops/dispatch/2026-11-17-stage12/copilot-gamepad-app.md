# 구현: 게임패드 조작을 현재 플레이 앱에 연결

기존 Copilot. 독점 수정 `src/visual/story16/Story16PlayableApp.ts`, `public/prototype.html`, 결과서 `ops/dispatch/2026-11-17-stage12/copilot-gamepad-app-result.md`(8줄 이하). input 모듈 파일은 수정하지 않는다. Gemini가 GamepadInput 경계 처리, OMH가 GamepadHelpOverlay를 병렬 작성한다. source 구현을 하며 테스트/타입체크/빌드/린트/브라우저 QA 금지.

- `GamepadInput`(src/visual/input) 공개 API는 stage11/hermes-gamepad-input.md에 명시되어 있다. 하나의 index0 표준 패드로 현재 활성 셰프를 조작하는 입력을 연결한다. 동시에 4명 플레이를 구현했다고 표시하지 않는다. 키보드·터치 입력 유지.
- 앱 생성/정리 경로에 GamepadInput과 GamepadHelpOverlay를 연결한다. 기존 tickFrame에서 **paused 분기 전** gamepad.poll()을 한 번 호출, update(isConnected(),getLabel())로 안내를 갱신한다. 새 RAF/timer/listener는 만들지 않는다.
- 한 번 drain한 패드 명령을 기존 명령 처리에 합친다. 이동축은 키보드+터치+패드 합산 후 길이1 이하 정규화. A집기/놓기, X작업, LB셰프 전환. READY에서 패드 Start는 startCountdown으로 시작하고 같은 입력으로 곧바로 pause하지 않도록 소비한다. PLAYING/Kitchen에서 Start는 일시정지, paused에서 Start는 재개. Story ENDED에서는 Start가 retryStoryRound 후 입력 flush만 하고 그 프레임 조작은 실행하지 않는다. 현재 앱에 없는 throw/target 기능을 던지기 가능하다고 안내하지 않는다.
- Astra의 새 `WorkHoldInputMux.ts`는 update(keyboardState,gamepadState) -> WorkHoldInputState, reset(), getState()를 제공한다. 한 프레임 한 번 update한 통합 홀드를 기존 setBellowsWorkInput에 전달한다. 키보드/패드의 숫자 sessionId를 직접 max/OR로 합치지 않는다. 신선한 누름이 작업 소유권을 얻고, 다른 오래된 홀드가 자동 재개되지 않는다.
- 기존 keyboard.clearAllInput이 호출되는 pause/resume/retry/round-end 등 경로에 gamepad.clearAllInput과 workHoldMux.reset을 함께 적용한다. cancel_action도 작업 입력만 해제한다(보유 물품을 버리지 않는다). 장치 연결 이탈 후 게임이 예외로 멈추지 않아야 하며 키보드가 계속 동작하게 한다. dispose 시 세 입력 관련 자원 정리.
- public/prototype.html 도움말에 연결된 표준 패드의 A/X/LB/Start 안내를 기존 형태로 추가한다. 기존 1-6·회전섬·Kevin·스모어 링크/quality 토글 유지. 새 오디오/진동 없음.

GamepadHelpOverlay API: constructor(container:HTMLElement), update(connected:boolean,label:string|null), dispose(). 소스가 아직 작성 중이면 고정 API로 이어가며 검사 명령으로 도착 여부를 추측하지 않는다. 구현 완료 / 검증 대기 및 worker_done. commit/push Astra.
