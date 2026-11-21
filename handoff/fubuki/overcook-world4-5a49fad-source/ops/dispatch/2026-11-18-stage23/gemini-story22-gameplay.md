# 구현: Story 2-2 세 곤돌라 파스타 주방

2-1 작업 ac567b4 main 통합 완료. 다음 실제 구현을 시작한다. 소유: 새 Story22KitchenCourse.ts, 필요시 새 Story22SkyMotion.ts, Kitchen34PlayController.ts, Kitchen34InteractiveScene.ts, 결과서 ops/dispatch/2026-11-18-stage23/gemini-story22-gameplay-result.md(8줄 이하). 경로는 src/visual/levels 또는 src/visual/kitchen. 공유 Story22KitchenLayout.ts는 읽기 전용(Astra), visual/asset/앱/입력/카메라/MovementController/캠페인/라운드 금지. commit/push Astra.

story22-reference-notes.md 및 지정된 실제 PNG를 읽고 course_story_2_2_sky_pasta를 구현한다. 소고기/해산물 파스타, 4종 상자, 도마2, 냄비2, 팬3, 접시3, 배식·반환·휴지통. 실제 장비/빈 칸의 상대 배열을 영상에 맞추고 .7 모델 크기로 맞춘다. 가운데/왼쪽 바구니 상하 작업대는 4칸씩이다. 배식구는 왼쪽 외측 면이며 우상단 버너를 가리지 않는다. 오른쪽 두 ㄱ자 조리대는 가운데 통행 가능하고 중앙 열기구 버너는 장애물이다. 모든 station은 deck-local로 저장하고 현재 pose에서 activeStationMap/anchor/collision으로 변환한다. 고유 용기 ID, 기존 continuous orders, boil/pan cooking/serve/round 경로 사용. plate_return은 s22_plate_return. sink/소화기 미확인이므로 임의 생성하지 않는다. clean-return development policy는 현재 관찰 가정으로 표기하고 후속 사실 수신 시 보완.

공유 크기: serve center(-4.2,.7),2.8x2.8; prep(-1.4,.7),2.8x2.8; cook(2.45,-.35),4.9x4.9. 세 바구니는 맞닿고 겹치는 열린 가장자리로 왕래한다. 전체 bounds 안 빈 하늘 영역은 걸을 수 없다. chef spawn은 prep 및 cook 내부 열린 칸. 바닥 WORLD 재료/투척·착지·허공손실, 두 셰프 충돌/바닥 영역, dynamic bounds/view, reset/dispose/snapshot에 연결한다. 기존 1-1~2-1 보존.

이동 참조가 아직 해석 중이므로 즉시 정지 pose 기반 3바구니 조리/동선을 구현한다. 현재 원본 장면이 이동하는 모양을 근거 없이 1-5와 같은 분리 셔틀로 복사하지 않는다. 포즈 모델을 위 API로 분리해 두고, Astra의 후속 원본 관찰을 받으면 실제 확인된 운동을 DEV 주기로 연결한다. 조사 응답을 기다리며 작업 중단하지 않는다. 바구니별 pose 업데이트 시 station/obstacle/floor/chef transport를 함께 이동하도록 기존 IslandRiderTransport를 재사용할 준비를 한다.

OMH 공개 계약: new Story22SkyVisual(initialPoses: Story22DeckPoses), public root, serveDeckGroup, prepDeckGroup, cookDeckGroup, setDeckPoses(poses:Story22DeckPoses):void, setSkyTravel(distance:number):void, dispose():void. 타입은 공유 Layout.ts export. 그룹은 각 world pose, 바닥Y0. Gemini가 scene장비를 해당 group에 넣는다. OMH는 장비/중앙 버너를 중복하지 않는다. sky travel은 simulation dt 거리값, 자체 RAF/timer 없이 READY/PAUSE/ENDED 정지. 최초 정지 포즈 구현에도 elapsed simulation value로 배경을 움직일 수 있다. Copilot 후보/210초 개발 라운드 완료.

일반 코드 검증/타입 검사/테스트/린트/빌드/브라우저 QA 금지. 잠금/수락/오디오 보호. 구현 완료 / 검증 대기 및 worker_done.
