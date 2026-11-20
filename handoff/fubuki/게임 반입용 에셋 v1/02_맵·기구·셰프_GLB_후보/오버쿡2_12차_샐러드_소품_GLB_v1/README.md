# Task2 · W12 샐러드 소품 GLB (검토용)

`w12_salad_props.glb`에는 다음의 최상위 독립 메시 9개만 있다. 각 메시의 크기, 위치, 회전은 게임 확정값이 아니다.

- lettuce_whole, lettuce_chopped
- tomato_whole, tomato_chopped
- cucumber_whole, cucumber_chopped
- chopping_board_surface, knife, plate

원본 W12 file-manifest.csv의 4개 PNG SHA-256과 크기를 대조했다. 6개 식재료는 원본 atlas의 512px 셀을 사용했다. 원본 engine ID lettuce/tomato/cucumber의 손질 이미지만 이 GLB에서 *_chopped 이름으로 노출한다. 엔진 ID나 로직은 바꾸지 않았다. 소품은 원본 독립 RGBA 도마·칼·접시다. 알파 기준으로 여백을 잘라 Lanczos로 줄이고, 9개의 RGBA PNG를 GLB에 내장했다.

glTF 2.0, Y-up / +Z forward, 외부 이미지 참조 없음. 카드당 2 triangles, 불투명 실루엣 + 투명 여백(mask 0.42), 양면, unlit. 그림의 기존 광원과 원근을 보존하려고 모델의 기하학적 두께는 추가하지 않았다. 이 GLB는 **카메라 쪽을 향한 고정 43° 시각 카드**이며 완전한 3D 메시나 회전하는 billboard가 아니다. 옆·뒤에서 실물의 깊이가 표현되지 않는다.

루트는 모두 원점에 있다. 전체 씬을 그대로 배치하면 겹치므로, 장면에서 이름으로 개별 mesh를 복제/배치한다. 사이즈·피벗·칼 쥐기·도마 표면·운반·충돌·실제 웹 카메라에서의 가독성은 W/E 런타임 확인이 남았다. 이 후보로 기존 승인 소품·게임 규칙을 교체하지 않았다.

- provenance.json: 원본/크롭/임베드 SHA-256, ID와 색상 알파 기록
- verified-blender.json: Blender 5.2.3 별도 재가져오기에서 9개 ID, 부모 없음, UV, RGBA 디코딩 확인
- 빌드: python build_w12_glb.py /path/to/source/wave-12
- 재검증: blender -b -P verify_blender.py
