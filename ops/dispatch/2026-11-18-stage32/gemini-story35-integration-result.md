# Story 3-5 중앙 통합 결과 (중앙 코드 완료 · Story35RiverVisual 연결 대기 / 검증 대기)

- 상태: **구현 완료 / 검증 대기 (비주얼 연결 대기)** — 중앙 로직·스테이션 마운트 완료, `Story35RiverVisual` 미완성으로 플레이스홀더 유지(시각적 플레이 완성 미주장 · 미해결 import 없음 · `AGENTS.md`상 QA 미실행)
- 코스 ID / 제목: `course_story_3_5_river_raft_fried` / `스토리 3-5 · 강 위의 튀김 주방`
- 수정 파일:
  - `src/visual/campaign/CampaignLevelCatalog.ts` (`3-5` `candidate` 엔트리 · `launchPath` 등록)
  - `src/visual/campaign/KitchenCampaignRound.ts` (`STORY35_DURATION_SECONDS_DEV = 240`, 일반 카운트다운 분기)
  - `src/visual/kitchen/Kitchen34InteractiveScene.ts` (`story35CourseGroup`, `STORY35_LOCAL_STATIONS_BY_RAFT` 뗏목별 장착, `s35_fryer_serving`/`s35_prep_sink` 더블스팬, `prep` 뗏목 소화기 거치대 `[-2.8, -1.4]` 장착, `Story35RiverVisual` 계약 기반 플레이스홀더 연결)
  - `src/visual/kitchen/Kitchen34PlayController.ts` (`<=0.04s` 단일 시뮬레이션 클럭 서브스텝, 접지 셰프 `fryer`/`prep` 뗏목 소속 추적·캐리, 중앙 결합부 통과 및 분리 시 입수 낙하(`ChefFallState` `'water'`), 1회성 소지품 소실·용기 복구 대기·`findStory35SafeSpawnPose` 복귀 예약, 투척 `story35_raft_fryer`/`story35_raft_prep` 바인딩 및 강물 손실, 이동 중 소화기/스테이션 상호작용, `getStory35Snapshot`)
  - `src/visual/story16/Story16PlayableApp.ts` (`placeExtraKitchenChefs` 스폰 보존, 셰프별 `isCoursePositionWalkableFor`/`resolveCourseMovementForActor`/입수 비주얼 연동)
- DEV 정책(미실측): `Story35RaftMotion`(교환 44초/왕복 88초), 240초 제한시간, `s35_prep_north_counter_1` 소화기 거치대(`[-2.8, -1.4]` on `prep`), `KITCHEN_HAZARD_RECOVERY_DELAY_TICKS_DEV=4`, `CHEF_FALL_CONFIG_DEV`, `STORY35_WALK_FOOTPRINT_RADIUS_DEV=0.16`
- 외부 의존성 보고: `src/visual/levels/Story35RiverVisual.ts`는 현재 `hermes-story35-river-visual-result.md` 미작성 WIP 상태로 누락된 import(`STORY35_RAFT_INITIAL_OFFSETS_DEV`, `STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV`) 및 `_waterMat.offset` 타입 오류가 있어 미해결 import 없이 계약형 플레이스홀더(`createStory35PlaceholderRiverVisual`)로 연결함
- 후부키 QA 검증 항목:
  1. `Story35RiverVisual` 연결 완료 후 `tsc`/린트/테스트 및 240초 카운트다운, `base.fried.chicken`/`potato`/`combo` 3종 조리·배식·더러운 접시 싱크 세척 확인
  2. `fryer` 북측 경유 양방향 교대, 일시 중앙 결합 시 빈 손/접시 이동, 분리 직전·수면 추락 시 1회 소실 및 점유 회피 안전 복귀 확인
  3. 투척 착지 뗏목 추적·수면 손실, 이동 중 소화기 픽업/반납/바닥 드롭·화재 진압, 솔로(`V`) 및 로컬 코옵 P1~P4 동반 탑승·충돌 클램프 확인
