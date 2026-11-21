# OMH 풀무 연속 입력 구현 — 완료 보고

> 중간 작업자의 당시 보고 기록이다. 실제 실행 증거가 아니며, 아래 완료·호환 단정은 후부키 검수 결과가 아니다. Claude Opus가 후속 구현에서 소지 조건·지속 갱신·입력 중단·단발 호환 등을 보완했다. 최종 구현 설명은 `claude-bellows-held-completion-result.md`, 추가 검수 기준은 `0fc3deb`다.

## 수정 파일

| 파일 | 변경 내용 |
|---|---|
| `src/visual/input/KeyboardInput.ts` | `isWorkHeld(): boolean` 추가 (C/F held 상태 반환) |
| `src/visual/kitchen/Kitchen34PlayController.ts` | `bellowsWorkHeld` 필드 추가, `setBellowsWorkHeld(held: boolean): void` 추가, `advanceHeatSources`에서 `bellowsHolderActorId === this.actorId` → `bellowsWorkHeld`, `syncVisualsNow`에서 `syncBellowsVisual` 세 번째 인수 추가 |
| `src/visual/story16/Story16PlayableApp.ts` | `tickFrame`에서 `setBellowsWorkHeld(this.keyboard?.isWorkHeld() ?? false)` 프레임별 호출 추가 |
| `ops/dispatch/2026-11-17-stage5/hermes-bellows-held-input-result.md` | 본 보고서 |

기준 main `679d632`의 컵/그릴 랙 연결 코드는 보존. `KitchenHeatSource.ts`는 읽기만 수행.

## 공개 API

| API | 위치 | 변경 |
|---|---|---|
| `isWorkHeld(): boolean` | `KeyboardInput` | 추가 — C/F 눌림 상태 반환 |
| `setBellowsWorkHeld(held: boolean): void` | `Kitchen34PlayController` | 추가 — 프레임마다 주방 컨트롤러에 전달 |

## 입력 종료 조건

아래 조건에서 연속 입력이 남지 않도록 정리된다.

| 조건 | 처리 |
|---|---|
| C/F 키 해제 | `onKeyUp`에서 `heldCodes` 삭제 → `isWorkHeld()`가 false 반환 → `setBellowsWorkHeld(false)` |
| 포커스 상실(blur) | `onBlurOrHide` → `clearAllInput()` → held 상태 제거 |
| 창 숨김(visibilitychange) | `onVisibilityChange` → `clearAllInput()` → held 상태 제거 |
| `clearAllInput()` | `heldCodes.clear()` → held 상태 제거 |
| `dispose()` | `clearAllInput()` → held 상태 제거 |
| 도구 반납·타깃 이탈·취소·코스/모드 전환·dispose | 기존 `BellowsWorkTracker` 종료 사유(`'tool_changed'`·`'target_lost'`·`'cancel_action'`·`'course_changed'`·`'disposed'`) 유지 |

연속 입력이 남는 케이스는 없음. 프레임 단위 호출이지만 `bellows.update()`의 기존 pump 유지 창만 사용하여 매 프레임 이벤트/문구/할당이 누적되지 않음.

## 단발 경로 호환

- 기존 단발 `chop` 큐: `KeyboardInput.onKeyDown`의 `KeyC/KeyF` → `'chop'` 명령은 그대로 유지.
- 기존 이동 입력: `getMoveAxes()` (A/D/W/S 등) 그대로 유지.
- `workAt` 단발 `chop`/`wash`/`extinguish`/`dispenser_select` 경로는 변경 없음.
- 텍스트 입력 중 C/F 무시: `onKeyDown`의 `tag === 'INPUT' \| 'SELECT' \| 'TEXTAREA'` 체크 유지.
- 터치 입력: 기존 단발 호환 유지, 새 모바일 기능 없음.

## 미검증 사항

| 항목 | 상태 |
|---|---|
| 빌드·타입체크·런타임 동작 | 검증 대기 (후부키 검수) |
| `syncBellowsVisual`의 세 번째 인수(`workActive`)가 씬 그래프에 반영되는지 | 후부키 검증 |
| 연속 입력 시 그릴 가열이 프레임마다 정확히 유지되는지 | 후부키 검증 |
| C/F 해제 시 `bellows.end('target_lost')`가 기존 종료 흐름에 영향 없는지 | 후부키 검증 |

## 후부키 검수 항목

- `KeyboardInput.isWorkHeld()`가 텍스트 입력 중 C/F를 올바르게 무시하는지
- `KeyboardInput`의 키 해제·blur·hide·dispose에서 held 상태가 남지 않는지
- `Kitchen34PlayController.setBellowsWorkHeld()`가 `bellowsWorkHeld`를 올바르게 설정하는지
- `advanceHeatSources`가 `bellowsWorkHeld` 기준으로 pump/열원 갱신을 지속하는지 (`bellowsHolderActorId` 경로와의 충돌 여부)
- `Story16PlayableApp.tickFrame`의 프레임별 `setBellowsWorkHeld` 호출이 다른 입력 처리에 간섭하지 않는지
- `syncBellowsVisual`에 세 번째 인수(`workActive`)가 전달되어 씬 그래프에 반영되는지
- 연속 입력 중 칼질·세척·소화기·음료 선택으로 전환 시 풀무가 정상적으로 종료되는지
