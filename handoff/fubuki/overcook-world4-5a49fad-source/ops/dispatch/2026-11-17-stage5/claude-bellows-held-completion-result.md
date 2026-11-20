# Claude Opus 결과서 — 풀무 연속 입력 상태 연결 마무리

- 작업자: Claude Opus 5.5 (`claude-opus-5-5`), effort high
- 상태: **구현 완료 / 검증 대기**. 테스트·타입 검사·린트·빌드·검증 스크립트·코드 리뷰·브라우저/렌더 QA는 실행하지 않았고 테스트도 작성하지 않았다. 아래 동작 설명은 소스 기준이며 실행 증거가 아니다.
- 기준: `34e49fb` + OMH 미커밋 3파일. 커밋·푸시하지 않음(Astra 담당).

## 1. 변경 파일
- `src/visual/input/KeyboardInput.ts`
- `src/visual/kitchen/Kitchen34PlayController.ts`
- `src/visual/story16/Story16PlayableApp.ts`
- `src/visual/kitchen/KitchenHeatSource.ts` (지속·종료 API 보완)
- `ops/dispatch/2026-11-17-stage5/claude-bellows-held-completion-result.md` (이 문서)

수정하지 않은 것: `Kitchen34InteractiveScene.ts`, `KitchenBellowsFx.ts`, OMH 결과서, 테스트, 계약·잠금 파일, 수락 원장, 후부키 파일.

## 2. 이어받은 OMH 변경과 보완
| OMH 변경 | 처리 |
|---|---|
| `KeyboardInput.isWorkHeld()` | 유지 |
| 앱 프레임에서 컨트롤러로 held 전달 | 위치 유지(명령 처리 후, `controller.tick` 전). 호출을 `setBellowsWorkInput(keyboard.getWorkHoldInput())`로 바꿨다. |
| `syncBellowsVisual` 세 번째 인수(실제 active) | 유지 |
| `setBellowsWorkHeld`가 `workAt` 메서드 **본문 안**에 선언됨 | 클래스 메서드가 아니라서 제거했다. 같은 이름은 클래스 수준의 호환 래퍼로 다시 만들었다(held만 갱신, 종료 없음). |
| `setBellowsWorkHeld(false)`가 `end('target_lost')` 호출 | 제거했다. held=false 기본 호출이 단발 펌프를 바로 끊는 문제가 있었다. |
| `advanceHeatSources`가 도구 소지 조건을 `bellowsWorkHeld`로 대체 | 되돌렸다. 소지자·대상 판정은 원래대로 하고, held는 유지 창 연장에만 쓴다. |
| `syncBellowsVisual` 첫 인수를 `bellowsWorkHeld`로 바꿈 | 되돌렸다. 첫 인수는 "이 셰프가 풀무를 들고 있음"이다(키를 떼면 풀무가 걸이로 돌아가는 문제가 있었다). |

## 3. 추가 구현
- **`KeyboardInput.getWorkHoldInput(): WorkHoldInputState`**
  - 반환값: `{ held, sessionId, interruptCount }`
  - `sessionId`는 C/F를 새로 누를 때(반복 keydown 제외)마다 +1이다. 기존 `chop` 명령 큐 적재는 그대로다.
  - `interruptCount`는 X/Escape(취소), blur, 숨김 탭, `clearAllInput()`일 때 +1이다. 취소 시에는 C/F를 held 집합에서도 지운다.
- **`BellowsWorkTracker.refreshHold(nowSec, actorId, grillStationId)`**
  - 이미 활성인 같은 셰프·같은 그릴 작업의 유지 창 시작점(`lastPumpAtSec`)만 갱신한다.
  - 이벤트와 `pumpCount`는 늘리지 않는다.
- **`BellowsEndReason`** 추가: `input_cancelled`(취소/blur/숨김), `mode_changed`(주방 모드 이탈).
- **컨트롤러**
  - `setBellowsWorkInput(input)`: 매 프레임 키 입력 상태를 받는다.
  - `setBellowsWorkHeld(held)`: 호환 래퍼.
  - `suspendBellowsWork()`: 모드 이탈용.
  - 세션 latch(`bellowsLatchedSessionId`).
  - `grillHeat` 스냅샷에 `workKeyHeld`, `heldSessionLatched` 관측 필드를 추가했다.
- **앱**: `setKitchen34InteractiveMode(false)`에서 `suspendBellowsWork()`를 호출한다.

