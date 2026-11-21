# 만료된 티켓은 팁을 주지 않게

작업 범위: `src/visual/story16/Story16StateEngine.ts`, `src/visual/story16/__tests__/`에 새 테스트 1개.
HUD·앱·config 수정 금지.

## 결함

`submitPlatedIngredients()`는 배식 시 티켓의 남은 수명 비율로 팁을 계산한다.

```ts
const elapsedSec = Math.max(0, matchedCard.createdAtRemainingSec - this.remainingSeconds);
const lifeRatio = Math.max(0, Math.min(1, 1 - elapsedSec / lifetime));
const baseTip = Math.round(maxTip * lifeRatio);
```

만료된 티켓은 만료되는 순간 `createdAtRemainingSec`가 그 시점으로 재설정된다(보존 규칙). 그래서 만료된 티켓을 나중에 배식하면 `elapsedSec`가 작게 계산되어 **팁이 최대치로 붙는다**. 즉 "일부러 만료시킨 뒤 배식"이 벌점 15점만 내고 최대 팁과 콤보를 챙기는 이득이 된다.

## 수정

만료된 티켓(`matchedCard.lifecycle === 'expired'`)을 배식할 때는 **팁을 0으로** 한다.

- `baseTip`을 0으로 두면 콤보 배수를 곱해도 0이므로 별도 분기 없이 해결된다. 계산식 구조는 유지하고, `lifecycle === 'expired'`일 때 `baseTip`을 0으로 만드는 형태로 최소 수정하라.
- 기본 점수(`getDeliveryScore`)는 그대로 준다. 만료 티켓도 서빙 가능하다는 보존 규칙은 유지한다.
- `comboStreak` 증가 여부는 바꾸지 않는다(팁이 0이라 이득이 없다).
- `deliveredHistory` 기록과 `expiredOrderCount`는 그대로 둔다.

## 회귀 테스트

새 파일 `src/visual/story16/__tests__/story-1-6-expired-tip.test.ts`. 기존 테스트 파일은 수정하지 않는다. 엔진 공개 API만 쓰고 DOM·실시간·난수를 쓰지 마라.

1. 수명 10초·팁 최대 20·벌점 0·콤보 1 규칙에서 티켓 1장을 만료시킨다.
2. 그 티켓을 배식한다.
3. 점수 증가분이 **기본 점수와 정확히 같아야** 한다(팁 0). 기본 점수는 규칙 모듈의 `getDeliveryScore(recipeKind).delta`로 계산해 비교하라.
4. 같은 조건에서 만료되지 않은 티켓을 배식하면 팁이 붙어 증가분이 기본 점수보다 큰지 확인한다(대조군).

## 하지 말 것

- 만료 벌점·수명·스폰 규칙 변경 금지
- 만료 티켓을 큐에서 제거하는 방식 금지
- HUD 표시 변경 금지
- 기존 테스트 단언 약화 금지
- 커밋·푸시 금지

## 보고

`구현 완료 / 검증 대기`로 보고한다. 바꾼 줄, 테스트 이름과 단언, 대조군 결과를 적어라. 검증을 실행하지 않았다면 없다고 적어라.
