# Claude Opus — Story 2-5 광산 교차 주방 중앙 연결 (구현 완료 / 검증 대기)
- 최종 관찰(story25-reference-notes, transition_110/112)대로 구현: 고정 중앙 판자·철로, 반대 순서인 두 5칸 카트 row(상자4+빈 작업대1)가 같은 트랙 z-0.35에서 같은 방향 X로 하나는 퇴장하고 하나는 진입. 회전·카트 탑승·화면 밖 회전은 넣지 않았다.
- `Story25KitchenCourse.ts`(인계 소유): 상자를 고정 목록에서 빼고 `STORY25_CART_ROWS_DEV`·`STORY25_CART_CELL_STATIONS_HOME`(왼쪽 토르티야·고기·닭·쌀·빈칸, 오른쪽 빈칸·쌀·닭·고기·토르티야)로 분리. 프레임 근거로 외벽 x±5.25의 z-0.35 칸을 트랙 개구부로 비우고, 오른쪽 접시 카운터 바를 트랙 한 줄 위(z-1.05)로 옮겼다. 4번째 스폰을 (2.45, 1.05)로 이동.
- 새 `Story25RailCart.ts`: train offset t∈[-4.2,0], READY t=0(왼쪽 제자리·오른쪽 벽 밖). DEV 정지 20초·전환 3초이며 sim 시간만 사용. 벽 안 셀만 상호작용·충돌 대상이고, 화면 밖 셀은 sim에 남아 내용물을 유지하지만 접근할 수 없다.
- 새 `Story25FloorGeometry.ts`: 좌우 바닥 + 고정 중앙 판자 x[-0.7,0.7]·z-0.35 중심·폭 0.9(DEV) union에서 셰프 원형 footprint로 보행 판정. WORLD 착지 판정도 같은 union이며 나머지는 abyss.
- `Kitchen34PlayController.ts`: 2-5 프리셋·레시피(고기/닭고기 부리토), 세척 반환·반환대, 거치대 station 좌표로 소화기, 고정+카트 셀 sim 등록, 매 tick 셀 작업점·대상 동기화, 충돌(고정+화면 안 셀), 보행, 스폰(chef_1 좌상·chef_2 우하·3/4 DEV), 경계, `getStory25Snapshot`(railCart 상태). 4인 roster·단일 tick 유지.
- `Kitchen34InteractiveScene.ts`: Gemini `Story25MineVisual`과 합의 API(`new(-3.15, 7.35)`, `setCartRowsX`, atmosphere=sim 시간) 연결. 고정 station과 좌우 카트 셀 그룹을 따로 장착해 셀 위 물건이 함께 이동한다. 코스 전환·dispose 때 visual dispose 후 해제. 앱은 수정하지 않았다.
- 미검증(후부키): 카트 교대 중 상자·빈칸 사용과 셀 위 물건 이동, 이동하는 셀에 셰프가 밀리는지, 판자 횡단, 1~4인 스폰·재시도, 조리·배식·세척·화재, 배경 표시와 해제. 테스트·타입 검사·빌드·브라우저는 실행하지 않았다.
