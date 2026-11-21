# Claude Opus: Story 2-6 회전 광산 버거 주방 연결

2-5 완료본은 main 6b52b13에 반영했다. 다음 실제 구현을 바로 진행한다. 소유: Kitchen34PlayController.ts, Kitchen34InteractiveScene.ts, 필요 시 Story16PlayableApp.ts, 새 Story26FloorGeometry.ts. Copilot이 완료한 Story26KitchenCourse.ts/Story26KitchenLayout.ts도 이제 중앙 통합에 필요한 범위에서 인계한다. 캠페인 진입 3파일은 이미 Copilot이 작성했으므로 수정하지 않는다. 결과 ops/dispatch/2026-11-18-stage27/claude-story26-integration-result.md 10줄. 커밋/푸시 Astra. 테스트·타입 검사·린트·빌드·브라우저 QA 금지. 구현 완료 / 검증 대기로 보고한다.

원작 https://www.youtube.com/watch?v=XSjsnQftyxQ , Voxel Voice Story 2-6. 자료 C:/Users/eric5/.aside/u/0/sessions/2026-11-18_Oq3TOV2ziuOM8sCb/artifacts/overcooked2_story_2-6/README.md 및 PNG. 결과 카드로 2-6 식별. 관찰 확정: 중앙 원형 목재 바닥+철로+남북 7칸 조리대(팬3/접시4)가 함께 회전. 세로→대각선→가로, 관찰 1회는 화면 반시계 90도. 정확 주기/전체 방향 규칙/트리거는 미측정이므로 명시적인 DEV 설정 사용. 외곽 3상자 burger_bun/beef/cheese, 동쪽 도마2, 서쪽 싱크, 우하단 배식/반환은 고정. 메뉴 base.burger.basic / base.burger.cheese. 일반 안내 카드의 양상추/토마토는 추가하지 않는다. 타이머 4:00은 첫 배식 전 정지 관찰이 있으나 기존 240초 DEV 라운드 유지하며 원작 완전 일치로 주장하지 않는다.

동시 소유: OMH는 Story26MineVisual.ts 작성 중. API new Story26MineVisual(), root/fixedKitchenGroup/turntableGroup, setTurntableAngle(yawRadians), setAtmosphereTime(simulationSeconds), dispose(). 회전 그룹 원점은 Layout pivot, 초기 바는 local z축. 중앙 scene은 고정 station을 fixedKitchenGroup, 회전 station을 turntableGroup에 붙인다. 물건/불/프롬프트/작업점도 현재 월드 pose를 사용해야 한다. 외부 station은 visual에서 dispose하지 않는다.

Gemini는 새 순수 Story26Turntable.ts를 병렬 작성한다. 합의 API: getStory26TurntableSnapshot(simulationSeconds) -> {yawRadians,phase:'holding'|'turning',cycleIndex,progress}, story26LocalToWorldXZ(x,z,yaw), story26WorldToLocalXZ(x,z,yaw), isStory26TurntableRider(x,z,footprintRadius=0). DEV hold22초/turn8초/+PI/2, 선형 각도 진행, sim 시간만. 이 파일은 수정하지 말고 해당 API 사용. 필요 조정은 Astra에게 전달. 아직 파일 없으면 controller의 독립 프리셋·스폰·주문·세척·경계·메타부터 구현한다.

실제 회전판 위 셰프와 바닥에 내려놓은 물건/회전 station 위 물건이 회전 pose에 일관되게 따른다. 회전판 외부 셰프는 운반하지 않는다. 기존 rider/회전 collision 도구를 재사용하되, 대각선 회전 때 월드 AABB를 과도하게 막는 대신 pivot-local 판정/기존 oriented handling을 적용한다. 회전 중 재료 집기·놓기·썰기·팬 조리·배식·세척·소화기, 1~4인 단일 simtick, pause/retry/dispose 연결. 좌표 변경은 공유 Layout/Course에 반영하고 OMH에게 Astra 경유 통보. 바닥 union/가장자리 판정은 같은 geometry를 공유하고, 미관찰 원작 낙하/리스폰 규칙은 이번 회전에 임의 도입하지 않는다. 보행 가능한 원판과 고정 외곽 통로를 연결하고 카운터 상판을 보행 바닥으로 만들지 않는다.

보호 파일/수락/잠금/1-6 전환/오디오 수정 금지. 기존 2-5 작업 보존. 소스 읽기는 구현에 필요한 범위만, 검증 반복 금지. 완료 뒤 수정 파일과 후부키 실기 항목만 짧게 보고한다.
