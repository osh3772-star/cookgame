# Story 1-6 온라인 2인 브라우저 표현·로비·입력 어댑터 구현 결과

- **상태**: `구현 완료 / 검증 대기` (`AGENTS.md` 및 지시에 따라 타입체크·테스트·린트·빌드·브라우저 실행 미수행)
- **작업 워크트리**: `C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo`
- **최신 완료 작업**: `task_194bdf1302ed` (이전 기반 작업: `task_c3e67af9d5e8`)

## 0. `task_194bdf1302ed` 최신 반영 내역 (초대 링크 · 2기기 입력/READY/시작 · `OnlineResultsView` 연동)

### 0-1. 초대 링크 생성 · 복사 · URL 파라미터 자동 입장 · LAN `?ws=`/`VITE_APP_WS_ENDPOINT` 보존
- [types.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/types.ts)
  - `Story16OnlineSessionState`에 `inviteUrl: string | null` 추가.
  - `parseStory16InviteRoomCodeFromUrl` 추가: URL `?room=` / `?invite=` / `?code=` 파라미터를 정규화·검증해 방 코드 추출.
  - `isLoopbackHostname` 및 `buildStory16InviteUrl` 추가:
    - 현재 origin이 루프백(`localhost` / `127.0.0.1` / `[::1]`)이고 유효한 비-루프백 `VITE_APP_ORIGIN`이 설정된 경우 초대 링크 origin을 `VITE_APP_ORIGIN`으로 변환.
    - 루프백 호스트가 가리키는 `?ws=` 파라미터는 초대 링크에 유출하지 않도록 제거.
    - 비-루프백 LAN `?ws=` 쿼리 또는 `VITE_APP_WS_ENDPOINT`는 초대 링크에 보존하되, HTTPS/WSS 동일 출처 프록시(`wss://<host>/ws` 등)와 일치할 때는 불필요한 `?ws=`를 덧붙이지 않고 clean HTTPS URL 유지.
  - `resolveDefaultStory16WsEndpoint` 공통 헬퍼 정리: `?ws=` -> `VITE_APP_WS_ENDPOINT` -> Vite 개발 포트(`5173`/`5174`/`4173`, `http:`)에서 `ws://${hostname}:20001/ws` -> 동일 출처 `${wsProtocol}//${host}/ws` 순서 해석.
- [Story16OnlineBrowserApp.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/Story16OnlineBrowserApp.ts)
  - `init()` 시 `options.initialRoomCode` 또는 `parseStory16InviteRoomCodeFromUrl()` 감지 시 즉시 연결 및 자동 입장/재접속 실행(저장된 좌석 재접속 토큰이 `seat_token_invalid` / `seat_not_reconnectable`로 거절되면 동일 초대 방 코드로 1회 신규 `join_room` 자동 폴백).
  - 동일 출처 `history.replaceState` (`syncBrowserUrlForRoom`)로 현재 URL의 `?room=` 동기화/제거.
- [Story16OnlineLobbyOverlay.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/Story16OnlineLobbyOverlay.ts)
  - 초대 링크 감지 배너(`#story16-online-invite-detected`), 공유용 초대 URL 입력칸(`#story16-online-invite-url`) 및 복사 버튼(`#btn-online-copy-invite`, 플레이 패널 `#btn-online-playing-copy-invite`, `navigator.clipboard` + textarea 폴백) 추가.
  - 루프백 주소에서 초대 링크를 열람할 때 LAN IP 또는 공개 HTTPS 주소 접속 안내(`#story16-online-invite-lan-hint`) 표시.

### 0-2. 2기기 방향·상호작용·썰기/작업 입력 및 READY · P1 시작 직결
- [OnlineInputAdapter.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/OnlineInputAdapter.ts)
  - `Story16OnlineAuthorityContext`에 `canMove?: boolean` 분리 추가(`READY` 대기 중에도 이동 가능, `PLAYING`에서 주방 작업 명령 허용).
  - 즉시 `keydown`/`keyup` 반응 디스패치 및 백그라운드/세컨드 창 RAF 스로틀에 대비한 `FALLBACK_POLL_INTERVAL_MS = 50` 보조 폴링 타이머 추가.
  - `MIN_NONZERO_MOVE_HOLD_MS = 65` 최소 유지 시간으로 20Hz 서버 틱보다 짧은 키 탭이 0벡터로 지워지지 않도록 보강.
  - `Enter`/`NumpadEnter`(상호작용) 및 `Period`/`Numpad0`(작업/썰기) 바인딩과 `triggerInteract()` / `triggerWork()` 메서드 추가.
- [Story16OnlineBrowserApp.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/Story16OnlineBrowserApp.ts) & [Story16OnlineLobbyOverlay.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/Story16OnlineLobbyOverlay.ts)
  - `READY` 버튼 및 입력 권한에서 `!assets.ready` 차단 제거(서버 스냅샷 기준 즉시 READY/시작/이동 가능).
  - 로비 `오염접시: ON/OFF` 토글(P1, `READY` 단계 전용 서버 규칙 일치) 및 플레이 패널 빠른 버튼(`#btn-online-interact`, `#btn-online-work`), 로컬 낙관적 `ready` UI 반영, `pendingHostControls` 추적(`start_round` -> `PLAYING` 전환 및 포커스 해제, `ENDED` 중 거절 시 결과 오버레이 피드백 전달) 연결.

