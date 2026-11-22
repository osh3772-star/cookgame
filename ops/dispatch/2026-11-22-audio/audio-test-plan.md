# 오디오 서브시스템 테스트 계획서 (Audio Test Plan)

- **작성 일자:** 2026-11-22
- **작성자:** Worker B (Gemini / 테스트 설계 담당)
- **대상 범위:** `src/visual/audio/` (순수 로직 및 오디오 버스) 및 `src/visual/story16/` (엔진 오디오 이벤트 연동)
- **원칙:** 코드/테스트 파일 직접 수정 없음. 본 계획서에 정의된 사양에 따라 단위/통합/엔진/수동 검증을 단계별로 수행.

---

## 1. 테스트 환경 메모

### 1) 파일 위치 및 명명 관례
- **디렉터리 구조:** 본 저장소의 기존 Vitest 테스트 파일들은 모두 대상 서브시스템 폴더 하위의 `__tests__` 폴더에 위치합니다 (예: `src/visual/story16/__tests__/story-1-6-stars.test.ts`, `src/visual/kitchen/__tests__/kitchen-spec.test.ts`).
- **테스트 파일 명명:**
  - `audio-logic.ts` 단위 테스트: `src/visual/audio/__tests__/audio-logic.test.ts`
  - `KitchenAudioBus.ts` 통합/폴백 테스트: `src/visual/audio/__tests__/kitchen-audio-bus.test.ts`
  - `Story16StateEngine.ts` 오디오 이벤트 테스트: `src/visual/story16/__tests__/story-1-6-audio-events.test.ts`
- **import 스타일:** Vitest 표준 BDD API를 직접 가져옵니다.
  ```typescript
  import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
  ```
- **네이밍 및 언어:**
  - `describe` 및 `it` 블록 제목은 간결한 영문 또는 한글 문장형을 사용합니다 (예: `describe('audio-logic: dbToLinear and linearToDb', ...)`).
  - `expect` 단언문에는 구체적인 한글 맥락 레이블을 명시하여 회귀 실패 시 원인을 즉시 파악하도록 작성합니다 (예: `expect(dbToLinear(0), '0 dB 선형 게인').toBe(1.0)`).

### 2) Node.js 환경에서의 `KitchenAudioBus` 안전성 및 AudioContext 처리
- **인스턴스 생성 시 AudioContext 미생성:** `KitchenAudioBus`는 명시적 생성자에서 `AudioContext`를 즉시 생성하지 않으며, 필드 기본값(`private context: AudioContext | null = null;`)으로 초기화됩니다 (`KitchenAudioBus.ts:301`).
- **지연 초기화 및 전역 가드:** 오디오 컨텍스트는 첫 사용자 제스처 시 호출되는 `unlock()` 내부의 `getAudioContextConstructor()`를 통해서만 생성됩니다 (`KitchenAudioBus.ts:294~298`).
  - `globalThis.AudioContext ?? globalThis.webkitAudioContext`가 없는 Node.js / Vitest 환경에서는 `null`을 반환하고, `unlock()`은 예외 없이 즉시 `Promise.resolve()`를 반환합니다 (`KitchenAudioBus.ts:339`).
- **`dispose()` 안전성:** `this.disposed` 불리언 가드와 `context?.close()`에 대한 `try/catch` 및 Promise catch 핸들러가 완비되어 있어 AudioContext가 `null`이거나 이미 닫힌 상태에서도 예외를 던지지 않습니다 (`KitchenAudioBus.ts:727~756`).
- **실행 환경 분리 전략:**
  - `audio-logic.ts` 순수 함수 및 `Story16StateEngine.ts` 오디오 이벤트 방출: Web Audio 모킹 없이 순수 Node.js 환경에서 100% 고속 실행.
  - `KitchenAudioBus.ts` 통합 테스트: Web Audio 노드 연결 및 사운드 버퍼 재생 검증은 jsdom/Web Audio mock 환경 또는 실제 브라우저 환경에서 격리 실행.

