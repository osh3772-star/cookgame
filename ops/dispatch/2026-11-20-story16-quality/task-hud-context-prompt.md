# Story 1-6 근접 스테이션 컨텍스트 프롬프트

## 배경
Story 1-6 로컬 한 판의 남은 품질 과제는 "지금 무엇을 할 수 있는지 화면에서 바로 읽히는가"이다.
현재 `Story16HudOverlay.render(snap, nearestStation)`는 근접 작업대 이름을 개발 패널에만 노출한다
(`근접 작업대: ...`). 플레이어가 작업대 앞에 서도 썰기/조리/서빙/버리기 중 무엇이 가능한지 알 수 없다.

## 작업 범위 (수정 허용 파일)
- `src/visual/story16/Story16HudOverlay.ts` — 주 작업 파일
- 읽기 전용: `src/visual/story16/story-1-6-types.ts`, `src/visual/story16/Story16StateEngine.ts`,
  `src/visual/story16/Story16PlayableApp.ts`, `src/visual/story16/story-1-6-config.ts`

그 외 파일은 수정하지 않는다. 새 파일도 만들지 않는다. `.bak-*` 백업 파일을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. 근접 스테이션 컨텍스트 프롬프트를 HUD에 추가한다.
   - `nearestStation`이 null이면 프롬프트를 숨긴다(빈 문자열/`hidden` 처리, 레이아웃 점프 없음).
   - 스테이션 종류(`Story16StationKind`)와 그 스테이션의 현재 상태(`itemOnSurface`, `cookingState`,
     손에 든 아이템)를 조합해 가능한 행동 1~2개를 한국어로 보여준다.
     예: `썰기 (Space)`, `조리 시작`, `접시에 담기`, `서빙`, `버리기`.
   - 행동이 없으면 `사용할 수 있는 동작 없음` 대신 프롬프트를 숨긴다.
2. 키 힌트는 실제 바인딩과 일치해야 한다. 바인딩은 `Story16PlayableApp.ts`에서 확인하고,
   확실하지 않으면 키 표기를 생략한다(틀린 키를 쓰지 않는다).
3. 기존 HUD 규칙을 지킨다.
   - DOM 쓰기 메모이제이션: 매 프레임 `textContent`를 무조건 쓰지 말고 마지막 값과 다를 때만 갱신한다
     (`lastScoreText` 방식과 동일).
   - 색·여백·폰트는 기존 `HUD_STYLE` 토큰을 재사용한다. 새 색을 임의로 도입하지 않는다.
   - `prefers-reduced-motion` 환경에서 애니메이션을 넣지 않는다. 넣는다면 미디어쿼리로 끈다.
   - 모바일에서 하단 터치패드(`setTouchSafeBottomMargin`)와 겹치지 않아야 한다.
     기존 하단 안전 여백 변수를 그대로 사용한다.
   - 접근성: 프롬프트는 `aria-hidden="true"`로 둔다(스크린리더 알림은 기존 `aria-live`가 담당하므로
     중복 낭독을 만들지 않는다).
4. `dispose()`에서 새로 만든 노드와 리스너를 정리한다.
5. 기존 테스트가 그대로 통과해야 한다: `src/visual/story16/__tests__/story-1-6.test.ts`,
   `story-1-6-full-round.test.ts`.

## 완료 조건
- `npx tsc --noEmit` 통과
- `npx vitest run src/visual/story16` 통과
- 보고: 어떤 스테이션 종류에서 어떤 문구가 뜨는지 표로 정리, 키 표기 근거(파일:줄), 남은 미검증 항목.

## 보고 형식
`구현 완료 / 검증 대기` 로 시작하고, 수정 파일 목록과 위 표를 붙인다. PASS 표기는 쓰지 않는다.
