# Claude Opus — 로컬 협동 3~4인 (구현 완료 / 검증 대기)
- `LocalCoopInputRouter.ts`: `parseLocalCoopConfig`는 `players=2|3|4`만 협동, 그 외는 solo. 키보드(+터치)=P1 + 패드 N-1개, 또는 `coop=pads`로 패드 N개. 인식 순서대로 빈 좌석에 고정 배정하고 같은 패드 인덱스는 한 좌석에만. 요청 인원을 넘는 패드와 null 슬롯은 무시. 끊긴 좌석만 중립, 재연결 시 눌린 버튼 차단, pause는 전역 1회.
- `LocalCoopJoinOverlay.ts`: 요청 인원만큼의 좌석·장치·연결 상태만 표시.
- `Story16StateEngine.ts`: `configureActors`(기본 chef_1/chef_2 유지, 3~4인에서 chef_3/chef_4 손 추가). 리셋·스냅샷은 설정된 배우 목록 기준.
- `Story16PlayableApp.ts`: chef_3(노랑)/chef_4(초록)는 `players=3|4`일 때만 실제 배우로 생성. 기존 협동 프레임(셰프별 컨텍스트, 시뮬레이션 tick 1회, n명 쌍별 충돌, 라이더 자세)을 그대로 일반화했다. Story 스폰은 경계·충돌체·모든 셰프를 피하는 결정적 반경 탐색. 주방 스폰은 P3→P1 근처, P4→P2 근처(분리 주방에서 양쪽 분배)로 코스 이동 가능 영역·충돌체 기준 탐색. 개발 좌표이며 원작 실측이 아니다. 쿼리 보존과 dispose는 기존 경로를 따른다.
- 배지: 협동 좌석마다 OMH `ChefPlayerBadge(n,{headHeight})`를 해당 셰프 actorRoot에 부착. 머리 높이는 실제 모델 경계로 측정하고, 재시도·코스·모드 전환에는 유지되며 앱 dispose 때 해제. solo는 기존 선택 마커만. 색상 P1 파랑, P2 빨강, P3 노랑, P4 초록(셰프 색과 일치).
- `Kitchen34PlayController.ts`(Gemini 2-3 이후 인계분 위에 작업, 2-3 코스·weighted facing·공유 API 보존): 인스턴스 `actorRoster`(기본 chef_1/chef_2), `getActorRoster()`, `configureActorRoster(ids)`(sim 손·작업 hold·장작을 셰프마다 추가하고 기존 상태 유지; 협동에서만 호출, solo에는 숨은 배우 없음). 코스 전환 시 sim 재생성·hold latch·컨베이어/비행 목표·장작 표시·isKnownChef·setActiveActor를 roster 기준으로 변경. 라이더 캡처는 등록된 자세 전체 기준. 앱은 주방 진입 시 roster를 설정하고, 코스 스폰이 겹치면 P3→P1, P4→P2 근처로 다시 찾는다. `Kitchen34InteractiveScene.ts`는 수정 불필요.
- 후부키 검수 조합: players=3/4의 키보드+패드·패드 N개, 장치 부족 시 대기 좌석, 패드 뽑기·재연결, 1-6 단계 전환 중 네 손 유지, 4인 동시 이동 충돌, 스폰 위치(1-6·주방 각 코스). 테스트·타입 검사·빌드는 실행하지 않았다.
