# Story 1-6 기본 라운드 주문 리필

## 배경
기본 규칙 모듈(`createDefaultStory16TestRuleModule`)에는 `periodicOrderSpawn`이 없다. 그래서 시작
주문 3건을 모두 서빙하면 라운드가 끝날 때까지 주문이 하나도 생기지 않고, 플레이어는 남은 시간을
아무것도 하지 않고 보낸다. 원작 캡처(`163254.png`, `163303.png`)에는 **주문 티켓이 5장** 동시에
떠 있으므로, 원작은 주문을 계속 공급한다.

## 작업 범위 (수정 허용 파일)
- `src/visual/story16/story-1-6-config.ts` — 기본 규칙 모듈에 `periodicOrderSpawn` 추가
- `src/visual/story16/__tests__/story-1-6-full-round.test.ts` — 리필로 인해 기존 단언이 실제로
  깨질 때만 최소 수정
- 읽기 전용: `Story16StateEngine.ts`(기존 `periodicOrderSpawn` 처리 확인용), `story-1-6-types.ts`

그 외 파일은 수정하지 않는다. 새 파일을 만들지 않는다. `.bak-*` 백업을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. `createDefaultStory16TestRuleModule()`의 반환 객체에 `periodicOrderSpawn`을 추가한다.
   - `maxQueueSize: 5` — 원작 캡처의 동시 티켓 수 5장 근거.
   - `intervalSeconds: 25` — **개발용 임시값**이다. 주석에 "원작 주문 주기는 UNMEASURED, 개발용
     임시값"이라고 명시한다.
   - `balloonPool`: 이미 확인된 샐러드 3종(`salad_lettuce`, `salad_lettuce_tomato`,
     `salad_lettuce_tomato_cucumber`).
   - `restaurantPool`: 위 3종 + `sushi_cucumber`.
   - `createInitialOrderQueue`는 그대로 3건을 유지한다.
2. 엔진에 새 코드를 추가하지 않는다. 기존 `periodicOrderSpawn` 경로가 그대로 동작해야 한다.
   엔진이 이 설정을 어떻게 소비하는지 먼저 읽고, 설정만으로 리필이 되는지 확인한다.
   설정만으로 안 되는 부분이 있으면 **수정하지 말고 보고**한다(그 경우 브리프를 다시 받는다).
3. 기존 테스트를 깨지 않는다. 특히 `story-1-6-full-round.test.ts`가 주문 수를 단언한다면,
   리필 시점 이후에 그 단언이 실행되는지 확인한다. 깨지면 단언을 약화시키지 말고 "리필 전/후"를
   구분하는 형태로 고친다.
4. 새 테스트를 추가하지 않는다(이번 작업은 설정 변경이다).

## 완료 조건
- `npx tsc --noEmit` 통과
- `npx vitest run src/visual/story16` 통과
- 보고: 엔진이 `periodicOrderSpawn`을 소비하는 위치(파일:줄), 설정 추가 후 3건 서빙 시 주문이
  다시 채워지는지 코드 경로로 확인한 결과, 기존 테스트 수정 여부와 이유

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
