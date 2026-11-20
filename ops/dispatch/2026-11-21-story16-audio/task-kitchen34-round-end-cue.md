# 작업서 — kitchen34 라운드 종료 큐 연결 (3차, 작은 작업)

작성: 2026-11-21 / 배정 대상: Claude (term_fa335b98)

## 배경

`9c6a26c`에서 kitchen34 코스의 `pickup`/`chop`/`serve`/`reject` 큐를 연결했다. `round_end`만 빠졌다. 이유는 `Kitchen34PlayController`에는 라운드 종료 전이가 없고, 종료는 앱이 소유한 `KitchenCampaignRound.advance()`의 `PLAYING → ENDED` 전이이기 때문이다.

## 목표

kitchen34 라운드가 실제로 끝나는 순간 `round_end` 큐가 **한 번만** 울린다.

1. `Story16PlayableApp`에서 `kitchenCampaignRound`(이름은 실제 필드명을 따른다)의 phase를 관찰해 `PLAYING → ENDED`로 바뀌는 프레임에 `playSoundCue('round_end')`를 호출한다.
2. 같은 라운드에서 두 번 울리지 않아야 한다. 이미 ENDED인 상태로 tick이 반복되거나, 결과 화면을 닫고 다시 열어도 재발생하지 않게 한다. 라운드를 재시작해 새로 PLAYING이 되면 그 다음 종료에는 다시 울려야 한다.
3. Story 1-6 엔진의 `round_end`(엔진 `endRound`)와 중복되지 않아야 한다. kitchen34 모드에서는 엔진이 tick되지 않으므로 실제로 겹치지 않지만, 코드로도 모드 분기가 명확해야 한다.

## 손대는 파일

- `src/visual/story16/Story16PlayableApp.ts` 만.

`Kitchen34PlayController.ts`, `KitchenAudioBus.ts`, `Story16StateEngine.ts`는 수정하지 않는다.

## 하지 말 것

- `KitchenCampaignRound`의 상태 머신·타이머 로직을 바꾸지 않는다. 관찰만 한다.
- 새 큐 종류를 추가하지 않는다(`round_end` 하나).
- 결과 화면 UI를 바꾸지 않는다.

## 검증

AGENTS.md에 따라 `tsc`/`vitest`/브라우저 실행은 하지 않는다. 편집한 지점을 직접 읽어 확인하고 `구현 완료 / 검증 대기`로 보고한다.

## 보고 형식

- phase를 관찰하는 위치(파일:라인)와 중복 방지 방법
- 재시작 후 다시 울리는지 확인한 경로
- 후부키가 실기기에서 확인할 것
