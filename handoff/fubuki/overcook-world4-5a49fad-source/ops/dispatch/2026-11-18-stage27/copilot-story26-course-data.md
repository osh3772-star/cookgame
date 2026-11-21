# Copilot: Story 2-6 설비와 공유 좌표 데이터

진입UI완료보고수신. 다음은신규순수데이터작성이다. 소유 새src/visual/levels/Story26KitchenLayout.ts,Story26KitchenCourse.ts,결과stage27/copilot-story26-course-data-result.md8줄. 이전CampaignLevelCatalog/KitchenCampaignRound/prototype.html는완료상태그대로놓고더편집하지않는다. 중앙controller/scene/engine/앱/visual/다른맵파일수정금지. 실제회전·물리연결은다음Claude Opus몫. commit/push Astra. QA/타입검사/테스트/린트/빌드/브라우저실행금지.

참고폴더 C:/Users/eric5/.aside/u/0/sessions/2026-11-18_Oq3TOV2ziuOM8sCb/artifacts/overcooked2_story_2-6/. Astra가02_early_12s.png와07_rotation_during.png를직접열었다. 원형중앙바닥+레일+남북으로길게선조리대줄전체가함께회전. 왼쪽싱크와오른쪽세로도마벽,북쪽3상자·소화기·쓰레기,우하단배식/반환은고정. 초기두티켓기본버거/치즈버거. recipe base.burger.basic / base.burger.cheese. 처음4:00,240초DEV. 정확원작치수/별점/해금/속도미측정. 영상URL/최종시간관찰은Aside보고후Astra가추가한다.

아래는공유DEV초안으로원본비율과통행공간에맞춰순수데이터작성. grid.7,course_story_2_6_mine_burger. 중심원형디스크(0,0),radius2.45; 회전조리대1x7칸중심(0,0),초기남북축. localz=-2.1,-1.4,-.7,0,.7,1.4,2.1: pan_1,plate_1,plate_2,pan_2,plate_3,plate_4,pan_3. 컨테이너4는개별counterstation이며팬3은각1칸. 모든회전station의좌표는초기world와같은pivot-local로export,배경자체는없다.

고정북쪽row z=-2.8 또는-2.45(회전끝판과겹침없는값): bun crate x-3.5,beef-2.1,cheese-.7; 소화기x1.4; trashx3.5;그사이빈카운터와뒤쪽장식rubble는분리. 왼쪽고정싱크/건조대는두칸가로,대략중심(-3.15,0),좌측빈counter2칸(-4.55,0),(-5.25,0). 우측고정세로벽x2.8,z-2.1..0:도마두개z-1.4と0,사이빈칸. 우하단배식+더러운접시반환은대략serving(4.2,2.45),return(3.15,2.45),남쪽을향한다. 정확하드coded DEV좌표는원본PNG와stationmodel폭1.4/작업높이/안전통행을보고합리적으로정리하고기록.

SharedLayout: COURSE_ID/RECIPE_IDS/GRID_STEP_DEV/STATION_MODEL_TARGET_XZ_DEV, TURNTABLE_RADIUS_DEV/PIVOT_DEV, MAIN_FLOOR_DEV(rect), SERVICE_LEDGE_DEV(rect), MOVEMENT_BOUNDS_DEV/VIEW_BOUNDS_DEV, PLATE_RETURN_ID/EXTINGUISHER_STAND_ID를STORY26접두사로export. 넓은주방floor초안x±5.6,z±2.8+우하단배식spur; 원본우하단틈은최종floorunion담당Opus가정할수있게메트릭만제공하며추측낙하물리작성금지. 두공유바닥shape초안과스폰초안은장비위가아닌통행공간에맞춘다. 원작두스폰은왼쪽상단/오른쪽상단,3/4추가좌표는명시DEV.

Course export STORY26_STATIONS readonly Kitchen34StationPlacement[], STORY26_ROTATING_STATION_IDS readonlystring[], STORY26_FIXED_COLLISION_BOXES / STORY26_ROTATING_COLLISION_BOXES readonly StaticBoxXZ[] (회전박스는pivot-local 초기yaw0), getStory26SpawnForIndex(index), STORY26_COURSE_METADATA(requiresWashOnReturn true,returnDelayTicksDev4,roundDurationSecondsDev240,crateIngredients bun/beef/cheese). 기존Story25/24타입및container초기화패턴필요부분만사용. ID기준고정/회전분리가가능해야한다. 별도현장스냅샷이나움직임루프없는순수데이터함수만. 중앙전체조사로확대말고공유Layout먼저쓴뒤짧게알려라. 완료파일목록과검증대기보고.