## 4. 연속 펌프 유지 조건 (`advanceHeatSources`, 매 프레임, 시뮬레이션 틱 전)
다음을 **모두** 만족할 때만 `refreshHold`를 호출한다.
1. 이 셰프가 실제 풀무 소지자(`bellowsHolderActorId === actorId`)
2. 현재 선택 대상(`findNearestStation`, 접근 포켓·바라보기 규칙)이 작업 중인 그 그릴이고 `simKind === 'grill'`
3. 키보드 C/F held
4. 현재 held 세션이 latch되지 않음
5. 작업이 이미 활성(시작은 오직 C 단발 입력 → `workAt` → `pump()`)

held만으로는 작업을 시작하지 않는다. 따라서 C를 누른 채 그릴로 돌아서도 새로 누르기 전에는 시작하지 않는다. 그 다음 `update(now, 소지&&대상유효)`가 기존대로 대상 이탈과 유지 창 경과를 판정한다. 가열률 적용은 기존과 같다.

## 5. 종료 / 재시작 조건
| 상황 | 결과 | 재시작 |
|---|---|---|
| 키 해제 | 갱신이 멈추고, 마지막 갱신에서 0.6초(개발값 `pumpHoldSec`) 후 `work_released` | 새 C 누름 |
| X/Escape, blur, 숨김 탭 | `interruptCount` 변화 감지 즉시 `input_cancelled`, 현재 세션 latch | 새 C 누름 |
| 대상 이탈(그릴을 벗어나거나 다른 대상 선택) | `update`가 `target_lost`. 키를 누른 상태였다면 그 세션 latch | 새 C 누름 |
| 그릴 아닌 곳에서 C | 기존대로 `target_lost` | 그릴에서 C |
| 걸이에 걸기(도구 반납) | `tool_changed`, latch | 다시 들고 새 C |
| 코스 전환 | `course_changed`, 풀무는 걸이로, latch | 새 C |
| 주방 모드 이탈 | `mode_changed`, latch, held=false | 새 C |
| dispose | `disposed`, latch | — |

latch는 "같은 누름(sessionId)으로 재활성 금지"만 뜻한다. 새로 누르면 sessionId가 바뀌어 해제된다.

## 6. 단발 입력 호환
- `KeyboardInput`의 단발 `chop` 큐(C/F 새 누름당 1회), 이동 입력, 터치패드 `chop`, 직접 `workAt` 호출 경로는 바꾸지 않았다.
- 연속 갱신은 풀무 작업에만 적용된다. 칼질·세척·소화기·음료 선택은 여전히 누를 때 한 번만 실행되고 자동 반복하지 않는다(held는 `advanceHeatSources`의 풀무 분기에서만 읽힌다).
- held=false는 아무것도 종료하지 않는다. 터치·직접 호출로 시작한 작업은 단발 유지 창(0.6초)으로만 끝난다. 즉시 종료는 interrupt(취소/blur/숨김) 같은 실제 입력 중단 신호에서만 일어난다.

## 7. 관측 이벤트 증가 방식
- `BellowsWorkStarted`: 비활성 상태에서 그릴에 C를 누를 때 1회.
- `BellowsWorkSustained`: 활성 중 **새로 C를 누를 때마다** 1회. held 프레임 갱신은 이벤트를 만들지 않는다.
- `BellowsWorkEnded`: 위 표의 사유로 1회.
- held 갱신은 프레임마다 메시지·FX 자원·이벤트를 만들지 않는다. FX 활성은 기존 `syncBellowsVisual(소지, 소켓, active)` 계약으로만 전달된다.
- 원작 실측값이나 PASS 판정은 추가하지 않았다. `pumpHoldSec`은 M-DLC-01 미측정 개발값 그대로다.

## 8. 미검증 항목 (후부키)
1. 타입 검사와 기존 테스트 회귀(특히 W-Stage 3/4, 풀무 관련, `KeyboardInput` 사용처).
2. C를 길게 눌러 0.6초를 넘겨도 작업이 계속되고, 놓으면 약 0.6초 후 `work_released`가 되는지.
3. 누른 채 그릴에서 벗어나면 `target_lost`가 되고, 다시 그릴로 돌아와도 새로 누르기 전에는 재개하지 않는지(`heldSessionLatched=true`).
4. X/Escape, 창 blur, 탭 숨김 시 즉시 `input_cancelled`.
5. 걸이 반납, 코스 전환, 모드 전환(`mode_changed`), dispose 뒤 이전 held 상태가 남지 않는지.
6. 짧게 탭할 때(누르고 바로 놓기) 단발 유지 창이 그대로 동작하는지, 터치 버튼·직접 `workAt`도 같은지.
7. 칼질·설거지·소화·음료 선택이 길게 눌러도 반복 실행되지 않는지.
8. 풀무가 손에 있는 동안 키를 떼도 손에 남는지(시각), 바람 FX가 실제 active일 때만 켜지는지.
