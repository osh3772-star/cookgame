# 작업서 — P0 SFX 큐 통합 매트릭스 (문서 전용)

작성: 2026-11-22, Orca 배정. 대상 워커: Gemini CLI (term_e871ab7a).

## 목표

`ops/dispatch/2026-11-22-audio/p0-sfx-spec.json`의 **55개 cueId 전부**에 대해, 게임 코드에서
그 큐가 실제로 emit되는 위치를 찾아 표로 확정한다. emit 지점이 없는 큐를 명확히 표시해
후속 구현 목록을 만드는 것이 목적이다.

## 산출물 (1개 파일만 생성)

`ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md`

## 조사 대상 (읽기 전용)

- `src/visual/story16/Story16StateEngine.ts` — `emitAudioCue`, `emitAudioLoopStart`,
  `emitAudioLoopStop` 호출 지점 전부.
- `src/visual/story16/Story16PlayableApp.ts` — `handleStory16AudioEvent`, `updateFootsteps`,
  `playUiCue`, `startActiveChefDash`, `startCountdown`, `handleStoryRoundEnd`,
  `showStoryRoundEnd`, `retryStoryRound`, `handleKitchenCampaignRoundEnd`, `pauseGame`,
  `resumeGame`, `toggleStory16Sound`.
- `src/visual/kitchen/Kitchen34PlayController.ts` — `setCueListener` / `emitCue` 지점.
- `src/visual/audio/KitchenAudioBus.ts` — `playEvent` / `startLoop` / `stopLoop` / `setMusic`
  호출이 실제로 어디서 일어나는지.
- `src/visual/audio/audio-types.ts` — `AUDIO_LEGACY_CUE_EVENT` 매핑.

## 표 형식

마크다운 표, 컬럼 고정:

| cueId | bus | mode | emit 파일:라인 | emit 함수/분기 | 상태 |
|---|---|---|---|---|---|

- `상태` 값은 `연결됨` / `부분` / `없음` 중 하나만 쓴다.
- `부분`은 루프 시작만 있고 정지가 없거나, 반대로 정지가 없는 경우. 이유를 `비고` 컬럼에 적는다.
- `없음`인 큐는 표 아래 `## 미연결 큐` 절에 모아, 어떤 게임 사건에 붙어야 하는지
  디자인 문서(`Overcooked2_Audio_Production_Design_KO.md`)의 해당 장을 근거로 한 줄씩 적는다.

## 검증 규칙

- 파일:라인은 **실제로 grep으로 확인한 값**만 적는다. 추측 금지.
- 55개 cueId가 빠짐없이 표에 있어야 한다. 마지막에 `총 55개 / 연결됨 N / 부분 N / 없음 N`
  집계 줄을 넣고 합이 55인지 확인한다.
- 루프 5종(`cook.boil`, `cook.fry`, `fire.loop`, `tool.extinguisher.loop`, `wash.water`)은
  시작·정지 양쪽 지점을 각각 적는다.

## 금지

- `src/**`, `package.json`, `tools/**`, `public/**` 수정 금지. 이 작업은 문서 1개만 만든다.
- 커밋/푸시 금지.
- 없는 emit 지점을 만들어 적지 말 것. 없으면 `없음`으로 적는 것이 정답이다.

## 완료 보고

`audio-cue-integration-matrix.md` 경로, 집계 줄, `없음` 큐 개수만 3줄 이내로 보고한다.
