# 구현: 기존 조작 명령과 호환되는 게임패드 입력

기존 Hermes/OMH. 실제 원작 전체 플레이 범위에 필요한 패드 입력 기반을 구현한다. 새 `src/visual/input/GamepadInput.ts`, 결과서 `ops/dispatch/2026-11-17-stage11/hermes-gamepad-input-result.md`(8줄 이하)만 수정. KeyboardInput.ts 및 앱은 수정 금지. 프레임 연결은 Astra가 후속 배정한다.

`KeyboardInput.ts`의 `DiscreteInputCommand`, `WorkHoldInputState`를 type import하여 같은 명령/홀드 형태를 반환한다. 다음 API:
```ts
export class GamepadInput {
 constructor(index?:number,deadZone?:number);
 poll():void;
 isConnected():boolean;
 getLabel():string|null;
 getMoveAxes():readonly [number,number];
 drainCommands():DiscreteInputCommand[];
 getWorkHoldInput():WorkHoldInputState;
 clearAllInput():void;
 dispose():void;
}
```

- 표준 매핑 gamepad만 지원. 기본 index0/deadZone0.18, 잘못된 생성값은 Error(index정수0이상, deadZone유한0이상1미만). poll은 navigator.getGamepads를 호출하고 navigator/메서드 부재·접근 오류·연결해제·비표준 매핑이면 중립 입력. 앱의 기존 프레임에서 호출하며 별도 RAF/timer/listener는 만들지 않는다.
- 왼쪽 stick axes0/1을 radial dead zone 후 크기0..1로 재매핑. 키보드와 동일하게 +X오른쪽,+Y위쪽이므로 axes1부호를 뒤집는다. Dpad12/13/14/15도 지원하며 두 입력을 합산한 결과 길이는1이하. 누락/NaN 값은0.
- 버튼 새 누름에서만 명령: 0(A)=interact_pickup_putdown, 2(X)=chop, 3(Y)=throw, 1(B)=cancel_action, 4(LB)=switch_chef, 5(RB)=toggle_throw_target, 9(Start)=toggle_pause. held/analog value>0.5를 누름으로 취급. 버튼을 계속 누르고 있다고 매 poll마다 명령을 쌓지 않는다. dispose 후 poll무효.
- X(2) 홀드에서 WorkHoldInputState. fresh press마다 sessionId 증가, clear/cancel/disconnect에서 interruptCount증가. B취소는 X홀드도 끝내고 X를 놓았다 다시 눌러야 재개. clearAllInput은 명령/축/홀드를 비우고, 지금 누른 버튼은 한 번 놓기 전까지 재입력을 막아 pause/resume 직후 자동 행동을 방지한다. 연결해제는 매프레임 반복 interrupt증가가 아닌 연결 전환 때 한 번 처리한다.
- 상태를 반환할 때 내부 배열/객체를 노출하지 않는다. gamepad id는 getLabel에서 텍스트만 반환하고 DOM생성/innerHTML 없음. 새 패키지·권한 요청·진동/오디오 없음. 기존키보드는 그대로 두고 여러index인스턴스를 나중에 각 셰프에 연결할 수 있게 한다.

테스트·타입체크·빌드·린트·브라우저/게임패드 QA 금지. 코드 구현만. worker_done으로 구현 완료 / 검증 대기. commit/push Astra.
