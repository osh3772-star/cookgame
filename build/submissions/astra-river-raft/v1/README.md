# Astra River Raft Kit v1

Story 2-1의 강 위 뗏목에 사용할 자체 제작 shell 2종. [Blender 프로젝트](https://higgsfield.ai/3d-jutsu/519ab066-ec7b-4026-a331-35fb499c7fb7), 최종 revision 2. 기준 자료는 `ops/dispatch/2026-11-18-stage22/story21-reference-notes.md`와 Voxel Voice의 원작 영상이다. 외부 모델이나 원본 이미지 픽셀을 반입하지 않았다.

| glTF root | 개발 폭×깊이 | 게임 바닥 | 의미 |
|---|---|---|---|
| S21_PrepRaft | 5.6×2.1 | Y=0 | 위쪽 도마 뗏목 shell |
| S21_CookRaft | 6.3×2.8 | Y=0 | 아래쪽 튀김·배식 뗏목 shell |

폭과 깊이는 게임 배치용 개발 치수이며 가장자리 통나무·밧줄의 작은 돌출을 포함한 원작 실측값이 아니다. 각 root 아래는 통나무 바닥, 아래 받침, 모서리 기둥, 밧줄, 나무 단면의 5개 의미별 mesh 묶음이다. 통나무 바닥은 색상 material 4개를 사용하므로 mesh 수와 draw call 수는 같지 않다.

원점은 각 뗏목 바닥 중앙. 프리뷰용으로 root 위치를 옮겨 배치했다. **반입할 root의 translation만 0으로 초기화한 뒤 게임 그룹에 붙인다.** root rotation/scale와 하위 geometry 변환은 보존한다. GLB는 Y-up이므로 추가 90도 회전을 적용하지 않는다. `PREVIEW_Water`, 카메라, 조명은 프리뷰용이며 게임에 붙이지 않는다.

셰프·작업대·도마·상자·접시·튀김기·소화기·충돌·이동 애니메이션은 포함하지 않는다. 게임 scene이 장비를 mount하고 움직이는 부모 그룹의 위치를 관리한다. 게임 경로는 `/assets/astra/story21-river-rafts-v1.glb`.

산출물: `river-rafts.blend` 편집 원본, `river-rafts.glb` 게임 반입, `preview.png` 제작 렌더, `blockout.py`와 `finish.py` 제작 소스. 원본 레퍼런스와 형상을 보며 제작 렌더를 확인했지만, 실제 게임 반입·접촉·충돌·성능·원작 치수 일치는 후부키 검수 대기다. 코드 검사·테스트·빌드·브라우저 QA는 실행하지 않았다.

기존 후부키 소유 에셋은 수정하지 않았다. 이 파일들은 Astra 전용 제출 경로에 둔다.