---

## 2. `audio-logic.ts` 단위 테스트 목록 (총 28개 케이스)

| 함수 | 케이스 | 입력 | 기대값 | 왜 중요한가 |
| :--- | :--- | :--- | :--- | :--- |
| `dbToLinear` | 0 dB 기준 게인 | `0` | `1.0` | 0 dB는 감쇄나 증폭이 없는 원본 게인(1.0)이어야 함 |
| `dbToLinear` | -6 dB 반감 게인 | `-6` | `0.5011872336272722` ($10^{-6/20}$) | 오디오 믹스에서 -6 dB가 약 절반 진폭으로 정확히 변환되는지 검증 |
| `dbToLinear` | +6 dB 배가 게인 | `6` | `1.9952623149688795` ($10^{6/20}$) | 양수 dB 증폭 계산 정확성 |
| `dbToLinear` | 무한 감쇄(-Infinity) | `-Infinity` | `1` (`!Number.isFinite` 폴백) | 비정상 또는 무한대 입력 시 NaN 발생을 방지하고 안전 기본값 반환 |
| `dbToLinear` | NaN 입력 방어 | `NaN` | `1` | 오디오 노드 게인 크래시 방지 |
| `linearToDb` | 선형 1.0 기준 | `1.0` | `0` (dB) | 원본 진폭이 0 dB로 정확히 역변환되는지 확인 |
| `linearToDb` | 선형 약 0.501187 | `0.5011872336272722` | `-6.0` (dB) | -6 dB와의 상호 역산 정밀도 검증 |
| `linearToDb` | 제로 진폭(완전 무음) | `0` | `-Infinity` | 0 입력 시 `Math.log10(0)` 예외를 방어하고 물리적 무한 감쇄 표현 |
| `linearToDb` | 음수 진폭 방어 | `-0.5` | `-Infinity` | 로그 함수의 음수 입력으로 인한 NaN 오염 방지 |
| `linearToDb` | NaN 진폭 방어 | `NaN` | `-Infinity` | 비정상 입력 방어 |
| `dbToLinear` & `linearToDb` | 왕복 변환 정밀도 | `linearToDb(dbToLinear(-18))` | `-18.0` (허용오차 $10^{-9}$) | 믹서 버스 게인 연산 왕복 시 수치 왜곡이 발생하지 않음을 보장 |
| `clamp` | 정상 범위 내 값 | `clamp(0.5, 0, 1)` | `0.5` | 범위 내 값 변경 없음 |
| `clamp` | 하한값 미만 | `clamp(-0.25, 0, 1)` | `0.0` | 볼륨/게인 음수 침범 방지 |
| `clamp` | 상한값 초과 | `clamp(1.75, 0, 1)` | `1.0` | 오디오 클리핑 상한 제한 |
| `clamp` | 경계값 일치 | `clamp(0, 0, 1)`, `clamp(1, 0, 1)` | `0.0`, `1.0` | 등호 경계 조건 안정성 |
| `clamp` | NaN 입력 방어 | `clamp(NaN, 0.2, 0.8)` | `0.2` (최소값) | NaN 오디오 파라미터 유입 방어 |
| `hashString` | FNV-1a 결정성 | 동일한 `"station.chop_crisp:42"` 2회 | 동일한 32비트 부호없는 정수 | 동일한 큐와 시드에서 항상 동일한 난수 계통 보장 |
| `hashString` | 빈 문자열 기준값 | `""` | `2166136261` (`0x811c9dc5`) | FNV 오프셋 베이시스 초기값 유지 검증 |
| `hashString` | 단일 문자열 변경 | `"testA"` vs `"testB"` | 서로 다른 해시 정수 | 사운드 변형 선택 시 편향 방지 |
| `hashUnit` | 부동소수점 범위 | 임의의 문자열 100종 | $0 \le \text{unit} < 1.0$ | 오디오 변위 계산 시 1.0 미만의 안전 정규화 보장 |
| `priorityForCue` | 등록된 최고 우선순위 | `"round.time_up"` | `100` | 라운드 종료음이 다른 SFX에 의해 스틸되지 않도록 보장 |
| `priorityForCue` | 등록된 일반 우선순위 | `"station.chop_crisp"` | `50` | 도마 썰기 표준 우선순위 매핑 |
| `priorityForCue` | 등록된 최저 우선순위 | `"player.step"` | `25` | 발걸음 음이 중요한 조리 알림을 방해하지 않고 먼저 스틸되도록 함 |
| `priorityForCue` | 미등록 알 수 없는 큐 | `"unknown.custom_cue"` | `50` (`AUDIO_DEFAULT_PRIORITY`) | 신규 큐 추가 시 우선순위 누락으로 인한 크래시 방지 |
| `isPitchLockedCue` | 피치 고정 큐 식별 | `"ui.confirm"`, `"round.go"`, `"cook.ready"` | `true` | 음높이가 정보 전달의 핵심인 신호음의 고정 여부 확인 |
| `isPitchLockedCue` | 피치 가변 큐 식별 | `"station.chop_crisp"`, `"player.step"` | `false` | 기계총 효과 방지를 위한 미세 피치 가변 대상 확인 |
| `playbackRateForCue` | 피치 고정 큐 레이트 | `cueId="ui.confirm", seed=999` | 정확히 `1.0` | 고정 큐는 어떤 시드가 주어져도 피치가 변하지 않아야 함 |
| `playbackRateForCue` | 피치 가변 큐 레이트 범위 | `cueId="station.chop_crisp", seed=1..100` | $0.985 \le \text{rate} \le 1.015$ ($\pm 1.5\%$ 이내) | 도마 소리가 다른 도구처럼 왜곡되지 않으면서 반복감을 제거하는지 검증 |
| `playbackRateForCue` | 피치 가변 큐 결정성 | `cueId="player.step", seed=42` 2회 | 2회 모두 정확히 동일한 부동소수점 값 | 동일 이벤트 재생 시 렌더러 간 결정성 보장 |
| `playbackRateForCue` | 명시적 rate 지정 | `cueId="station.chop_crisp", seed=1, explicit=1.25` | `1.25` | 애니메이션 배속 연동 등 외부 지정 레이트 우선권 검증 |
| `playbackRateForCue` | 명시적 rate 클램프 | `explicit=0.1` 및 `explicit=3.5` | `0.5` 및 `2.0` | Web Audio 재생 레이트의 극단적 오작동 방지 |
| `dedupKeyFor` | eventId 보유 시 | `cueId="ui.click", { eventId: "s16:10" }` | `"event:s16:10\|ui.click"` | 게임 이벤트 ID 기반 확정 중복 식별 |
| `dedupKeyFor` | correlationId 보유 시 | `cueId="ui.click", { correlationId: "c:99" }` | `"corr:c:99\|ui.click"` | 예측-확정 쌍 사운드 중복 식별 |
| `dedupKeyFor` | 식별자 부재 시 | `cueId="ui.click", {}` | `null` | 중복 필터링을 우회하고 통과시킴 |
| `cooldownKeyFor` | entityId 보유 시 | `cueId="cook.warning", { entityId: "pot:stove_1" }` | `"cd:cook.warning\|pot:stove_1"` | 화구별 독립 쿨다운 키 분리 확인 |
| `cooldownKeyFor` | entityId 부재 시 | `cueId="player.step", {}` | `"cd:player.step\|global"` | 전역 쿨다운 키 기본값 매핑 확인 |
| `cooldownMsFor` | 주요 큐별 쿨다운 값 | `player.step` / `station.chop_crisp` / `cook.warning` / `order.new` / `ingredient.pickup` | `90` / `55` / `700` / `250` / `40` (ms) | 설계서 20.2 쿨다운 타임테이블 일치 여부 확인 |
| `cooldownMsFor` | 미지정 큐 기본값 | `"custom.ambient"` | `60` (ms) | 미지정 사운드의 기본 연타 방지 시간(60ms) 확인 |
| `nextVariantIndex` | 변형 1개 단일 파일 | `variantCount=1, cursor=0..5, seed=42` | 항상 `0` | 단일 파일 큐의 인덱스 오버플로 방지 |
| `nextVariantIndex` | 변형 N개 순환 | `variantCount=4, cursor=0, 1, 2, 3, seed=0` | 순차적으로 `(offset + cursor) % 4` 순환 | 동일 사운드 연속 재생 시 인접 파일 중복 회피 |
| `nextVariantIndex` | 시드별 오프셋 변화 | `seedA=1` vs `seedB=2` | 서로 다른 시작 인덱스 생성 가능 | 두 셰프가 동시에 작업할 때 동일 샘플이 동시 재생되는 위상 간섭 방지 |
| `createDedupCache` / `markDedup` | 최초 키 등록 | `key="k1", nowMs=1000` | `false` (중복 아님, 최초 통과) | 정상 재생 허용 |
| `createDedupCache` / `markDedup` | TTL(2500ms) 내 중복 | `key="k1", nowMs=2000` ($\Delta t=1000$) | `true` (중복 검출, 재생 차단) | 2.5초 내 동일 게임 이벤트 사운드 중복 재생 방지 |
| `createDedupCache` / `markDedup` | TTL 경과 후 재등록 | `key="k1", nowMs=3600` ($\Delta t=2600$) | `false` (만료 후 재허용) | 만료된 이벤트 키 재사용 허용 |
| `createDedupCache` / `markDedup` | 512개 초과 축출 (LRU) | 513개 고유 키 순차 삽입 | 최초 키("k1") 삭제, 크기 512 유지 | 메모리 누수 방지 |
| `pickVoiceToSteal` | 활성 보이스 없음 | `voices=[], incomingPriority=80` | `null` | 도둑질 불필요 |
| `pickVoiceToSteal` | 유입 우선순위가 최저보다 낮음 | `voices=[P50, P40, P60], incoming=30` | `null` | 중요 사운드가 낮은 사운드에 의해 끊기지 않음 |
| `pickVoiceToSteal` | 유입 우선순위가 최저보다 높음 | `voices=[P50, P40, P60], incoming=55` | `1` (인덱스 1의 P40 희생) | 가장 중요도가 낮은 보이스 정상 탈취 |
| `pickVoiceToSteal` | 최저 우선순위 동률 시 | `voices=[P40 t=1000, P40 t=2000], incoming=50` | `0` (더 오래된 t=1000 희생) | 동률 시 재생된 지 가장 오래된 보이스 교체 (자연스러운 페이드아웃) |
| `pickVoiceToSteal` | 알림(P80 이상) 특례 | `voices=[P80, P85], incoming=80` | `0` (동률 P80 희생 허용) | 긴급 알림(P80+)은 동률 우선순위 보이스도 교체할 수 있도록 허용 |
| `intensityGain` | 기본값 (undefined) | `undefined` | `1.0` | 머신 부하 파라미터 미제공 시 원본 게인 유지 |
| `intensityGain` | 최소 강도 (0.0) | `0.0` | `0.65` | 화력이 최저여도 머신 동작 소리가 완전히 꺼지지 않고 65% 유지 |
| `intensityGain` | 최대 강도 (1.0) | `1.0` | `1.0` | 최대 화력 시 100% 게인 |
| `intensityGain` | 중간 강도 (0.5) | `0.5` | `0.825` ($0.65 + 0.5 \times 0.35$) | 선형 보간 정확성 |
| `intensityGain` | 범위 밖 클램프 | `-0.2` 및 `1.5` | `0.65` 및 `1.0` | 비정상 시뮬레이션 수치 유입 방어 |
| `isValidManifestShape` | 정상 매니페스트 | `{ schemaVersion: "1.0", sampleRate: 44100, bitDepth: 16, channels: 2, cues: {} }` | `true` | 올바른 오디오 매니페스트 구조 통과 |
| `isValidManifestShape` | null 또는 비객체 | `null`, `undefined`, `"string"`, `123` | `false` | 유효하지 않은 JSON 파싱 결과 방어 |
| `isValidManifestShape` | 필수 필드 누락 | `schemaVersion` 누락 또는 숫자 | `false` | 스키마 불일치 감지 |
| `isValidManifestShape` | cues가 배열인 경우 | `{ ..., cues: [] }` | `false` | cues는 맵 객체여야 함 (배열 불가) |

