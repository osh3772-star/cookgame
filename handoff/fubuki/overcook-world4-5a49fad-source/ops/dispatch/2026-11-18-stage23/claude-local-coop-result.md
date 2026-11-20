# Claude Opus — 2인 로컬 협동 (구현 완료 / 검증 대기)
- 신규 `input/LocalCoopInputRouter.ts`: `players=2`는 키보드(+터치)=P1, 패드=P2. `&coop=pads`이면 패드 2개. 패드는 처음 인식될 때 슬롯 하나에 고정되고 재연결해도 같은 셰프. 끊긴 플레이어만 중립 입력, 재연결 시 눌려 있던 버튼은 차단. 축과 작업 hold는 플레이어별로 분리. Start/P는 프레임당 전역 1회. 협동 중 switch_chef는 제거.
- 신규 `input/LocalCoopJoinOverlay.ts`: P1/P2 장치·참가 안내만 표시(3~4인 미표시).
- `Story16StateEngine.ts`: `interactAtPositionAs` / `chopAtPositionAs`(관찰 셰프를 바꾸지 않고 해당 셰프의 손으로 실행).
- `Kitchen34PlayController.ts`(2-2 보존): `interactAtFor`/`workAtFor`/`throwFor`/`setWorkHoldInputFor`. 행동 셰프 override를 써서 `setActiveActor`로 인한 도구 작업 취소가 없다. 작업 hold를 셰프별 기록으로 바꿨고, 입력 interrupt는 그 셰프가 든 도구만 끝낸다. bellows·소화기 hold 갱신과 분사 조준은 소유 셰프의 자세 기준이다. 장작은 행동 셰프 기준이다. 정지·코스 변경 때 모든 셰프의 hold를 잠근다.
- `Story16PlayableApp.ts`: `tickCoopStoryFrame` / `tickCoopKitchenFrame`. 순서는 P1→P2 각 셰프 컨텍스트 명령 → 셰프별 hold → 라운드·시뮬레이션 1회 → 두 몸체 동일 프레임 이동·대시(코스 이동 가능 영역 포함) → 쌍별 충돌 분리 → 모든 자세 보고 후 컨트롤러 tick 1회 → 플랫폼 라이더·라운드 종료. READY/PAUSE/ENDED/재시작은 solo 계약과 같고 `clearAllInput` 때 모든 플레이어를 중립화. 메뉴 이동 시 `players/coop/quality` 보존. 쿼리가 없으면 solo 그대로이며 V/LB 전환도 solo에서만 동작.
- 한계: HUD·마커는 chef_1을 관찰한다. 셰프 간 충돌은 단순 밀어내기다. 3~4인·네트워크는 범위 밖.
- 후부키 검수 조합: 키보드+패드, 패드 2개, 패드 뽑기·재연결(같은 셰프, 버튼 재발화 없음), 두 셰프 동시 썰기·풀무·소화기, 이동 플랫폼(1-4/2-1/2-2) 라이더, 일시정지·재개·다시 하기·결과 화면. 테스트·타입 검사·빌드는 실행하지 않았다.
