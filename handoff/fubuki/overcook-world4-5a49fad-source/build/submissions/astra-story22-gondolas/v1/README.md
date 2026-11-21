# Story 2-2 곤돌라 shell v1

Astra 소유, 후부키 기존 에셋과 별도. [Higgsfield 3D Jutsu scene](https://higgsfield.ai/3d-jutsu/36d62b38-1ba8-45f7-8aa3-7d0ba9716867), 최종 revision2. 원본 https://www.youtube.com/watch?v=XCXmNwXwP2s 의 00:08/00:16/01:00/02:00 배치와 목재·바구니·로프·구명환을 참고한 새 procedural asset이다.

- roots: S22_ServeDeck, S22_PrepDeck(각2.8x2.8), S22_CookDeck(4.9x4.9). 치수는 게임용 DEV. 각 local 중앙원점·바닥Y0. presentation translation만0으로 초기화하고 authored rotation/scale/children은 보존한다. glTF Y-up 이후 추가90도회전 금지.
- 바구니별7개 semantic mesh group: 아래판/바구니 몸통/판자바닥/크림난간/위커/로프/구명환 또는 깃발. 재료별 glTF primitive가 있으므로7 drawcall이라고 단정하지 않는다. 성능은 미검증.
- 옆 바구니와 만나는 seam에는 높은 난간을 만들지 않았다. 배식쪽 외곽에도 hatch opening이 있다. 작은 난간/로프 돌출은 DEV 바닥 footprint 밖에 있을 수 있다.
- 주방장비·버너·셰프·게임 collision·주문·실제 이동은 포함하지 않는다. PREVIEW_Sky/CAM_main/LGT_key/LGT_fill은 runtime반입 제외. 세 root 하위만 로드한다.
- floor/base의 coplanar 줄무늬를 preview에서 발견해 base높이를 수정했다. 최종1100x760 render를 직접 보았으며 줄무늬가 사라지고 판자·위커·줄·구명환이 표시됨을 확인했다. 게임 코드/브라우저/접촉/원작 치수 검수는 하지 않았다.

sky-gondolas.blend는 편집 원본, sky-gondolas.glb는 runtime source, preview.png는 최종 이미지. blockout.py→finish.py가 제작 소스이며 Higgsfield의 artifacts registry를 사용한다. 런타임 경로 public/assets/astra/story22-sky-gondolas-v1.glb. 원본 motion 타이밍/치수 및 인게임 배치·교체·폐기는 후부키 검수 대기.
