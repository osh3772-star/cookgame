# Astra Kevin 이동 발판 v1 — 후보 모델 / 검수 대기

- 담당: Astra. 후부키 W23 이미지 시안을 참고해 별도의 게임용 이동 발판 모델을 제작한다. 후부키 Surf 맵 원본이나 로컬 Blender 현재 장면을 변경하지 않는다.
- 산출물 전용 경로: `build/submissions/astra-kevin-platform/v1/`. 별도 Higgsfield 3D Jutsu 비공개 Blender 프로젝트 사용.
- 근거: 후부키 인계 `6448ce96dff4273971dea504e4e2de9896639b83`, `surf-n-turf-kevin1-wave23.zip`의 이미지와 README. 왼쪽 싱크, 중앙의 반대 방향 벨트 2개, 오른쪽 도마 2개가 같은 발판 위에 있다.
- 개발 스케일: 발판 폭 4.4 m × 깊이 2.4 m, 바닥 윗면 z=0, 장비 작업면 약 z=0.85 m. 원작 측정값이 아니며 플레이 통로·충돌 설계에 맞춰 후속 조정한다.
- 정적 모델의 목적: 낮은 시점·원거리에서도 장비와 이동 발판이 구분되는 게임용 초안. 싱크·벨트 2개·도마 2개·발판은 명명된 별도 부품으로 유지한다. 고정 상하 주방·셰프·물은 이 에셋에 포함하지 않는다.
- 게임 연결: OMH의 ShuttlePlatformState·ConveyorLaneState와 기존 IslandRiderTransport를 사용할 후속 Kevin 코스 작업용. 아직 게임에 반입하지 않았다.
- 원작 전체 Kevin 1 재현, 실제 접촉, 원작 치수·속도, 성능, 수락 검증은 완료로 보지 않는다. 후부키 검수 대기.

## 제작 세션

- 프로젝트: https://higgsfield.ai/3d-jutsu/d1839f2d-b544-4453-bc1c-050c62f7ab24
- 초기 장면은 비어 있었으며 revision=0, sceneSequence=0에서 시작했다.
- `build-platform-blockout-v1`은 비어 있는 World 설정으로 실패했고 커밋되지 않았다. `build-platform-blockout-v1-world`가 이를 수정한 동일 초안 작업이다. 후속 작업은 이 operation의 확정 상태/리비전을 조회한 뒤 이어간다.
- revision 1은 회색 초안, revision 2(`finish-platform-candidate-v1`)가 목재·싱크 수도꼭지·지지대·반대 방향 벨트 표시가 있는 후보 모델이다. `preview.png`는 revision 2 카메라 렌더다. 이것은 원작/접촉/성능 검수 통과를 뜻하지 않는다.
- 파일: `kevin-platform.blend`(편집 원본, 1,488,810 bytes), `kevin-platform.glb`(724,336 bytes), `preview.png`, `blockout.py`, `finish.py`. 스크립트는 Higgsfield 실행 환경의 bpy/artifacts를 사용한다.
- 부품 94개를 정적 에셋으로 보존했다. 게임 반입 시 GLB의 `HERO_KevinPlatform`만 추출하고 카메라/조명을 추가하지 않는다. 프레임 비용·접촉·작업면은 후부키가 확인할 항목이다. 벨트 물품 이동은 게임 상태 코드가 담당하며 모델에 키프레임은 없다.
- Blender Z-up에서 glTF Y-up 변환은 서비스 export가 수행한다. 별도 중복 축 보정 없이 import한 root의 실제 방향을 게임 통합 단계에서 사용한다.
- 모델 제작과 이미지 확인만 수행했으며 코드 테스트/타입체크/빌드/브라우저 QA는 실행하지 않았다.
