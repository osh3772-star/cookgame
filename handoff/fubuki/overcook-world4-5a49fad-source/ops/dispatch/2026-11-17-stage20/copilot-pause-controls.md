# 구현: 일시정지 메뉴의 키보드 선택과 전체 화면

1-3 진입점 완료 보고 수신. 해당 변경은 실제 맵 연결과 함께 Astra가 통합하므로 그 파일들은 더 수정하지 않는다. 이번 소유 파일은 `src/visual/story16/Story16PauseOverlay.ts`, 결과서 `ops/dispatch/2026-11-17-stage20/copilot-pause-controls-result.md`(5줄 이하)뿐이다. 앱/입력/controller/scene/캠페인 등은 수정 금지. commit/push는 Astra.

기존 일시정지 메뉴에 실제 조작 기능을 추가한다. 현재 키보드는 Tab/Enter와 P/Escape만 있으며, DOM 포커스가 메뉴 밖으로 나갈 수 있다.
- 메뉴 버튼 목록을 보관하고 ArrowUp/ArrowDown, Home/End로 선택을 이동한다. Tab/Shift+Tab은 보이는 활성 버튼 안에서 순환한다. Enter/Space는 선택 버튼의 기존 click 동작을 사용하고 게임 window 입력으로 전달하지 않는다. 반복 키로 메뉴 작업이 중복 실행되지 않게 한다. P/Escape 계속하기는 보존.
- 향후 패드 연결용 공개 `moveSelection(delta:number):void`, `activateSelection():void`를 같은 버튼 선택/실행 로직으로 제공한다. 숨김/disposed 상태에서는 아무 동작도 하지 않는다. 이번에는 앱을 수정하거나 패드 연결 완료를 주장하지 않는다.
- `전체 화면` / `창 모드` 버튼을 추가한다. 브라우저 Fullscreen API가 지원될 때만 표시한다. 버튼의 직접 사용자 입력에서 document.documentElement.requestFullscreen()/document.exitFullscreen()을 호출한다. 자동 진입하지 않고, 실패하면 메뉴 안에 짧은 한국어 상태를 보여주며 일시정지를 유지한다. fullscreenchange로 라벨/aria-pressed를 갱신하고 dispose 때 리스너를 제거한다. 렌더 크기 조절은 기존 resize 흐름에 맡긴다.
- show에서 기존 focus를 보관하고 기본 선택은 계속하기. hide/dispose 시 가능한 경우 기존 HTMLElement에 포커스를 복원하되 document에 남아 있을 때만 한다. 버튼의 focus 스타일을 명확하게 유지하고 기존 남색 카드 스타일을 재사용한다. callback API는 보존.

새 타이머/RAF/패키지/오디오 없음. 코드 검증/테스트/타입체크/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 이번 Task worker_done.
