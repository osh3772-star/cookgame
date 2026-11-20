# Story 1-6 주문 티켓 만료 임박 표시

## 배경
라운드 타이머에는 warn/critical 단계가 있지만(`STORY16_TIMER_WARN_SECONDS` 등), 개별 주문 티켓에는
"이 주문이 곧 만료된다"는 신호가 없다. 플레이어는 어느 주문을 먼저 처리해야 하는지 알 수 없다.

## 작업 범위 (수정 허용 파일)
- `src/visual/story16/Story16HudOverlay.ts` — 주 작업 파일
- 읽기 전용: `src/visual/story16/story-1-6-types.ts`, `Story16StateEngine.ts`, `story-1-6-config.ts`

그 외 파일은 수정하지 않는다. 새 파일을 만들지 않는다. `.bak-*` 백업을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. 주문별 남은 수명을 계산해 임박 상태를 만든다.
   - 남은 수명 = `createdAtRemainingSec - snap.remainingSeconds`를 주문 수명에서 뺀 값.
     주문 수명 상수는 `story-1-6-config.ts`에서 찾아 쓴다(추정값을 만들지 않는다).
   - 임계값 상수 2개를 `STORY16_TIMER_WARN_SECONDS`/`STORY16_TIMER_CRITICAL_SECONDS` 옆에
     같은 방식으로 export 한다(예: `STORY16_ORDER_URGENT_SECONDS = 10`,
     `STORY16_ORDER_CRITICAL_SECONDS = 4`). 실제 값은 수명 대비 합리적으로 정한다.
2. 임박/위급 상태를 기존 티켓 4상태(waiting/progress/ready/failed)와 **별도 축**으로 표현한다.
   - `ready`와 `failed`가 임박 표시보다 우선한다(이미 완료·실패한 주문은 임박 표시하지 않는다).
   - 표현은 기존 `HUD_STYLE` 토큰 범위 안에서 한다. 새 색 계열을 도입하지 말고 테두리 굵기·
     배경 밝기·남은 초 텍스트로 구분한다.
   - 애니메이션을 넣는다면 `prefers-reduced-motion: reduce`에서 반드시 끈다.
3. 남은 초 숫자를 티켓에 표시한다(정수 초, 0 미만은 0). 매 프레임 DOM을 쓰지 말고 값이 바뀔 때만
   갱신한다(기존 `lastScoreText` 메모이제이션 방식).
4. 스크린리더 알림을 늘리지 않는다. 임박 상태는 시각 정보만이며 `aria-live` 알림을 추가하지 않는다.
5. `dispose()`에서 새 노드·타이머·리스너를 정리한다.
6. 기존 테스트가 그대로 통과해야 한다: `src/visual/story16/__tests__/` 전체.

## 완료 조건
- `npx tsc --noEmit` 통과
- `npx vitest run src/visual/story16` 통과
- 보고: 임계값 상수와 근거, 티켓 상태 조합별 표시 규칙 표, reduced-motion 처리 방식

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
