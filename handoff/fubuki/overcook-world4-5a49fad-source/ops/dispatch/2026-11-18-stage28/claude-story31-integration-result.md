# Claude Opus — Story 3-1 성 내부 피자 주방 중앙 연결 (구현 완료 / 검증 대기)
- 고도(새 `Story31FloorGeometry.ts`): 아래 주방 slab 2개(Y0, 동쪽은 z0.7부터), 계단 ramp(남Y0→북Y0.7), 서비스 Y0.7을 높이 함수 하나로 만든다. 이 함수를 셰프 발 높이(앱 `applyCourseFloorHeights`, 보유물은 socket으로 따라감), 바닥 물건 렌더 높이, 비행 착지 상판(바닥 상대), station 도달(높이 차 0.35 초과면 수평 거리와 무관하게 불가), selection ring이 함께 쓴다. 다른 맵은 Y0 그대로다.
- 보행: 셰프 원형 footprint의 테두리 높이가 중심과 0.25 이내인 연속면만 허용하므로 층 이동은 계단으로만 된다. 계단 옆·벽 쪽 수평 관통도 막힌다.
- 이동 도마(새 `Story31BoardBank.ts`): `s31_board_1..3`만 X로 -2.45↔1.75 이동(정지 20초·이동 8초 DEV, sim 시간만 사용). station 작업점·대상·충돌·장면 그룹이 같은 offset을 쓰고, 진로의 셰프는 이동 방향으로 밀려나며 운반되지 않는다(rider pose 경로).
- 데이터(인계 소유) `Story31KitchenLayout.ts`/`Story31KitchenCourse.ts`: Astra 07 최종 DEV 반영. board z1.75/2.45/3.15·zCenter 2.45·rightX 1.75, 북동 오븐·카운터·치즈 행 z1.05, 고정 빈 작업대 (-2.45,1.05) 추가, `STORY31_MAIN_FLOOR_SLABS_DEV`(오븐 뒤 통로 없음). 배식(붉은 커튼)·보라 패드 반환은 Gemini station을 사용하며 제 임시 정의는 제거했다.
- `Kitchen34PlayController.ts`: `course_story_3_1_castle_pizza` 프리셋(기본 피자: 도우·토마토·치즈 → 오븐), 세척 반환, 소화기(DEV 슬롯, 원작 기능 미확인), 1~4인 스폰(4번째는 서비스층), 경계·스냅샷(floor·boardBank), 단일 tick 유지.
- `Kitchen34InteractiveScene.ts`: 고정 station은 코스 그룹, 이동 도마는 bank 그룹에 장착하고 Copilot `Story31CastleVisual`(`setBoardBankX`, sim 시간 atmosphere)을 연결했다. station anchor는 holder 기준 상대 높이라 높이가 이중으로 더해지지 않는다(기존 코스는 y0이라 변화 없음). 코스 전환·dispose 때 우리 station 해제 후 visual을 dispose한다. 앱은 높이 적용 1단계만 추가했다.
- 미해결: `Story31CastleVisual.ts`가 아직 없어 도착 전에는 import가 해석되지 않는다.
- 후부키 실기: 계단 오르내림과 층 경계 차단, 위·아래 station 집기·놓기 높이 분리, 배식·반환·세척, 도마 이동 중 썰기·셰프 밀림·물건 동행, 오븐 조리, 1~4인·pause·retry·dispose, 들고 있는 물건·프롬프트 높이. 테스트·타입 검사·빌드는 실행하지 않았다.
