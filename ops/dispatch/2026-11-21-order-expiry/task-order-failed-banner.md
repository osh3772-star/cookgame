# Story 1-6 주문 실패 배너

작업 범위: `src/visual/story16/Story16HudOverlay.ts` **한 파일만**. 다른 파일은 읽기만 하고 수정하지 마라.

## 배경

`Story16StateEngine`은 주문이 수명을 넘기면 해당 티켓의 `lifecycle`을 `'expired'`로 바꾸고 점수를 차감한다. HUD는 그 티켓을 "실패" 상태로 어둡게 표시할 뿐, **언제 실패했는지 화면에 알려주지 않는다**. 라운드 중간에 무슨 일이 일어났는지 알 수 없어 품질이 떨어진다.

## 요구 사항

1. 스냅샷의 `orderQueue`에서 `lifecycle === 'expired'`로 **새로 바뀐** 티켓이 감지되면, 화면 상단 중앙에 짧은 배너를 띄운다.
   - 문구: `주문 실패 — {labelKo}`
   - 표시 시간 1400ms, 그 뒤 자동으로 사라진다. 새 실패가 연달아 오면 문구만 갱신하고 타이머를 다시 시작한다.
2. 같은 `orderId`로 두 번 띄우지 않는다(`Set<string>`으로 기록, 오버레이 dispose 시 정리).
3. `aria-live="polite"` 영역에 같은 문구를 넣어 스크린리더에도 전달한다. 기존 `announce()` 헬퍼를 재사용해도 된다.
4. `prefers-reduced-motion: reduce`에서는 슬라이드/페이드 없이 즉시 표시하고 즉시 사라지게 한다.
5. 배너는 기존 HUD 요소를 가리지 않아야 한다. 상단 중앙, `pointer-events: none`, `z-index`는 기존 티켓 영역보다 위.
6. `dispose()`에서 타이머와 DOM 노드를 확실히 정리한다(누수 금지). 기존 dispose 경로를 확인하고 빠뜨리지 마라.
7. 스냅샷에 `lifecycle`이 없는 옛 형태가 와도 예외가 나지 않아야 한다(`card.lifecycle ?? 'waiting'`).

## 하지 말 것

- `Story16StateEngine.ts`, `Story16PlayableApp.ts`, `story-1-6-config.ts` 수정 금지(다른 워커가 동시에 만진다)
- 점수 계산·만료 규칙 변경 금지. HUD는 표시만 한다
- 새 이미지·사운드·GLB 추가 금지
- 기존 테스트 단언 약화 금지
- 커밋·푸시 금지

## 보고

`구현 완료 / 검증 대기`로 보고한다. 바꾼 파일, 새로 만든 CSS 클래스 이름, 배너 DOM 구조, dispose에서 정리하는 항목을 적어라.
