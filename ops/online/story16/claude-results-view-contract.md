# Story 1-6 온라인 결과 화면 (`src/online/story16/results/**`) — 구현 완료 / 검증 대기
작업 트리 `C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo`. 미커밋 상태입니다. 타입 검사·빌드·QA·VM은 실행하지 않았습니다.
이 폴더는 OMH 초안을 넘겨받아 Claude Opus가 단독 소유합니다.

## 변경 파일
- `src/online/story16/results/OnlineResultsView.ts` (전면 재작성)
- `src/online/story16/results/index.ts` (공개 내보내기 갱신)
- `ops/online/story16/claude-results-view-contract.md` (이 문서)

## 초안에서 바로잡은 것
1. **import 경로**
   - `../../visual/story16/Story16RoundEndOverlay` 경로는 존재하지 않는 `src/online/visual`을 가리켰습니다.
   - `../../../visual/story16/...`로 고쳤습니다.
2. **빈 콜백**
   - `onRetry`/`onMenu`가 `() => {}`라서 버튼을 눌러도 아무 일도 없었습니다.
   - 생성자 두 번째 인자(`OnlineResultsCallbacks`)로 받은 함수를 호출하도록 바꿨습니다.
3. **결과가 보이지 않던 문제**
   - 바깥 래퍼 `div`가 `display: none` 상태로 붙어 있어서, 그 안의 종료 대화상자가 표시되지 않았습니다.
   - 래퍼를 `display: contents`로 바꿨습니다. 중복된 `role=dialog`도 제거했습니다.
4. **중복 생성**
   - 스냅샷 경로와 패치 경로가 호출될 때마다 `Story16RoundEndOverlay`를 새로 만들고, 이전 것은 정리하지 않았습니다.
   - 이제 `mount()`에서 한 번만 생성합니다.

## 서버 스냅샷 연결
- **`syncFromServer({ roomPhase, matchEpoch, engine, seats }, localSeatId)`**
  - 서버의 `Story16RoomSnapshotDto`를 그대로 넘겨도 되고, presenter가 틱을 합친 상태를 넘겨도 됩니다.
  - `roomPhase !== 'LOBBY'`이고 `engine.phase === 'ENDED'`일 때 표시하고, 그 외에는 숨깁니다.
  - 처음 호출할 때 자동으로 mount합니다.
- **숫자의 출처**
  - 공동 점수: `engine.score`
  - 배식 수: `engine.deliveredHistory.length` (`getRoundSummary()`와 같은 규칙)
  - 놓친 주문 수: `engine.expiredOrderCount`
  - DEV 점수 배지: `engine.isTestConfigOnly`가 참일 때 표시
- **별 등급**: 측정된 기준이 없어 표시하지 않습니다 (`stars: null`, DEV).
- **라운드 식별**: `matchEpoch`로 구분합니다. 재시작할 때마다 룸이 1씩 올립니다.
  - 같은 라운드에 같은 합계와 좌석이면 DOM에 다시 쓰지 않고, 포커스도 옮기지 않습니다. 재접속 스냅샷이나 반복 틱이 들어와도 결과가 다시 뜨지 않습니다.
- **좌석 표시**: 대화상자 버튼 위에 두 좌석의 이름과 상태(접속 중 / 재접속 대기 / 빈 좌석)를 보여 줍니다.
  - 좌석 상태만 바뀌면 글자만 갱신합니다. 이미 누른 버튼은 다시 활성화되지 않습니다.
- **호스트 안내**
  - P2에게는 "다시 하기는 호스트(P1)가 선택합니다"를 보여 줍니다.
  - P1에게는 "다시 하기를 누르면 두 좌석 모두 대기실에서 다시 준비합니다"를 보여 줍니다.
  - 근거: 서버 `restart_round`는 P1만 허용하고, 재시작 뒤 모든 좌석이 `ready=false`가 됩니다.
- **순수 함수**: `deriveOnlineRoundResult(state, localSeatId)`도 함께 내보냅니다.

## 브라우저 presenter 소유자에게 전달하는 계약 (`Story16OnlineStagePresenter.ts`, 미수정)
현재 presenter는 `new OnlineResultsView(root)`, `mount()`, `update({...})`, `dispose()`를 호출합니다. 이 코드는 고치지 않아도 그대로 컴파일되고 결과도 표시됩니다.
다만 **버튼이 동작하려면** 아래 변경이 필요합니다.

```ts
// syncRoundEndOverlay()
if (!this.resultsView) {
  this.resultsView = new OnlineResultsView(this.overlayContainer, {
    onRetryRequested: () => this.options.onRoundEndRetryRequested?.(),
    onLeaveRequested: () => this.options.onRoundEndLeaveRequested?.(),
  });
}
const visible = this.resultsView.syncFromServer(
  {
    roomPhase: this.roomInLobby ? 'LOBBY' : 'ENDED' /* 또는 tick/snapshot의 roomPhase 저장값 */,
    matchEpoch: this.currentMatchEpoch,
    engine: this.authoritativeEngineSnapshot,
    seats: this.latestSeats, // snapshot.seats / tick.seats 저장 (선택)
  },
  this.localSeatId,
);

// syncRoundEndDeniedFeedback() — 기존 update 재호출 대신 (중복 제거에 걸려 버튼이 다시 활성화되지 않음)
this.resultsView?.notifyActionDenied('라운드 재시작은 호스트(P1)만 요청할 수 있습니다. P1의 선택을 기다리는 중입니다.');
```

- **거절 처리**: `host_control_result`가 `rejected_*`로 돌아오면 `notifyActionDenied(사유)`를 호출하세요. 다시 하기와 코스 선택 버튼이 다시 활성화됩니다.
- **나가기**: "코스 선택" 버튼은 `onLeaveRequested`를 호출합니다. 앱의 `leaveRoom()`이 실행되면 presenter의 `resetToPreviewState()`가 결과 화면을 정리합니다.
- **재시작 적용**: `round_restarted` 이후 엔진 phase가 `READY`가 되면 `syncFromServer`가 결과 화면을 숨깁니다. 기존처럼 dispose해도 됩니다.
- **P2의 다시 하기**: `localSeatId`를 넘기면 P2가 다시 하기를 눌렀을 때 결과 화면이 스스로 안내 문구를 보여 주고 버튼을 다시 활성화합니다.

## 후부키 확인 항목 (미측정 · DEV)
- **정상 종료**: 2탭에서 라운드를 끝까지 진행합니다. 양쪽에 같은 점수·배식 수·놓친 주문 수와 DEV 배지가 한 번만 떠야 하고, 반복 틱이 들어와도 포커스가 튀지 않아야 합니다.
- **종료 후 재접속**: 라운드 종료 뒤 P2를 끊었다가 다시 접속합니다. 같은 결과가 다시 표시되어야 하고, P1 화면의 좌석 상태는 재접속 대기에서 접속 중으로 바뀌어야 합니다.
- **P2의 다시 하기**: 안내 문구가 뜨고 버튼이 다시 활성화되어야 합니다 (presenter 연결 이후).
- **P1의 다시 하기**: 두 화면 모두 결과가 닫히고 대기실로 돌아가야 합니다. 다음 라운드가 끝나면 결과가 새로 떠야 합니다.
- **코스 선택**: 방에서 나가 로비로 돌아가야 합니다.
