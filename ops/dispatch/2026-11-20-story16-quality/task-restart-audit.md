# Story 1-6 라운드 재시작 경로 감사와 회귀 테스트

## 배경
Story 1-6 로컬 한 판을 실제로 완주하는 것이 최우선 과제다. 완주 경로에서 가장 위험한 구간은
"라운드가 끝난 뒤 다시 시작"이다. 엔진에 주문 수명주기(`lifecycle`), 조리 상태, 접시/재료,
점수·타이머가 추가되면서 `restartRound`가 모든 필드를 되돌리는지 확인된 바가 없다.

## 작업 범위 (수정 허용 파일)
- `src/visual/story16/__tests__/story-1-6-restart.test.ts` — 새 테스트 파일 (필수)
- `src/visual/story16/Story16StateEngine.ts` — 재시작 시 실제로 남는 상태가 있을 때만 최소 수정
- 읽기 전용: `src/visual/story16/story-1-6-types.ts`, `Story16PlayableApp.ts`,
  `src/visual/story16/__tests__/story-1-6-full-round.test.ts`

그 외 파일은 수정하지 않는다. `.bak-*` 백업을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. 새 테스트 파일에서 다음 시나리오를 실제 엔진 API로 구동한다.
   - (a) 라운드 시작 → 주문 3건 생성 확인
   - (b) 한 주문을 서빙해 점수가 오르는지 확인
   - (c) 시간을 흘려 최소 1건이 만료(`lifecycle === 'expired'`)되는지 확인
   - (d) 라운드 종료(ENDED)까지 진행
   - (e) `restartRound()` 후 아래가 모두 초기값인지 단언한다.
     점수 0, `phase === 'READY'`, `orderQueue.length === 3`, 모든 카드의 `lifecycle`이
     `waiting`(또는 미설정), `expiredOrderCount === 0`, `deliveredCount === 0`,
     모든 스테이션의 `itemOnSurface === null`, `cookingState`가 초기값, 손에 든 아이템 없음,
     타이머가 라운드 길이로 복귀
   - (f) (e) 직후 다시 시작해 두 번째 라운드에서도 주문이 3건이고 서빙이 정상 동작하는지 확인
2. 위 단언 중 실패하는 항목이 있으면 원인을 먼저 파악하고, 엔진에서 재시작 시 빠진 필드만
   고친다. 테스트를 약화시켜 통과시키지 않는다(단언 삭제·완화 금지).
3. 기존 테스트를 깨지 않는다: `story-1-6.test.ts`, `story-1-6-full-round.test.ts`.
4. 테스트는 시간 의존을 피한다. 기존 테스트가 쓰는 시간 진행 방식(tick 호출 등)을 그대로 따른다.

## 완료 조건
- `npx tsc --noEmit` 통과
- `npx vitest run src/visual/story16` 통과 (기존 17건 + 신규)
- 보고: (a)~(f) 각 단계에서 실제로 확인한 값, 재시작 시 누락되어 수정한 필드가 있으면 그 목록과 이유,
  수정이 없었다면 "누락 없음"이라고 명시.

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
