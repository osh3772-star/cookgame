# Story 1-6 조리 진행 표시

## 배경
밥솥에 생쌀을 넣으면 `cookingState`가 `ready: false`로 시작하고 일정 시간 뒤 `ready: true`가 된다.
지금 HUD는 완료된 뒤에야 "밥 담기"를 보여줄 뿐, 조리 중이라는 사실과 남은 시간을 알려주지 않는다.
플레이어는 언제 밥이 되는지 알 수 없어 계속 밥솥 앞에 서 있게 된다.

## 작업 범위 (수정 허용 파일)
- `src/visual/story16/Story16HudOverlay.ts` — 주 작업 파일
- 읽기 전용: `src/visual/story16/story-1-6-types.ts`, `Story16StateEngine.ts`, `story-1-6-config.ts`

그 외 파일은 수정하지 않는다. 새 파일을 만들지 않는다. `.bak-*` 백업을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. 근접 스테이션 컨텍스트 프롬프트에 조리 중 상태를 추가한다.
   - `cookingState`가 있고 `ready === false`이면 `밥 조리 중… NN%`를 보여준다.
   - 진행률 = `elapsedSec / durationSec`을 0~100으로 클램프한 정수. `durationSec`이 0 이하이거나
     유한하지 않으면 퍼센트 없이 `밥 조리 중…`만 보여준다.
   - `ready === true`이면 기존 `밥 담기` 표시를 유지한다.
2. 조리 중에는 다른 동작 힌트를 함께 보여주지 않는다(밥솥 앞에서 할 수 있는 일이 없으므로).
3. 값이 바뀔 때만 DOM을 쓴다. 퍼센트는 정수이므로 같은 정수가 반복되면 다시 쓰지 않는다
   (기존 `lastPromptHtml` 메모이제이션을 그대로 활용).
4. 스크린리더 알림을 추가하지 않는다. 프롬프트는 기존대로 `aria-hidden`이다.
5. `dispose()`에서 새로 만든 노드가 있으면 정리한다(프롬프트 노드를 재사용하면 추가 정리 불필요).
6. 기존 테스트가 그대로 통과해야 한다: `src/visual/story16/__tests__/` 전체.

## 완료 조건
- `npx tsc --noEmit` 통과
- `npx vitest run src/visual/story16` 통과
- 보고: 조리 중/완료/없음 세 상태의 프롬프트 문구 표, 진행률 계산식과 클램프 처리,
  DOM 쓰기 횟수를 줄인 방법

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
