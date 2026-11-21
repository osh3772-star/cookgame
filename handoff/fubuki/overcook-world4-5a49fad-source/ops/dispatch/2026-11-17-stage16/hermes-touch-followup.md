# 구현 후속: 터치 명령 큐와 버튼 참조 보완

이전 모드별 버튼 표시 작업은 완료 보고 수신. 기존 작업의 완료 메시지를 반복하지 않는다. 이번 새 Task/Dispatch로 결과를 보고한다.

소유: `src/visual/input/TouchPadOverlay.ts`, 결과서 `ops/dispatch/2026-11-17-stage16/hermes-touch-followup-result.md`만. Copilot은 앱, Gemini는 주방 엔진 담당. commit/push Astra.

Copilot의 통합 중 전달 사항과 현재 소스에 따른 구체적 편집:
- `DiscreteInputCommand`를 `./KeyboardInput`에서 type import한다.
- 생성자에서 필드로 변경한 throw 버튼은 append에도 `this.btnThrow`로 연결한다. 현재 지역 `btnThrow`는 없다.
- readonly commandQueue는 재할당하지 않는다. clearAllInput은 length=0 또는 splice로 비우고, 가용성 변경은 역방향 splice 등으로 비활성 명령만 제거한다.
- setThrowAvailability의 target 버튼은 `enabled && targetModeEnabled` 때만 보이고 활성화한다. throw가 켜져 있어도 targetModeEnabled=false로 변경되면 기존 toggle_throw_target 큐를 제거한다. 나머지 pickup/chop/dash/switch/cancel 큐는 보존한다.
- disposed 상태에서 pointerdown이 큐에 명령을 추가하지 않도록 기존 버튼 handler에 guard를 둔다.

추가 조사나 검증 루프로 가지 말고 명시된 소스 편집만 한다. 테스트/타입체크/린트/빌드/브라우저 QA 금지. 4줄 이하 결과서, 구현 완료 / 검증 대기 및 이번 작업 worker_done.
