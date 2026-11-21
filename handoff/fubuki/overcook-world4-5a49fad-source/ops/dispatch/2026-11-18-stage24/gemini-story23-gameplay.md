# 구현: Story 2-3 이동 전달 바구니 주방

이전2-2 및 Claude2인협동 통합 이후 현재 파일을 읽어 다음 맵을 구현한다. 소유 새 Story23KitchenCourse.ts, 새 Story23ServiceShuttleMotion.ts, Kitchen34PlayController.ts, Kitchen34InteractiveScene.ts, 필요 KitchenExtinguisherState.ts, 결과서 stage24/gemini-story23-gameplay-result.md(8줄). shared Story23KitchenLayout.ts는 읽기전용. 앱/입력/engine/visual/asset/캠페인 금지. commit/push Astra.

story23-reference-notes.md와 원본 PNG를 읽는다. course_story_2_3_shuttle_pasta, base.pasta.mushroom/beef. 양쪽 고정 주방·하단 좌우 왕복 전달 바구니. 공유 DEV 치수/중심 사용. 왼쪽 3상자·싱크/건조대·배식·더러운접시 반환·도마1, 오른쪽 팬2/냄비2/접시4/도마1/휴지통/소화기. 전달대4칸은 basket-local x=-1.05,-.35,.35,1.05,z=-1.05. 왼쪽 top sink는 2칸폭1.4, 기타 .7; 배식 폭은 이미지비율 따라1.4. recipe flow boil+pan, requiresWashOnReturn true, 기존DEV지연. 중앙/모서리 열기구 버너 장식은 장애물이며 조리화재와 구분. 정상 스폰 각 fixed kitchen1명.

PeriodicAxisMotion로 전체 service basket X이동(공유DEVtravel/hold), geometry와 station world/workpoints 동일pose. 쟁반/음식/접시 등 station에 놓인 entity는 station ownership을 유지하고 시각적으로 이동한다. 이동중 stationmap/interaction/throwlanding을 현재포즈에서 계산. 셰프 walkability는 좌우 고정 주방만, 하늘/손님 바구니 보행 금지. 주방을 가로질러 걷거나 dash로 이동 못함. 전달대에 접근해 접시/완성음식 교환 가능하도록 실제 interaction 거리/배치 DEV를 적절히 연결. 독립 빈칸4개를 한 인벤토리로 합치거나 음식복제 금지. 재료 투척/허공loss/바닥拾기/소화기/동시셰프/continuousorders 연결. 현재 Claude 추가 interactAtFor/workAtFor/throwFor/setWorkHoldInputFor/actor별hold 구조를 절대 이전2-2버전으로 덮어쓰지 않는다.

OMH API: new Story23SkyVisual(initialShuttleX:number); root,leftKitchenGroup,rightKitchenGroup,shuttleGroup; setShuttleX(x:number),setSkyTravel(distance:number),dispose(). 그룹 중심은 shared Layout 값, 바닥Y0. Gemini가 해당group에stationanchors장비 추가, OMH는 shell/손님식당장식만. scene모델로더는필요없음. READY/PAUSE/ENDED dt0 freeze, reset/코스전환, snapshot/bounds/dispose, interactiontarget및floor좌표연결. 모델/QA를기다리지않고 구현.

Claude가 다음3~4인협동을 앱/입력부터 구현한다. 중앙2파일은 이번Gemini 완료후다시Claude로넘길계획. 현재CHEF_IDS를두명상수로새로고정하지말고 existingloops사용, 동시작업상태 API보존. 완료즉시원본파일목록/worker_done후 중앙파일편집종료. 테스트/타입체크/린트/빌드/브라우저QA금지. 잠금/수락/오디오보호. 구현완료/검증대기.
