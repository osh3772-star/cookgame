# Story 1-6 주문 만료 결함 2건 수정

작업 범위: `src/visual/story16/Story16StateEngine.ts`, `src/visual/story16/Story16PlayableApp.ts`, 그리고 새 회귀 테스트 1개.
`src/visual/story16/Story16HudOverlay.ts`는 **수정 금지**(다른 워커가 같은 시각에 만진다). HUD가 읽는 스냅샷 필드 이름·의미는 바꾸지 않는다.

## 결함 1 — 만료된 티켓이 계속 재차감된다

`Story16StateEngine.tick()`의 주문 만료 블록(현재 688~709행)은 다음을 한다.

```ts
const updatedQueue = this.orderQueue.map((card) => {
  const ageSec = card.createdAtRemainingSec - this.remainingSeconds;
  if (ageSec >= tipCfg.orderLifetimeSeconds) {
    expiredNow += 1;
    return { ...card, createdAtRemainingSec: this.remainingSeconds, lifecycle: 'expired' as const };
  }
  return card;
});
```

문제: 이미 `lifecycle === 'expired'`인 카드도 수명이 다시 차면 `expiredNow`에 또 들어간다. 그래서
- 같은 티켓 하나로 벌점이 `orderLifetimeSeconds`마다 무한히 반복 차감되고,
- `expiredOrderCount`(결과 화면 "주문 실패")가 실제 실패 건수보다 부풀고,
- `comboStreak`가 계속 0으로 리셋된다.

수정: **만료는 티켓당 정확히 1회**만 집계·차감한다. 이미 `expired`인 카드는 집계에서 빼고, 그 카드의 타이머를 다시 리셋하지 않는다(리셋을 유지해야 하는 다른 이유가 있으면 코드 주석으로 근거를 남겨라). `expired` 라이프사이클이 되돌아가지 않는 현재 규칙은 유지한다.

## 결함 2 — 기본 라운드에서 수명·팁·콤보가 아예 동작하지 않는다

`Story16PlayableApp.ts`의 `withStory16DevPlaySchedule()`(349행 부근)은 스테이지 스케줄과 주문 스폰만 dev로 채우고 `tipAndComboScoring`은 채우지 않는다. 기본 규칙 모듈(`story-1-6-config.ts`의 `createStory16RuleModule`)에는 이 필드가 없다. 결과:

- `getSnapshot().orderLifetimeSeconds`가 항상 `null`
- 그래서 `Story16HudOverlay`의 임박/위험 표시(`STORY16_ORDER_URGENT_SECONDS`, `STORY16_ORDER_CRITICAL_SECONDS`)가 **한 번도 렌더되지 않는다**
- 팁·콤보 배수가 전혀 붙지 않아 `comboStreak`는 항상 0

수정: 규칙 모듈이 `tipAndComboScoring`을 정의하지 않았을 때만 dev 기본값을 채운다. 규칙 모듈이 정의한 값은 절대 덮지 않는다. 스폰 dev fill과 같은 방식으로:
- 파일 상단에 상수로 분리하고 `UNMEASURED · 개발용` 주석을 단다. 값은 `orderLifetimeSeconds: 30`, `expiredPenaltyPoints: 15`, `tipPerOrderMax: 8`, `maxComboMultiplier: 3`을 쓴다.
- `STORY16_DEV_ORDER_SPAWNS`처럼 `WeakSet`으로 dev 생성분을 추적해, 출처를 보고할 수 있게 한다.
- `describeStory16PlaySchedule()`의 기존 두 필드(`stages`, `orders`)는 그대로 두고, 필요하면 `tip` 필드를 추가하되 이 함수의 반환 타입을 소비하는 곳이 있으면 함께 갱신한다. 소비처가 없으면 추가하지 않는다.

## 회귀 테스트

`src/visual/story16/__tests__/`에 새 파일 1개(예: `story-1-6-order-expiry.test.ts`)를 추가한다. 기존 테스트 파일은 수정하지 않는다. 최소 확인:

1. 수명이 짧은 테스트 규칙 모듈로 티켓 1장을 만료시킨 뒤 → `expiredOrderCount === 1`, 벌점 1회만 반영.
2. 같은 티켓으로 수명을 한 번 더 흘려도 → `expiredOrderCount === 1` 유지, 점수가 더 줄지 않음, `lifecycle === 'expired'` 유지.
3. 새 티켓이 만료되면 → `expiredOrderCount === 2`.
4. `withStory16DevPlaySchedule`을 거친 기본 모듈의 스냅샷에서 `orderLifetimeSeconds`가 `null`이 아니고 30이다. 규칙 모듈이 직접 `tipAndComboScoring`을 준 경우 그 값이 유지된다(덮어쓰지 않음).

## 금지

- HUD·일시정지·결과 화면 파일 수정 금지
- 새 오디오·GLB·이미지 추가 금지
- 기존 테스트의 단언 약화 금지
- 커밋·푸시 금지(워커는 하지 않는다)

## 보고

`구현 완료 / 검증 대기`로 보고하고, 바꾼 파일·핵심 diff·테스트 이름을 적어라. 실행한 검증 명령과 결과도 함께 적되, 실패가 있으면 숨기지 말고 그대로 적어라.
