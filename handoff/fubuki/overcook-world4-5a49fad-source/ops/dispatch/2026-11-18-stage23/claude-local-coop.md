# 고난도 구현: 두 셰프 동시 로컬 협동 입력과 작업 상태

사용자는 가장 복잡한 설계·구현을 Claude Opus에 맡기라고 했다. 00:41:55 KST 한도 리셋 예정 시각이 지났으므로 새 작업을 배정한다. 이전 회전섬/오디오 작업은 재개하지 않는다. 최신 main e5d8205(실제 2-1 구현 ac567b4), 공유 폴더에는 다른 워커의 2-2 진행 변경이 있다. 사용량 한도가 다시 나오면 실패와 부분 결과를 짧게 보고하고 반복 재시도하지 않는다.

목표: 현재 키보드·터치·게임패드 모두 활성 셰프 하나로 합쳐지는 동작에서, 선택 가능한 **2인 동시 로컬 협동**을 실제 게임 루프에 연결한다. 1인 셰프 전환은 유지한다. 3~4인/네트워크 협동은 이 작업의 완료 주장에 포함하지 않으며 이후 확장 가능한 슬롯 구조를 쓴다. 원래1-6과 공통 campaign kitchens 두 경로의 입력/라운드 상태를 함께 다룬다. UI 변경은 필요한 모드 진입/참가 안내 최소한만, 미구현 인원을 표시하지 않는다.

## 소유와 동시 작업

지금 수정 가능: Story16PlayableApp.ts, 새 src/visual/input/LocalCoopInputRouter.ts 및 필요한 새 모듈, 기존 GamepadInput.ts/KeyboardInput.ts/WorkHoldInputMux.ts/TouchPadOverlay.ts/GamepadHelpOverlay.ts, 새 작은 협동 안내 overlay. 필요시 기존 Story16 상태 엔진 파일은 실제 경로를 읽고 소유 선언 후 수정(잠금 파일 제외). MovementController.ts, ChefDashState 관련 실제 앱 계층은 필요 범위에서 수정 가능. 결과서 ops/dispatch/2026-11-18-stage23/claude-local-coop-result.md(10줄 이하).

**Kitchen34PlayController.ts와 Kitchen34InteractiveScene.ts는 현재 Gemini ctx_d5597e7bdbd5가 2-2를 구현 중이다. 읽기는 가능하나 Astra의 명시적 소유권 인계 메시지 전에는 수정하지 않는다.** 그동안 입력 라우터/슬롯 상태/앱 분기/로컬 engine 수정 등 독립 구현을 먼저 한다. 중앙 파일 수정이 필요한 단계가 오면 구체적 필요한 API를 Astra에게 보내고 겹치지 않는 일을 계속한다. Astra가 Gemini 완료 후 중앙 파일을 넘길 예정이다. Gemini 2-2 추가 내용을 덮어쓰지 않고 당시 실제 파일을 기준으로 이어서 편집한다. OMH는 Story22SkyVisual.ts/배경, Copilot은 CampaignSelectApp.ts만 소유. 이 파일들과 catalog/round/prototype/맵 데이터/Blender는 건드리지 않는다. git commit/push는 Astra.

## 구현 동작

- 시작 전 선택되는 explicit coop mode(예: query players=2)를 추가하고 기존 무지정은 solo 그대로. 키보드/터치는 P1, 두 번째 플레이어 게임패드를 P2로 할당하는 keyboard+pad 구성과 gamepad2개 구성 지원. 연결 인덱스를 임의 동일 장치에 두 번 배정하지 않는다. 첫 인식 슬롯/두 개 장치의 소유는 안정적이며 hotplug 때 갑자기 다른 chef로 바뀌지 않게 한다. 지원하지 않는 mapping/연결 끊김은 해당 플레이어만 중립 입력·작업 중단. 재접속 시 눌린 버튼 재실행 방지.
- 두 셰프가 같은 simulation tick에서 각각 이동·충돌·dash·집기/놓기·도마/씻기·조리/투척·소화기 등을 수행. 손/소켓/target/work hold session/dash cancel은 actor별 소유. 임시 activeActor 변경이 다른 셰프의 도마/벨로즈/소화기 작업을 자동 취소하지 않도록 구조를 분리한다. 한 프레임에 controller/engine/world time을 플레이어 수만큼 중복 tick하지 않는다.
- 로컬 actions의 실행 컨텍스트와 HUD의 관찰 activeChef를 분리. actor별 시각 action event가 원래 actor에 도착하고 다른 배우가 물건을 집지 않게 한다. 빈 슬롯의 행동은 발생하지 않는다. 순차 input command 처리라도 두 셰프 work hold가 동시에 유지돼야 한다.
- 두 몸체 이동은 같은 프레임/충돌과 moving platform rider pose를 보존. input mux가 두 플레이어 축/hold를 더하지 않게 한다. 조리 진행·주문·뗏목/벨트는 공통 simulationDt로 한 번만 진행. 1-6 phases, common courses bounds, READY/PAUSE/ENDED, retry/level switch도 기존 계약 유지.
- Start/P 전역 pause는 한 번만; 메뉴/튜토리얼/결과에서 gameplay input을 버림. 모드 join 직후, pause/resume, disconnect/reconnect에서 hold/press 중립화. 결과·저장·별점/null 정책은 유지. solo V/LB 전환 동작은 계속 가능하며 coop에서는 상대 셰프 입력권을 빼앗는 switch 동작 금지.
- 기존 게임 frame owner를 사용하고 새 RAF/타이머/오디오를 만들지 않는다. 강한 typing과 작은 필요한 상태 분리를 구현하되 QA 목적 자동 실행은 하지 않는다.

보호: AGENTS.md, 고정입력3파일, T04/T05·Stage2 잠금, index.html/src/main.ts/AssetStore.ts/contracts-bridge.ts/KitchenFxSystem.ts/SceneHost.ts, ops/domains/W/story-1-6-handoff-contracts.json, ops/domains/D/story-1-6-visual-spec.md, design/palette.json, ops/project-state.json, ops/runs/**. 부족하면 의존 API/필요 파일을 알리고 독립 구현을 계속한다.

**일반 코드 검증·타입 검사·테스트·린트·빌드·브라우저 QA 금지.** 구현용 소스 읽기/편집 허용. 실제 기능 구현 후 구현 완료 / 검증 대기와 후부키가 볼 핵심 조합(키보드+pad, pad2개, hotplug, 동시작업, 플랫폼, pause/retry)을 짧게 남기고 worker_done. 설계 문서만 만들고 끝내지 않는다.
