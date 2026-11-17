# 구현: 기존 스토리 1-6에 두 셰프 교대 플레이

Claude Opus 기존 세션/모델을 유지한다. 후부키 검수 대기와 무관하게 실제 구현을 이어간다. `be7298e` 이후 현재 main을 기준으로 한다. 기존 Gemini 1-6 맵과 balloon→balloon_storm→descent→sushi_restaurant_after_crash 흐름을 보존하며 주방 모드에만 있는 두 셰프 교대 조작을 원래 1-6에도 연결한다.

독점 수정: `src/visual/story16/Story16PlayableApp.ts`, `Story16StateEngine.ts`, `story-1-6-types.ts`, `Story16HudOverlay.ts`, `Story16StageSceneBuilder.ts`, 필요한 신규 story16 도우미. 다른 kitchen 파일 변경이 필요하면 먼저 범위를 보고한다. 결과는 `ops/dispatch/2026-11-17-stage7/claude-story16-two-chefs-result.md` 10줄 이내.

- 두 셰프를 원래 1-6에서도 실제 표시하고 V로 교대한다. 현재 주방 전용 chefSlots/roster를 재사용하거나 공통화하되 기존 kitchen34 전환을 깨지 않는다. 선택하지 않은 셰프는 위치·방향과 손 물건을 유지한다. 기본 지도/셰프 에셋 원본 수정 금지.
- Story16StateEngine의 단일 heldItem을 셰프별 상태로 확장한다. 현재 호출자가 쓰는 getHeldItem/상호작용/snapshot은 활성 셰프 기준으로 호환하고, 개별 셰프 손 조회와 활성 actor 전환 API를 제공한다. 같은 접시/음식을 두 명에게 중복 제공하지 않는다. 배열/접시 내용물은 참조 공유로 복제되지 않도록 소유를 유지한다.
- 단계 전환에서 주문·시계·점수는 기존 정책대로 유지한다. 두 셰프의 손 물건도 유지하며 새 맵의 유효 바닥에 겹치지 않는 시작 위치로 옮긴다. 비활성 셰프도 실제 손 소켓에 물건이 보이고 들기 자세가 유지되도록 기존 asset/animation을 연결한다. 새 리그 제작은 후부키 영역이므로 금지.
- 새 프리셋/리셋은 두 손과 선택을 일관되게 초기화한다. Story↔kitchen34 전환에 각 엔진의 물건을 섞지 않는다. 입력/애니메이션은 기존 dt 루프에 연결하며 새 타이머/RAF 금지.
- Gemini가 별도 `src/visual/fx/ChefSelectionMarker.ts`를 구현한다. API `class ChefSelectionMarker { readonly root: THREE.Group; constructor(); setTarget(target: THREE.Object3D|null):void; update(deltaSeconds:number):void; dispose():void; }`. root를 world scene에 붙이고 active chef actorRoot를 target으로 지정, 기존 프레임에서 update, 종료시 dispose. 실제 파일이 도착하면 연결하고, 없으면 핵심 구현을 계속 진행한다. 이 모듈 파일은 수정하지 않는다.
- HUD에는 현재 셰프와 V 교대 조작이 이해되는 짧은 안내만 추가한다. 원작 정밀 수치/자동 추락 타이밍/R40/수락 상태 변경 금지. 셰프 간 직접 건네주기는 이번 범위가 아니다.
- T04/T05·Stage2 수락 잠금, index.html/src/main.ts/AssetStore.ts/contracts-bridge.ts/KitchenFxSystem.ts/SceneHost.ts 및 고정 3파일·ops/project-state.json·ops/runs/** 변경 금지. 기존 타인 변경 보존.

테스트/타입체크/린트/빌드/브라우저 QA/코드 검토 루프 없이 구현한다. '구현 완료 / 검증 대기'와 실제 변경 파일·한계만 짧게 보고하고 worker_done. commit/push는 Astra.
