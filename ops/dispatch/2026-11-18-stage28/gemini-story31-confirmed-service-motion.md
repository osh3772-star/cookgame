# Gemini: Story 3-1 확정 관찰을 데이터에 반영

초기 데이터 완료 보고는 받았다. 전 작업 중 보낸 3개 메시지의 실제 관찰이 아직 데이터에 미반영되어 이 후속 작업으로 연결한다. 단독 소유는 계속 Story31KitchenLayout.ts/Story31KitchenCourse.ts와 새 결과 stage28/gemini-story31-confirmed-service-motion-result.md. Claude는 중앙 연결을 진행하며 이 두 파일은 인계 전까지 수정하지 않는다. QA/테스트/타입 검사/린트/빌드 금지.

최신 근거는 같은 source 폴더 README.md와 initial-notes.md의 통합 최종판이다. 08에서 상층 오른쪽 붉은 커튼 배식 확정, 09에서 상층 남쪽 보라 패드의 dirty return 확정, 10에서 아래 싱크 세척 확정. pending/provisional 상수는 확정 역할/이름/ID로 교체하고 실제 STORY31_STATIONS와 충돌에 return_station/serving_station을 넣는다. 기존 export를 중앙 담당이 이미 읽었을 수 있으므로 필요한 deprecated alias는 잠깐 유지하거나 이름 변화를 Astra에 명시. requiresWash=true 유지. 정확한 원작 타이밍은 여전히 DEV.

05→06→07: 도마3개 세로 조리대만 X축으로 왼쪽→오른쪽 이동하며 바닥/계단/오븐/싱크/재료함/좌상 코너 빈 작업대는 고정. 이동 대상은 s31_board_1/2/3뿐. STORY31_MOVING_STATION_IDS, STORY31_FIXED_STATIONS, STORY31_MOVING_STATIONS_HOME, STORY31_FIXED_COLLISION_BOXES, STORY31_MOVING_COLLISION_BOXES_HOME을 export. 기존 STORY31_STATIONS는 초기 전체배열로 유지. 이동 왼쪽x=-2.45, 오른쪽x=2.45를 DEV로 공유 Layout의 STORY31_BOARD_SLIDE_DEV에 {leftX,rightX,initialX,zCenter:1.75,width:.7,depth:2.1,holdSeconds:20,travelSeconds:8}로 노출한다. z1.05/1.75/2.45 세 보드를 home world좌표로 유지하고 중앙이 x delta만 적용. 정확 원작 작동조건/주기는 미측정, 별도 순수동작 구현은 Claude 담당.

최종 README가 아래쪽 빨간 장치를 소화기라고 단정한 초기 관찰을 철회했다. 사용 여부 추가 관찰 중이므로 현재 ext slot은 'DEV fire-extinguisher placement, original function unconfirmed'로 metadata에 분리해 둔다. 이 항목 때문에 다른 확정 작업을 멈추지 않는다. 원작 소화기 확인으로 보고하지 않는다.

데이터 변경 후 실제 파일 목록/공유 API만 짧게 보고. 코드 검사나 검증 루프 금지. 완료 즉시 Claude로 소유 인계한다.
