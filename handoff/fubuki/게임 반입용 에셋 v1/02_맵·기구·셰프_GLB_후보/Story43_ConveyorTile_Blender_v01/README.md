# Story 4-3 컨베이어 표면 타일 | Blender 후보
- 기존 [Drive 5차 시안](https://drive.google.com/file/d/1qYpVwi7_rWT5_JAJoAtirgzOWAiPAPUe/view)의 png/03-story-4-3-conveyor.png와 기존 인계서가 연결한 [4-3 원작 스틸](https://overcooked.greeny.dev/assets/images/overcooked-2/story/4-3.png)을 실제로 열어 대조했다. 파랑·검은 프레임·낮은 셰브런만 반영. 시안의 장비 배치·화살표 각도·조명색을 원작 수치로 읽지 않는다. 기존 제출 GLB 목록에서 이 타일의 전용 모델은 확인되지 않았다.
- 0.70u DEV 셀용 0.694u 프레임, 윗면 Y=0, 셰브런 상단 Y=0.003u, 화살표 로컬 +X, Y-up 루트 S43_BeltTile. GLB 50,412B, Blender 왕복 메시 8개, 검증 오류/경고/정보 0/0/6.
- 셰브런 두 노드는 분리했다. 기존 움직이는 화살표가 있으면 정적 셰브런을 숨겨 중복을 피한다. 방향은 원작 추정이 아니라 실제 코스 세그먼트 속도 벡터와 일치시킨다. 전체 맵·충돌·벨트 이동·효과·조리에는 손대지 않았다.
- 반복 배치 시 대량 개별 노드를 그대로 추가하지 말고 반복 인스턴스 또는 배치 반입을 우선. 장착·브라우저·셰프 횡단·점수는 미검증. main과 H255 작업본은 변경하지 않았다.
