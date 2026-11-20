# 구현 보완: 게임패드 입력의 DOM 타입·연결 경계

기존 Gemini. 셔틀 GLB 작업이 끝났으니 `src/visual/input/GamepadInput.ts`를 이어받는다. OMH의 해당 작업은 완료 상태이고 이제 파일 소유권은 Gemini로 옮긴다. 소유 파일은 이 파일 및 `ops/dispatch/2026-11-17-stage12/gemini-gamepad-boundaries-result.md`(6줄 이하)뿐. 앱은 Copilot, 안내 UI는 OMH. 기존 GamepadInput 공개 API와 `KeyboardInput.ts` 타입을 유지한다.

앱 연결 중 확인한 구체적인 구현 문제를 수정한다. 이것은 검사/리뷰 요청이 아니며 테스트/타입체크/빌드/린트/브라우저/실기 QA는 실행하지 않는다.
- 현재 `NavigatorGamepad`를 사용하지만 브라우저 DOM 객체 타입은 `Gamepad`다. 표준 DOM 타입을 사용하며 불필요한 any와 읽지 않는 `lastTick` 기록을 제거한다.
- `blocked`는 boolean으로 선언됐는데 processButtons에서 Set처럼 순회/삭제/size 사용한다. 하나의 `Set<number>`(기존 blockedButtons)를 일관되게 사용해 held 버튼이 release되기 전 재발화하지 않게 완성한다. 남은 중복 상태는 제거한다.
- navigator 존재 여부를 `typeof navigator`로 확인하고 getGamepads 접근/호출을 try/catch로 처리한다. optional chaining은 선언되지 않은 navigator를 보호하지 않는다. `mapping === 'standard'`인 연결된 장치만 수락한다.
- slot null, connected false, 접근 오류, 비표준 장치로 전환될 때 이전 연결 상태가 true였다면 interruptCount를 한 번만 증가시키고 중립화한다. 매 poll 증가 금지. sessionId/interruptCount는 reset/disconnect에서 0으로 되돌리지 않고 단조 증가한다.
- 표준 Dpad는 12 위/13 아래/14 왼쪽/15 오른쪽이다. 실제 입력 처리와 주석을 이 정의로 맞춘다. A0/X2/Y3/B1/LB4/RB5/Start9 mapping과 X hold, 새 누름만 discrete command, 취소/flush 후 재누름 요구, radial dead zone 및 축 방향은 원 작업서 `stage11/hermes-gamepad-input.md`를 따른다.

타 소스/원장/잠금/기존 키보드 수정 금지. 구현 완료 / 검증 대기만 보고하고 worker_done. commit/push Astra.
