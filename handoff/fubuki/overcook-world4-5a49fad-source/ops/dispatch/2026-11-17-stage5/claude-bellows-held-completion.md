# Astra 배정: 풀무 연속 입력 상태 연결 마무리

가장 복잡한 상태 연결은 기존 Claude Opus 세션에 맡긴다. 이번 작업은 구현 보완이며 코드 리뷰·QA 작업이 아니다. 현재 main `34e49fb` 위에 OMH가 완료 보고한 3개 코드 파일의 미커밋 변경이 있다. OMH는 worker_done으로 종료했으므로 이제 이 파일들을 Claude가 소유한다. Gemini FX 씬 연결은 main에 반영됐다.

## 보고서에서 남은 구현 공백

`hermes-bellows-held-input-result.md`는 KeyboardInput.isWorkHeld, 컨트롤러 setBellowsWorkHeld, 앱 프레임 전달, syncBellowsVisual 세 번째 인수를 구현했다고 보고했다. 그러나 advanceHeatSources에서 도구 소지 조건을 bellowsWorkHeld로 대체하고 기존 update의 유지 창만 사용한다고 설명했다. 이것만으로는 '풀무를 들고 유효한 그릴을 향할 때만 계속 pump 유지'라는 배정 계약이 충족되는지 불명확하다. 또한 검수 없이 '남는 케이스 없음'을 단정했다. 이 보고서는 실행 증거가 아니다.

필요한 소스만 읽고 아래 동작을 구현으로 완성한다. 이미 충족된 부분은 유지하고 불필요한 리팩터링을 하지 않는다. 소스 검증을 별도로 수행하지 않는다.

## 수정 가능 파일

- `src/visual/input/KeyboardInput.ts`
- `src/visual/kitchen/Kitchen34PlayController.ts`
- `src/visual/story16/Story16PlayableApp.ts`
- 필요할 때만 `src/visual/kitchen/KitchenHeatSource.ts` (지속 동작/종료 API 보완용)
- `ops/dispatch/2026-11-17-stage5/claude-bellows-held-completion-result.md`

`Kitchen34InteractiveScene.ts`, `KitchenBellowsFx.ts`, 원 OMH 결과서, 테스트, 계약/잠금 파일, 수락 원장, 후부키 파일은 수정하지 않는다. OMH 변경은 필요한 부분을 이어받으며 통째로 되돌리지 않는다.

## 구현할 동작

1. C/F held가 유지되고, 현재 셰프가 실제 풀무 소지자이며, 유효하고 마주 보는 작업 대상이 그릴일 때만 연속 펌프를 유지한다. held 상태로 소지/타깃 조건을 대체하지 않는다.
2. 기존 0.6초 개발용 유지 창이 지나도 눌림 중 작업이 끊기지 않게 pump를 갱신한다. 단순 update 호출만으로 유지 시간을 넘기지 못하는 구조라면 기존 tracker에 필요한 지속 입력 경로를 구현한다. 매 프레임 새 이벤트·문구·자원을 누적하지 않고 기존 이벤트 의미를 유지한다. 새 원작 실측값이나 QA PASS를 만들지 않는다.
3. 키 해제, blur/숨김, 취소, 타깃 이탈, 도구 반납, 코스/모드 전환, dispose 시 기존 정책에 맞게 중단하고 이전 pressed 상태가 다음 코스/작업에 남지 않게 정리한다. 필요하면 새 키 누름까지 재활성화를 차단하는 작은 입력 latch를 사용한다. 관련 종료 경로가 없다면 있다고 보고하지 않는다.
4. KeyboardInput의 기존 단발 C/F chop 큐, 이동 입력, 터치/직접 workAt 호출 경로를 유지한다. 연속 입력은 풀무에만 적용하고 칼질·세척·소화기·음료 선택을 자동 반복하지 않는다. held false를 기본으로 하는 직접 단발 호출이 즉시 무효화되지 않도록 단발 유지 창과 실제 held 세션의 종료를 구분한다.
5. 앱의 기존 프레임 순서에서 입력과 컨트롤러 시간이 연결되도록 한다. 새 RAF/타이머 없음. 컨트롤러가 syncBellowsVisual(held, handSocket, 실제 active)로 전달하는 기존 Gemini 계약을 보존한다. 컵/그릴 랙 변경과 모닥불 별도 API는 유지한다.

## 실행 금지 및 완료 보고

테스트·타입체크·린트·빌드·검증 스크립트·코드 리뷰·브라우저/렌더 QA를 실행하지 않는다. 테스트 작성도 하지 않는다. 후부키가 검증한다. commit/push는 Astra가 한다.

완료 보고에 이어받은 변경과 추가 구현, 종료/재시작 조건, 단발 입력 호환, 관측 이벤트 증가 방식, 미검증 항목을 적는다. 변경 파일을 모두 명시하고 '구현 완료 / 검증 대기'로 worker_done을 보낸다. 실행하지 않은 동작에 '누락 없음', '회귀 없음', PASS 등을 쓰지 않는다.
