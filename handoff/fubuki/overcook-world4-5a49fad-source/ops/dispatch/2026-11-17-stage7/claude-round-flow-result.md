# Claude Opus — 라운드 종료·재시작·점수 저장 (구현 완료 / 검증 대기)
- 변경: `story-1-6-types.ts`(phase `ENDED`, `Story16RoundSummary`), `Story16StateEngine.ts`(PLAYING 중 시계 0에서 1회 `endRound`, ENDED이면 tick·상호작용·썰기·카운트다운 정지, `getRoundSummary`, `restartRound`), `Story16PlayableApp.ts`(종료 처리·결과 화면·다시 하기·메뉴·진행 저장), `Story16HudOverlay.ts`(타이머 '라운드 종료' 표기).
- 종료: 엔진 `roundEndSeq`당 1회 이동·작업 입력을 비우고 셰프를 정지시킨 뒤 `Story16RoundEndOverlay.show({score,deliveredCount,expiredOrderCount,isTestScore,stars:null})`를 띄운다. 종료 뒤 명령·이동은 무시한다. 별·등급은 부여하지 않는다(임계값 미측정).
- 다시 하기(onRetry): 현재 규칙 모듈 초기값으로 시계·점수·주문·작업대/조리·배식 기록·두 손을 초기화하고 chef_1을 선택해 balloon READY로 돌아간다(셰프 재생성·리스너 추가 없음). 메뉴(onMenu)는 `/prototype.html`로 간다. 기존 프리셋·모드 전환은 유지된다.
- 진행 저장: `CampaignProgressStore`(안전 확보한 localStorage, 없으면 null)에 `{levelId:'story-1-6', score, stars:null, completed:false, playedAt:ISO}`를 종료당 1회 기록한다. 저장 실패는 플레이를 막지 않는다. `getCampaignProgress()`로 조회한다.
- kitchen34: 주방 진입 시 결과 화면을 숨기고, Story로 돌아오면 이미 끝난 라운드의 결과를 다시 표시한다(재저장 없음). 엔진 tick은 Story에서만 돈다. 앱 dispose 시 오버레이를 해제한다.
- 연결 상태: 실제 파일 `Story16RoundEndOverlay.ts`(콜백 중복 방지가 show/hide마다 초기화되어 반복 다시 하기 가능)와 `src/visual/campaign/CampaignProgressStore.ts`·`campaign-progress-types.ts` 모두 도착했고, 생성자·`recordResult`·`getLevel`·`CampaignStorage` 형태가 연결 코드와 일치하는 것을 소스로 확인했다. 테스트·타입 검사·빌드는 실행하지 않았다.
