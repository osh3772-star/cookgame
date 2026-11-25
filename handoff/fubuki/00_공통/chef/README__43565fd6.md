# C/T08 제출 검토본

후부키(C). 상태는 **SUBMIT 요청 / 수락 아님**. 이 ZIP 자체는 공식 기록을 쓰거나 생산 경로의 파일을 변경하지 않는다.

- 기준 포즈 모델: base/chef-base.glb, 편집용 Blender: base/chef-base.blend. 둘 다 동결 원본과 바이트 동일.
- GLB를 다시 파싱하고 새 Blender 세션에 가져왔다. 4,976 tris, 바닥 0u, 1.299970269u, 스킨 한 개, 가중치 빠진 버텍스 0개, inverse-bind 잔차 0, 관절/소켓 로컬 translation 최대 오차 3.58e−8u. Blender +Z up / −Y forward, glTF +Y up / +Z forward.
- 모자 pivot은 glTF Y=1.060000062u; GLB 역수입으로 모자 버텍스만 실제로 움직임을 확인했다. 프리뷰는 base/ 아래. Animation export 옵션은 켜져 있지만 제출 GLB에는 클립이 없는 rest 전용 모델이며, T12 산출물은 별도다.
- 정확한 소켓 부모 및 부모 로컬 glTF 좌표: hand_R → hand_r_socket [0,−.02,.06], chest → carry_socket [0,.02,.34], head → hat_pivot [0,.40,0]. 회전 identity, 단위 스케일. 실제 GLB 원본 수치는 payload-audit.json.
- contact/는 임시 소품을 고정 좌표에 독립 배치한 회전 포즈 검증. chop [-1.5,.84,−.42], putdown [1.5,.80,−.50]. 한 손 연습 도구 그립 6e−8u, 양손 임시 그립 각 1.69e−7u, 대체 도구 날/트레이 바닥과 임시 상판 수직 차이 0u. 실물 소품의 접촉, 스킨 충돌, 연속 애니메이션/런타임의 검증이 아니다. 예시 일반 칼 그립은 고정 상체에서 수직 도달 높이가 최소 .021686u 모자랐다.
- 현재 carry_socket은 해당 정적 검증 자세의 putdown과 0.291760199u 떨어짐. 사용자 방침은 W PropAnchorSpec에서 이 차이를 흡수하는 것. 보정 벡터나 계약 소켓을 임의 변경하지 않았으며, 런타임 재현 및 W/O 확인이 남음.
- 파일 무결성: SHA256SUMS. 재현 스크립트: inspect_payload.py는 표준 Python, base/verify.py와 contact/reopen.py는 Blender 백그라운드에서 실행.

## 공식 rest-trs-v1 계산 증거

- rig 24행: 1c607246fd82f8a65ae3410a3c8b750acf3c210406322005828e965782ca4616
- socket 3행: 0ec7f3ccd67e72034a3701651cd6802d688e7a8091edf90a87e0ae974f816188
- 동결 GLB 원시 노드에서 계산한 Python 결과와 Linux GLTFLoader에서 W 원본 TypeScript 함수로 계산한 결과가 행 단위로 동일했다. 각 소스 해시는 three-crosscheck.json. 리그 서명의 24행은 ChefRig 경계와 실제 스킨 조인트 23개이며, 이 파일에서는 소켓 3개도 스킨에 포함된다. 소켓 서명은 세 소켓만 별도로 계산했다.
- W Windows 런타임의 geometryHash는 아직 검증하지 않았다. payload-audit.json의 geometry_only_sha256은 GLB POSITION/인덱스 바이트 감사용으로, W geometryHash와 다른 값이다.
- 재현: python compute_rest_trs.py, node verify_three.mjs /path/to/vendor (GLTFLoader.js, three.module.js가 있는 경로; Node 24에서 확인).
