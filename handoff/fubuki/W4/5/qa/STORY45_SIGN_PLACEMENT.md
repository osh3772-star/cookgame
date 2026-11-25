# Story 4-5 북·동쪽 네온 재사용 배치 v0.1

[실제 원작 02:16 프레임](https://i.ytimg.com/vi/y-97beWSP0Q/maxresdefault.jpg)의 북쪽 중앙과 동쪽 벽면에 같은 계열의 청록 문자·파랑 케이스가 보인다. 동쪽은 화면 오른쪽에서 잘려 끝 모양을 읽을 수 없으므로 동일 모델 배치는 재사용 제안이다.

- 원본 GLB 메시 12개를 Blender에서 공유한 두 인스턴스를 만들고, 월드 AABB를 검사했다. 새 동쪽 GLB를 중복 제작하지 않는다.
- Three.js 기준 X/Y/Z, 북쪽 `(0, 1.55, -4.16), yaw 0°` / 동쪽 `(6.26, 1.55, 0.55), yaw -90°`. 둘 다 간판 앞면이 방 안쪽을 향한다.
- 현재 개발용 이동 경계와 수평 AABB 최소 간격은 모두 0.0842u. 수치는 원작 실측이 아니라 별도 Blender 검증 파일의 배치 후보다. 벽, 천장, HUD, 카메라 가림은 아직 실제 빌드에서 검증하지 않았다.
- 본체 GLB는 기존 v0.1 그대로. 게임 소스·충돌·빌드에 변경 없음.
- 재현: 이 묶음에서 GLB 파일과 source 프레임을 루트에 둔 뒤 영상 프레임을 `maxresdefault.jpg`로 저장하고 Blender에서 `placement/verify_two_placements.py`를 실행. `placement_verification.json`에 원본 GLB 해시, 월드 AABB, DEV 값을 기록한다.
