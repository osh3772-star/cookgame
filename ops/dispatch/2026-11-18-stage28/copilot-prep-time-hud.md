# Copilot: 준비 시간 안내와 Story 3-1 시작 조건 연결

3-1 진입 완료 보고 수신. 새 소유 KitchenCampaignRound.ts와 KitchenCampaignHud.ts, 결과 stage28/copilot-prep-time-hud-result.md. 다른 파일 수정 금지. Astra index에는 완료된 2-6 부분이 별도로 고정돼 있으므로 git/index/커밋/푸시는 건드리지 말 것. 기존 3-1 진입과 2-6 변경 보존. 테스트·타입 검사·린트·빌드·브라우저 QA 금지.

Story 3-1 원본 README의 관찰: 40.488/49.589초까지03:30, 최초 배식51.704초03:30,53.900초03:28. 2-6과 같은 첫 배식 후 카운트다운 동작으로 3-1에도 startTimerOnFirstServe:true 연결한다. 정확 원작 프레임 트리거는 미측정이며 이 연결은 관찰에 맞춘 구현임을 코드 주석/짧은 보고에 남긴다. 다른 맵에는 확대하지 않는다.

KitchenCampaignRoundSnapshot에 backward-compatible readonly isPreparing?:boolean을 추가하고 PLAYING && startTimerOnFirstServe && !timerStarted 때 true로 반환. KitchenCampaignHud에서 해당 상태일 때 현재 시간 표시 근처에 '첫 배식까지 준비 시간' 안내를 보여주고, 첫 성공 배식 뒤/종료/재시도/다른 코스 전환 때 숨긴다. 기존 HUD 분위기·레이아웃을 보존하며 작은 텍스트만 추가. 설계 도구/새 UI 라이브러리 도입 금지. 적용 가능한 로컬 UI skill은 읽되 이 한 줄 상태 표시에 맞게 최소 범위로 사용. 키보드/패드/포커스/입력 이벤트 변경 금지.

생성한 텍스트 DOM은 HUD 소유로 dispose 및 기존 reset 흐름에 따라 정리. 플레이어가 타이머 정지를 오류로 혼동하지 않도록 하는 실제 사용자 기능이다. 구현 완료 / 검증 대기, 변경파일만 짧게 보고.
