# Claude Opus — Story 1-6 두 셰프 교대 (구현 완료 / 검증 대기)
- 변경: `Story16StateEngine.ts`(셰프별 손 슬롯 + 활성 actor, `getHeldItemFor`·`setActiveActor`·`getActiveActorId`·`getActorIds`·`resetChefHands`, 프리셋·규칙 초기화 시 두 손 비우고 chef_1 선택), `story-1-6-types.ts`(`STORY16_CHEF_IDS`, snapshot `activeActorId`·`heldItemsByActor`), `Story16PlayableApp.ts`(chef_2를 Story에서도 표시, V 교대, 단계 전환 시 비활성 셰프를 유효 바닥으로 배치하고 몸 충돌체로 사용, ChefSelectionMarker 연결), `Story16StageSceneBuilder.ts`(비활성 셰프 손 물건을 각자 carry_socket에 표시), `Story16HudOverlay.ts`(현재 셰프·V 안내).
- 호환: 기존 `getHeldItem`, 상호작용, snapshot `heldItem`은 활성 셰프 기준이다. 물건은 한 손에서만 이동하며 접시 재료 배열은 기존대로 복사해 옮긴다.
- 플레이: 기본 1-6 진입 후 **V**로 chef_1(파랑)과 chef_2(빨강)를 교대한다. 비활성 셰프는 위치·방향·손 물건을 유지하고 들기 자세(carry_idle)로 대기한다. 단계 전환(1~4/자동)에서 주문·시계·점수와 두 손 물건이 유지된다.
- Story↔kitchen34: 각 엔진의 손을 따로 쓴다(V는 현재 모드의 엔진에만 적용). 주방에서 나오면 Story의 기존 선택 셰프로 돌아간다.
- 한계: 비활성 셰프는 이동·작업하지 않는다(교대 조작만). 셰프 간 건네주기는 범위 밖. 단계 전환 시 활성 셰프는 기존 위치 보존 정책을 유지한다. 테스트·타입 검사·빌드는 실행하지 않았다.
