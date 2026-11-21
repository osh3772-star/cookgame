# 작업서 — Story 1-6에 기존 KitchenAudioBus 연결 (효과음)

작성: 2026-11-21 / 배정 대상: Claude (term_fa335b98)

## 배경

`src/visual/audio/KitchenAudioBus.ts`는 완성된 WebAudio 효과음 버스인데 **프로젝트 어디에서도 사용되지 않는다** (`grep -rn KitchenAudioBus src/` 결과 자기 파일 1건뿐). 큐는 `pickup | chop | serve | reject | round_end` 5종이고, AudioContext 생성·resume·master gain·보이스 정리·dispose까지 이미 구현돼 있다.

Story 1-6는 지금 무음이다. 조리 동작에 소리가 없어 손맛 피드백이 없다. 새 오디오 에셋을 만들 필요 없이 이미 있는 버스를 엔진 이벤트에 연결하는 것이 이번 작업이다.

## 목표

Story 1-6 로컬 한 판에서 다음 5가지 순간에 효과음이 난다. 그리고 사용자가 소리를 끌 수 있다.

| 순간 | 큐 |
| --- | --- |
| 재료/접시 집기 | `pickup` |
| 썰기 완료(도마) | `chop` |
| 배식 성공 | `serve` |
| 주문 불일치로 배식 거부 | `reject` |
| 라운드 종료 | `round_end` |

## 구현 지침

1. **엔진에 큐 훅을 추가한다.** `Story16StateEngine`은 지금 `lastActionMessage` 문자열만 남기고 이벤트를 내보내지 않는다. 생성자 옵션(또는 setter)으로 `onCue?: (cue: KitchenAudioCue) => void` 같은 선택 콜백을 받아, 위 5개 지점에서만 호출한다. 기존 공개 API·스냅샷·테스트 계약은 바꾸지 않는다. 콜백이 없으면 아무 일도 일어나지 않아야 한다.
2. **앱에서 버스를 소유한다.** `Story16PlayableApp`이 `KitchenAudioBus` 인스턴스를 만들고, 첫 사용자 제스처(Enter 시작, 포인터다운, 첫 키 입력 중 가장 먼저 오는 것)에서 `unlock()`을 호출한다. 브라우저 자동재생 정책 때문에 unlock 전에는 `play()`가 false를 반환하는 것이 정상이다.
3. **음소거 UI.** HUD 또는 일시정지 오버레이에 음소거 토글 버튼을 둔다. 상태는 `localStorage`에 저장한다(키 예: `overcook.s16.audioMuted`). 저장소 접근은 try/catch로 감싸 프라이빗 모드에서도 죽지 않게 한다. 버튼은 `aria-pressed`로 상태를 노출하고, 기존 HUD의 DOM 쓰기 메모이제이션 패턴을 따른다.
4. **정리.** 앱 teardown/나가기/재시작 경로에서 `bus.dispose()`를 호출한다. 재시작은 버스를 새로 만들지 말고 같은 인스턴스를 유지한다(재시작마다 AudioContext를 새로 만들면 브라우저가 컨텍스트 수를 제한한다).
5. **headless 안전.** `AudioContext`가 없는 환경(노드/vitest)에서 앱을 만들어도 예외가 나면 안 된다. `KitchenAudioBus`가 이미 `getAudioContextConstructor()`로 방어하지만, 앱 쪽에서도 `typeof window === 'undefined'` 상황을 깨뜨리지 않는지 확인한다.

## 손대는 파일

- `src/visual/story16/Story16StateEngine.ts` (큐 훅만)
- `src/visual/story16/Story16PlayableApp.ts` (버스 소유·unlock·dispose·큐 배선)
- `src/visual/story16/Story16HudOverlay.ts` 또는 `Story16PauseOverlay.ts` (음소거 버튼, 한 곳만)
- 필요하면 `src/visual/story16/story-1-6-types.ts` (콜백 타입)

`src/visual/audio/KitchenAudioBus.ts`는 **수정하지 않는다.** 이미 충분하다.

## 하지 말 것

- 새 오디오 파일(mp3/wav/ogg) 추가 금지. 합성음만 쓴다.
- 배경 음악(BGM) 추가 금지. 이번 범위는 효과음 5종이다.
- 다른 스토리/kitchen34 컨트롤러에 동시에 배선하지 않는다. Story 1-6 먼저 끝내고 별도 작업으로 넘긴다.
- 기존 테스트를 약화시키지 않는다. 기존 단언을 지우거나 `expect`를 느슨하게 바꾸면 안 된다.
- `index.html`, `fixtures/web/story-1-6/index.html`은 건드리지 않는다.

## 검증

AGENTS.md에 따라 `tsc`/`vitest`/브라우저 실행은 후부키 팀 몫이다. 너는 다음만 한다.

- 편집한 파일이 문법적으로 온전한지 직접 읽어 확인한다.
- 큐가 실제로 호출되는 지점의 조건을 코드로 확인해 보고서에 적는다(예: "배식 성공 분기 line N").
- 새로 만든 순수 로직(음소거 상태 저장/복원, 큐 매핑)이 있으면 기존 테스트 파일 옆에 단위 테스트를 추가해도 된다. 단, 실행은 하지 않고 "검증 대기"로 보고한다.

## 보고 형식

`구현 완료 / 검증 대기`로 시작하고 다음을 포함한다.

- 큐별 호출 지점(파일:라인)
- 음소거 저장 키와 기본값
- dispose를 호출하는 경로 목록
- 기존 공개 API에서 바뀐 것이 있는지 (없어야 정상)
- 후부키가 실기기에서 확인해야 할 것(소리 나는지, 음소거 후 재시작해도 유지되는지, iOS Safari에서 첫 제스처 후 소리 나는지)
