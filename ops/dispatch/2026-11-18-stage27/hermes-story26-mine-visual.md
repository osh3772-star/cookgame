# OMH: Story 2-6 회전 광산 주방 visual

2-4 GLB loader+zero-arg자동연결완료보고수신,그파일수정종료. 새소유 src/visual/levels/Story26MineVisual.ts,필요새puregeometry보조모듈,결과stage27/hermes-story26-mine-visual-result.md7줄. controller/scene/앱/engine/캠페인/Course/Layout/Blender/다른맵수정금지. Copilot이Story26KitchenLayout.ts+Story26KitchenCourse.ts를작성중이고중앙동작은다음Opus담당. git commit/push Astra. 테스트/타입검사/빌드/린트/브라우저QA금지.

참조 C:/Users/eric5/.aside/u/0/sessions/2026-11-18_Oq3TOV2ziuOM8sCb/artifacts/overcooked2_story_2-6/02_early_12s.png 와07_rotation_during.png. Astra직접확인: 원형바닥+철로+1x7칸조리대카트전체회전. 싱크왼쪽/도마오른쪽/북쪽재료상자·소화기·쓰레기/우하단배식반환은고정. 원작정확회전주기는미측정,visual은외부angle만소비하고자체이동계산금지.

API new Story26MineVisual(); public root, fixedKitchenGroup, turntableGroup; setTurntableAngle(yawRadians:number):void; setAtmosphereTime(simulationSeconds:number):void; dispose():void. turntableGroup은원점(0,0,0) pivot,local+z가초기남북7칸카트방향. fixedKitchenGroup은world좌표사용. 외부장비/재료자식이추가돼도본인이만든geometry/material만dispose하며외부것을숨기거나파괴하지않는다. 값은Copilot공유Layout을읽어사용(작성전이면작업서copilot-story26-course-data.md의DEV초안으로독립부분먼저작성후실제export에맞춤).

원형나무광산turntable radius2.45DEV,topY0,레일고리/목재플랭크/중앙가로교차철로,남북카트몸통4.9x.7(7칸)과작은바퀴,밑받침은카트와같은turntableGroup. pan3/plate4/작업대상판등게임station은중앙scene가만드니중복생성금지. 회전disc밖은황토광산바닥과좌측/우측통행공간,우하단배식spur,외곽깊은검은틈·금맥·목재기둥·광산등·높은배경식당/레일. 고정싱크가있는좌측가로railplatform과오른쪽도마옆가로rail은원본배경구조로표현하되장비는생성금지. floor/turntable을같은위치의겹친plane으로그려z-fighting만들지말고disc영역을고정floor에서제외하거나시각적으로겹치지않게만든다.

H255용mesh/material재사용과가벼운장식,emission위주등/소수pointlight(shadowoff),급격한점멸없음. 새로운RAF/timer/renderer/camera없음. sim시간작은분위기변화만. 관찰되지않은싱크이동/바닥낙하/회전각도자동주기는추측추가하지말고자료확정후Opus가pose를제공한다. 잠금/수락변경금지,구현완료/검증대기로짧게보고.
