# 구현: 싱글 플레이 일시정지·재개

Claude Opus 기존 세션. 라운드 종료/재시작 구현은 Astra가 통합한다. 다음으로 게임 공통 pause/resume을 실제 게임에 붙인다. 소유 `src/visual/story16/Story16PlayableApp.ts`, `Story16HudOverlay.ts`, `Story16StateEngine.ts`, `story-1-6-types.ts`, `src/visual/input/KeyboardInput.ts`, 필요한 신규 `Story16PauseOverlay.ts`, `ops/dispatch/2026-11-17-stage8/claude-pause-resume-result.md`(10줄 이내). 다른 작업자의 새모듈/캠페인화면 수정금지.

- P 또는 HUD 버튼으로 로컬 싱글 플레이 일시정지/재개. READY·PLAYING·ENDED와 일시정지를 혼동하지 말고 재개할 때 이전 라운드 상태를 보존한다. 사용자 goal/오케스트레이션 pause와 무관한 게임 기능이다.
- 정지 동안 시계·주문·조리·이동·작업 입력·발사체 등 게임 시뮬레이션이 진행되지 않는다. 재개 프레임에 누적 벽시계 시간이나 눌려있던 키로 상태가 튀지 않도록 기존 dt 루프와 입력flush를 사용한다. 새 timer/RAF 금지. 화면 렌더는 유지.
- 스토리와 kitchen34 둘 다 명확하게 적용. 포커스 상실/탭 숨김이면 정지하고 자동재개는 하지 않는다. 게임 밖 input/select/textarea 입력 중 P는 가로채지 않는다. 라운드 종료 결과 화면 위에 pause화면 중복표시 금지.
- pause overlay '계속하기', '다시하기'(현재모드의 기존리셋경로 활용), '캠페인 선택'(`/fixtures/web/campaign/`) 버튼. 키보드 접근/이벤트전파차단, 창blur리스너등dispose. 정지 시 현재 두 셰프와 물건을 그대로 표시한다. 없던 원작별/해금/타이밍규칙 추가금지.
- OpenCode가 별도 `src/visual/audio/KitchenAudioBus.ts`를 구현한다. API `class KitchenAudioBus { constructor(); unlock():Promise<void>; setMuted(value:boolean):void; setVolume(value:number):void; play(cue:'pickup'|'chop'|'serve'|'reject'|'round_end'):boolean; dispose():void; }`. 이번 task에서는 타입/모듈 연결을 기다리지 말고 pause를 먼저 완성한다. 오디오 연결은 다음 묶음에서 진행해도 된다.
- 수락잠금/맵 GLB/후부키셰프/고정3파일/ops/project-state.json/ops/runs/** 변경금지. 구현관련소스읽기는허용, 코드검증/테스트/빌드/타입검사/브라우저QA 금지.

구현 완료 / 검증 대기로 변경파일·한계만보고 worker_done. commit/push Astra.
