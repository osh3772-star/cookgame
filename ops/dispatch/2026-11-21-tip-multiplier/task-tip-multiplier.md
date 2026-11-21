# Story 1-6 팁 배수 표시

작업 범위: `src/visual/story16/Story16StateEngine.ts`, `src/visual/story16/story-1-6-types.ts`, `src/visual/story16/Story16HudOverlay.ts`, `src/visual/story16/__tests__/`에 새 테스트 1개.

## 배경

원작 캡처(`handoff/fubuki/오버쿡2_본편1-6_검증레퍼런스팩_v03/원본_PS4/163254.png`, `163303.png`)의 하단 좌측 점수 옆에 `チップ×2`(팁 배수)가 표시된다. 우리 HUD에는 팁 배수가 없다.

커밋 `79be5a4`로 기본 라운드에 `tipAndComboScoring`이 채워져 팁·콤보가 실제로 계산되기 시작했지만, 플레이어는 지금 배수가 몇 배인지 볼 수 없다.

## 요구 사항

### 1. 엔진: 현재 팁 배수를 스냅샷에 노출

- `Story16StateSnapshot`에 `tipMultiplier: number`를 추가한다. 항상 1 이상의 정수다.
- 계산은 서빙 시 쓰는 규칙과 같아야 한다: `min(maxComboMultiplier, max(1, comboStreak))`. 규칙 모듈에 `tipAndComboScoring`이 없으면 1.
- 기존 필드(`comboStreak`, `expiredOrderCount`, `orderLifetimeSeconds`)의 이름·의미는 바꾸지 않는다.
- 이 필드를 추가하면서 스냅샷을 만드는 다른 곳(테스트 픽스처 포함)이 깨지지 않게 하라. `Story16StateSnapshot`을 직접 구성하는 코드가 있으면 함께 갱신한다.

### 2. HUD: 배수 표시

- `Story16HudOverlay`의 점수 카드 안, 점수 숫자 옆에 `팁 ×N`을 표시한다.
- `tipMultiplier <= 1`이면 숨긴다(`hidden` 또는 `display:none`). 2 이상일 때만 보인다.
- 기존 점수 카드의 `TEST` 경고와 좁은 화면 폭 제한을 깨지 마라. 좁은 화면(`max-width: 600px`)에서 점수 카드가 타이머 카드와 겹치지 않아야 한다.
- 텍스트가 바뀔 때만 DOM을 갱신한다(기존 `lastScoreText` 같은 메모이제이션 방식 유지).
- `aria-live`로 매 프레임 읽지 마라. 배수가 바뀔 때만 `announce()`로 한 번 알린다(예: `팁 2배`).
- `prefers-reduced-motion`에서 새 애니메이션을 넣지 마라(애니메이션 자체를 추가하지 않는 것이 좋다).

### 3. 회귀 테스트

새 파일 `src/visual/story16/__tests__/story-1-6-tip-multiplier.test.ts`. 기존 테스트 파일은 수정하지 않는다. 엔진 공개 API만 쓰고 DOM·실시간·난수를 쓰지 마라.

1. 시작 직후 `tipMultiplier === 1`.
2. 배식 1회 후 `comboStreak === 1`, `tipMultiplier === 1`(1콤보는 배수 없음).
3. 배식 2회 후 `comboStreak === 2`, `tipMultiplier === 2`.
4. `maxComboMultiplier`가 3인 규칙에서 4회 이상 배식해도 `tipMultiplier === 3`을 넘지 않는다.
5. 배식 실패(불일치)로 콤보가 0이 되면 `tipMultiplier === 1`로 돌아온다.
6. `tipAndComboScoring`이 없는 규칙 모듈에서는 항상 `tipMultiplier === 1`.

## 하지 말 것

- 점수 계산식·벌점·만료 규칙 변경 금지
- 팁 텍스트에 일본어를 쓰지 마라. 이 게임 UI는 한국어다(`팁 ×2`).
- 새 이미지·사운드·GLB 추가 금지
- 기존 테스트 단언 약화 금지
- 커밋·푸시 금지

## 보고

`구현 완료 / 검증 대기`로 보고한다. 스냅샷 필드 추가로 함께 고친 파일, HUD DOM 구조와 클래스 이름, 테스트 이름과 단언을 적어라. 검증을 실행하지 않았다면 없다고 적어라.
