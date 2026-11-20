# Story 3-3 구현 통합 결과

- 상태: 구현 완료 / 검증 대기 (AGENTS.md에 따라 타입검사·테스트·린트·빌드·브라우저 QA 미실행)
- 신규 파일: `src/visual/levels/Story33IngredientOrbit.ts`, `src/visual/levels/Story33FloorGeometry.ts`, `src/visual/levels/Story33CastleVisual.ts`
- 수정 파일: `src/visual/campaign/CampaignLevelCatalog.ts`, `src/visual/campaign/KitchenCampaignRound.ts`, `src/visual/kitchen/Kitchen34InteractiveScene.ts`, `src/visual/kitchen/Kitchen34PlayController.ts` (`Story33KitchenLayout.ts`·`Story33KitchenCourse.ts`·`Story16PlayableApp.ts`·`Story32*`·`ChefFallState`·오디오·레시피 엔진 미수정)
- 공전 API (`Story33IngredientOrbit.ts`): 단일 시뮬레이션 초 시계 기반 `Story33IngredientOrbit`(`reset()`, `update(dtSec)`, `getSnapshot()`), 순수 평가 `getStory33OrbitSnapshot()`, 공유 변환 `story33StationsWithOrbit()`·`story33OrbitCollisionBoxes()`. `dt<=0` 시 정지, `t=0` 리셋.
- DEV 공전 정책 (`STORY33_ORBIT_TIMINGS_UNMEASURED = true`): Layout 피벗 `(0,0)`·반경(`inner 0.7`, `outer 2.1`) 기준 `s33_plate_center`·`s33_pad_north/east/south/west`는 완전 고정, 재료 상자 4개만 수직(`rotationY=0`) 평면 공전. 내측(소시지/`pepperoni`·도우) 시계방향 `+90°`(hold 42s/turn 4s DEV), 외측(토마토·치즈) 반시계방향 `-90°`(hold 14s/turn 4s DEV).
- 바닥·오븐 알코브·접촉 해소 (`Story33FloorGeometry.ts`): `STORY33_FLOOR_RECTS_DEV` 합집합 walkability·비행 착지 검사, 내측 입구(`±4.2..±5.2`)를 연 석재 알코브 칸막이 `STORY33_ALCOVE_PARTITION_COLLIDERS_DEV` 추가. `resolveStory33CratePushStep()`이 `<=0.04s` 서브스텝으로 4상자 스윕 충돌 시 셰프를 고정 벽/바닥 밖으로 끼이지 않게 밀어냄.
- 씬·코스 통합 (`Kitchen34InteractiveScene`, `Kitchen34PlayController`, `KitchenCampaignRound`, `CampaignLevelCatalog`): `course_story_3_3_castle_orbit_pizza` (`base.pizza.cheese`, `base.pizza.pepperoni`), 240s 정상 카운트다운, `requiresWashOnReturn=true`, 1~4인 스폰·시야/이동 경계·스냅샷(`story33`) 연결, 우상단 붉은 물체는 `unclassified_red_prop_dev_slot` 표기를 유지한 채 DEV 소화기 슬롯으로 동작.
- `Story32PortalVisual.ts` 상태: `Kitchen34InteractiveScene.ts` 편집 직전 확인 기준 `src/visual/levels/Story32PortalVisual.ts` 파일 미존재로 첨부 보류(Story 3-2 폴백 포털 유지).
- 후부키 검증 대기: 타입검사/유닛테스트/린트/브라우저에서 내외측 공전 방향·상자 내용물 추종·스윕 충돌·알코브 오븐 도달·반환 세척·1~4인 스폰 확인 필요.
