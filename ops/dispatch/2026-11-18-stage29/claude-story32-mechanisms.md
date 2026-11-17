# Claude Opus: Story 3-2 다리 전환과 포털 이동 모듈

3-1 중앙 완료 보고 수신. 중앙 소스는 main 반영 대기하므로 지금 더 수정하지 않는다. 다음 구현을 선행한다. 새 단독 소유 Story32BridgeMotion.ts, Story32PortalTransit.ts, 결과 ops/dispatch/2026-11-18-stage29/claude-story32-mechanisms-result.md. 실제3-2중앙통합에바로사용할순수모듈을작성. scene/controller/app/engine/기존코스수정금지. 다음중앙통합은완료분스테이징후별도배정. 테스트/타입검사/린트/빌드/브라우저QA금지,commit/push Astra.

원본 https://www.youtube.com/watch?v=2qd_0O5dg-w , 폴더 C:/Users/eric5/.aside/u/0/sessions/2026-11-18_4vx8p9HBvJdXCyUg/artifacts/overcooked2_story_3-2/ . 3개고정섬,좌/중앙다리와중앙/우다리가번갈아연결. 각각4개돌디딤판. 좌/우외곽섬북쪽벽청록포털한쌍,셰프가접시를들고오가는장면10. map전체/작업대는고정. Gemini가Story32KitchenLayout/Course공유좌표작성중이다. 정확다리전환모션과포털방향/반환규칙은Aside최종보고중이므로아래모듈은가변config로연결가능하게하고확인전게임물리수치를원작확정이라쓰지말것.

Story32BridgeMotion: simSeconds 기반순수함수 getStory32BridgeSnapshot(simSeconds,config?)로 left/right각 {extension:0..1,walkable:boolean,phase:'open'|'retracting'|'closed'|'extending'} 및cycleIndex를반환. 초기left열림/right닫힘. DEV hold20초/전환각2초/양쪽닫힘휴지1초를명시상수로둘수있음. 전환할때현재다리retract→둘다닫힘→상대extend순서,열림/닫힘의연속값에discontinuity없게. 실제방향(위아래/아래로소멸등)은최종관찰후visual/central에서extension에매핑하고여기서는가정하지않는다. 음수/비정상시간0,새타이머/RAF없음. 정적좌표는가능하면config로받아Geminiexport존재전에도완료가능. 다리위셰프fall/respawn은이순수모듈밖이다.

Story32PortalTransit: per-actor재진입제어를가진순수상태객체. config에left/right entrance {x,z,radius},exit {x,y,z,yaw}, DEV cooldown초. sim dt와현재actorpose 배열을받아transfer 명령{actorId,from,to,exitPose}배열을반환한다. 쌍방향근접진입,동일프레임한번,출구에생성된셰프가곧장반대편으로튕기지않도록cooldown+양portal구역벗어난뒤재무장. exit위치점유시호스트가accept/resolve할수있게필요callback또는commit/reject API를설계하되불필요한추상화금지. helditem은actor상태를유지하므로모듈이새셰프/재료를만들거나손물건을지우지않는다. reset/actor제거정리/pause시dt0 지원. 원작자동접촉트리거세부는최종관찰전DEV정책으로분리.

최종파일과API,나중중앙통합이필요한항목만짧게보고. 보고전코드검증실행금지. 3-1최종행/높이/소스는그대로보존.
