# 구현: 터치 대시·셰프 전환과 입력 해제

기존 Hermes/OMH. HUD 완료 확인. 다음은 `src/visual/input/TouchPadOverlay.ts`와 결과서 `ops/dispatch/2026-11-17-stage16/hermes-touch-controls-result.md`(5줄 이하)만 수정한다. 앱/Keyboard/Gamepad/다른 HUD는 다른 담당 소유. 기존 스타일/버튼 생성 함수를 재사용하고 새 패키지는 없다.

- 버튼 `대시` → 단발 command 'dash', `셰프 전환` → 'switch_chef' 추가. 길게 눌러 자동 반복 금지. 기존 버튼/스틱/목표 표시 API는 보존한다. 기존 2열 grid에서 작은 화면 폭을 넘지 않게 하고 버튼 높이/간격을 조정해 기존 touch-safe 약185px 안에 맞춘다. 실제 앱은 현재 이 두 command를 처리한다(대시 연결 Copilot 병렬 진행).
- 새 공개 `clearAllInput():void`는 commandQueue를 비우고 resetStick()을 호출한다. **resetStick 자체는 일반 pointerup에도 쓰이므로 큐를 비우게 바꾸지 않는다.** blur와 document visibilitychange(hidden) 및 dispose는 clearAllInput을 사용한다. visibilitychange 등록은 생성자 한 번, dispose에서 제거. 사용자가 숨겼다 돌아올 때 이전 버튼이 실행되지 않게 한다. 별도 RAF/timer 없음.
- 기존 비공개 stick pointer 처리에서 유효 pointer capture 해제/취소 흐름을 깨지 않게 한다. dispose는 중복 호출 무해. 새 버튼도 노드 제거 후 잔류 window 이벤트가 없어야 한다. API를 결과에 명시해 Astra/Copilot이 앱 clearAllInput에 연결하게 한다.
- 구현만 수행하고 타입체크/빌드/테스트/브라우저 QA/검증 루프 금지. 구현 완료 / 검증 대기 및 worker_done. commit/push Astra.
