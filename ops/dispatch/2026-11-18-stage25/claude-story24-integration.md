# Claude Opus: Story 2-4 광산 부리토 실제 게임 연결

4인 협동 완료본은 main 54ee386에 반영했다. 다음 고난도 구현은 course_story_2_4_mine_burrito를 실제 진입·이동·조리·배식·씻기·재시작까지 연결하는 일이다. 코스 목록만 추가하는 작업이 아니다. 일반 QA/타입검사/테스트/린트/빌드/브라우저 검수 금지. 완료 파일과 미검증 항목만 10줄 내 결과서 ops/dispatch/2026-11-18-stage25/claude-story24-integration-result.md에 남긴다. commit/push는 Astra.

소유: Kitchen34PlayController.ts, Kitchen34InteractiveScene.ts, 필요한 Story16PlayableApp.ts 및 작은 공통 코스 어댑터 신규 모듈. 기존 1-6/1-1~1-5/2-1~2-3, 1~4인, 맵 이동·시뮬레이션 단일 tick을 보존. 필요 이상 전체 리팩터링하지 않는다. 새 코스가 기존 부리토 엔진을 실제 사용하도록 연결하는 것을 우선한다.

분리 소유: Gemini가 Story24KitchenCourse.ts/Story24FloorGeometry.ts를 작성 중이다. 이 두 파일과 Story24KitchenLayout.ts는 수정하지 않는다. Gemini 예정 exports: STORY24_STATIONS(readonly Kitchen34StationPlacement[], world 좌표), STORY24_COLLISION_BOXES(StaticBoxXZ[]), isStory24PositionWalkable(x,z,radius?), getStory24SpawnForIndex(index), 제목/recipe IDs/return/stand metadata. API 차이가 필요하면 Astra에게 짧게 알려 조율한다. Gemini 완료를 기다리며 중앙 분기·scene 연결 등 독립 부분을 먼저 작성한다. OMH Story24MineVisual.ts는 완료됐고 readonly: new Story24MineVisual(), root/leftLedgeGroup/rightLedgeGroup/bridgeGroup, setAtmosphereTime(simulationSeconds), dispose(). Copilot은 CampaignLevelCatalog/KitchenCampaignRound/prototype.html 소유, 240초 DEV 라운드 및 진입을 연결한다. 캠페인/런처/visual/코스데이터를 대신 수정하지 않는다.

레퍼런스는 같은 폴더 story24-reference-notes.md와 Story24KitchenLayout.ts. 두 고정 돌바닥 center x±2.8, z0, 각각3.5x6.3. 아래다리 center(0,2.8),2.1x.7. 실제 보행은 두 ledge+bridge union만, 사이 빈틈/배경 철로는 제외한다. 다리 접합부 가짜 막힘이 없도록 순수 walkability 함수를 소비한다. 낙하/리스폰을 이번에 새로 추측해 추가하지 않는다. station collider/배우 충돌/원래 폭과 radius를 사용한다. 2명의 영상 스폰은 둘 다 왼쪽, 3/4명은 오른쪽 DEV 좌표. getStory24SpawnForIndex를 실제 배우별 스폰/재시도에 적용한다.

레시피 base.burrito.beef와 base.burrito.mushroom. 왼쪽 버섯/또르띠야, 냄비2, 배식+더러운접시반환, 초기접시3. 오른쪽 고기/쌀, 팬2, 도마2, 싱크, 소화기, 쓰레기통, 초기접시1. 기존 재료/용기·완성 부리토 렌더링을 그대로 연결. 냄비의 삶은 쌀, 팬조리 고기/버섯과 또르띠야 조합, 배식과 지속 주문, 씻은접시 재사용이 해당 코스에서 작동하게 구현한다. 레시피 데이터 자체는 기존 정의를 재사용한다.

STORY24_PLATE_RETURN_ID / STORY24_EXTINGUISHER_STAND_ID를 사용하고 기존 불·소화기·쓰레기·보유/작업 actor context 연결을 빠뜨리지 않는다. 모든 위치는 world 좌표이며 고정 주방이다. 시각 배경은 scene dispose 및 코스 전환 때 정리하고 atmosphere는 기존 sim 시간으로만 갱신한다. WORLD 재료 착지/throw void 정책은 walkable union과 기존 동작으로 연결한다. 신규 RAF/timer/audio 금지. 코스 movement/view bounds와 snapshot title/active recipe/실제 화면 진입을 연결한다. 4인 roster를 2명으로 되돌리지 않는다. 보호 잠금/수락 상태/원작 별점·해금 값 변경 금지. 결과는 구현 완료 / 검증 대기.
