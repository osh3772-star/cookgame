# Story 4-1 통합 결과 (구현 완료 / 검증 대기)

- 상태: **구현 완료 / 검증 대기** (`AGENTS.md` 및 지침에 따라 타입 검사·테스트·린트·빌드·브라우저 QA·커밋 미실행)
- 코스 ID / 제목: `course_story_4_1_traffic_sushi` (`story-4-1`) / `스토리 4-1 · 교통 체증 스시`
- 수정 파일:
  - `src/visual/campaign/CampaignLevelCatalog.ts`: `story-4-1` (`candidate`) 및 `/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_1_traffic_sushi&quality=low` 등록
  - `src/visual/campaign/KitchenCampaignRound.ts`: `STORY41_DURATION_SECONDS_DEV = 180` 및 180초 일반 카운트다운 분기(`story-4-1`) 추가
  - `src/visual/kitchen/Kitchen34PlayController.ts`:
    - `course_story_4_1_traffic_sushi` 프리셋 등록 (`STORY41_RECIPE_IDS` 5종: `base.sashimi.fish`, `base.sashimi.shrimp`, `base.sushi.cucumber`, `base.sushi.fish`, `base.sushi.mixed`, `requiresWashOnReturn: true`, `STORY41_STATIONS_DEV` / `STORY41_COLLISION_BOXES_DEV` / `STORY41_DOUBLE_SPAN_STATION_HALF_XZ_DEV`, 소화기 거치대 `s41_right_extinguisher_stand`, 스폰 `STORY41_SPAWN_POSES_DEV`, 투척 클램프 `STORY41_THROW_BOUNDS_DEV`)
    - 고정 바닥 Union 보행 판정(`leftKitchen ∪ rightKitchen ∪ roadway ∪ southAccess`, 이음새 `x = ±2.1`, `z = 3.5` 개방 및 외곽 비바닥 모서리 차단) 및 코너 낙하 투척 손실(`abyss`) 처리
    - `Story41StreetTrafficController`(`STORY41_TRAFFIC_LANES_DEV`) 연동: 단일 시뮬레이션 `dt`로 차량 이동/접촉 스윕, 충돌 시 과도 작업·대시 취소, 넉백/경직/무적 상태에 따른 이동/상호작용 차단(`canActorMove`/`canActorInteract`) 및 스핀·랜딩 포즈 동기화(`chefPoses`/`pendingRiderPoses`), 소지품 유지(`preserved`)
    - 상향 재료 벨트(`Story41IngredientSupply`: `leftSupply` `rice`/`nori`, `rightSupply` `fish`/`shrimp`) 연동: 단일 `dt`(`update(dt)`), 리셋(`reset()`), 스냅샷(`getSnapshot()`), 및 상호작용 범위(`1.65`) 내 `tryPickup(id, accept)` 콜백에서 `pickupFromMobileSupply` 성공 시에만 토큰 소멸(거부 시 `false` 반환으로 토큰 보존)
    - `Kitchen34InteractiveScene` 계약(`setStory41CourseActive(active)` 및 `setStory41State(vehicles, items, elapsedSeconds)`) 호출 연동
    - `getStory41Snapshot()` 및 `configureActorRoster()` / `dispose()` 정리
    - (병행 지시 반영) Surf Kevin 1(`course_dlc_kevin_shuttle`): `findNearestStation()`의 셔틀 분기를 `shuttleReachableStationsAt(chefX, chefZ, this.shuttleState.getSnapshot())`로 연결하고 `selectCoursePreset()`의 시작 스테이션 등록(`shuttleCourseInteractiveStationsAt(SHUTTLE_PLATFORM_CONFIG_DEV.from.z)`) 유지
  - `src/visual/story16/Story16PlayableApp.ts`:
    - `canKitchenChefMove`/`canKitchenChefInteract`에서 `kitchen34Controller.canActorMove`/`canActorInteract` 우선 확인(솔로 및 1~4인 로컬 코옵 넉백·경직 입력 차단)
    - `applyPlatformRiderPoses()`에서 Story 4-1 차량 충돌 포즈·트랜지언트 액션/대시 중단·비활성 셰프 충돌 박스 갱신
    - `placeExtraKitchenChefs()`에서 Story 4-1의 `chef_3`/`chef_4` 우측 주방 스폰 유지
    - `executeInteract()`에서 `pickup_mobile_supply` 시 인근 작업대로 강제 회전 생략 및 `pickup` 모션 재생
- 원작 근거 vs DEV 정책(`story41-reference-notes.md` 기준):
  - 원작 관찰: 180초 일반 카운트다운, 좌/우 고정 주방과 도로, 5종 주문(`sashimi.fish`/`shrimp`, `sushi.cucumber`/`fish`/`mixed`), 우측 더러운 접시 회수 → 좌측 싱크 세척, 붉은 소화기, 좌 `rice`/`nori`·우 `fish`/`shrimp` 벨트, 초록 북행/파랑 남행 차선
  - 명시적 DEV(미실측): `Story41KitchenLayout`/`Course` 좌표·치수·벨트 높이(`0.18`)·벨트 주기(`3.6s`/`6.8s`)·차량 주기, 및 `Story41StreetTrafficController` 충돌 결과 정책(원작 충돌 결과 미확인으로 넉백 `0.35s`/여유 `0.35`/경직 `0.9s`/무적 `1.5s`/스핀 `2π`/소지품 유지 정책을 DEV로 적용)
- 후부키 QA 검수 항목:
  1. `tsc`/린트/테스트 및 캠페인 메뉴/`?mode=kitchen34&course=course_story_4_1_traffic_sushi` 부팅·180초 타이머·5종 레시피·우측 반납→좌측 싱크 세척·오이 상자·소화기 확인
  2. 좌(`rice`/`nori`)·우(`fish`/`shrimp`) 벨트 이동 토큰 상한(벨트당 최대 2개)·안정 ID·`pickupFromMobileSupply` 1회성 집기(빈 손/가득 찬 손/인근 작업대 경쟁)·일시정지 시 벨트·차량 동결 확인
  3. 북행/남행 양 차선 차량 충돌(정지/이동/고속 횡단), 넉백·경직 중 조작 차단·소지품 유지·동일 차량 중복 피격 방지·재시도 리셋 확인
  4. 솔로(`V` 전환) 및 로컬 코옵(P1~P4: 좌/우 주방 초기 배치, 동시 도로 횡단 및 개별 피격 격리) 및 Copilot `Kitchen34InteractiveScene`의 `setStory41CourseActive`/`setStory41State` 연결 상태 확인
  5. (병행 지시) Surf Kevin 1(`course_dlc_kevin_shuttle`): 시작 스테이션 등록 유지 및 이동 발판 도크/데크 도달 범위에 따른 `shuttleReachableStationsAt` 상호작용 대상 필터링 확인
