# Claude Opus — 두 셰프·배낭·스모어 완성품 (구현 완료 / 검증 대기)
- 변경: `Story16PlayableApp.ts`(셰프 슬롯 2개·KitchenChefRoster·V 전환·비활성 셰프 대기/충돌체), `Kitchen34PlayController.ts`(활성 actorId 전환, 셰프별 손·장작·소켓·자세, 배낭 꺼내기, 스모어 variant 판정, 장작 FX emit), `Kitchen34InteractiveScene.ts`(셰프별 들기 소켓, 셰프별 장작 표시, 배낭 표시, KitchenSmoreVisual·KitchenWoodChopFx 연결), `kitchen-simulation.ts`(`pickupFromMobileSupply`), `KeyboardInput.ts`(V=`switch_chef`), `FubukiVerificationPanel.ts`(셰프·배낭 안내 1줄).
- 진입: `?mode=kitchen34&course=course_dlc_campfire_smores`. 주방 모드에서 chef_1(파랑)과 chef_2(빨강, 같은 셰프 템플릿) 두 명이 보인다. **V**로 조작 셰프를 바꾸며, 각 셰프의 위치·방향·손 음식/용기·장작은 따로 유지된다. 비활성 셰프는 그 자리에서 대기하며 충돌체가 된다.
- 배낭: 모닥불 코스에서 chef_2가 마시멜로 배낭(개발 재고 6)을 등에 멘다. chef_1이 chef_2에게 1.2m 안에서 마주 보고 **Space**를 누르면 마시멜로 1개가 빈손에 들어온다(음식 엔티티로 생성). 착용자 본인, 손에 음식·용기·장작·풀무가 있으면 거부.
- 스모어: 접시에 크래커 + 모닥불에서 구운 마시멜로가 있으면 KitchenSmoreVisual이 표시된다(plain/chocolate/banana/chocolate_banana, 접시 내용물 기준이며 주문 판정과 별개). 접시 들기·내려놓기에 따라가고, 제출하거나 엔티티가 제거되면 해제된다.
- 장작 손질대에서 C를 누를 때마다 KitchenWoodChopFx.emit을 호출하고, 기존 프레임 dt로 update하며, 코스 해제 시 dispose한다.
- 한계: 배낭 GLB가 없어 절차 표시다. KitchenBackpackSupply는 capacity null이거나 reset() 이후 재고가 null이라 꺼낼 수 없어서, 코스마다 새 인스턴스(재고 6)를 쓴다. 비활성 셰프의 들기 자세 애니메이션, 배낭 꺼내기 전용 동작, 셰프 간 넘겨주기는 미구현이다. 테스트·타입 검사·빌드는 실행하지 않았다.
