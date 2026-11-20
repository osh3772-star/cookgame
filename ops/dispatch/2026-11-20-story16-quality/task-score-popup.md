# Story 1-6 서빙 점수 팝업 피드백

## 배경
서빙이 성공하면 점수 카드 숫자가 바뀌고 `aria-live` 문구가 나오지만, 화면에서 "지금 몇 점을
얻었다"는 즉각적인 시각 피드백이 없다. 플레이 중 시선은 작업대에 있으므로 점수 변화를 놓치기 쉽다.

## 작업 범위 (수정 허용 파일)
- `src/visual/story16/Story16HudOverlay.ts` — 주 작업 파일
- 읽기 전용: `src/visual/story16/story-1-6-types.ts`, `Story16StateEngine.ts`, `Story16PlayableApp.ts`

그 외 파일은 수정하지 않는다. 새 파일을 만들지 않는다. `.bak-*` 백업을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. 서빙으로 점수가 오른 순간, 점수 카드 근처에 `+N` 팝업을 띄운다.
   - 증가분은 스냅샷의 점수 차이로 계산한다. 이전 프레임 점수를 보관해 `delta > 0`일 때만 띄운다.
   - 감소(벌점)는 이번 작업 범위가 아니다. `delta <= 0`이면 팝업을 만들지 않는다.
   - 팝업은 약 900ms 뒤 스스로 사라진다. `setTimeout` 대신 `render()` 호출에서 경과 시간을 세어
     정리한다(프레임 기반). 타이머를 새로 만들지 않는다.
2. 표시 규칙
   - 기존 `HUD_STYLE` 토큰만 사용한다(점수 카드와 같은 계열). 새 색 계열을 도입하지 않는다.
   - 점수 카드와 겹치지 않게 카드 위쪽에 띄우고, 390px 폭에서 화면 밖으로 나가지 않아야 한다.
   - `prefers-reduced-motion: reduce`에서는 이동/확대 애니메이션을 끄고 즉시 표시·즉시 제거한다.
   - `aria-hidden="true"`로 둔다. 스크린리더 알림은 기존 `aria-live`가 담당하므로 중복 알림을 만들지 않는다.
3. 라운드가 ENDED이거나 `render()`가 끝난 뒤에는 팝업이 남지 않아야 한다.
4. `dispose()`에서 팝업 노드를 정리한다.
5. 기존 테스트가 그대로 통과해야 한다: `src/visual/story16/__tests__/` 전체.

## 완료 조건
- `npx tsc --noEmit` 통과
- `npx vitest run src/visual/story16` 통과
- 보고: 팝업 위치 계산 방식, 사라지는 조건, reduced-motion 처리, 390px 폭에서 넘치지 않게 한 방법

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
