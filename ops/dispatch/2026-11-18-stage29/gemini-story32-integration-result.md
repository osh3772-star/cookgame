# Stage 29 — Story 3-2 플레이 가능 통합 보고

- **상태**: `구현 완료 / 검증 대기`
- **Task ID**: `task_0593a8ef1fad`
- **Dispatch ID**: `ctx_32df4a277571`
- **코스 ID**: `course_story_3_2_castle_portal_burger` (`story-3-2` · `스토리 3-2 · 성 내부 포털 버거 주방`)

---

## 1. 실제 변경·생성 파일 (단독 소유 및 허용 통합 범위)

1. `src/visual/levels/Story32KitchenCourse.ts` (최종 관찰 보정 반영)
2. `src/visual/levels/Story32FloorGeometry.ts` (신규 — 섬/교대 다리 보행 판정·디딤판 높이·DEV 안전 복귀)
3. `src/visual/levels/Story32CastleVisual.ts` (신규 — 절차적 성·3섬·심연·4개×2 디딤판·벽/창/횃불·포털 앵커)
4. `src/visual/campaign/CampaignLevelCatalog.ts` (`story-3-2` 후보 및 실행 경로 등록)
5. `src/visual/campaign/KitchenCampaignRound.ts` (`STORY32_DURATION_SECONDS_DEV = 240`, 라운드 시작 즉시 일반 카운트다운)
6. `src/visual/kitchen/Kitchen34InteractiveScene.ts` (`Story32CastleVisual` 장착·다리 스냅샷·포털 플래시·정리/dispose)
7. `src/visual/kitchen/Kitchen34PlayController.ts` (프리셋·스테이션·충돌·청결 반환 `requiresWash=false`·4인 스폰·교대 다리·양방향 포털·안전 복귀·스냅샷)
8. `ops/dispatch/2026-11-18-stage29/gemini-story32-integration-result.md` (본 결과 보고서)

> **수정 금지 준수**: `Story32BridgeMotion.ts`, `Story32PortalTransit.ts` (Copilot), `Story32PortalVisual.ts` (Hermes 예약 — 미생성 상태), `Story16HudOverlay.ts`, 오디오, 엔진 레시피 정의, `Story31*`, `AGENTS.md` 보호 파일, 에셋 파일은 수정하지 않았습니다.

---

## 2. 핵심 구현 및 DEV 동작 정책 요약

- **최종 관찰 보정 (`Story32KitchenCourse.ts`, `KitchenCampaignRound.ts`, `Kitchen34PlayController.ts`)**:
  - 싱크 없음 확정 → `STORY32_REQUIRES_WASH_ON_RETURN = false`, `STORY32_PLATE_RETURN_MODE = 'clean_return_dev'`, `s32_plate_return`에서 Story 2-2와 동일한 무세척 깨끗한 접시 반환 (`returnDelayTicks = 4` DEV).
  - 타이머: `STORY32_ROUND_DURATION_SECONDS_DEV = 240` (`04:00` READY), `startTimerOnFirstServe` 미사용(라운드 시작부터 일반 카운트다운, `03:42` 시점 score 0 일치).
  - 레시피/설비: `base.burger.basic`, `base.burger.cheese`, `base.burger.cheese_lettuce` (토마토 없음), 팬 4 / 초기 접시 4 / 도마 3, 양상추·빵·소고기·치즈 상자. 우측 붉은 물체는 `extSlotDev` (`DEV fire-extinguisher placement, original red object function unconfirmed`)로 분리.
- **교대 4디딤판 다리 & 보행 (`Story32FloorGeometry.ts`, `Kitchen34PlayController.ts`)**:
  - Copilot의 `getStory32BridgeSnapshot(simSeconds)`(`hold=20s, transition=2s, closedGap=1s`, 초기 `left` 열림 DEV)를 단일 클록으로 소비해 충돌 보행 가능 여부와 `Story32CastleVisual` 디딤판 높이(`story32BridgeStoneStates`)를 동기화.
  - 다리가 닫혀 있을 때 틈(`[-4.2,-2.8]`, `[2.8,4.2]`) 진입 차단.
  - **DEV 안전 복귀**: 다리 수축 시 다리 위 셰프는 소지 물품을 그대로 유지한 채 직전 유효 고정 섬 위치(`story32LastValidIslandPoses`, 충돌 시 인접 안전 지점 탐색 `resolveStory32SafeIslandReturnPose`)로 복귀. 닫히는 다리 위 바닥 재료는 새 엔티티 복제 없이 기존 항목을 가장 가까운 섬 입구로 이동(`resolveStory32SafeFloorItemReturnXZ`). 일시정지(`dt<=0`) 시 시계·포털 정지, 재시작(`retry`) 시 전 상태 초기화.
