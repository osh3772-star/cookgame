# 구현: Story 2-4 광산 바닥·다리·배경

배지 완료 보고 수신. Astra가 배지의 알려진 생성 오류(nextDisposeId 숫자호출, Map 객체형태/팔레트타입)와 P3노랑/P4초록 순서를 직접 수정했다. 기존 ChefPlayerBadge.ts는 더 수정하지 않는다. 다음 소유 새 src/visual/levels/Story24MineVisual.ts, 필요 새 CaveEnvironmentVisual.ts, 결과서 stage25/hermes-story24-mine-visual-result.md(6줄). 앱/입력/controller/scene/course/sharedLayout/Blender/보호파일 금지. commit/push Astra.

story24-reference-notes.md와 지정 원본 12초/90초PNG를 읽는다. API new Story24MineVisual(); public root,leftLedgeGroup,rightLedgeGroup,bridgeGroup; setAtmosphereTime(simulationSeconds:number):void; dispose():void. 각 그룹의 중심/치수는 Story24KitchenLayout.ts 그대로, 바닥Y0. 장비/작업대/상자/배식·소화기/셰프는 다음 gameplay worker 소유이므로 중복생성 금지. 기존 chef controller/scene 연결은 아직 별도 진행 전이며 이 모듈만 완성한다.

좌우 황토빛 돌바닥(각3.5x6.3), 중앙 어두운 깊은 틈, 아래 폭2.1·깊이.7 나무다리. 깊은틈을넓은floorplane으로메우지 않는다. 다리면은실제바닥Y0에접하며끝이양쪽ledge와맞닿는다. 거친단면의바위벽/낮은흩어진돌은walkablefootprint밖/아래에둔다. 우측북쪽바닥파임은장식으로만비슷하게만들되공유충돌범위를다르게보이게크게깎지않는다. 정확원작치수미측정DEV.

원본처럼 따뜻한 광산등, 목재 기둥·로프, 뒤쪽 높이의철로·터널실루엣, 좌측배식밖손님식당장식. 배경철로를 보행다리처럼전면에연결하지않는다. 밝은UI/장비를가리는큰전경기둥은피한다. 램프는emissive재료위주로가볍게,필요한작은pointlight만(shadowoff),빠른점멸없음. setAtmosphereTime은sim시간의아주작은따뜻한빛변화정도만,기본정적도좋음. 자체RAF/timer/카메라/renderer없음. 주방이나바닥을움직이지않는다. H255대상장식geometry/material묶음과dispose안전성을구현책임으로처리한다.

코드검증/타입체크/테스트/린트/빌드/브라우저QA금지. 구현완료/검증대기 및 worker_done(sender본인).
