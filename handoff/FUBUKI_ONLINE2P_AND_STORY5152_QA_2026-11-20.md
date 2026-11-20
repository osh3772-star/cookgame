# 후부키 검수 요청 · 온라인 2인 Story 1-6 · Story 5-1/5-2 · Node 테스트 가드 (2026-11-20)

- **상태:** `구현 완료 / 검증 대기` (커밋된 코드 단계. AGENTS.md 지침에 따라 오케스트레이터·구현 워커는 타입 검사·테스트·빌드·서버 실행·브라우저 실기 QA를 실행하지 않았습니다.)
- **구분 기준:** 본 인계는 **커밋된 코드**이며, 격리 테스트·실제 3D 2브라우저 플레이·외부 VM 배포·원작 2인 점수 실측은 후부키 검증 후 별도 판정합니다.
- **작업 브랜치:** `osh3772-star/story16-playable-prototype`

## 1. 공통 정적·자동 테스트 검수 (필수 선행)
1. `npm run typecheck`, `npm test`, `npm run build` 종료 코드 및 첫 실패 위치 기록.
2. **기존 `1e8d482` 유일 실패 해제 확인 (`W-Stage 3`)**: `Story14KitchenVisual.ts`·`RiverEnvironmentVisual.ts` Node `document` 가드 적용 후 `src/visual/kitchen/__tests__/kitchen-spec.test.ts` 통과 여부 확인.
3. **신규 자동 테스트 6파일 실행 확인**:
   - `src/visual/levels/__tests__/story51-52-and-node-guard.test.ts` (6케이스: Node 1-4/River, 5-1 뗏목, 5-2 화염·접시/쓰레기통 조준)
   - `src/online/__tests__/story16-online-room.test.ts` (20케이스: MP001~MP020 권위 방 머신)
   - `src/online/__tests__/online-http-sse-server.test.ts` (10케이스: 127.0.0.1:0 루프백 HTTP+SSE 통합)
   - `src/online/__tests__/online-transport.test.ts` (13케이스: HTTP/SSE·WS·타임아웃·백오프·SequenceFence)
   - `src/online/__tests__/online-client-sync.test.ts` (11케이스: 입력 어댑터·동기화·보간·중복 제거)
   - `src/online/__tests__/online-ui-overlays.test.ts` (8케이스: jsdom 로비·상태 배너)
4. `vite.config.ts` 멀티페이지 빌드(`main`, `story16`, `campaign`, `online16`) 및 `online-2p` 청크 분리·경고 확인.

## 2. Story 5-1 / 5-2 실기 재검수 (`1454c94` 관찰 사항 해소 확인)
1. **Story 5-1 (`Story51RaftRuntime.ts`, `Story51RaftSceneAdapter.ts`, `Kitchen34PlayController.ts`, `Story16PlayableApp.ts`)**:
   - 갑판 위에서만 조종 잡기, 접안 경계에 셰프가 걸친 상태 출발 보류, 양안 이동 중 스파인 동적 충돌 추종, 승객·작업대 동반 이동, 첫 배식·재시작 확인.
   - 만약 셰프 키보드 이동 무응답 재현 시 `KeyboardInput.ts:208·256` 문서 포커스·모달 차단 여부 기록.
2. **Story 5-2 (`Story52FireRuntime.ts`, `Kitchen34PlayController.ts`, `Story16PlayableApp.ts`)**:
   - 소화 직후 해당 프레임 화염 표시·동적 충돌 즉시 해제 및 통행·작업대 복구, 중앙 버너 유지, 재시작·코스 이동 후 잔류 장애물 0 확인.
   - 남서 접시와 인접 쓰레기통 사이에서 접시 방향 상호작용 시 재료 오폐기 없음, 쓰레기통 반경 1.1u·정면 약 20도 직접 조준 시에만 즉시 폐기됨을 솔로·협동에서 확인.
   - *(참고: 패티 완성→파손 약 0.75초는 공용 팬 4틱과 파손 7틱의 차이인 3틱×250ms 정책을 유지함.)*

## 3. 온라인 2인 Story 1-6 (2브라우저 실기 + 헬스체크 CLI)
1. **서버 기동 및 헬스체크**:
   - `npm run online:server` (`scripts/run-online-story16-server.mjs`, 기본 `127.0.0.1:8787`, 비루프백은 `--allow-public` / `ONLINE_ALLOW_PUBLIC=1` 필요).
   - `node scripts/check-online-story16-health.mjs --json` 및 일회성 `--probe-room` 정상 종료(0) 확인.
2. **2브라우저 실기 순서 (`/fixtures/web/online-1-6/`)**:
   - 브라우저 A: `/fixtures/web/online-1-6/?chef=glasses` 부트 바 4단계 진행 → 로비 표시 → 방 만들기 → **6자리 방 코드** 확인·복사(`ROOM_CODE_LENGTH = 6` 정합 완료).
   - 브라우저 B(독립 프로필): `/fixtures/web/online-1-6/`에서 6자리 코드 직접 입력 참가(또는 `?room=CODE`) → 양쪽 P1/P2 슬롯 표시.
   - 양측 준비 → P2 시작 차단 확인 → P1 `요리 시작` → 로비 숨김·HUD·상단 배너(실측 RTT 표시).
   - P1 양상추 집기·도마 썰기(C×3) → P2 접시 담기·배식: 두 화면 점수 `+28(TEST)`·주문 감소 일치, 효과음 1회, 원격 셰프 100ms 부드러운 보간.
   - `Shift` 대시 및 `V` 키(온라인 2인 솔로 교대 차단 안내) 확인.
   - 브라우저 B 네트워크 끊김 → 배너 `재연결 중` + 15초 유예 카운트다운 → 유예 내 복구 시 상태 복원·손 아이템 유지.
   - 라운드 종료(`ENDED`) → 양측 결과지 → P1 `다시 하기` → 로비 준비 초기화·재시작 정상, `메뉴` → `/#map`(`chef` 쿼리 유지).
   - 새로고침 후 같은 좌석 재개 및 탭 종료 시 소켓·메모리 정리 확인.
   - *(참고: `test_2p` 규칙 프로필은 `isOriginalTwoPlayerScore=false`이며 원작 2인 점수·별 기준은 별도 원작 실측 후 확정합니다. LAN IP 다른 기기 테스트 시 `ONLINE_ALLOWED_ORIGINS` 또는 Vite `/api/online` 프록시 경유 필요.)*
