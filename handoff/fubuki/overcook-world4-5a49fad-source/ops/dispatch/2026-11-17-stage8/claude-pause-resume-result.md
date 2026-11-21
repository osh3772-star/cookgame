# Claude Opus — 일시정지·재개 (구현 완료 / 검증 대기)
- 변경: `KeyboardInput.ts`(P=`toggle_pause`; INPUT/SELECT/TEXTAREA 입력 중에는 기존대로 가로채지 않음), 신규 `Story16PauseOverlay.ts`(계속하기/다시 하기/캠페인 선택, Tab·Enter·P·Esc, 키/포인터 전파 차단, dispose), `Story16HudOverlay.ts`(일시정지 버튼·P 안내, 선택적 `onTogglePause`), `Story16PlayableApp.ts`(정지 상태·포커스 정지·재개·라우팅).
- 정지는 앱의 로컬 상태로, 엔진의 READY/PLAYING/ENDED와 별개다. 정지 중에는 clock·Story 엔진·kitchen34 컨트롤러 tick, 셰프 믹서, FX가 모두 멈추고 카메라 갱신·렌더만 한다(두 셰프와 물건은 그대로 보인다). 게임 명령은 버리고 P만 재개에 쓴다.
- 정지·재개 때 키보드/터치 입력을 비우고, 재개 후 첫 프레임은 dt 0으로 처리해 벽시계 공백이나 눌려 있던 키가 반영되지 않는다. 새 타이머·RAF는 없다.
- 창 blur, 탭 숨김이면 자동 정지하고 자동 재개는 하지 않는다. Story 결과 화면이 떠 있으면 정지 화면을 겹쳐 띄우지 않는다.
- 다시 하기: Story는 `retryStoryRound`, 주방은 현재 코스 `selectCoursePreset`과 두 셰프 시작 위치 복원. 캠페인 선택은 `/fixtures/web/campaign/`으로 이동한다.
- 한계: 오디오(KitchenAudioBus) 연결은 다음 묶음으로 미뤘다. 정지 화면 디자인은 기존 HUD 톤의 기본형이다. 테스트·타입 검사·빌드는 실행하지 않았다.