---

## 3. `KitchenAudioBus` 통합 테스트 목록 (총 8개 시나리오)

| 시나리오 | 사전조건 | 조작 | 기대 | 실행 환경 |
| :--- | :--- | :--- | :--- | :--- |
| 1. 매니페스트 fetch 실패 시 오실레이터 폴백 동작 | `unlock()` 완료, 매니페스트 URL에 대해 fetch 404/거부 모킹 | `playEvent('ui.click')` 및 `playEvent('ingredient.pickup')` 호출 | `manifestState`가 `'missing'`으로 전환되고, 내장 `FALLBACK_SPECS` 오실레이터 사운드가 정상 재생되며 `playedCount` 증가, 에러 throw 없음 | 브라우저 또는 Web Audio mock 환경 |
| 2. `playEvent` 중복 호출 시 dedup 윈도우 내 1회만 재생 | `unlock()` 완료, 사운드 버퍼 로드 완료 | 동일한 `{ eventId: 'evt_sync_01' }` 옵션으로 `playEvent('ingredient.place', options)`를 10ms 간격으로 2회 연속 호출 | 첫 번째 호출은 `true` 반환 및 보이스 재생, 두 번째 호출은 `false` 반환, `dedupedCount`가 1 증가하고 사운드는 1회만 재생 | 브라우저 또는 Web Audio mock 환경 |
| 3. 쿨다운 윈도우 내 연타 시 무시 | `unlock()` 완료 | 동일한 `station.chop_crisp` (쿨다운 55ms)에 대해 `nowMs` 기준 10ms, 20ms 간격으로 연속 호출 | 55ms 쿨다운 윈도우 내에 인입된 호출은 무시(`skippedCount` 증가)되고 중복 타격음 차단 | 브라우저 또는 Web Audio mock 환경 |
| 4. `startLoop` 중복 무시 및 `stopLoop` 후 재시작 허용 | `unlock()` 완료 | 1) 동일한 `loopKey = 'pot:stove_1'`로 `startLoop` 2회 호출<br>2) `stopLoop('pot:stove_1')` 호출<br>3) 다시 `startLoop` 호출 | 1) 두 번째 `startLoop`는 기존 핸들을 유지하고 중복 사운드 소스를 생성하지 않음<br>2) `stopLoop` 시 게인이 페이드아웃되며 루프 맵에서 제거<br>3) 정지 후 재시작 시 신규 루프 핸들이 정상 등록됨 | 브라우저 또는 Web Audio mock 환경 |
| 5. 보이스 상한 32 초과 시 우선순위 기반 보이스 스틸 | `unlock()` 완료, 이미 32개의 P25(`player.step`) 보이스가 재생 중 | 우선순위 90인 `cook.warning`을 `playEvent`로 재생 요청 | 활성 보이스 수가 32개를 초과하지 않으며, 가장 오래된 P25 보이스 1개가 `retireVoice`로 종료되고 `cook.warning`이 정상 재생됨 | 브라우저 또는 Web Audio mock 환경 |
| 6. `setMusic(null)` 페이드아웃 및 정리 | BGM 재생 중 | `setMusic(null, { fadeOutSec: 0.1 })` 호출 | BGM 게인이 0으로 감쇄되고 이전 음악 소스가 정지 및 null 처리됨 | 브라우저 또는 Web Audio mock 환경 |
| 7. `setMuted(true)` 시 사운드 차단 및 설정 보존 | `unlock()` 완료, 기본 음소거 해제 상태 | `setMuted(true)` 호출 후 `playEvent('ingredient.pickup')` 호출 | `isMuted()`가 `true`를 반환하고, `playEvent`는 `false`를 반환하며 어떠한 오디오 소스도 스케줄링되지 않음. `Story16PlayableApp` 연동 시 `localStorage.getItem('overcook.s16.audioMuted') === 'true'` 확인 | 브라우저 또는 localStorage 환경 |
| 8. `dispose()` 호출 후 모든 메서드 no-throw 안전성 | 버퍼, 루프, 패턴 등이 활성화된 오디오 버스 인스턴스 | `dispose()` 호출 후 `unlock()`, `playEvent()`, `startLoop()`, `setMuted()`, `setVolume()` 등 모든 공개 메서드 호출 | 모든 메서드가 예외를 발생시키지 않고 안전하게 조기 반환(`false` 또는 `Promise.resolve()`)하며 오디오 컨텍스트가 정상 close됨 | Node.js / 브라우저 공통 |

