# Astra 배정: OMH 풀무 연속 입력 구현

기존 Hermes + Oh My Hermes 세션에서 이 구현 작업을 수행한다. OMH의 /ulw-work에 해당하는 실행 작업이며, 이 문서가 승인된 구현 범위다. 자체 라우팅을 쓰더라도 현재 다른 작업 중인 Claude/Gemini CLI에 입력을 보내거나 그 파일을 수정하지 않는다. 현재 모델을 임의 변경하지 않는다.

## 목표

현재 풀무는 C/F 첫 keydown으로만 펌프질하고 0.6초 개발용 유지 시간이 지나면 꺼진다. C/F를 누르는 동안 그릴을 향하고 풀무를 든 상태에서 연속 작업하도록 연결한다. 키 반복 이벤트에 의존하지 않고 기존 게임 프레임에서 held 상태를 전달한다. 새 타이머나 RAF를 만들지 않는다.

## 소유 파일 (이외 수정 금지)

- `src/visual/input/KeyboardInput.ts`
- `src/visual/kitchen/Kitchen34PlayController.ts`
- `src/visual/story16/Story16PlayableApp.ts`
- `ops/dispatch/2026-11-17-stage5/hermes-bellows-held-input-result.md`

기준 main `679d632`의 컵/그릴 랙 연결 코드는 보존한다. `KitchenHeatSource.ts`와 기존 입력/업데이트 흐름은 필요한 부분만 읽는다. 파일 추가 권한이 필요하면 먼저 Astra에 질문한다.

## 구현 계약

1. KeyboardInput에 `isWorkHeld(): boolean` 추가: C 또는 F 눌림 상태를 반환한다. 기존 단발 `chop` 큐와 이동 입력은 그대로 유지한다. 키 해제·blur·숨김·clearAllInput·dispose에서 남는 held 상태가 없어야 한다. 텍스트 입력 중 무시하는 기존 동작을 보존한다.
2. 컨트롤러에 `setBellowsWorkHeld(held: boolean): void` 추가하고 앱의 기존 프레임에서 주방 컨트롤러에 전달한다. 풀무를 들고 그릴이 유효한 작업 타깃일 때만 pump/열원 갱신을 지속한다. 칼질·세척·소화기·음료 선택에는 연속 입력을 적용하지 않는다.
3. 키를 놓거나 포커스 상실, 도구 반납, 타깃 이탈, 취소, 코스/모드 전환, dispose 시 연속 입력이 남지 않도록 정리한다. 기존 BellowsWorkTracker 종료 사유/API를 사용하며 새 원작 수치나 임의 측정값을 만들지 않는다. 프레임 단위 호출로 매 프레임 이벤트/문구/할당이 무한 누적되지 않도록 기존 pump 유지 창을 활용한다. 기존 단발 호출 경로도 유지한다.
4. Gemini가 동시에 **씬 파일만** 수정하여 `syncBellowsVisual(heldByChef: boolean, handSocket?: THREE.Object3D, workActive?: boolean): void`의 세 번째 인수(기본 false)를 추가한다. 컨트롤러의 기존 호출에서 세 번째 인수로 `this.bellows.getState().active`를 넘긴다. 씬 파일·FX 모듈은 수정하지 않는다. 이 계약 외의 변경이 필요하면 Astra에 보고한다.
5. UI 제어 안내에 반복 C 문구가 있으면 소유 파일 안에서만 C/F 누르고 있기 안내로 고친다. 터치 입력은 기존 단발 호환을 유지하고 새 모바일 기능은 만들지 않는다.

## 금지와 완료 보고

테스트·타입체크·린트·빌드·검증 스크립트·코드 리뷰·브라우저 QA를 실행하거나 새 테스트를 작성하지 않는다. 소스 읽기·구현 편집·보고만 수행한다. 검수는 후부키가 맡는다. commit/push는 Astra 담당이다. 수락 잠금, 고정 계약 3파일, ops/project-state.json, ops/runs/**, 다른 워커/후부키 파일은 수정하지 않는다.

완료 보고에 수정 파일, 공개 API, 입력 종료 조건, 단발 경로 호환, 미검증 사항과 후부키 검수 항목을 적는다. `구현 완료 / 검증 대기`로 현재 Task/Dispatch에 worker_done을 전송하고 추가 탐색을 멈춘다. 구현 자체를 못 끝내면 성공으로 보고하지 말고 막힌 지점과 부분 변경을 보고한다.
