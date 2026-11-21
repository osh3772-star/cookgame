# 구현: Story 2-3 좌우 주방과 이동 손님 바구니 visual

이전2-2 asset loader 완료. 소유 새 src/visual/levels/Story23SkyVisual.ts 및 필요새보조visual, 결과서 ops/dispatch/2026-11-18-stage24/hermes-story23-visual-result.md(7줄). controller/scene/course/sharedLayout/앱/입력/기존2-2visual/Blender금지. commit/push Astra.

story23-reference-notes.md·원본14초/1분15초/1분30초PNG를 읽고 Shared Story23KitchenLayout의 DEV 치수를 사용한다. API new Story23SkyVisual(initialShuttleX:number), public root,leftKitchenGroup,rightKitchenGroup,shuttleGroup,setShuttleX(x:number),setSkyTravel(distance:number),dispose(). 좌/우그룹은sharedfixedcenter. shuttleGroup=(x,0,3.5)로뒤의손님바구니전체이동, 바닥Y0. Gemini가주방장비/중앙버너/전달대4개를직접추가하므로중복생성금지. setShuttleX는유한절대위치, child/장비보존.

밝은하늘·먼풍선/구름, 황금목재바닥·위커바구니·크림난간. 좌우주방은떠있고중간하늘은비어있다. 아래손님바구니에는원본처럼옆/뒤작은체크식탁과의자, 배경손님은간단한장식실루엣으로만(chef기능/충돌없음). 상단전달대앞접근면은두주방과상호작용하므로난간/식탁으로가리지않음. 주방에서손님바구니로보행하는다리는만들지않음. 자체RAF/timer/physics없음. setSkyTravel은sim거리만이용. 자원dispose/latecallbacks불필요한GLB로드없음,장식은H255대상가볍게묶음.

검증/타입체크/테스트/린트/빌드/브라우저QA금지. 구현완료/검증대기및worker_done(sender본인term_c26dd0d5-6ecd-4ec0-956a-42806701c881).