- **양방향 포털 (`Story32PortalTransit`, `Kitchen34PlayController.ts`)**:
  - `Story32PortalTransit` 실제 export를 그대로 소비(`cooldownSeconds=1` DEV, 양쪽 입구 이탈 시 재무장). 반대편 출구가 다른 셰프로 점유된 경우(`dist < 0.65`) `reject`, 비어 있으면 `commit` 후 셰프를 `exitPose`(남향 `+Z`, `y=0`)로 이동하며 `ACTOR_HAND` 소지 물품을 유지.
- **비주얼 & 미결 항목 (`Story32CastleVisual.ts`, `Kitchen34InteractiveScene.ts`)**:
  - 타일 3섬·심연 글로우·4×2 디딤판·포털 앵커 등 게임플레이 요소는 상시 유지하고, `Story32CastleAssetLoader`(`loader.root` 부착 후 `load()` 1회 호출, `onLoaded` 시 장식용 `fallbackBackdropGroup`만 숨김, 실패/부재 시 절차적 성벽/창/식당 폴백 유지, 자체 RAF/타이머 없음)를 연동했습니다. (`Story32CastleAssetLoader.ts` 미수정.)
  - **Hermes 예약 `Story32PortalVisual.ts` 보류**: 파일이 아직 존재하지 않아 정적 `import`를 넣지 않았고, 대신 북쪽 벽 포털 중심(`left (-5.25, 0, -2.55)`, `right (5.25, 0, -2.55)`, `+Z` 정면, `y=0`)에 임시 아치/스월과 `attachPortalVisuals(left, right)` 슬롯을 준비했습니다. `Story32PortalVisual.ts` 도착 후 `Kitchen34InteractiveScene.buildStory32Layout()`에서 `visual.attachPortalVisuals(new Story32PortalVisual(), new Story32PortalVisual())`를 연결하면 됩니다.

---

## 3. 검증 미실행 안내 및 후부키(Fubuki) QA 체크리스트

- **검증 미실행**: `AGENTS.md` 및 지침에 따라 타입 검사(`tsc`), 단위 테스트, 린트, 빌드, 브라우저 QA, 해시 확인은 실행하지 않았습니다.
- **후부키 QA 권장 확인 항목**:
  1. 캠페인 선택(`월드 3 > story-3-2`) 및 `?mode=kitchen34&course=course_story_3_2_castle_portal_burger` 진입, 솔로/`players=2|3|4` 스폰(모두 중앙 섬 겹침 없음), 일시정지/재시작 초기화.
  2. `04:00` READY → 시작 즉시 타이머 일반 카운트다운 진행(배식 전 감소), `base.burger.basic`/`cheese`/`cheese_lettuce` 조리(양상추/고기 썰기·팬 4 굽기·접시 조합) 및 우측 배식구(`s32_serving`) 점수 반영.
  3. 우측 보라 패드(`s32_plate_return`)에 **싱크 없이** 깨끗한 접시 반환(`requiresWash=false`), 포털을 통한 접시·재료 소지 양방향 이동 및 출구 점유 시 차단(`reject`) / 재진입 동작.
  4. 좌↔우 4디딤판 교대 상승·하강 동기화, 닫힌 틈 진입 차단, 닫히는 다리 위 셰프·바닥 재료의 DEV 안전 복귀(공중 부양 없음, 소지품 유지, 재료 비복제), 틈 너머 투척 낙하 처리.
  5. Hermes `Story32PortalVisual.ts` 연결 후 포털 +Z 방향·바닥 `y=0`·`flashTransit`·코스 전환/종료 시 `dispose()` 정리 확인.