### 0-3. Opus `OnlineResultsView` 결과 화면 계약 연동 및 스테이지/세션 복원
- [Story16OnlineStagePresenter.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/Story16OnlineStagePresenter.ts)
  - `ops/online/story16/claude-results-view-contract.md`에 따라 `OnlineResultsView(overlayContainer, { onRetryRequested, onLeaveRequested })` 생성 및 `syncFromServer({ roomPhase, matchEpoch, engine, seats }, localSeatId)`, `notifyActionDenied(...)`, `hide()`, `dispose()` 직결(재접속으로 `ENDED` 스냅샷 수신 시에도 결과 화면 자동 복원).
  - `this.host.start()`를 `loadStory16StagePack()` 대기 전에 실행하고, 3D 스테이지 팩 로드 실패 시에도 치명적 중단 없이 절차적 스테이지 폴백으로 진행하도록 보강.

## 1. 구현 산출물 (소유 경로 한정)

- [types.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/types.ts)
  - `src/online/story16/protocol.ts`의 canonical 메시지·DTO(`STORY16_ONLINE_PROTOCOL_VERSION`, `STORY16_ONLINE_LEVEL_ID`, `STORY16_ROOM_CODE_ALPHABET`, `STORY16_ROOM_CODE_PATTERN`, `Story16ClientMessage`, `Story16ServerMessage`, `Story16RoomSnapshotDto`, `Story16TickUpdateMsg`, `Story16PresentationEventDto`)를 직접 사용.
  - 플러그인형 `IStory16BrowserTransport` 계약 정의(`client-transport.ts`의 `Story16ClientTransport`가 동일 계약을 구현).
  - 방 코드 생성/정규화(`generateStory16RoomCode`, `normalizeStory16RoomCode`, `isValidStory16RoomCode`), 기본 WS 엔드포인트 해석(`?ws=`, `VITE_APP_WS_ENDPOINT`, Vite 개발 포트에서 `ws://127.0.0.1:20001/ws`), 거절/오류 코드 한국어 포맷터 제공.
- [WebSocketBrowserTransport.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/WebSocketBrowserTransport.ts)
  - `IStory16BrowserTransport`의 기본 WebSocket 폴백 구현체(세션 인증 없는 테스트/주입용).
- [OnlineInputAdapter.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/OnlineInputAdapter.ts)
  - 기존 `KeyboardInput('solo')`, `GamepadInput(0)`, `TouchPadOverlay`를 묶어 `move_frame`(카메라 Yaw 보정 월드 XZ, keepalive + stop 0 프레임 전송)과 이산 `kitchen_command`(`interact`, `work`)로 분리 송신.
  - 온라인 좌석 고정(`P1 -> chef_1`, `P2 -> chef_2`)을 깨뜨리는 솔로 `switch_chef` (`KeyV`/터치/패드) 및 미지원 로컬 명령(`throw`, `dash`, `toggle_pause`) 차단.
  - 모든 `kitchen_command` 전송 직전 변경/미전송 이동 벡터를 먼저 내보내는 이동 펜스(movement fence) 적용 및 `(matchEpoch, connectionEpoch, inputStreamEpoch, actorId, moveSeq/commandSeq)` 부착.
  - `window.blur`, `document.visibilitychange(hidden)`, `cancel_action`, 연결 끊김 시 즉시 장치 입력 초기화, 중립 `move_frame(0, 0)` 송신, `inputStreamEpoch` 회전.
  - 재접속 시 블라인드 재전송 대신 `query_command_results`에 사용할 미확정 `Story16CommandKey` 추적.
- [Story16OnlineLobbyOverlay.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/Story16OnlineLobbyOverlay.ts)
  - 6자리 방 코드 생성/복사, 코드 입력 참가, P1(`chef_1` 파랑·호스트)/P2(`chef_2` 빨강) 좌석 카드 및 `provisional` 재접속 유예 카운트다운 표시.
  - 프로토콜/레벨/규칙(`TEST · 산식 UNMEASURED`)/3D 에셋 로드 준비 상태 점검표.
  - `READY` 토글 및 양측 모두 `connected && ready`일 때만 활성화되는 호스트(`P1`) 전용 라운드 시작 버튼.
  - `room_full`(3번째 참가자 거절), 버전/레벨/규칙 불일치, 재접속 토큰 만료 등 거절 배너 및 저장된 좌석 토큰 기반 `이전 좌석 재접속` UI.
  - 플레이 중 우상단 컴팩트 제어 패널(`P1` 전용 4단계 스테이지 전환·오염접시 토글·재시작, 스냅샷 재요청, 터치패드/화질 토글, 방 나가기).