---

## 4. `Story16StateEngine` 오디오 이벤트 테스트 목록 (총 10개 시나리오)

| 시나리오 | 엔진 조작 | 기대 이벤트 (순서 및 인자 포함) |
| :--- | :--- | :--- |
| 1. 활성 셰프 전환 | `engine.setActiveActor('actor_p2')` 호출 | `kind: 'cue'`, `cueId: 'player.switch'`, `entityId: 'actor_p2'`, `actorId: 'actor_p2'` 이벤트가 단 1회 방출됨 |
| 2. 작업대에 재료 배치 | 셰프 손에 `lettuce_whole`을 들고 빈 도마 작업대에서 `interactPlace()` 호출 | `kind: 'cue'`, `cueId: 'ingredient.place'`, `entityId: <stationId>`, `material: 'crisp'` 이벤트 방출 |
| 3. 도마 재료 썰기 및 완료 | 도마 위 `cucumber_whole`에 대해 1) `workAtStation(chefX, chefZ, yaw)` 1타 호출<br>2) 필요 타수(3타) 채워 썰기 완수 | 1) 1타마다: `kind: 'cue'`, `cueId: 'station.chop_crisp'`, `entityId: <stationId>`, `material: 'crisp'`<br>2) 완수 시: `station.chop_crisp` 방출 직후 `cueId: 'station.chop_complete'` 이벤트가 연이어 방출됨 |
| 4. 냄비에 생쌀 투입 및 가열 루프 개시 | 셰프 손에 `rice_raw`를 들고 비어있는 `stove_pot` 작업대에서 상호작용 | 1) `kind: 'cue'`, `cueId: 'ingredient.insert_dry'`, `entityId: <stationId>`, `material: 'dry'`<br>2) `kind: 'loop_start'`, `loopCueId: 'cook.boil'`, `loopKey: 'pot:<stationId>'` 순으로 방출됨 |
| 5. 밥 짓기 완료 | 쌀이 든 냄비의 조리 시간 경과(`update(RICE_COOK_DURATION_SEC)`) | 1) `kind: 'cue'`, `cueId: 'cook.ready'`, `entityId: <stationId>'`<br>2) `kind: 'loop_stop'`, `loopKey: 'pot:<stationId>'` 이벤트가 정확한 순서로 방출됨 |
| 6. 싱크대 설거지 진행 및 완료 | 더러운 접시(`dirty_plate`)가 있는 싱크대에서<br>1) 첫 스크럽 실행<br>2) 완수 타수(3타) 도달 | 1) 첫 스크럽: `wash.start` $\rightarrow$ `loop_start (wash.water, loopKey: 'sink:<stationId>')` $\rightarrow$ `wash.scrub` 순차 방출<br>2) 완료 시: `wash.complete` $\rightarrow$ `loop_stop (loopKey: 'sink:<stationId>')` $\rightarrow$ `wash.stop` 순차 방출 |
| 7. 라운드 타임업 종료 | 제한시간 0초 도달 (`update(dt)`로 남은 시간 0초 이하 경과) | 1) `kind: 'cue'`, `cueId: 'round.time_up'`, `entityId: 'round:1'` 방출<br>2) 활성화되어 있던 모든 조리/세척 루프에 대해 `loop_stop` 이벤트 전수 방출 (`stopAllAudioLoops`) |
| 8. 30초 이하 시간 경고 1회 한정 방출 | 잔여 시간이 35초에서 29초로 줄어들도록 `update(6.0)` 호출 후, 추가로 `update(1.0)` 호출 | 최초 30초 이하 진입 프레임에서 `kind: 'cue'`, `cueId: 'round.time_warning'`이 정확히 1회 방출되고, 이후 29초 $\rightarrow$ 28초 프레임에서는 재방출되지 않음 |
| 9. 라운드 재시작 시 시간 경고 플래그 리셋 | `timeWarningEmitted`가 true인 상태에서 `engine.restartRound()` 호출 후 다시 30초 이하로 진행 | `timeWarningEmitted` 플래그가 `false`로 리셋되어, 새 라운드에서 30초 이하 진입 시 다시 `round.time_warning`이 정상 1회 방출됨 |
| 10. 리스너 해제 안전성 | `engine.setAudioEventListener(null)` 호출 후 썰기, 설거지, 재료 배치, 라운드 종료 등 일련의 엔진 상호작용 수행 | 어떠한 콜백 예외도 발생하지 않으며, null 리스너 상태에서 무응답 안전성이 유지됨 |

