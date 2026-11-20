# Gemini: Story 3-2 세 섬 포털 버거 주방 데이터

3-1 데이터는 Claude에게 소유 인계 완료. 뒤늦게 도착하는 3-1 보정 메시지는 Claude가 적용하므로 이제 3-1을 수정하지 않는다. 새 단독 소유 src/visual/levels/Story32KitchenLayout.ts/Story32KitchenCourse.ts, 결과 ops/dispatch/2026-11-18-stage29/gemini-story32-course-data-result.md. QA/테스트/타입 검사/빌드/린트/브라우저 금지. scene/controller/visual/engine/기존맵/보호파일 수정 금지. commit/push Astra.

원작 https://www.youtube.com/watch?v=2qd_0O5dg-w , Buff McRough, 실제3-2로딩카드확인. 자료 C:/Users/eric5/.aside/u/0/sessions/2026-11-18_4vx8p9HBvJdXCyUg/artifacts/overcooked2_story_3-2/initial-notes.md 및02/04/10PNG. 원본보고는진행중이며초기오독정정이있으니원본PNG와최신정정우선. Astra가04/10직접확인: 3고정돌섬, 좌/우좁고중앙넓음, 양쪽포털북쪽벽, 좌↔중앙4돌다리와중앙↔우다리가번갈아연결. 바닥/작업대는고정. 두셰프중앙에서시작. 움직임/포털물리는후속Opus담당,여기서는공유좌표만작성.

course_story_3_2_castle_portal_burger. 실제주문 base.burger.basic/base.burger.cheese/base.burger.cheese_lettuce (04/10카드확인). 토마토는없음. ingredients burger_bun/lettuce는왼쪽바깥벽상자,beef/cheese는중앙남쪽상자. 왼쪽바깥세로행에는도마3과상자2가교차(북→남 board/lettuce/board/bun/board). 중앙좌측화구2/우측화구2=팬4, 북쪽행초기접시4, 남쪽beef/cheese사이/주변빈작업대. 우측바깥오른쪽벽에는북쪽보라반환패드,빨간물체slot,배식구,빈작업대,남쪽쓰레기. 원본04/10의실제상대배치사용. **싱크는Astra이미지에서확인되지않았음. 초기Aside가세척추정한기록은재관찰중이므로싱크추가금지. requiresWash는아직확정하지말고 plateReturnMode:'pending-observation'로분리; 반환/배식의실제station은생성가능하되wash조건은후속관찰후확정.**

Layout에독립3섬rect(y0 DEV), movement/view bounds, bridge left/right 연결rect(4디딤판의전체연결범위,world좌표), portal center+exit pose for left/right, grid .7/model .7, course/recipes/return/ext IDs export. DEV초안 중앙5.6x5.6 center(0,0), 좌우각2.8x4.2 center(-5.6,-.7)/(5.6,-.7), 사이틈1.4. 원본비례에맞춰조정가능,최종값은파일과보고에명시. 포털은상호작용station이아니라layout의trigger/exit좌표만. bridge위4stones의개별상승/하강은아직미측정이므로단순고정shape데이터만. 바닥Y0으로초안통일,정확원작높이측정치아님. 외부식당/그림/책은비보행배경이며collider로넣지않는다.

Course에전체worldstation/STORY32_COLLISION_BOXES, per-island station ID 목록, getStory32SpawnForIndex(1~4). 중앙북쪽접시4와pan4초기containerID를유일하게작성. 모든섬station은고정. metadata는240초DEV(READY4:00), exactstart미확인. 좌측두상자이외새재료나싱크를만들지말것. return패드깨끗함/세척유무는자료추가보고대로짧게후속반영하되나머지순수데이터는즉시작성.

공유Layout을먼저실제파일에쓴뒤Course작성. 완료시파일/export/미확정반환규칙만보고,구현완료/검증대기. 코드조사나문서작성만하고완료보고하지말고실제데이터파일을만들것.
