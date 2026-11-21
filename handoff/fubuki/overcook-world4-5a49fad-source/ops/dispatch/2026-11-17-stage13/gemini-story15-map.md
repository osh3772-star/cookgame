# 구현: 원본 1-5 곤돌라 파스타 주방

기존 Gemini. 허용 파일: 새 `src/visual/levels/Story15KitchenCourse.ts`, `Story15GondolaVisual.ts`, 기존 `src/visual/kitchen/Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, 필요 시 코스 전용 simulation 어댑터(새 파일 우선), 결과서 `ops/dispatch/2026-11-17-stage13/gemini-story15-map-result.md`(10줄 이하). **Story16PlayableApp/메뉴/캠페인은 다른 담당이므로 금지**. `PeriodicAxisMotion.ts` OMH 소유. 기존 1-6/잠금/수락/에셋 보호. commit/push Astra.

필수 입력: `ops/dispatch/2026-11-17-stage12/story15-reference-notes.md` 상단 정정과 원본 이미지. 원본 픽셀을 게임 에셋으로 배포하지 않는다. 미측정 치수/속도/주기는 `_DEV` 상수. UI `스토리 1-5 · 곤돌라 파스타`, 보고서에 원작 재현 후보/검수 대기 명시. 원작 별점/해금/시간 완료 주장 금지.

- 프리셋 `course_story_1_5_pasta`, recipeIds=['base.pasta.tomato']. 큰 왼쪽 조리 곤돌라, 작은 오른쪽 배식 곤돌라. 큰 쪽 상단/하단 각 화구2개(총4, 냄비/팬으로 토마토 소스+삶은 면), 중간 놓기칸과 중앙 고정 작업대. 왼쪽 쓰레기통+도마3개 수평 작업대만 z축 위아래 자동 이동. 작은 쪽 토마토/파스타/접시/반납/싱크/배식구. 기존 recipe/container 규칙을 읽어 루프가 연결되도록 초기 용기 배치.
- 원본 비율을 유지하면서 기존 전체 x±3.9,z±3.5 bounds 안에 수용. mainDeck 고정 bounds, servingDeck local bounds 분리. prepBench와 servingDeck의 z는 서로 다른 `PeriodicAxisMotion` 인스턴스/위상/주기. OMH API는 `ops/dispatch/2026-11-17-stage13/hermes-periodic-motion.md`. 도마 하단 도착이나 레버에 배식 곤돌라 접근을 묶지 않는다.
- controller 공통 API `isMovingPlatformCourseActive/getCourseSpawnPose/getCourseObstacles/isCoursePositionWalkable/consumePlatformRiderPoses`에 코스 연결. 작은 곤돌라 위 셰프만 IslandRiderTransport local pose로 운반(비활성 셰프 포함). 두 곤돌라 접합부의 z 겹침에 따라 걷기 허용, 허공 횡단 금지. 도마 작업대는 고체 장애물. 이동으로 셰프를 관통하면 같은 곤돌라 안전한 인접 위치로 짧게 밀고 rider pose queue로 앱에 반영; 다른 섬 텔레포트 금지. 거대 새 물리엔진은 만들지 않는다.
- Three geometry 목재 바닥/로프 난간/구름 배경, 기존 장비 asset library 재사용. 가리는 거대한 풍선은 피한다. visual mainDeck/servingDeck/prepBench 그룹 분리. 이동장비/workPoint/음식/용기/collider는 같은 좌표. 화구와 중앙 고정대는 이동시키지 않는다. 모든 카운터 일괄 슬라이드 금지.
- course reset/retry/setCourse/dispose/pause(기존 dt)/기존 코스 전환 연결. 공유 asset 자원 무단 dispose 금지. 새 RAF/timer/audio/패키지 없음. 앱 연결 요구사항은 정확한 API로 보고.

정보 부족으로 멈추지 말고 불확실한 숫자는 개발값으로 명시해 플레이 가능한 골격 완성. 코드 검증/테스트/타입체크/린트/빌드/브라우저 QA/리뷰 루프 금지. 구현 완료 / 검증 대기와 worker_done.
