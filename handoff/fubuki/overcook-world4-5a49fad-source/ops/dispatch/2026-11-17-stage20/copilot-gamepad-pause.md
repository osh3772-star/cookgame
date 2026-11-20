# 구현: 패드로 일시정지 메뉴 선택·실행

일시정지 메뉴 구현 완료 보고 수신. 이어서 실제 앱 입력을 연결한다. 이번 소유 파일은 `src/visual/story16/Story16PlayableApp.ts`, `src/visual/input/GamepadHelpOverlay.ts`, 결과서 `ops/dispatch/2026-11-17-stage20/copilot-gamepad-pause-result.md`(5줄 이하)이다. Gemini의 새 1-3 작업은 앱을 수정하지 않으므로 이 파일은 이번에 Copilot 독점이다. controller/scene/맵/캠페인·라운드 파일 수정 금지. commit/push Astra.

- 현재 pauseOverlay.moveSelection(delta)/activateSelection() API와 GamepadInput의 기존 getMoveAxes()/drainCommands()를 이용한다. 새 GamepadInput 명령 종류나 타이머를 만들 필요 없다.
- 일시정지 중 왼쪽 스틱/D-pad 위아래로 메뉴 선택, A(interact_pickup_putdown)로 선택 실행, B(cancel_action)와 Start(toggle_pause)로 계속하기를 연결한다. 그 외 chop/throw/dash/switch 명령은 소비하고 게임에 넘기지 않는다. 선택 방향은 한 번 기울이거나 누를 때 한 칸, 중립 복귀 후 다음 이동으로 충분하다. 중립 임계값과 방향 임계값을 구분해 경계 떨림을 줄인다.
- pause 진입 때 스틱을 이미 기울인 경우 메뉴가 튀지 않게 최초 중립 복귀를 요구한다. show/hide/retry/course change/입력 clear/패드 분리 때 방향 latch를 리셋한다. 기존 gamepad.clearAllInput의 held-button 차단과 충돌하지 않게 앱의 상태만 추가한다.
- A로 재시작/캠페인 이동/계속하기를 선택한 프레임의 다른 입력을 게임 동작으로 재사용하지 않는다. 기존 paused 분기의 return과 다음 프레임 dt0 처리 유지. 실시간 wall-clock이나 별도 RAF 없음.
- GamepadHelpOverlay에 optional setter 또는 호환 가능한 옵션으로 pause 모드 안내 `위/아래 선택 · A 결정 · B/Start 계속`을 표시한다. 일반 플레이·미연결·투척 가용성 안내는 보존한다.
- 전체 화면 버튼을 패드로 실행했을 때 브라우저가 사용자 활성화 부족으로 거절하면 기존 메뉴의 실패 안내를 유지한다. 브라우저 보안을 우회하거나 전체 화면 성공으로 보고하지 않는다. 마우스/키보드 직접 입력 흐름은 그대로 둔다.

코드 검증/테스트/타입체크/린트/빌드/브라우저 QA 금지. 실제 패드 이동·A/B·리셋·입력 누출 여부는 후부키 검수. 구현 완료 / 검증 대기 및 이번 Task worker_done.
