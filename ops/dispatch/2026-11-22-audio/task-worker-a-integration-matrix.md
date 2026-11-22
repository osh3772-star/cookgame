# 작업서 — P0 SFX 통합 매트릭스 작성 (Worker A / Gemini)

## 역할

너는 **조사·문서 담당**이다. 코드를 **수정하지 않는다**. 읽기만 하고 마크다운 문서 하나를 쓴다.

## 산출물 (단 하나)

`ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md`

이 파일 외에는 **어떤 파일도 생성·수정·삭제하지 마라**. `src/**`, `package.json`, `public/**` 절대 금지.

## 입력

1. `ops/dispatch/2026-11-22-audio/p0-sfx-spec.json` — 55개 cueId 계약(단일 진실).
2. `src/visual/story16/Story16StateEngine.ts` — 게임 상태 엔진. 오디오는 `emitAudioCue` / `emitAudioLoopStart` / `emitAudioLoopStop` 로 나간다.
3. `src/visual/story16/Story16PlayableApp.ts` — 렌더/입력 앱. `handleStory16AudioEvent`, `updateFootsteps`, `playUiCue`, `setupStory16Audio` 참고.
4. `src/visual/kitchen34/Kitchen34PlayController.ts` — kitchen34 모드 컨트롤러(경로가 다르면 `grep -rn "class Kitchen34PlayController" src` 로 찾아라).
5. `src/visual/audio/audio-types.ts` — `AUDIO_LEGACY_CUE_EVENT`, `AUDIO_CUE_PRIORITY`.

## 작성 내용

### 1. 표 A — cueId → 코드 방출 지점

`p0-sfx-spec.json` 의 **모든** cueId(55개)에 대해 한 행씩. 컬럼:

| cueId | bus | mode | 방출 파일:라인 | 방출 함수/분기 | 상태 | 비고 |

- `방출 파일:라인` 은 **실제 현재 파일 기준** 라인 번호. 추측 금지. 반드시 `grep -n` 으로 확인한 값을 적어라.
- `상태` 값은 정확히 다음 4개 중 하나:
  - `WIRED` — 코드에서 해당 cueId 문자열이 실제로 방출된다.
  - `WIRED-INDIRECT` — 다른 cueId 로 방출되지만 매핑상 같은 소리를 낸다(예: legacy `pickup` → `ingredient.pickup`). 매핑 근거를 비고에 적어라.
  - `MISSING` — 방출 지점이 코드에 없다.
  - `N/A-ENGINE` — kitchen34 처럼 엔진 이벤트가 없어 앱 계층에서 상태 diff 로 만들어야 하는 경우.
- 루프 cue(`cook.boil`, `cook.fry`, `fire.loop`, `tool.extinguisher.loop`, `wash.water`)는 시작·정지 **양쪽** 지점을 모두 적어라. 정지 지점이 없으면 `MISSING` 으로 표시.

### 2. 표 B — 누락 cue 목록과 필요한 훅

`MISSING` / `N/A-ENGINE` 인 cue 만 모아서:

| cueId | 필요한 트리거 신호 | 후보 훅 위치(파일:라인) | 난이도(상/중/하) | 비고 |

- UI cue(`ui.hover`, `ui.click`, `ui.confirm`, `ui.back`, `ui.invalid`)는 HUD 버튼 DOM 이벤트에서 나와야 한다. `Story16PlayableApp.ts` 의 버튼 바인딩 구역을 찾아 후보 라인을 적어라.
- kitchen34 의 `cook.sizzle_contact`, `cook.ready`, `cook.warning`, `cook.ruined`, `fire.ignite`, `fire.loop`, `tool.extinguisher.*` 는 `Kitchen34PlayController` 에 구조화 이벤트 리스너가 있는지 먼저 확인하고, 없으면 "리스너 신설 필요" 로 적어라. 이미 `setCueListener` 가 있는지도 확인.

### 3. 표 C — 루프 수명주기 점검

5개 루프 cue 각각:

| loop cue | 시작 조건 | 정지 조건 | 정지 코드 위치 | 누수 위험 |

"누수 위험" 은 라운드 종료·리트라이·스테이션 제거·일시정지 시 루프가 남을 수 있는지 판단해서 적어라.

### 4. 요약

- WIRED / WIRED-INDIRECT / MISSING / N/A-ENGINE 각각 몇 개인지.
- 지금 당장 코드 수정 없이 소리가 나는 비율(%).
- 우선순위 Top 5 누락 cue 와 그 이유 한 줄씩.

## 규칙

- 한국어로 쓴다.
- 파일:라인은 반드시 실제 확인한 값. 확인 못 하면 `확인불가` 로 적고 이유를 쓴다.
- 표는 마크다운. 55행 전부 채운다. "등", "생략" 금지.
- 문서 맨 끝에 `## 검증` 섹션을 두고, 네가 실행한 `grep`/`ls` 명령과 결과 요약을 3~6줄로 남긴다.
- 완료 후 콘솔에 `DONE: ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md (WIRED=n, INDIRECT=n, MISSING=n, NA=n)` 한 줄 출력.
