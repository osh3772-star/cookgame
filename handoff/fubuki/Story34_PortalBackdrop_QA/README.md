# Story 3-4 성벽 / 포털 가림 격리 검사
- e29097b 배포 GLB 및 제출 GLB Git blob: 0994cb08f9be4582021de60fefafe7d8af9996c7. 기존 5a49fad 소스 ZIP에서 복원한 바이트가 동일해 이 바이너리를 사용했다. SHA-256 bf75d7d5c8ad67930dc749f61b96bf071a191d42f99fbb80b583ea94e2c2ea24. GLB 1,838,548B, Blender 4.3.2의 S34_CastleBackdrop 메시 17개, Validator 오류0/경고0/정보25.
- GLB를 이 ZIP에 복제하지 않았다. e29097b의 public/assets/astra/story34-castle-backdrop-v1.glb를 castle.glb로 두고 `blender -b -t 2 -P verify_portals.py` 실행.
- 같은 커밋 src/visual/camera/KitchenCameraRig.ts의 고정 ortho pitch 50°, yaw 35°, Story34KitchenLayout.ts/Story34CastleVisual.ts의 4개 포털 중심과 표면 타원을 사용. 포털당 중앙/내곽 49개 표본을 기본 카메라 방향으로 쏘고 그보다 앞의 Blender 메시 교차를 검사했다. 보라 중앙 21개(호두나무 17/황동 4, 모두 정면), 나머지 3개 0. 보라 중앙의 중심 픽셀 표본은 맞지 않았지만 오른쪽 및 일부 상단 표본에 집중. 21/49는 실제 화면 면적 비율이 아니다.
- 실제 게임 화면·폴백 렌더·텔레포트는 미검증. 동일 커밋 빌드에서 GLB 성공/강제 실패와 포털 4개를 같은 프레임 조건으로 비교한다. 문제가 보이면 포털·충돌·출구 대신 해당 장식 부위만 수정 후보로 좁힌다.
