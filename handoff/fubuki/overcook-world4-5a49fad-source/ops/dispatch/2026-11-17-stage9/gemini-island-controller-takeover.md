# 구현 인계: 회전섬 코스 컨트롤러 완성

Claude Opus가 사용 한도로 중단해 현재 Gemini CLI/모델로 이어받는다. 오디오/음악은사용자지시로보류. 기존1-6과기존코스를유지하면서 회전섬 조리플레이를 완성한다. 원래 목표/레퍼런스는 `claude-rotating-island-playable.md`, 진행내역은 `claude-rotating-island-playable-result.md`를 읽는다. 리뷰/검증작업이아니라남은구현작업이다.

독점수정: `Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, `FubukiVerificationPanel.ts`, `kitchen-simulation.ts`(모두 src/visual/kitchen), `src/visual/levels/RotatingIslandCourse.ts`, 필요한새 levels코스도우미, 결과서 `ops/dispatch/2026-11-17-stage9/gemini-island-controller-result.md`10줄이내. 기존 Opus 부분변경은 보존하고 이어서 수정. Story16PlayableApp.ts는 OpenCode소유이므로 수정금지.

- 현재 씬 setRotatingIslandCourseActive/setIslandAngle, 코스좌표도우미, simulation.pourHeldBatchIntoStationContainer가 작성돼있다. 이를 실제프리셋/조리/배식에연결한다.
- 프리셋 `course_dlc_rotating_pancakes`, 표시명 '회전섬 팬케이크 · 개발 코스', 기존 base.pancake.plain/chocolate와 flour/egg/chocolate 상자를 사용한다. mixer→반죽을팬에붓기→조리→접시→배식흐름을 기존 엔진으로 연결한다.
- IslandRotationState와 버튼Space, 각도별 station배치/근접판정/bridge좌표/충돌체, 리셋/정리를연결한다. 회전중중복버튼입력거부. 움직이는작업대위음식·용기도함께이동해야한다.
- 각 tick에서 현재저장된chefPose로섬위rider를capture하고 각도갱신후 변환된pose를한번소비하도록내보낸다. 이미있는setChefPose는유지. 고정발판셰프는변환하지않음.

OpenCode 앱과의 고정 API(변경필요시 Astra에알리기):
```ts
isRotatingIslandCourseActive():boolean;
isCoursePositionWalkable(x:number,z:number):boolean; // 다른코스에서는true
consumeIslandRiderPoses():readonly {readonly actorId:string;readonly x:number;readonly z:number;readonly yaw:number}[];
```
기존 `getCourseObstacles()`는 회전섬일때 각도별 모든코스작업대 collider를 반환(기본KITCHEN34_BOUNDS.obstacles제외는앱담당), 다른코스기존동작유지. consume은호출후pending비워동일변환중복적용방지. 앱은tick직후반영한다. 패널의간단회전안내도추가.

재료/용기를복제하거나이전코스물건을섞지않는다. development값과원작미실측표기유지. 전체Surf3-3맵완성으로보고금지. 새타이머/RAF/패키지/오디오없음. 기존잠금/고정3파일/원장보호. 타입체크/빌드/테스트/브라우저QA/검증금지. 구현완료/검증대기+10줄보고worker_done. commit/push Astra.