---

## 5. 수동 QA 체크리스트 (총 6개 항목)

| # | 절차 | 기대 | 실패 시 의심 지점 |
| :-: | :--- | :--- | :--- |
| 1 | 브라우저에서 페이지 로드 후 어떠한 키보드/마우스/터치 입력도 하지 않은 상태 유지 | 배경 음악, UI 효과음 등 일체의 오디오 출력이 없어야 함 (완전 무음) | 브라우저 자동재생 차단 정책(Autoplay Policy) 위반 여부, `unlock()` 이전 사운드 재생 시도 여부 |
| 2 | 페이지 화면을 마우스로 1회 클릭하거나 키보드 임의 키를 1회 누름 | Web Audio AudioContext가 `'running'` 상태로 전환되며 오디오 언락 완료, 클릭/호버 효과음이 정상 출력 | `KitchenAudioBus.unlock()`이 사용자 입력 이벤트 리스너에 올바르게 바인딩되었는지 확인 |
| 3 | 일시정지 메뉴(ESC)에서 음소거를 켜고(`Muted = true`), 페이지를 새로고침(F5) 후 게임 재진입 | 새로고침 후에도 음소거 상태가 유지되며 효과음이 일체 나지 않아야 함 | `localStorage` 키 `overcook.s16.audioMuted` 저장 및 앱 시작 시 복원 로직 누락 |
| 4 | 냄비에 쌀을 안치고 설거지를 진행하여 물 끓는 소리와 수돗물 소리가 나는 도중, ESC $\rightarrow$ '다시 시작' 선택 | 라운드가 재시작되는 즉시 이전 라운드의 물 끓는 소리와 수돗물 루프 사운드가 0.01초 내에 완전히 멈추고 잔향이 남지 않아야 함 | `Story16StateEngine.restartRound()` 또는 `Story16PlayableApp` 재시작 시 `audioBus.stopAllLoops()` 누락 |
| 5 | 게임 진행 도중 다른 브라우저 탭으로 전환했다가 5초 후 다시 게임 탭으로 포커스 복귀 | 탭 복귀 시 오디오 버퍼가 깨지거나 왜곡되지 않고 정상적인 게임 사운드가 유지되어야 함 | AudioContext의 `onstatechange` 처리 또는 백그라운드 스케줄링 큐 누적 현상 |
| 6 | 도마 썰기 키와 재료 픽업/투척 키를 4명의 플레이어가 동시에 난타하여 32개 이상의 효과음 동시 유발 | 브라우저 Web Audio 프로세스가 크래시되거나 오디오 드롭아웃(뚝뚝 끊김) 없이 낮은 우선순위 사운드(발걸음 등)부터 자연스럽게 스틸되며 매끄럽게 동작 | `pickVoiceToSteal` 로직 미동작 또는 `MAX_SFX_VOICES` 상한 초과로 인한 브라우저 오디오 스레드 과부하 |

