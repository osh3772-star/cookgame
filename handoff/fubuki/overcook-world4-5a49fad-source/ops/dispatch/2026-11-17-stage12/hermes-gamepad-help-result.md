# 결과 요약

- `src/visual/input/GamepadHelpOverlay.ts` 신규 구현. 생성자에서 container에 고정 요소 생성, 기본 숨김(display:none). update(connected,label)로 연결 시 block 표시, 미연결 시 숨김. 장치 이름은 textContent/title 속성으로만 반영(innerHTML 없음). Story16HudOverlay 스타일 재사용: Segoe UI 폰트, 반투명 짙은 배경 rgba(30,58,95,0.92), 밝은 글자 #ffffff. bottom:76px, max-width:calc(100vw-24px), pointer-events:none, z-index:40, 줄바꿈 허용. 기본 문구는 `게임패드 · A 집기/놓기 · X 작업 · LB 셰프 전환 · Start 시작/일시정지`, Y 던지기 미안내. DOM 매프레임 재생성 없음(기존 요소 텍스트/표시만 갱신). dispose는 생성한 요소만 제거, 중복 호출 무해. 새 타이머/RAF/이벤트/패키지/프레임워크 없음. 결과서 4줄 이내.
