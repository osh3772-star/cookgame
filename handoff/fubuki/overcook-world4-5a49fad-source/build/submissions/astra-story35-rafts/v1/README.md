# Astra Story 3-5 Bamboo Rafts v1

[Blender 프로젝트](https://higgsfield.ai/3d-jutsu/0892e202-9b29-4f3f-ab68-76ab89f77297), 최종 revision 2. Voxel Voice의 [원본 Story 3-5](https://www.youtube.com/watch?v=1zjTtHgDhoA) 프레임03·04의 대나무 바닥과 밧줄을 참고해 자체 제작했다. 원본 모델이나 텍스처를 추출하지 않았다.

| GLB root | 게임 역할 | 개발 바닥 크기 | 바닥 높이 |
|---|---|---|---|
| `S35_FryerRaft` | 튀김·배식 뗏목 shell | 6.3 × 3.5 | Y=0 |
| `S35_PrepRaft` | 손질·세척 뗏목 shell | 6.3 × 3.5 | Y=0 |

각 root의 원점은 바닥 중앙이며 프리뷰에는 X=-3.85/+3.85로 배치했다. **반입 시 root translation만 0으로 초기화한다.** 회전·스케일·하위 변환은 보존하며, GLB Y-up 변환에 추가 90도 회전을 적용하지 않는다. 전용 `Story35RaftAsset.ts` 로더가 이 처리를 수행한다.

각 뗏목은 BambooDeck, UnderBindings, HempLashings, CutEnds, EndRings의 5개 의미별 mesh로 구성한다. 갑판 mesh는 대나무 4색 material을 사용하므로 mesh 수와 draw call 수는 다르다. 제작 소스와 blend를 함께 보관한다. 실제 원작 치수가 아닌 공유 게임 데이터에 맞춘 DEV 크기다.

장비·셰프·충돌·이동 시간표는 포함하지 않는다. 게임 scene이 장비를 mount하고 부모 뗏목의 위치를 관리한다. `PREVIEW_Water_EXCLUDE`, `CAM_main`, `LGT_key`, `LGT_fill`은 프리뷰 전용으로 게임 반입에서 제외한다. 중앙 통로에 올라오는 난간을 만들지 않았다.

산출물: `bamboo-rafts.blend`, `bamboo-rafts.glb`, `preview.png`, `blockout.py`, `finish.py`. 게임 파일은 `/assets/astra/story35-bamboo-rafts-v1.glb`이며 GLB는 2,367,416바이트다.

제작 렌더의 형상·바닥 높이·구성은 확인했다. 실제 게임 로드, 장비와의 접촉, 결합/분리 중 이동, 충돌, 메모리·성능은 **후부키 검수 대기**다. Astra·구현 워커는 코드 검사·테스트·빌드·브라우저 QA를 실행하지 않았다. 후부키 소유 에셋은 수정하지 않았다.
