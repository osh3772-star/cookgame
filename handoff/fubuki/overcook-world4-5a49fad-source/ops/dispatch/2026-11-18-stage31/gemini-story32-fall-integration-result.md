# Story 3-2 낙하 · 지연 리스폰 · 소지품 유실/복구 통합 결과

- 상태: 구현 완료 / 검증 대기 (AGENTS.md에 따라 타입검사·테스트·린트·빌드·브라우저 QA 미실행)
- 수정 파일: `src/visual/levels/Story32FloorGeometry.ts`, `src/visual/kitchen/Kitchen34PlayController.ts`, `src/visual/kitchen/Kitchen34InteractiveScene.ts`, `src/visual/story16/Story16PlayableApp.ts` (`ChefFallState.ts`·`kitchen-simulation.ts`·`Story32PortalVisual.ts`·`KitchenVisualBridge.ts`·`Story34*`·오디오·레시피 미수정)
- 액터별 `ChefFallState` (`story32FallStates`): 단일 `advanceStory32Course(dtSec)`에서 `dt<=0` 정지 공유 틱으로 1~4인 모두 구동(`CHEF_FALL_CONFIG_DEV` 미측정 DEV 타이밍 표기). 교대 다리 지지 상실 시 Bounded XZ 속도로 `'falling'` 진입 후 `'awaiting_respawn'` 숨김 대기.
- 단발 소실/툴 정리: `consumeFallStartEvent()` 1회 소비 시 workHold·대시·애니메이션·선택(`findNearestStation=null`)·풀무/DEV 소화기를 정리하고, 손 스냅샷 ID/revision 검증과 함께 `KitchenSimulation.loseActorHeldEntity(actorId, 'abyss', expected)` 호출(`policy.hazardRecoveryDelayTicks = KITCHEN_HAZARD_RECOVERY_DELAY_TICKS_DEV (4)`).
- 렌더러 정리 (`Kitchen34InteractiveScene`): `syncSnapshot()`에서 `'HAZARD_RECOVERY'` 및 `'CONSUMED'` 스킵 + `releaseEntry()` `removeFromParent()` 추가로 원점 `[0, 1.05, 0]`·소켓 잔류/재생 방지(복구 완료 시 원 스테이션 재표시).
- 닫히는 다리 위 바닥 아이템: `resolveStory32SafeFloorItemReturnXZ` 대신 `loseWorldIngredient(..., revision)` + `removeFloorItem()` 호출(재사용 용기 존재 시 `reportVesselDropped` 라우팅, 비행 중 투척물은 기존 void 판정 유지, 소실 아이템 부활 없음).
- 안전한 nullable 리스폰 (`findStory32SafeRespawnPose`): 고정 섬 합집합·스테이션 충돌·포털 트리거 제외·생존/복구 액터 점유 검사 엄격 적용(`null` 시 대기 유지, 수락 즉시 점유 예약).
- 입력·충돌·포털 가드 (`Kitchen34PlayController` / `Story16PlayableApp`): `canActorMove`/`canActorInteract`/`getChefFallState` 및 `Kitchen34Story32Snapshot` (`fallStates`, `hazardRecoveryDelayTicks`, `pendingHazardRecovery`)로 이동/대시/상호작용/작업/던지기/캐치/포털 제어, 낙하·숨김 액터 충돌·포털 출구 막힘 제외(복구 중 가시 액터는 스폰 점유 유지), 코스 전환/재시작/dispose/로스터 이탈 시 상태·아바타 `visible`/`y` 복원.
- 포털 비주얼 부착: `Story32PortalVisual.ts` 완료 확인 후 `Kitchen34InteractiveScene.buildStory32Layout()`에서 `visual.attachPortalVisuals(new Story32PortalVisual(), new Story32PortalVisual())` 연결.
- 후부키 검증 대기: 타입검사/테스트/린트/브라우저에서 다리 붕괴 낙하(1~4인)·재료 소실/용기 `HAZARD_RECOVERY` 원위치 복구·바닥 재료 유실·만석 대기/동시 리스폰 비겹침·포털/입력 차단 확인 필요.
