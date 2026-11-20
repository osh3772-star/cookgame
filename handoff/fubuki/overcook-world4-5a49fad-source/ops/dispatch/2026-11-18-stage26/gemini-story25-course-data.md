# Gemini: Story 2-5 고정 설비 데이터 구현

2-4는 main4d87e39까지 게임연결완료. 다음 소유는 새 src/visual/levels/Story25KitchenLayout.ts, Story25KitchenCourse.ts, 결과서 ops/dispatch/2026-11-18-stage26/gemini-story25-course-data-result.md(8줄). controller/scene/app/engine/캠페인/visual/기존2-4파일 수정 금지. commit/push Astra. 테스트/타입검사/린트/빌드/브라우저QA금지.

원본 https://www.youtube.com/watch?v=Jtwgn5yW4F8 , Voxel Voice Level2-5 2018-08-05. 로컬참조 C:/Users/eric5/.aside/u/0/sessions/2026-11-18_yNqVUMO7A2W3LyOW/artifacts/overcooked2_story_2-5/. Astra가 03_ready_0005.png와v060.png를직접열었다. READY3:30,좌우두광산주방,중앙나무통로. v060시각과실제GO화면이의심되어Aside가교정중이니 **이동주기/움직임/주변낭떠러지/포털/동적floor는추측하지않고고정설비만먼저작성**한다. Aside최종보고는Astra가후속전달. 자료대기동안기존controller전체조사금지. 초기READY배치만으로가능한순수데이터부터구현.

ID course_story_2_5_mine_burrito. recipe base.burrito.beef / base.burrito.chicken (상자아이콘 고기/닭고기/토르티야/쌀, 최종티켓근거추후확인). 초기이미지상: 왼쪽위냄비2,왼쪽벽위싱크+건조대,왼쪽중앙토르티야/고기/닭고기/쌀4상자한줄,바로아래접시2가놓인카운터줄,왼쪽아래도마3,왼쪽벽아래소화기. 오른쪽위배식+반환,중앙가로카운터접시2,아래팬4,오른쪽벽아래쓰레기. 각장비사이빈카운터와외벽을보존. 주변배경철로/식당은station아님. 최초두셰프는좌상영역과우하영역.

SharedLayout을먼저빠르게작성해Astra에API/DEV치수를알린뒤course완성. 제안그리드.7,좌측center(-3.15,0)우측(3.15,0),각4.9x5.6. 두주방사이폭1.4. 위z-2.45,아래z2.45,서쪽x-5.25,동쪽x5.25. 원본화면상비율에따라근거있는DEV조정가능하지만원작실측이라고주장하지말것. 중앙연결/동적바닥은Opus후속, 이번코스데이터에추측된walkability넣지않는다.

export STORY25_COURSE_ID, STORY25_RECIPE_IDS, STORY25_GRID_STEP_DEV, STORY25_STATION_MODEL_TARGET_XZ_DEV, STORY25_LEFT_LEDGE_DEV, STORY25_RIGHT_LEDGE_DEV, STORY25_VIEW_BOUNDS_DEV, STORY25_MOVEMENT_BOUNDS_DEV, STORY25_PLATE_RETURN_ID, STORY25_EXTINGUISHER_STAND_ID. Course export STORY25_STATIONS readonly Kitchen34StationPlacement[] world좌표, STORY25_COLLISION_BOXES StaticBoxXZ[], getStory25SpawnForIndex(index), STORY25_COURSE_METADATA(requiresWashOnReturn true,returnDelayTicksDev4,roundDurationSecondsDev210;필드이름2-4와맞춤). 배식/싱크2칸모델치수와작업점,손접촉공간을기존타입으로작성. 1~2스폰은초기위치근거,3/4는각주방추가DEV스폰. 보행/움직이는bridge추측데이터는별도후속으로미룬다. 두새파일의실제구현완료즉시보고. 보호/수락/오디오변경금지.
