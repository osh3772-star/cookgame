# 구현: Story 2-1 투척 안내와 시작 흐름

Stage21 bounds/1-4 진입 완료 보고를 받았다. 해당 완료 파일은 Astra가 1-4 동작과 함께 반영할 예정이다. 이어서 앱 소유권을 유지한다. 새 `src/visual/kitchen/KitchenThrowTutorialOverlay.ts`, `src/visual/story16/Story16PlayableApp.ts`, 결과서 `ops/dispatch/2026-11-18-stage22/copilot-throw-tutorial-result.md`(6줄 이하)만 수정한다. 다른 stage21 완료 파일은 더 수정하지 않는다. controller/scene/맵/라운드/HUD 수정 금지. commit/push Astra.

원본 https://www.youtube.com/watch?v=lGd6lL2VSXM 의 시작 부분에 투척 안내가 실제로 나온다. 강 위 두 뗏목 사이에서 재료를 던져 전달하는 레벨이다. Astra가 직접 UI로 확인했다. 아직 2-1 course는 구현 중이지 않으며 다음 맵 데이터 준비 단계다. 계약 ID `course_story_2_1_river_fry`로 앱을 연결하면 레벨 연결 후 동작하도록 작성한다. 원본 그림을 복사하지 않고 기존 캠페인/일시정지 패널 스타일과 자체 CSS/간단한 SVG를 사용한다. UI 관련 스킬(astryx 등)은 적용되는 부분만 따르고 새 라이브러리나 테마를 끼워 넣지 않는다.

- 2-1에서 플레이어가 시작을 선택하면 라운드를 바로 진행하지 않고 READY 상태로 투척 안내를 보여준다. `재료 던지기`, `건너편 도마나 빈손인 요리사에게 재료를 던져 보내세요.`, `접시와 냄비는 던질 수 없어요.`와 현재 실제 입력(Q 또는 T / 패드 Y / 화면 던지기 버튼)을 표시한다. 코드/DEV/모듈 이름을 플레이어 안내에 넣지 않는다.
- 중앙 모달, 배경 입력 차단, role=dialog/aria-modal, 제목 연결, 포커스 이동 및 복원, 키보드 Tab 제한. `요리 시작` 버튼과 `돌아가기`를 제공한다. Enter/Space/A는 시작, Esc/B는 READY로 복귀. cancel은 타이머를 시작하지 않는다.
- 같은 course 진입 세션에서 안내 확인 후 재시작은 반복 강제하지 않는다. 다른 코스 진입 후 2-1로 다시 오면 안내 상태를 새로 만든다. localStorage에 자동 영구 저장하지 않는다.
- 라운드는 안내의 시작 결정을 한 번 받은 뒤에만 공통 startKitchenCampaignRound 경로로 시작한다. 재귀 재호출이면 확인 flag를 먼저 설정해 이중 시작을 막는다. 안내가 보이는 동안 simulation dt=0이고 keyboard/gamepad/touch gameplay 명령은 소비·폐기한다. 시작/취소 프레임 입력도 게임에 넘기지 않는다. 다음 프레임 dt0/held-button 차단 패턴을 재사용한다.
- GamepadInput은 기존 drainCommands로 앱에서 A/B를 안내에 전달한다. 새 RAF/타이머/listener polling 없음. overlay 활성 중 기존 pause UI와 충돌하지 않게 분기하며 blur/visibility에서 자동 시작하지 않는다. dispose와 코스 변경 시 overlay/DOM/listeners를 정리한다.
- 기존 1-1/1-2/1-3/1-4/1-5/원래 1-6 및 다른 개발 코스 시작은 보존한다. 새 레벨이 아직 없어 이 연결이 숨겨져 있다는 점을 결과에 명시한다. 미완료 map을 플레이 가능으로 등록하지 않는다.

코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기와 수정 파일 및 후부키 확인 항목을 worker_done으로 보고한다.