---

## 6. 실행 명령

향후 테스트 및 검증 단계에서 실행할 정확한 명령줄입니다:

- **전체 단위/통합 테스트 실행:**
  ```sh
  npx vitest run
  ```
- **오디오 서브시스템 전용 테스트 실행:**
  ```sh
  npx vitest run src/visual/audio
  ```
- **Story 1-6 오디오 이벤트 테스트 실행:**
  ```sh
  npx vitest run src/visual/story16/__tests__/story-1-6-audio-events.test.ts
  ```
- **타입스크립트 정적 타입 검사:**
  ```sh
  npx tsc --noEmit
  ```
- **오디오 자산 매니페스트 유효성 검증 (에셋 스크립트):**
  ```sh
  node tools/audio/validate-audio.mjs
  ```

---

## 7. 근거 (Evidence)

본 테스트 계획서는 저장소 내 아래 소스 코드 파일의 실제 구현을 전수 열람 및 실측 대조하여 작성되었습니다:

- `src/visual/audio/audio-logic.ts` (L1 ~ L186 전수): `dbToLinear`, `linearToDb`, `clamp`, `hashString`, `hashUnit`, `priorityForCue`, `isPitchLockedCue`, `playbackRateForCue`, `dedupKeyFor`, `cooldownKeyFor`, `cooldownMsFor`, `nextVariantIndex`, `createDedupCache`, `markDedup`, `pickVoiceToSteal`, `intensityGain`, `isValidManifestShape`
- `src/visual/audio/audio-types.ts` (L1 ~ L182 전수): `AUDIO_BUS_GAIN_DB`, `AUDIO_CUE_PRIORITY`, `AUDIO_DEFAULT_PRIORITY`(50), `AUDIO_PITCH_LOCKED_CUES`, `AUDIO_LEGACY_CUE_EVENT`
- `src/visual/audio/KitchenAudioBus.ts` (L1 ~ L850): AudioContext 지연 초기화(`getAudioContextConstructor`), `unlock()`, `prepareContext()`, `dispose()`, `playEvent()`, `startLoop()`, `stopLoop()`, `setMuted()`, `setMusic()`, `FALLBACK_SPECS`, 보이스 스틸(`MAX_SFX_VOICES=32`)
- `src/visual/story16/story16-audio-events.ts` (L1 ~ L40 전수): `Story16AudioCueEvent`, `Story16AudioLoopStartEvent`, `Story16AudioLoopStopEvent`, `Story16AudioEventListener` 인터페이스
- `src/visual/story16/Story16StateEngine.ts` (L160 ~ L1620): `setAudioEventListener`, `emitAudioCue`, `emitAudioLoopStart`, `emitAudioLoopStop`, `stopAllAudioLoops`, `setActiveActor`(`player.switch`), `interactPlace`(`ingredient.place`), `workAtStation`(`station.chop_*`, `station.chop_complete`, `wash.start`, `wash.water`, `wash.scrub`, `wash.complete`, `wash.stop`), `cook.boil`, `cook.ready`, `round.time_warning`, `round.time_up`, `restartRound` 플래그 초기화
- `src/visual/story16/Story16PlayableApp.ts` (L172 ~ L2820): `STORY16_AUDIO_MUTED_KEY = 'overcook.s16.audioMuted'`, `readStory16AudioMuted()`, `writeStory16AudioMuted()`, UI 큐 및 결과 화면 스팅어 연동 지점
- `ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md` (L1 ~ L131): 55개 P0 오디오 큐 연동 상태 및 루프 수명주기 대조
