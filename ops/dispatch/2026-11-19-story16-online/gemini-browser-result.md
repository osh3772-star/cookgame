# Story 1-6 온라인 2인 브라우저 표현·로비·입력 어댑터 구현 결과

- **상태**: `구현 완료 / 검증 대기` (`AGENTS.md` 및 지시에 따라 타입체크·테스트·린트·빌드·브라우저 실행 미수행)
- **작업 워크트리**: `C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo`
- **담당 작업**: `task_c3e67af9d5e8`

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
  - `Story16HudOverlay`(주문 카드·`[TEST 점수(산식 UNMEASURED)]`·`formattedTime`·`READY` 표시, 로컬 솔로 제어 패널은 숨김)를 서버 상태로만 구동하고, 라운드 종료 결과(`ENDED`)는 OMH 소유의 `OnlineResultsView`(`../results`) `mount/update/dispose` 계약을 직접 호출하도록 연결함.
- [Story16OnlineBrowserApp.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/Story16OnlineBrowserApp.ts) & [index.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/browser/index.ts)
  - 기본 트랜스포트로 DeepSeek의 `createStory16ClientTransport`(`../client-transport`)를 연결(`options.transport`로 교체 가능), `sessionStorage` 좌석 토큰 보관, `connectGeneration` 가드(이전 소켓 콜백의 신규 세션 오염 방지), 단선 시 백오프 자동 재접속 + `query_command_results` 확인.
- [fixtures/web/story-1-6-online/index.html](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/fixtures/web/story-1-6-online/index.html) & [fixtures/web/story-1-6-online/main.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/fixtures/web/story-1-6-online/main.ts)
  - 로컬 `coop=keys` (`fixtures/web/story-1-6/`)를 전혀 건드리지 않는 별도 온라인 2인 진입점 (`?ws=`, `?room=`, `?activeSet=`, `?pack=0`, `?quality=`, `?touch=`, `window.__STORY_1_6_ONLINE__`).

## 2. 보존 및 연계 확인 (타 워커 모듈 점검 포함)
- 로컬 `Story16PlayableApp.ts`, `LocalCoopInputRouter.ts`, `fixtures/web/story-1-6/**`, `Story16StateEngine.ts`, `story-1-6-config.ts`, `story-1-6-types.ts`, 기존 3D 에셋 파일 미수정.
- `src/online/story16/protocol.ts`, `presentation-events.ts`, `client-transport.ts`, `results/**`, `server/**` 미수정.
- **참고(OMH 소유 `src/online/story16/results/OnlineResultsView.ts` 코드 점검 소견 — 미수정·조율 보고 완료)**:
  - line 31-32: `../../visual/story16/...` 상대 경로 오류(`../../../visual/story16/...` 필요), `Story16RoundSummary` 미사용 import, 인터페이스 `Story16RoundEndView`를 값/클래스로 잘못 import(`Story16RoundEndOverlay` 클래스와 혼동).
  - line 151-163, 197-211: `new Story16RoundEndView(...)` 호출, DOM 미부착 임시 `div` 생성, `lastShownScore` 등 `-1` 초기값 상태로 렌더되는 분기 존재, `onRetry`/`onMenu` 콜백 미연결.
  - 브라우저 어댑터(`Story16OnlineStagePresenter.ts`) 측은 OMH 공개 계약(`new OnlineResultsView(root)` -> `mount()` -> `update(...)` -> `dispose()`)에 정확히 맞춰 연결 완료함.

## 3. 검증 대기자(후부키 QA) 안내 항목 (`구현 완료 / 검증 대기`)
1. `npm run typecheck` 및 `npm run build` 통과 여부 확인 (`fixtures/web/story-1-6-online` 포함).
2. 서버(`npm run start:story16-online`) + Vite(`npm run dev`) 2탭 동시 접속 E2E 확인:
   - 방 코드 생성 -> 타 탭 코드 참가 -> `P1(chef_1 파랑)` / `P2(chef_2 빨강)` 배정 -> 3번째 탭 참가 시 `room_full` 거절 확인.
   - 양쪽 에셋 로드 완료 + `READY` 토글 후 `P1` 시작 버튼으로만 라운드·타이머 시작 확인.
   - 양 셰프 동시 이동·잡기·썰기·설거지·배식, `carry_socket` / `hand_r_socket` 시각 독립 유지, `V` 교대 차단, 창 전환(`blur`) 시 입력 중립화, 재접속 복구, 4단계 전환, `ENDED` 결과 표시 확인.
3. 기존 로컬 `?players=2&coop=keys` 및 솔로 Story 1-6 무결성 비회귀 확인.
