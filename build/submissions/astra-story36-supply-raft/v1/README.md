# Astra Story 3-6 작은 재료 뗏목 v1

[제작 프로젝트](https://higgsfield.ai/3d-jutsu/9e9318fc-2afe-4e39-bcb9-a3dfd1db9572). Voxel Voice의 [Story 3-6 원본](https://www.youtube.com/watch?v=mFHdVzD2lFs) READY 프레임02에 보이는 작은 주황색 대나무 뗏목을 참고한 자체 제작 에셋이다. 원본 모델·텍스처를 추출하지 않았다.

- 게임 root: `S36_SupplyRaft`, 바닥 규격 **4.2 × 2.8 DEV**, 갑판 윗면 **Y=0**, 원점은 바닥 중앙.
- 대나무 막대 16개와 하부 결속대, 낮은 밧줄, 절단면·마디 표현으로 구성한다. 큰 뗏목 에셋과 같은 재질 계열을 사용한다.
- 장비·상자·셰프·충돌·이동 애니메이션은 포함하지 않는다. `Story36KitchenCourse`와 씬이 장비를 별도로 장착한다.
- GLB의 Y-up 변환과 하위 변환을 보존한다. 전용 로더는 root의 표시용 translation만 0으로 초기화하며 별도 90도 회전이나 크기 보정을 하지 않는다.
- `PREVIEW_Water_EXCLUDE`, `CAM_main`, `LGT_key`, `LGT_fill`은 프리뷰 전용이다. 게임에서는 해당 root만 추출한다.
- 게임 경로: `/assets/astra/story36-supply-raft-v1.glb`. 로드 실패 시 기존 절차적 바닥을 유지하며, 성공 시 바닥 shell만 교체한다.
- 최종 제작 revision은 **2**이며 `supply-raft.glb`는 909,484바이트, `supply-raft.blend`는 1,506,977바이트다. `preview.png`는 960×640 제작 렌더다.
- 최종 제작 렌더에서 낮은 결속부·열린 가장자리·주황색 대나무 형상을 확인했다. 이는 게임 내 접촉·물리 검수 통과를 뜻하지 않는다.

제작 소스는 `blockout.py`, `finish.py`다. 실제 원작 치수·주기는 미실측이며 공유 게임 규격에 맞춘 DEV 형상이다. 코드 검사·테스트·빌드·브라우저 QA는 실행하지 않는다. 실제 반입·상자 접촉·탑승·폭포 전환·코스 전환·리소스 해제는 후부키 검수 대상이다.
