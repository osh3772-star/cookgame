# 결과 요약

- `src/visual/input/TouchPadOverlay.ts` 수정: `대시`(dash)·`셰프 전환`(switch_chef) 버튼 추가, 단발 누름+자동반복 없음. 기존 2열 grid 유지, 버튼 높이 36px/간격 5px로 touch-safe 약185px에 맞춤. 새 공개 `clearAllInput()`은 commandQueue 비우고 resetStick() 호출(단, resetStick은 일반 pointerup에도 쓰이므로 큐를 비우지 않음). blur/visibilitychange(hidden)/dispose에서 clearAllInput 사용, visibilitychange는 생성자 한 번 등록·dispose에서 제거(숨김 복귀 시 이전 버튼 실행 방지). dispose는 중복 호출 무해, dispose 시 visibilitychange listeners도 정리(잔류 윈도우 이벤트 없음). 기존 stick pointer capture/release 흐름 보존. 결과서 5줄 이하.
