# 결과 화면 별점 (개발용 규칙)

작업 범위: 새 파일 `src/visual/story16/story-1-6-stars.ts`, `src/visual/story16/Story16PlayableApp.ts`, 새 테스트 1개.
`Story16RoundEndOverlay.ts`는 수정하지 않는다(이미 `stars: number | null`을 받아 그린다).

## 배경

결과 화면의 별 3개가 항상 빈 상태다. `Story16PlayableApp`이 `stars: null`만 넘기기 때문이다. 원작의 점수 구간은 아직 UNMEASURED라 임의로 확정할 수 없지만, 빈 별만 보이는 것도 완성도 문제다. **개발용 규칙임을 코드와 문서에 명시**하고 배식/실패 건수로 별을 계산한다.

## 요구 사항

### 1. 새 모듈 `story-1-6-stars.ts`

DOM·THREE 의존 없이 순수 함수만 둔다.

```ts
export const STORY16_STAR_RULE_IS_DEV = true;
export function computeStory16DevStars(deliveredCount: number, expiredOrderCount: number): number
```

규칙(주석에 `UNMEASURED · 개발용` 명시):
- 실패 0건이고 배식 6건 이상 → 3
- 실패 1건 이하이고 배식 4건 이상 → 2
- 배식 2건 이상 → 1
- 그 외 → 0

입력이 유한하지 않거나 음수면 0으로 처리한다. 반환은 항상 0~3 정수.

### 2. 앱 연결

`Story16PlayableApp`에서 두 곳의 결과 화면 호출에 계산된 별을 넘긴다.

- `showStoryRoundEnd()` — `summary.deliveredCount`, `summary.expiredOrderCount` 사용
- `handleKitchenCampaignRoundEnd()` — 같은 이름의 스냅샷 필드 사용

`campaignStore.recordResult(...)`의 `stars`와 `completed`는 **건드리지 마라**(저장 데이터 의미를 바꾸지 않는다). 왜 화면에만 적용했는지 주석으로 남겨라.

### 3. 테스트

새 파일 `src/visual/story16/__tests__/story-1-6-stars.test.ts`. 기존 테스트 수정 금지.

- (0,0) → 0, (2,0) → 1, (4,1) → 2, (6,0) → 3
- (5,2) → 1 (실패 2건이라 2성 조건 미달), (100,1) → 2 (배식이 많아도 실패 1건이면 3성 아님)
- (NaN, 3) → 0, (-1, -1) → 0
- 반환값이 항상 정수 0~3인지 확인

## 하지 말 것

- `Story16RoundEndOverlay.ts` 수정 금지
- 저장 데이터(`recordResult`)의 `stars`/`completed` 변경 금지
- 점수·만료·스폰 규칙 변경 금지
- 기존 테스트 단언 약화 금지
- 커밋·푸시 금지

## 보고

`구현 완료 / 검증 대기`로 보고한다. 새 모듈 내용, 앱에서 바꾼 두 곳, 테스트 이름과 단언을 적어라. 검증을 실행하지 않았다면 없다고 적어라.
