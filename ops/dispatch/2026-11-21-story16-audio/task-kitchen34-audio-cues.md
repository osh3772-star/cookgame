# 작업서 — kitchen34 코스에도 같은 효과음 큐 연결 (2차)

작성: 2026-11-21 / 배정 대상: Claude (term_fa335b98)

## 배경

직전 작업(커밋 `4260807`)에서 `KitchenAudioBus`를 Story 1-6 엔진에 연결했다. 그때 일부러 kitchen34 코스는 범위에서 뺐다. 이제 같은 패턴을 kitchen34 쪽에 붙인다. Story 1-6에서 이미 검증된 방식을 그대로 복사하는 작업이라 새 설계가 필요 없다.

## 목표

`Kitchen34PlayController`가 `Story16StateEngine`과 **같은 모양의 큐 훅**을 갖고, 앱이 하나의 `KitchenAudioBus`로 둘 다 처리한다.

1. `Kitchen34PlayController`에 `setCueListener(listener: ((cue: KitchenAudioCue) => void) | null)`와 private `emitCue`를 추가한다. 시그니처·예외 삼킴·`null` 기본값을 `Story16StateEngine`과 동일하게 맞춘다. 타입은 `import type { KitchenAudioCue } from '../audio/KitchenAudioBus'`.
2. 다음 지점에서만 큐를 낸다.
   - `pickup`: 손으로 재료/접시/도구를 집는 분기. 이미 `lastActionMessage = ... 집음`을 쓰는 지점들(대략 3542, 3764, 3776, 3821, 3936, 3977, 4042, 4185, 5969 부근). 같은 동작이 여러 분기로 흩어져 있으면 **집기가 성공한 분기 전부**에 붙인다.
   - `chop`: 도마 썰기 완료 분기(대략 4436, `도마 썰기 완료!`). 싱크 설거지 완료(4461)는 `chop`이 아니다 — 큐를 넣지 않는다.
   - `serve`: 배식 성공(대략 4078).
   - `reject`: 배식 거부(대략 4081).
   - `round_end`: kitchen34 라운드가 실제로 종료 상태로 전이하는 지점이 있으면 거기에만. 그런 전이가 없거나 불명확하면 **넣지 말고 보고**한다. 억지로 만들지 않는다.
3. 앱 배선: `Story16PlayableApp`은 이미 `audioBus`를 소유하고 `engine.setCueListener(...)`를 걸어 두었다. kitchen34 컨트롤러가 생성되는 지점에서 같은 버스를 물려 `emitCue`가 `audioBus.play`로 이어지게 한다. **음소거 상태·저장 키(`overcook.s16.audioMuted`)·일시정지 버튼은 그대로 재사용**한다. 새 설정 키를 만들지 않는다.
4. 지금 `setupStory16Audio`의 리스너는 `if (this.disposed || this.kitchen34ModeActive) return;`로 kitchen34에서 소리를 막고 있다. 이 가드를 없애고 두 컨트롤러 모두 소리를 내게 한다. 단 kitchen34 컨트롤러가 아직 없을 때(스토리 모드)는 아무 일도 없어야 한다.
5. 컨트롤러 dispose/코스 전환 경로에서 `setCueListener(null)`을 호출해 죽은 객체로 큐가 가지 않게 한다. `KitchenAudioBus` 인스턴스는 앱이 가진 것을 계속 쓴다(새로 만들지 않는다).

## 손대는 파일

- `src/visual/kitchen/Kitchen34PlayController.ts` (큐 훅 + 호출 지점)
- `src/visual/story16/Story16PlayableApp.ts` (배선, 가드 제거)

`src/visual/audio/KitchenAudioBus.ts`, `Story16StateEngine.ts`는 수정하지 않는다. 이미 되어 있다.

## 하지 말 것

- `Kitchen34PlayController.ts`의 기존 로직·좌표·점수·메시지를 바꾸지 않는다. `emitCue` 한 줄만 추가한다.
- 9,452줄짜리 파일이다. 구조를 정리하거나 이름을 바꾸지 말고, 지정된 지점에만 최소 침습으로 넣는다.
- 설거지·던지기·소화기 분사에 소리를 넣지 않는다(이번 큐 5종에 없다).
- 새 오디오 파일, BGM, 새 테스트 파일 금지.

## 검증

AGENTS.md에 따라 `tsc`/`vitest`/브라우저 실행은 하지 않는다. 편집한 지점을 직접 읽어 확인하고 `구현 완료 / 검증 대기`로 보고한다.

## 보고 형식

- 큐별 호출 지점(파일:라인)과 그 지점이 성공 분기인지 확인한 방법
- `round_end`를 넣었는지, 넣지 않았다면 이유
- kitchen34에서 소리가 나지 않던 가드를 어떻게 바꿨는지
- 후부키가 실기기에서 확인할 것
