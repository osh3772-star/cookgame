# 구현: 기존 게임 행동에 효과음 연결

Claude Opus 기존세션. pause까지 main통합됨. 새게임맵기믹부품은Gemini/OMH가병렬구현중이며 그동안오디오를실제플레이에연결한다. 소유 `src/visual/story16/Story16PlayableApp.ts`, `Story16HudOverlay.ts`, `src/visual/kitchen/Kitchen34PlayController.ts`, 필요한새 audio설정도우미, `ops/dispatch/2026-11-17-stage9/claude-audio-integration-result.md`(10줄이내). OpenCode의 KitchenAudioBus.ts 파일은 수정하지 않는다.

- OpenCode `src/visual/audio/KitchenAudioBus.ts` API는 stage8/opencode-audio-bus.md에있다. 첫 게임 키/포인터 사용자제스처에서 unlock, play pickup/chop/serve/reject/round_end를 실제성공/실패결과에연결한다. 임의프레임마다/동일이벤트중복재생금지. 배식성공은serve, 라운드종료는한번round_end. 이동소리는범위밖.
- Story1-6과kitchen34의 실제작업결과에맞춘다. 주방컨트롤러에 콜백을추가해도되지만 AudioContext를컨트롤러마다생성하지않는다. 앱소유한버스하나재사용. 실패메시지가매프레임유지되는것으로reject를연타하지않는다.
- 간단한 음소거/소리켜기 HUD버튼을 추가. 기본작은볼륨0.25. pause/blur/hidden때setMuted(true)로소리를끊고 재개때사용자의선택상태를복원한다. 오디오미지원/권한거절에도플레이는계속한다. dispose한번.
- 개발용합성효과음이며원작음원복제/원작일치완료로표기하지않음. 별도네트워크/RAF/JS타이머/새패키지없음. 기존맵/수락잠금/고정3파일/원장수정금지.
- 아직AudioBus파일작업중이면지정API로호출연결부터구현하고도착후실제파일을사용한다. QA/빌드/테스트/타입체크/검증루프금지. 구현완료/검증대기와파일/한계만짧게보고worker_done. commit/push Astra.
