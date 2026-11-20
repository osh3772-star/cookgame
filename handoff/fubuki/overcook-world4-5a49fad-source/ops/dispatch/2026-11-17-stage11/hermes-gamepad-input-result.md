# 결과 요약

- `src/visual/input/GamepadInput.ts` 신규 구현. 생성자 검증(index 정수>=0, deadZone 0<=x<1). poll은 navigator.getGamepads 호출, 연결 이탈 시 interruptCount 1회 증가.
- 왼쪽 스틱 axes0/1 radial dead zone 후 0..1 재매핑, axes1 부호 반전(+Y up). Dpad 12/13/14/15 지원, 합산 길이 <=1.
- 버튼 신규 누름 전용 명령: 0(A) interact_pickup_putdown, 2(X) chop+work hold, 3(Y) throw, 1(B) cancel_action, 4(LB) switch_chef, 5(RB) toggle_throw_target, 9(Start) toggle_pause. held/analog>0.5 누름 판정. dispose 후 poll 무효.
- WorkHoldInputState: X(2) fresh press마다 sessionId 증가, clear/cancel/disconnect에서 interruptCount 증가. B취소는 X홀드 종료, X 해제 후 재누름 재개. clearAllInput은 명령/축/홀드 초기화, 현재 눌린 버튼은 1회 놓기 전까지 재입력 차단.
- 내부 배열/객체 노출 없음. gamepad id getLabel 텍스트만 반환. 새 패키지/권한/진동/오디오 없음. KeyboardInput.ts 변경 없음. 결과서 8줄 이내.
