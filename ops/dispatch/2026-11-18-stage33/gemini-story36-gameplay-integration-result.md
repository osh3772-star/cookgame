# Gemini — Story 3-6 Gameplay Integration Report

- **상태**: 구현 완료 / 검증 대기 (`AGENTS.md`에 따라 `tsc`/테스트/린트/빌드/브라우저 QA/해시 점검 및 커밋 미실행)
- **수정 파일** (소유 4개 파일만 수정, `Kitchen34InteractiveScene.ts`·공용 모듈 무수정):
  1. `src/visual/campaign/CampaignLevelCatalog.ts`: `story-3-6` (`candidate`), `스토리 3-6 · 광산 수상 주방`, `launchPath`(`course=course_story_3_6_mine_kitchen`) 등록
  2. `src/visual/campaign/KitchenCampaignRound.ts`: `STORY36_DURATION_SECONDS_DEV = 250` 연속 카운트다운(폭포 전환 중 타이머·주문·소지 유지)
  3. `src/visual/kitchen/Kitchen34PlayController.ts`: `course_story_3_6_mine_kitchen` 프리셋, `requiresWashOnReturn: false`(명시적 DEV 무세척 자동 접시 반환), `Kitchen34Story36Snapshot` (`getStory36Snapshot()`) 추가
  4. `src/visual/story16/Story16PlayableApp.ts`: `placeExtraKitchenChefs`에 Story 3-6 P1-P4 스폰 유지 추가(기존 이동/낙하/바운즈/라이더/쿼리 훅 공용 연동)
- **모션·충돌·물리 연동**:
  - 단일 공유 클럭 `<=0.04s` 서브스텝으로 `Story36RaftMotion`·`sceneView.setStory36Poses/setStory36AtmosphereTime` 구동(일시정지 시 정지)
  - `Story36FloorGeometry` 기반 union-of-discs 보행·역/작업대 충돌 회피·접촉 엣지 이동 및 그룹 델타 캐리(비접촉 강물 횡단/임의 텔포 불가, 코옵 유휴 셰프 보존)
  - 작업대 상호작용은 동일 `groupId` 제한 없이 물리 거리·현재 `workPoint`·고도 차(`<=0.25`)로 판정(B↔C 탑승, C→A 엣지 도마/접시 건네기 허용), `STORY36_DOUBLE_SPAN_STATION_HALF_XZ_DEV` 기반 배식구 양단 타겟/투척 히트박스 반영
  - 투척/낙하 재료는 `STORY36_FLIGHT_PLATFORM_IDS`(3개 안정 플랫폼 ID)로 `updateFloorPlatforms` 연동(체공 중 뗏목 델타 미상속, 물 착지 시 손실)
- **입수·소화기 DEV 정책**:
  - 지지 상실 시 `ChefFallState` `'water'`, 낙하 시작 1회 `loseActorHeldEntity` 소실/용기 복구 대기(`KITCHEN_HAZARD_RECOVERY_DELAY_TICKS_DEV`), `findStory36SafeSpawnPose`로 점유 회피 안전 복귀(`null` 시 대기)
  - `STORY36_RED_PROP_MARKER_LOCAL_DEV`(`northKitchen` `lowerRightPropSupport`)를 현재 월드 좌표로 변환해 소화기 집기/반납/바닥 뗏목 이동·입수 복구 적용(소스 프롭 정체 미확인 DEV 정책 명시)
- **Scene API / 에셋 현황**: `Kitchen34InteractiveScene.ts`에 `setStory36CourseActive`, `setStory36Poses`, `setStory36AtmosphereTime`이 이미 구현되어 누락 API 없음; `supplyPlatform`은 절차적 셸 폴백으로 플레이 가능
- **후부키 QA 요청**: TypeScript 컴파일, 250s 연속 타이머/부리토 2종/무세척 반환, B↔C 보행 및 C→A 엣지 핸드오프, 입수/소지손실/복귀/투척/소화기(DEV)/폭포 전환/P1-P4 스폰·재시작·코스 전환 검증
