# 구현: 모드별 터치 투척 버튼 표시

기존 Hermes/OMH. 터치 대시/전환은 fffcb85 main 반영 완료. 다음은 TouchPadOverlay.ts 및 결과서 `ops/dispatch/2026-11-17-stage16/hermes-touch-availability-result.md`(4줄 이하)만 수정한다. 앱은 Copilot 소유.

공개 `setThrowAvailability(enabled:boolean, targetModeEnabled=false):void`를 추가한다. 기존 throw 버튼을 필드로 보관하고 enabled=false면 숨기고 비활성화, true면 기존 스타일로 보인다. 기존 targetBtn도 targetModeEnabled=true일 때만 보인다. 기존 구형 KitchenDemoApp 호환을 위해 **생성자 기본 표시 상태는 유지**하고 setter를 호출한 앱만 가용성에 맞춰 달라지게 한다. 이미 큐에 쌓인 throw/toggle_throw_target은 해당 액션이 비활성화되는 순간 제거하고 pickup/chop/dash/switch/cancel 등 다른 명령은 보존한다. 버튼에 연결한 pointerdown도 비활성 상태에서 해당 명령을 넣지 않아야 한다. setThrowTargetLabel API는 문구만 변경하며 숨긴 버튼을 자동으로 켜지 않는다.

현재 Story1-6에는 투척 엔진 미연결, 공통 kitchen은 Gemini 구현 중이므로 앱이 실제 API 가용성을 판단해 이 setter를 부른다. UI에 아무 효과 없는 액션을 표시하지 않기 위한 실제 기능 변경이다. 새 타이머/패키지/전역이벤트 없음. 코드 검증/테스트/타입체크/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 worker_done. commit/push Astra.
