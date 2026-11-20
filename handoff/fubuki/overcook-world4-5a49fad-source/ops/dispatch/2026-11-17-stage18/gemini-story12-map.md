# 구현: 본편 1-2 초밥 주방

1-1 완료 보고 수신. 다음 코스 `course_story_1_2_sushi`, 표시명 `스토리 1-2 · 물가의 초밥 주방`을 구현한다. 소유: 새 `src/visual/levels/Story12KitchenCourse.ts`, `Story12KitchenVisual.ts`, 기존 `Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, 결과서 `ops/dispatch/2026-11-17-stage18/gemini-story12-map-result.md` 8줄 이하. **Story11KitchenVisual.ts는 Astra가 환경 GLB 연결 담당하므로 수정 금지**. 다른 Story11 맵/앱/캠페인/입력/라운드/OMH 로더도 수정 금지. commit/push Astra.

필수 근거: 같은 폴더 story12-reference-notes.md 및 지정된 00:14 이미지. 중앙 좌→우 쌀·생선·김 순서 정정 유의. recipeIds=['base.sushi.fish']만, 중앙3상자·위도마3·아래냄비화구3·초기 접시위2/아래2·위오른쪽배식/반납·아래쓰레기통. 도마 생선 썰기, 쌀 삶기, 김 조합→접시 초밥→배식의 완전 조리 루프를 기존 규칙으로 연결한다.

- Story11처럼 전용 정적 배치 데이터/장애물/스폰/보행 bounds를 단일 출처로 두고 기존 x±3.9,z±3.5에 맞추되 실제 통로 폭 유지. 모든 좌표 `_DEV`. 중앙섬 양끝 통로를 확보하고 위/아래 긴 카운터 사이 순환 동선을 만든다. 이 맵은 회전/셔틀/자동 이동을 켜지 않는다.
- 1-1의 `isCustomLayoutCourseActive()`와 getCourseObstacles/spawn/walkable/reset/select/snapshot/scene mounting에 확장. 중앙 crate default IDs를 고정해 기존 tuple 순환과 뒤바뀌지 않게 한다. 세 냄비는 각 별도 container ID, 접시4개 각 별도 ID로 초기화.
- 영상에서 세척대가 확인되지 않아 1-1처럼 이 맵에만 `requiresWashOnReturn:false`/반납 지연 DEV 정책을 적용해 완주 가능한 개발 후보로 구현. 기존 다른 맵 정책은 유지. 정확한 반환은 후부키/원본 실기 확인 대기라고 결과서에 명시. 반환점 점유 큐 보존, 접시 복제 금지.
- Three 자체 geometry로 물/외곽 낮은 석재 테두리/상단 지붕 암시/좌우 다리/배수구를 만든다. 조리 공간 가림 금지. 외부 손님 다리는 플레이 동선으로 거짓 연결하지 않는다. 물 밖 경계는 DEV 보행 제한을 사용하고 원작 낙사 규칙 주장 금지. 소화기는 기존 기능/모델이 연결 가능하면 재사용하되 아직 지원 안 되면 상호작용 가능한 척하는 가짜 station을 만들지 말고 미연결 상태를 보고한다.
- 코스전환 시 1-1/1-5/섬/셔틀 배경·장비·비행물체 정리. 이 맵에서 투척·바닥 회수도 공통엔진 좌표 사용. 새 패키지/타이머/RAF/오디오 없음. OMH의 RestaurantEnvironmentAsset.ts는 별도 소유이며 이 작업의 대기 조건이 아님.

코드 검증/테스트/타입체크/린트/빌드/브라우저 QA/리뷰 루프 금지. 기존 1-6 및 잠금/수락 파일 보호. 구현 완료 / 검증 대기 + worker_done. 레퍼런스 미측정 숫자는 DEV로 명시하고 멈추지 않는다.
