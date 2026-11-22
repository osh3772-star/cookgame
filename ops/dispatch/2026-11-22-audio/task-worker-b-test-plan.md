# 작업서 — 오디오 테스트 계획 작성 (Worker B / Gemini)

## 역할

너는 **테스트 설계 담당**이다. 코드를 **수정하지 않는다**. 테스트 계획 문서 하나를 쓴다.

## 산출물 (단 하나)

`ops/dispatch/2026-11-22-audio/audio-test-plan.md`

이 파일 외에는 **어떤 파일도 생성·수정·삭제하지 마라**. 테스트 파일도 지금은 만들지 마라 — 계획만 쓴다. `src/**`, `package.json`, `public/**` 절대 금지.

## 입력

1. `src/visual/audio/audio-logic.ts` — 순수 함수 모음(테스트 1순위 대상).
2. `src/visual/audio/audio-types.ts` — 타입/상수.
3. `src/visual/audio/KitchenAudioBus.ts` — Web Audio 런타임.
4. `src/visual/story16/story16-audio-events.ts` — 엔진→앱 이벤트 유니온.
5. `src/visual/story16/Story16StateEngine.ts` — `setAudioEventListener`, `emitAudioCue`, `emitAudioLoopStart`, `emitAudioLoopStop`.
6. `package.json` — 테스트 러너 확인(`vitest`).
7. 기존 테스트 위치: `grep -rln "vitest" src --include=*.test.ts | head -20` 로 실제 관례를 확인해라.

## 작성 내용

### 1. 테스트 환경 메모

- 기존 테스트 파일 위치 관례(같은 디렉터리 vs `__tests__`), import 스타일, `describe/it` 네이밍 언어를 조사해서 적어라.
- `AudioContext` 가 없는 Node 환경에서 `KitchenAudioBus` 를 어떻게 다뤄야 하는지: 생성자에서 AudioContext 를 즉시 만들지 않는지, `dispose()` 가 안전한지 **코드를 읽고 판단**해서 적어라.

### 2. `audio-logic.ts` 단위 테스트 목록

함수별로 표를 쓴다. 컬럼: `함수 | 케이스 | 입력 | 기대값 | 왜 중요한가`

반드시 포함:

- `dbToLinear` / `linearToDb` 왕복, 0 dB = 1.0, -6 dB ≈ 0.501, `-Infinity` 처리.
- `clamp` 경계.
- `hashString` / `hashUnit` 결정성(같은 입력 → 같은 값), `hashUnit` ∈ [0,1).
- `priorityForCue` — 알려진 cue, 모르는 cue(기본 50).
- `isPitchLockedCue` / `playbackRateForCue` — 피치 고정 cue 는 정확히 1.0, 일반 cue 는 시드에 따라 다르되 ±1.5% 이내, **같은 시드는 같은 값**(결정성).
- `dedupKeyFor` / `cooldownKeyFor` — eventId 있으면 eventId 기반, 없으면 entity/actor 기반.
- `cooldownMsFor` — 표에 있는 값(step 90, chop 55, chop_complete 120, wash.scrub 110, cook.warning 700, order.new 250, order.expired 180, ingredient/plate/container 40), 없는 cue 는 0.
- `nextVariantIndex` — 변형 개수 1이면 항상 0, 개수 N 이면 0..N-1 순환, 시드 다르면 시작점 다름.
- `createDedupCache` / `markDedup` — TTL 2500ms 내 중복 true, TTL 후 false, 512개 초과 시 축출.
- `pickVoiceToSteal` — 보이스 수 < 상한이면 null(도둑질 불필요), 가득 차면 최저 우선순위 반환, 동률이면 가장 오래된 것.
- `intensityGain` — 0 → 0.65, 1 → 1.0, 범위 밖 클램프.
- `isValidManifestShape` — 정상 매니페스트 true, `cues` 없음/배열/variants 빈 배열/sha256 누락 시 false.

각 케이스에 **구체적 입력값과 기대 숫자**를 적어라. "적절히" 금지.

### 3. `KitchenAudioBus` 통합 테스트 목록

가능한 것과 불가능한 것(브라우저 필요)을 구분해서 적어라:

| 시나리오 | 사전조건 | 조작 | 기대 | 실행 환경 |

반드시 포함:
- 매니페스트 fetch 실패 시 폴백(오실레이터)으로 소리 나는가.
- `playEvent` 중복 호출 시 dedup 윈도우 안에서 1회만 재생.
- 쿨다운 내 연타 시 무시.
- `startLoop` 같은 `loopKey` 두 번 → 한 번만, `stopLoop` 후 재시작 가능.
- 보이스 상한 32 초과 시 우선순위 낮은 것 steal.
- `setMusic(null)` 페이드아웃.
- `setMuted(true)` → `playEvent` 무시, `isMuted` 유지, localStorage 키 `overcook.s16.audioMuted` 값.
- `dispose()` 후 모든 메서드 no-throw.

### 4. `Story16StateEngine` 오디오 이벤트 테스트 목록

엔진은 순수 로직이라 테스트 가능하다. 표로:

| 시나리오 | 엔진 조작 | 기대 이벤트(순서 포함) |

반드시 포함:
- `setActiveActor` → `player.switch`.
- 보드에 재료 놓기 → `ingredient.place`.
- 보드 chop 1회 → `station.chop_crisp`(또는 재료별), 완료 시 `station.chop_complete` 추가.
- 냄비 삽입 → `ingredient.insert_dry` + `loop_start cook.boil pot:<id>`.
- 밥 완성 → `cook.ready` + `loop_stop pot:<id>`.
- 싱크 첫 스크럽 → `wash.start` + `loop_start wash.water`, 완료 시 `wash.complete` + `loop_stop`.
- 라운드 종료 → `round.time_up` + 모든 루프 정지.
- 남은 시간 30초 이하 진입 → `round.time_warning` **1회만**.
- `restartRound` 후 `timeWarningEmitted` 리셋되어 다시 경고 1회.
- 리스너 해제(`setAudioEventListener(null)`) 후 이벤트 미발생, 예외 없음.

### 5. 수동 QA 체크리스트

브라우저에서 사람이 확인할 항목. 표: `# | 절차 | 기대 | 실패 시 의심 지점`

반드시 포함: 첫 클릭 전 무음(자동재생 정책), 첫 제스처 후 unlock, 음소거 토글 후 새로고침 유지, 라운드 리트라이 시 루프 잔향 없음, 탭 백그라운드 전환 후 복귀 시 소리 정상, 32보이스 폭주(연타) 시 끊김 없음.

### 6. 실행 명령

정확한 명령줄:
- 전체: `npx vitest run`
- 오디오만: `npx vitest run src/visual/audio`
- 타입: `npx tsc --noEmit`
- 자산 검증(에셋 담당): `node tools/audio/validate-audio.mjs`

## 규칙

- 한국어로 쓴다.
- 기대값은 숫자로. "적당히", "잘" 금지.
- 코드 수정 금지. 테스트 파일 생성 금지.
- 문서 맨 끝 `## 근거` 섹션에 네가 읽은 파일과 확인한 라인 범위를 적어라.
- 완료 후 콘솔에 `DONE: ops/dispatch/2026-11-22-audio/audio-test-plan.md (logic=n cases, bus=n, engine=n, manual=n)` 한 줄 출력.
