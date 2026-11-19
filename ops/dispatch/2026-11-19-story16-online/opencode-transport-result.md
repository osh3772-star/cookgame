# Story 1-6 온라인 2인 트랜스포트 바인딩 구현 결과

- **상태**: `구현 완료 / 검증 대기` (`AGENTS.md`에 따라 타입체크·테스트·린트·빌드·브라우저 실행 미수행)
- **작업 워크트리**: `C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo` (기준 `d77b058`, HEAD `04ea987`)
- **담당 작업**: `task_a5be23de0d53`
- **소유 범위**: `server/story16/transport/`, `src/online/story16/client-transport.ts`, `package.json`/`package-lock.json`

## 1. 구현 산출물

- [config.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/server/story16/transport/config.ts)
  - 안전한 로컬 기본값: `127.0.0.1:20001`, WS `/ws`, health `/health`, session `/session`.
  - `STORY16_HOST`(폴백 `GAME_SERVER_HOST`), `STORY16_PORT`(폴백 `GAME_SERVER_PORT`), `STORY16_PRINCIPAL_SECRET`(16자 이상), `STORY16_ALLOWED_ORIGINS`(쉼표 구분), `STORY16_MAX_ROOMS=64`, `STORY16_MAX_CONNECTIONS_PER_ROOM=6`, `STORY16_HANDSHAKE_TIMEOUT_MS=15000`, `STORY16_IDLE_ROOM_TTL_MS=60000`, `STORY16_PING_INTERVAL_MS=30000`, `STORY16_MAX_MESSAGE_BYTES=16384`, `STORY16_TICK_INTERVAL_MS=50`.
  - 루프백이 아닌 호스트 바인딩에 시크릿이 없으면 기동을 거부한다(익명 좌석 탈취 방지).
- [principal.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/server/story16/transport/principal.ts)
  - `POST /session`이 발급한 `principalId`를 HMAC-SHA256(base64url) 서명 토큰으로 묶고, WebSocket 업그레이드 시 서브프로토콜 `story16.v1`, `story16.principal.<token>`로 제시받아 `timingSafeEqual`로 검증.
  - 루프백 + 시크릿 미설정 시 토큰은 `principalId` 그대로(로컬 전용 편의 경로).
  - Origin 허용 판정: 루프백 origin은 항상 허용, 그 외는 `STORY16_ALLOWED_ORIGINS` 목록만 허용.
- [room-registry.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/server/story16/transport/room-registry.ts)
  - `connectionId -> {roomCode, principalId, accepted}` 매핑만 소유. 좌석·epoch·유예·호스트 제어·게임플레이는 전부 `authoritative-room.ts`가 소유(중복 권위 없음).
  - 클라이언트가 생성한 방 코드로 방 생성/참가를 라우팅하고, 첫 `join_rejected`면 연결을 방에서 분리해 다른 코드로 재시도 가능.
  - 핸드셰이크 타임아웃, 유휴 방 TTL, 빈 방 dispose, 50ms 고정 틱으로 `room.authority.advance(nowMs)` 호출(방별 try/catch로 틱 루프 보호).
- [ws-server.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/server/story16/transport/ws-server.ts)
  - HTTP: `GET /health` → `{ok, service, protocolVersion, transport:'websocket-json', uptimeSec, rooms, connections}`, `POST /session` → `{ok, principalId, principalToken, protocolVersion}`, OPTIONS 프리플라이트/루프백·허용 origin CORS.
  - `WebSocketServer({noServer:true, maxPayload, handleProtocols})`, `/ws` 업그레이드에서 Origin + 주체 토큰 검증, ping/pong keepalive, 50ms 틱.
  - `startStory16TransportServer(config)` → `{url, healthUrl, close()}`.
- [main.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/server/story16/transport/main.ts) / [index.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/server/story16/transport/index.ts)
  - `npm run start:story16-online` 진입점, SIGINT/SIGTERM 그레이스풀 종료.
