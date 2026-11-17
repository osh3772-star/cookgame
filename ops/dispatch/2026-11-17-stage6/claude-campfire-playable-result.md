# Claude Opus — 모닥불 플레이 코스 (구현 완료 / 검증 대기)
- 변경: `kitchen-catalog-data.ts`(스모어 초콜릿·바나나 후보, needs_measurement), `kitchen-simulation.ts`(campfire·wood_supply·wood_chop_block, campfire=grill 공정), `Kitchen34InteractiveScene.ts`(코스 전용 배치·KitchenCampfireVisual·wood_log GLB 장작 표시), `Kitchen34PlayController.ts`(코스·장작·연료·조리 연결), `Story16PlayableApp.ts`(코스별 충돌체), `FubukiVerificationPanel.ts`(모닥불 상태·안내 1줄).
- 코스: `?mode=kitchen34&course=course_dlc_campfire_smores`, 또는 패널 코스 선택 "DLC 모닥불 · 스모어 2종". 중앙에 모닥불(0,1.25), 장작 공급대(-1.6,-0.6), 손질대(1.6,-0.6)가 생기고 다른 코스에서는 없다.
- 장작: 공급대 Space로 통나무 집기 → 손질대 C×3(손질 장작) → 모닥불 Space로 `CampfireFuelModel.insertFuel`. 수락될 때만 장작을 소모하고, 통나무를 넣으면 거부한다. 장작을 들고 있는 동안 음식·풀무는 집을 수 없고, 반납은 공급대 Space.
- 조리: 크래커를 접시에 담고, 마시멜로를 모닥불 위 `campfire_rack_1`(grill_rack GLB)에 넣으면 연료가 있을 때만 굽는다(grill). 연료가 떨어지면 가열률 0으로 진행을 보존한 채 멈추고, 다시 넣으면 재개한다. 랙 → 접시로 옮기고 손질한 초콜릿·바나나를 더해 제출한다.
- 연료와 시각: 프레임 dt로 연료를 소모하고 `KitchenCampfireVisual.setState/update`를 갱신한다(새 루프 없음). 코스 전환 시 장작 리셋·연료 새로 만들기·배치 생성/해제, 모드 이탈 시 장작 반납, dispose 시 정리.
- 수치: 손질 3회, 연료 상한 4, 연소 0.05/s, 가열률 1은 모두 development-playable 미측정값(M-DLC-02)이다. 그릴·풀무와는 별개의 열원이다.
- 남은 것: Gemini KitchenSmoreVisual로 완성품 표현 연결, 장작 손질 전용 애니메이션·FX, 모닥불 화재 확산 규칙. 테스트·타입 검사·빌드는 실행하지 않았다.