- [Story16OnlineStagePresenter.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/Story16OnlineStagePresenter.ts)
  - 로컬 `Story16StateEngine.tick()` 없이 서버 `Story16RoomSnapshotDto` 및 `Story16TickUpdateMsg`만으로 기존 Story 1-6 Three.js 표현을 구동.
  - `AssetStore('/assets/active-set.json')`, `loadStory16StagePack()`(`balloon.glb`, `restaurant.glb`, `props.glb`), `Story16StageSceneBuilder`, `KitchenLighting`, `KitchenCameraRig`, `SceneHost`, `KitchenFxSystem`, `KitchenPresentationFx` 재사용.
  - 두 셰프(`chef_1` 파랑 + `ChefPlayerBadge(1)`, `chef_2` 빨강 + `ChefPlayerBadge(2)`) 및 로컬 좌석 대상 `ChefSelectionMarker` 구동, `heldVisualRoot` + `syncOtherChefHeldVisuals` + 원격 셰프 `hand_r_socket` 칼 비주얼 분리 유지.
  - OpenCode의 `Story16PresentationEventBuffer`(`../presentation-events`)를 소비해 `serverTick >= confirmedAtTick` 조건이 만족된 확정 연출 이벤트만 중복 없이 재생.
  - `Story16HudOverlay`(주문 카드·`[TEST 점수(산식 UNMEASURED)]`·`formattedTime`·`READY` 표시, 로컬 솔로 제어 패널은 숨김)를 서버 상태로만 구동하고, 라운드 종료 결과(`ENDED`)는 Opus 소유의 `OnlineResultsView`(`../results`, `ops/online/story16/claude-results-view-contract.md` 기준) `syncFromServer` / `onRetryRequested` / `onLeaveRequested` / `notifyActionDenied` / `hide` / `dispose` 계약에 직결함.
- [Story16OnlineBrowserApp.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/Story16OnlineBrowserApp.ts) & [index.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/index.ts)
  - 기본 트랜스포트로 DeepSeek의 `createStory16ClientTransport`(`../client-transport`)를 연결(`options.transport`로 교체 가능), `sessionStorage` 좌석 토큰 보관, `connectGeneration` 가드(이전 소켓 콜백의 신규 세션 오염 방지), 단선 시 백오프 자동 재접속 + `query_command_results` 확인.
- [fixtures/web/story-1-6-online/index.html](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/fixtures/web/story16-online/index.html) & [fixtures/web/story-1-6-online/main.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/fixtures/web/story-1-6-online/main.ts)
  - 로컬 `coop=keys` (`fixtures/web/story-1-6/`)를 전혀 건드리지 않는 별도 온라인 2인 진입점 (`?ws=`, `?room=`, `?activeSet=`, `?pack=0`, `?quality=`, `?touch=`, `window.__STORY_1_6_ONLINE__`).

## 2. 보존 및 연계 확인 (타 워커 모듈 점검 포함)
- 로컬 `Story16PlayableApp.ts`, `LocalCoopInputRouter.ts`, `fixtures/web/story-1-6/**`, `Story16StateEngine.ts`, `story-1-6-config.ts`, `story-1-6-types.ts`, 기존 3D 에셋 파일 미수정.
- `src/online/story16/protocol.ts`, `presentation-events.ts`, `client-transport.ts`, `results/**`, `server/**` 미수정.
- **참고(`src/online/story16/results/OnlineResultsView.ts`)**: `task_194bdf1302ed` 시점 기준으로 Opus 최신 계약(`ops/online/story16/claude-results-view-contract.md`: `new OnlineResultsView(root, { onRetryRequested, onLeaveRequested })`, `syncFromServer`, `notifyActionDenied`, `hide`, `dispose`)과 100% 정합하게 재연결 완료함.

## 3. 검증 대기자(후부키 QA) 안내 항목 (`구현 완료 / 검증 대기`)
1. `npm run typecheck` 및 `npm run build` 통과 여부 확인 (`fixtures/web/story-1-6-online` 포함).
2. 서버(`npm run start:story16-online`) + Vite(`npm run dev`) 2기기/2탭 동시 접속 E2E 확인:
   - 방 생성 -> 초대 링크 복사 -> `?room=` URL 열기 자동 입장(또는 저장 세션 만료 시 `join_room` 자동 폴백), 3번째 참가자 `room_full` 거절 확인.
   - LAN `?ws=` / `VITE_APP_WS_ENDPOINT` 접속 시 초대 링크에 비-루프백 WS 유지, HTTPS/WSS 프록시 시 불필요한 `?ws=` 생략, 루프백 호스트 `?ws=` 미유출 및 루프백 경고 배너 표시 확인.
   - 에셋 로딩 완료 전후 관계없이 `READY` 토글·대기 중 이동(`canMove`), 양측 `connected && ready` 후 P1 라운드 시작 확인.
   - 양 셰프 동시 방향 입력(짧은 탭 포함)·상호작용(`Space`/`E`/`Enter`)·작업(`C`/`F`/`.`/`Numpad0`)·설거지·배식·로비 `오염접시` 토글, 창 전환(`blur`) 입력 중립화, 재접속 복구(중도·`ENDED` 결과 화면 복원), `ENDED` 결과 재시작/나가기 및 거절 피드백 확인.
3. 기존 로컬 `?players=2&coop=keys` 및 솔로 Story 1-6 무결성 비회귀 확인.
