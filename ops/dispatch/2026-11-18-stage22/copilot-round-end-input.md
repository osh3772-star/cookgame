# 구현: 라운드 결과 화면 패드·방향키 조작

2-1 진입 완료 보고 수신. 새 소유: `src/visual/story16/Story16RoundEndOverlay.ts`, `Story16PlayableApp.ts`, 필요 시 `src/visual/input/GamepadHelpOverlay.ts`, 결과서 `ops/dispatch/2026-11-18-stage22/copilot-round-end-input-result.md`(6줄 이하). 이전 candidate catalog/round/prototype 변경은 완료 상태로 두고 이번에 더 수정하지 않는다. controller/scene/level/HUD 수정 금지, commit/push Astra.

현재 결과 모달은 Tab/마우스로 재시도·코스 선택을 누를 수 있고 앱의 ENDED 분기는 Start로만 재시도한다. 패드만으로 다음 행동을 선택할 수 있도록 실제 연결한다.
- overlay에 public moveSelection(delta), activateSelection(), activateMenu() 또는 같은 명확한 API 추가. 기존 invokeOnce와 focus 복원 보존. 좌/우 또는 위/아래 방향키로 두 버튼 이동, Enter/Space 단회 실행, Tab 제한 유지. 연타와 key repeat 이중 실행 방지.
- 앱에서 원래 Story16 및 kitchen campaign의 ENDED 동안 스틱/D-pad 방향은 중립 복귀 후 한 칸, A는 선택한 동작, B는 코스 선택으로 이동. 기존 Start 재시도 바로가기는 보존한다. 결과 진입 시 눌린 버튼/기울인 스틱이 즉시 동작하지 않도록 초기 latch. 패드 분리/재시도/모드 변경/clearAllInput에서 latch 정리.
- 결과 화면의 코스 선택 버튼과 B는 CAMPAIGN_SELECT_URL로 이동하도록 연결한다. 임의 URL/외부 링크 없음. 시작·취소 프레임의 명령을 요리/투척/대시에 넘기지 않고 다음 프레임 시간 게이트를 보존한다.
- 도움말은 결과 화면에서 `방향 선택 · A 결정 · B 코스 선택 · Start 재도전`으로 바꾸고 pause/일반 플레이/투척 안내로 돌아갈 때 기존 상태를 보존한다. 추가 RAF/타이머 없음, 기존 프레임에서 처리.
- 점수/성공 수/실패 수/별점 null 정책/저장 결과는 변경하지 않는다. 기존 투척 tutorial과 pause는 분리된 모드이므로 서로 버튼 이벤트를 재사용하지 않는다.

코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 worker_done.