- [client-transport.ts](file:///C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/client-transport.ts)
  - `IStory16BrowserTransport` 구현체. `POST /session`으로 주체 토큰 발급(탭 단위 `sessionStorage` 보존 → 새로고침 후에도 동일 주체로 좌석 재접속), 서브프로토콜 2종 제시, `send(Story16ClientMessage)`는 소켓 OPEN일 때만, 수신은 `parseStory16ServerMessage`로 검증된 canonical 봉투만 전달. 예측/게임 상태 없음.
  - `Story16OnlineBrowserApp.ts`의 `resolveTransport`가 이미 이 팩토리(`createStory16ClientTransport`)를 기본 트랜스포트로 사용 중임을 확인.
- `package.json` / `package-lock.json`
  - `"start:story16-online": "tsx server/story16/transport/main.ts"`, 의존성 `ws@8.23.0`, `tsx@4.23.15`, devDep `@types/ws@8.18.2`. Colyseus 패키지는 잔존 0건.

## 2. 어댑터 계약 (Opus `authoritative-room.ts`와 합의된 경계)

`Story16RoomOutputPort`(`send(connectionId, message)`, `close?`)만 구현하고, 방 코드/좌석/epoch/유예/호스트 시작/스냅샷은 전부 `createStory16AuthoritativeRoom`이 소유한다. 와이어 스키마는 `src/online/story16/protocol.ts` 하나만 사용하며 두 번째 스키마를 만들지 않았다.

**Colyseus 판단**: 디자인 후보였으나 0.17/0.18 모두 matchmaking 핸드셰이크가 브라우저 워커의 `connect()` → `send(join_room)` 계약과 맞지 않고 두 번째 와이어 스키마를 강제한다. 1차 문서와 npm 메타데이터(Node ≥22, sdk peer `@colyseus/core 0.17.x`) 확인 후 미채택, 설치분 전량 제거.

## 3. 로컬 실행

```bash
npm install
npm run start:story16-online
# [story16-transport] listening ws://127.0.0.1:20001/ws (health /health, session /session)
```

- 헬스 확인: `curl http://127.0.0.1:20001/health`
- 세션 발급: `curl -X POST http://127.0.0.1:20001/session -H 'Content-Type: application/json' -d '{}'`
- 브라우저: `npm run dev` 후 `http://127.0.0.1:5173/fixtures/web/story-1-6-online/?ws=ws://127.0.0.1:20001/ws`
- 로컬 기본값은 루프백 바인딩이라 시크릿 없이 기동된다. `coop=keys` 로컬 협력 진입점과 기존 3D 에셋은 미수정.

## 4. 외부 WSS 배포 요구사항 (애플리케이션 레벨만)

VM 프로비저닝·systemd·프록시·인증서는 후부키 소유이며 본 작업에서 변경하지 않았다. Node 프로세스가 요구하는 것은 다음과 같다.

1. `STORY16_PRINCIPAL_SECRET` 필수(16자 이상, 비밀 관리자 주입). 없으면 비루프백 바인딩 기동 거부.
2. `STORY16_HOST=127.0.0.1` 유지 + 리버스 프록시가 외부 `443`에서 HTTPS/WSS 종료. WS 업그레이드 헤더 전달(`/ws`), `/health`·`/session` 동일 호스트 노출.
3. `STORY16_ALLOWED_ORIGINS=https://<배포 도메인>` 설정. 비어 있으면 루프백 외 브라우저 origin은 전부 거절된다.
4. 클라이언트는 `VITE_APP_WS_ENDPOINT=wss://<도메인>/ws` 또는 `?ws=wss://<도메인>/ws`.
5. `POST /session`은 인증 없는 공개 발급이므로 프록시 레벨 레이트리밋(및 필요 시 WAF)을 권장. 토큰은 좌석 재접속용이며 계정 인증이 아니다.
6. 프록시 idle timeout은 앱 ping 30s보다 길게, `maxPayload` 16KB·방당 연결 6개 기본값은 프록시 바디/연결 제한과 충돌하지 않게 확인.
7. 기존 템플릿(`ops/online/story16/`)은 Colyseus/`node src/main.ts` 기준이라 현 실행 명령과 불일치. 후부키가 `npm run start:story16-online` 기준으로 갱신 필요.

## 5. 미수행 / 남은 검증

- 타입체크·테스트·린트·빌드·브라우저 실행·실제 2클라이언트 접속·VM 배포·외부 WSS 접속은 **미수행**. 후부키/Muse 검증 대상.
- 검증 시 확인할 것: `/health` 200, `/session` 발급, 2클라이언트 방 생성/코드 참가, P1 시작, 새로고침 후 좌석 재접속(15초 유예 내), 3번째 참가 `room_full` 거절, 비루프백+시크릿 미설정 기동 거부.
- 커밋/푸시/배포 없음. `package.json`, `package-lock.json`만 수정했고 나머지는 신규 파일이다.

## 6. 2026-11-19 — 방 수명 관리 보강 (구현 완료 / 검증 대기)

두 기기가 동시에 끊겨도 authority의 기존 재접속 유예(15초) 동안 좌석과 상태를 유지하고, 유예 종료 후 빈 방과 틱 참여를 정리하도록 `room-registry.ts`를 보강했다. authority의 좌석·유예·상태 소유는 그대로 두고 레지스트리 수명 판정만 명시했다.

- `server/story16/transport/room-registry.ts`
  - 끊김은 소켓 분리 + `authority.disconnect`(좌석 `provisional`)만 수행. 방은 `authority.isDisposable()`(모든 좌석 `empty`)일 때만 폐기하므로 두 기기 동시 끊김 중에는 좌석·상태가 유지된다.
  - `RoomEntry.emptySinceMs`로 마지막 연결이 떨어진 시각을 추적하고, 재접속 `bind`·거절 해제·핸드셰이크 타임아웃·`left`/`replaced` 종료에서 일관되게 갱신한다.
  - 수명 판정을 `advance()` try/catch 밖으로 분리: authority 틱이 예외를 던져도 유예 만료·빈 방 정리가 같은 틱에 계속된다.
  - 안전망: 연결 0이고 `max(idleRoomTtlMs, STORY16_ONLINE_RECONNECT_GRACE_MS_DEV)`가 지나도 disposable이 아니면 경고 후 강제 정리. 유예(15초) 중에는 절대 발동하지 않는다.
  - `disposeRoom`은 `rooms`에서 항목을 제거해 공유 틱 루프 참여를 끝낸다. 방별 타이머는 없으므로 방 폐기 후 남는 타이머도 없다.
- `server/story16/transport/config.ts`: `idleRoomTtlMs` 주석에 폴백 의미만 추가(값·기본값 변경 없음).
- 미수행: 타입체크·테스트·빌드·브라우저·QA·VM·commit/push.

## 7. 2026-11-19 — 최대 활성 방 수 확인 (이미 지원, 코드 변경 없음)

최대 활성 방 수 제한은 이미 구현되어 있어 중복 구현하지 않았다. 확인 위치:

- `server/story16/transport/config.ts:23` — `Story16TransportConfig.maxRooms` 필드.
- `server/story16/transport/config.ts:102` — `STORY16_MAX_ROOMS` 환경변수, 기본값 64, `positiveInt` 검증.
- `server/story16/transport/ws-server.ts:192` — `maxRooms: config.maxRooms`를 레지스트리에 전달(타 소유 파일, 변경 없음).
- `server/story16/transport/room-registry.ts:41` — `Story16RoomRegistryOptions.maxRooms`.
- `server/story16/transport/room-registry.ts:217-223` — `this.rooms.get(code) === undefined`인 새 방 생성 경로에서만 `this.rooms.size >= maxRooms` 검사 후 기존 `{ type: 'join_rejected', reason: 'room_full' }` 응답으로 거절.
- 기존 방 참가: `room !== undefined`이면 방 수 검사를 건너뛰고 방당 연결 상한만 적용. 재접속(`handleReconnectSeat`, 같은 파일 236행~)은 방 수 검사가 없어 한도와 무관하게 허용.

참고: 후부키 소유 `ops/online/story16/config-template.env`에는 아직 `STORY16_MAX_ROOMS` 항목이 없다(배포 문서 보강 후보, 본 작업에서 수정하지 않음). 테스트·VM·commit/push 미수행.

## 8. 2026-11-19 — 느린 소켓 송신 대기열 상한 (구현 완료 / 검증 대기)

- **확인**: `ws-server.ts`의 기존 송신 경로는 `ws.readyState === OPEN`일 때 `ws.send(JSON.stringify(message))`만 호출했고 `ws.bufferedAmount` 상한이 없어, 느린 수신자 한 명의 송신 큐가 무제한으로 쌓일 수 있었다.
- **구현**: `config.ts`에 `STORY16_MAX_BUFFERED_BYTES`(기본 1,048,576 B, `positiveInt`) 추가. `ws-server.ts` `attachSocket`의 `send`에서 `ws.bufferedAmount > maxBufferedBytes`이면 소켓별 경고 1회 후 `tracked.terminate()`로 해당 소켓만 종료한다. 개별 메시지를 임의로 버리지 않는다.
- **복구 경로**: terminate → `close` 이벤트 → `registry.handleDisconnect` → authority 좌석 `provisional`(기존 15초 유예) → 클라이언트 `reconnect_seat` → `join_accepted` 전체 스냅샷 + `query_command_results`. 정상 좌석과 다른 소켓의 명령 영수증·점수 이벤트는 그대로 전송된다.
- **미수행**: 테스트·빌드·QA·VM·commit/push. 후부키 소유 배포 템플릿에는 새 환경변수 항목을 추가하지 않았다.
