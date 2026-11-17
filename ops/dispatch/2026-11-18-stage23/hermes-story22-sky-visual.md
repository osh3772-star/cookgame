# 구현: Story 2-2 세 곤돌라 visual

2-1 ac567b4 main 통합 완료. 소유: 새 src/visual/levels/Story22SkyVisual.ts, 필요 시 새 SkyGondolaEnvironmentVisual.ts, 결과서 ops/dispatch/2026-11-18-stage23/hermes-story22-sky-visual-result.md(7줄 이하). Course/layout/controller/scene/앱/입력/Blender source/기존 Story15 파일 금지. commit/push Astra.

story22-reference-notes.md와 원본 PNG를 읽고 별도 게임 화면용 3바구니 shell을 만든다. Gemini가 장비/중앙 버너/셰프/충돌을 만든다. Story22KitchenLayout.ts의 serve/prep/cook 크기를 가져오고 public 그룹의 바닥Y0. 1-5의 황토색 판자/바구니 벽/낮은 로프 난간 시각 스타일을 재사용하되 닿는 바구니 사이 통행에 시각적 벽을 두르지 않는다. 세 바구니 외곽의 장식과 서빙 바구니 왼쪽 관객식당은 가벼운 별도 배경. 바닥높이/클리핑을 유발하는 추가 바닥 겹침 금지. 남색 물 배경 대신 밝은 하늘·구름·먼 풍선으로 원본 맥락을 드러낸다. 실제 .glb 신규 제작은 Astra 담당이므로 모델을 기다리지 않고 코드 shell 완성.

API: new Story22SkyVisual(initialPoses: Story22DeckPoses); public root, serveDeckGroup, prepDeckGroup, cookDeckGroup; setDeckPoses(poses:Story22DeckPoses):void; setSkyTravel(distance:number):void; dispose():void. 타입은 공유 Layout export. setDeckPoses는 유한 절대 {x,z}를 group position에 적용, 기존 children/장비 보존. 원본 플랫폼 움직임 해석 중이므로 자체 운동/시간진행을 만들지 않는다. 제미나이가 나중에 포즈를 전달하며 움직임 여부와 무관하게 작동해야 한다. setSkyTravel은 simulation distance만 받아 먼 구름의 시각적 흐름을 표현. 메인 주방 바닥/장비를 흔들지 않는다. 새 RAF, listener, timer 금지. 재료/geometry/texture 공유·폐기 처리 및 반복 dispose 안전성은 구현 책임. GPU 성능 검증이나 QA는 하지 않는다.

코드 검증/타입 검사/테스트/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 worker_done. 보고 sender는 반드시 본인 term_c26dd0d5-6ecd-4ec0-956a-42806701c881.
