# Gemini: Story 2-5 광산 배경과 재료 카트 visual

고정데이터main88bcdf9 반영. 데이터/Layout의수정소유권은이제Claude에인계했다. 이번소유 새 src/visual/levels/Story25MineVisual.ts,결과stage26/gemini-story25-mine-visual-result.md8줄. 기존코스/공유Layout/controller/scene/app/캠페인/2-4visual/assetloader/Blender수정금지. 일반코드검증/타입검사/테스트/린트/빌드/브라우저QA금지. commit/push Astra.

원본이전지정Aside폴더. Astra가교정된v120.png(2:44)와movement_140.png(2:25)를직접열었다. 두광산바닥고정,중앙동서철로/목재통로,재료상자4칸카트가좌→우X이동. 두접시카운터는고정. 실제바닥전체나판자통로를움직이지않는다. 카트의180도회전여부는Aside가추가관찰중이므로 **카트그룹의위치+yaw를외부가설정가능하게**만들고visual자체움직임계산은하지않는다. 초기레일카트는왼쪽중앙,후기오른쪽중앙. 정확DEV변환과이동은Claude담당.

API new Story25MineVisual(initialCartX?:number); public root,leftLedgeGroup,rightLedgeGroup,cartGroup; setCartTransform(x:number,yawRadians:number):void; setAtmosphereTime(simulationSeconds:number):void; dispose():void. root 및ledge그룹의고정배경world변환은Story25KitchenLayout DEV통일. cartGroup의localorigin은카트중앙,카트몸통幅3.5?은최종Claude계약전까지4칸.7=2.8 기준으로통보하고공유Layout대신자기파일상수사용. cartGroup은stationを外部でparentするため非表示/破棄処理に外部所有物を混ぜない。 장비/상자/접시/조리대자체는중앙이별도생성하니카트바닥/아래바퀴/레일프레임만제작.

두바닥4.9x5.6 centerx±3.15,y0,z0,바닥Y0. 가운데깊은틈,중앙수평나무교량/철로(가로X방향),금빛암벽과파랑/초록결정광맥,외곽목재지지대/밧줄/광산램프,뒤쪽높은레일/작은외부식당배경. 오른쪽아래대각선구멍은원본보이지만정확보행범위미확정: 장식함몰을만들되누락바닥범위는Claude자료계약후반영. 통로/구멍크기임의확정금지,필요하면API기본staticplaceholder로두고정확범위는Astra에묻는다. H255대상geometry/material묶음,과도한pointlight금지,emission위주. 새RAF/timer/camera/renderer없음,기존sim시간만사용.4인게임장비를가리는전경큰기둥피한다. 구현완료/검증대기즉시보고,API요구는먼저짧게알린다.
