# 독립 DLC Surf ’n’ Turf 2-3 월드맵 · 양쪽 붉은 램프

[Team17에서 공개한 DLC 소개](https://www.team17.com/news/overcooked-2-surf-n-turf-dlc-available-now)와 기존 원판 [2-3 선택 장면](https://cdn-ak.f.st-hatena.com/images/fotolife/c/coublood/20201205/20201205124010.jpg)을 구분했다. 선택 장면에서 **서쪽 파란 수로 → 노란 해안 → 붉은 램프 → 초록 고지 2-3 굽이 → 반대쪽 붉은 램프 → 모래 해안 → 동쪽 파란 수로**가 한 화면에 보인다. 차량·HUD가 덮는 짧은 중앙 픽셀은 같은 황토 길의 양쪽으로 짧게 이어지도록 근사했다. 프레임 바깥의 길은 만들지 않았다.

[2-2의 교차 장면](https://cdn-ak.f.st-hatena.com/images/fotolife/c/coublood/20201205/20201205114948.jpg)과 [2-4의 교차 장면](https://cdn-ak.f.st-hatena.com/images/fotolife/c/coublood/20201205/20201205124152.jpg)에도 붉은 판과 파란 물길의 같은 해안이 보인다. 그러나 2-3에서 다른 정차 깃발까지 차선이 모두 노출되지는 않는다. 2-2/2-4 카드나 본편 접점은 추가하지 않았다. 원판 차량이 가리지 않는 길의 픽셀 범위를 `visible_registration.json`에 남겼다. 위치/폭/높이·부력/램프 물리는 Blender 연구 모델용으로 원판에서 추출한 값이 아니다.

- `Surf_2-3_Two_Ramp_Overworld_Study.blend`: 본편과 물리적으로 분리된 단독 편집 씬. 차량과 충돌 도우미는 기존 프로젝트 것을 재사용하고 원작 PS4 선택 화면 3장은 내장했다.
- Blender **Scripting → `SURF_START.py` Run Script** 실행. 3D 뷰가 열리면 W/S 전후진·A/D 조향·Space 제동·R 리셋·Esc 종료. 원판 액션 키나 해금은 구현하지 않았다. 2-3 근처에는 텍스트 미리보기가 뜬다. GLB는 지형과 소품만 들어 있으며 조작 기능은 없다.
- 양방향 각각 817 위치 샘플, 부유 114/114, 근접 표시 66/66. 서쪽 부유→착지→동쪽 부유 순서와 역주행, 두 붉은 경사판, 파란 차선 바깥 물 차단을 확인했다. GLB를 새 씬으로 불러와 125개 메시와 두 경사판·물길·정상 굽이 확인. 실제 키보드 시연/게임 적용은 하지 않았다.
