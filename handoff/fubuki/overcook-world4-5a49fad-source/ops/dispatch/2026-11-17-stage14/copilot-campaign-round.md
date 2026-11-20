# 구현: 1-5 준비/라운드 종료/결과/재시작

기존 Copilot. 1-5 진입점은 cdf03fb에 main 반영됨. 이제 `src/visual/story16/Story16PlayableApp.ts`와 결과서 `ops/dispatch/2026-11-17-stage14/copilot-campaign-round-result.md`(10줄 이하)만 소유. 필요 시 Story16RoundEndOverlay를 최소 수정 가능하나 기존 API/동작보존. 다른파일금지. Gemini는 Kitchen34 controller/scene, OMH는 KitchenCampaignHud, Astra는 KitchenCampaignRound 소유.

이미 구현된 `src/visual/campaign/KitchenCampaignRound.ts`를 읽어 import하여 **실제 앱 프레임**에 연결한다. factory createKitchenCampaignRound(courseId) 현재1-5만상태반환, 다른개발코스는null(기존무제한유지). 임시180초는원작측정값아님. HUD 고정API는 `ops/dispatch/2026-11-17-stage14/hermes-campaign-hud.md`.

- 코스진입/선택/재시작에서 적절한 round 생성/초기화, HUD 준비화면. Story1-6엔진/기록/링크/시퀀스는보존. kitchen라운드start는Enter·gamepadStart·HUD시작버튼 모두 같은함수. READY상태에서조작명령·작업·이동·동적주방tick을차단한다. start와pause가같은입력으로두번작동하지않게한다. 시작전엔주방렌더/조명/카메라는가능.
- 기존frame에서 clock.tickLive 반환뒤 round.advance(dt)가반환하는플레이가능dt만 chef이동/주방controller.tick/비활성chef/이동기믹에사용. advance가종료상태로변경해도마지막허용dt는실행하고이후sim을capture한다. pause는advance도안하고resume첫프레임0dt유지. 작업명령과이동을종료후처리하지않도록시작프레임phase기준입력게이트와종료처리를명확히분리.
- 매주방프레임controller.tick뒤 round.captureSimulation(controller.getSimulation()), HUD.render(snapshot,k34Snap.orders,k34Snap.lastActionMessage). syncHudNow와코스전환에서도같은갱신. 이벤트를삭제/소비하지않는다.
- ENDED시입력flush,작업hold종료,셰프속도0,움직임정지,공통 Story16RoundEndOverlay에새round요약(score/delivered/expired/isTestScore,stars:null)표시. 결과창retry콜백을현재모드기반으로분기. pause겹침금지. Start로결과재시작가능,그프레임추가gameplay처리없음.
- campaignStore.recordResult는round.levelId(story-1-5),score,stars:null,completed:false,playedAt 저장. roundEndSequence마다1회만. Story1-6로잘못기록금지. 임시제한시간과미측정별/해금으로클리어판정하지않는다. 저장실패는플레이막지않음.
- kitchen재시작은현재course재선택(sim/용기/손/이동체reset),셰프스폰/충돌리셋,round.reset또는factory생성시handledseq초기화,입력flush,HUD READY. pause retry도동일경로. kitchen→Story전환때round HUD숨김+결과창정리,돌아올때Story기존결과유지. 필요한처리는한헬퍼로재사용. 키보드Enter가kitchen에서숨은Story타이머를시작시키지않게한다.
- 앱의Fubuki검수버튼/검증메서드는실행하지않는다. 기존오디오연결금지. 새RAF/timer/패키지없음. 코드검증/테스트/타입체크/빌드/브라우저QA금지. 기존1-6흐름보존하며구현완료/검증대기worker_done. commit/push Astra.
