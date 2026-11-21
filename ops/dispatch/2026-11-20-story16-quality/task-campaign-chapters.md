# 캠페인 페이지 코스 카드 장(章)별 묶기

## 배경
`index.html`의 `#courses` 안에 코스 카드가 38장 평면으로 나열돼 있다. 어느 카드가 1장이고 어느
것이 4장인지, DLC인지 자유 플레이인지 한눈에 구분되지 않는다. 카드 내용과 링크는 그대로 두고
장(章) 단위로 묶어 탐색만 쉽게 만든다.

## 작업 범위 (수정 허용 파일)
- `index.html` — `#courses` 안의 카드 묶음 구조와 그에 필요한 스타일만

그 외 파일은 수정하지 않는다. 새 파일을 만들지 않는다. `.bak-*` 백업을 만들지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 요구 사항
1. `#courses` 안의 카드 38장을 아래 묶음으로 나눈다. 카드는 **하나도 빠뜨리거나 추가하지 않는다.**
   - 본편 1장 (Story 1-1~1-5)
   - 본편 2장 (Story 2-1~2-6)
   - 본편 3장 (Story 3-1~3-6)
   - 본편 4장 (Story 4-1~4-6)
   - 추가 코스 · DLC (course_dlc_* 및 서프 3-4, 행그리 호드)
   - 자유 플레이 (course_sashimi_sushi_steam, course_salad_burger_fried,
     course_pasta_burrito_pizza, course_dumpling_pancake_cake, course_all_34_freeplay)
   - Story 1-6 카드는 지금처럼 맨 앞에 단독으로 두고 `is-featured`를 유지한다.
2. 각 묶음은 `<section class="course-chapter">` + `<h3>` 제목 + 기존 `courses-grid`를 쓴다.
   - 제목 예: `1장 · 사시미와 스시`, `2장 · 강과 하늘과 광산`, `3장 · 성과 뱃길`,
     `4장 · 거리와 뗏목과 사원`, `추가 코스 · DLC`, `자유 플레이`.
   - 제목에는 각 묶음의 코스 수를 함께 적는다(예: `1장 · 사시미와 스시 (5)`).
3. 기존 `href`, `data-course-link`, 카드 내부 텍스트, 배지, `course-meta`를 **한 글자도 바꾸지 않는다.**
   카드의 순서도 기존 등장 순서를 유지한다.
4. 스타일:
   - 묶음 사이 간격만 추가하고 기존 `courses-grid` 규칙은 그대로 둔다.
   - `course-chapter > h3`는 기존 `h2`/`h3` 토큰과 같은 글꼴 계열을 쓰고, 390px 폭에서 줄바꿈된다.
   - 새 색을 도입하지 않는다(기존 CSS 변수나 회색 계열만).
5. 접근성: 각 묶음 section은 `aria-labelledby`로 자기 제목을 가리킨다. 제목 id는 중복되지 않게 짓는다.
6. 기존 앵커(`#courses`, `#planned` 등)와 `#quality-status-text` 같은 id를 깨지 않는다.

## 완료 조건
- `npx tsc --noEmit` 통과 (HTML 변경이 타입에 영향 없음을 확인)
- `npx vitest run` 통과
- 보고: 묶음별 카드 수 합계(=38)와 전체 카드 수, 변경한 카드가 0장임을 확인한 방법,
  390px 폭에서 제목이 넘치지 않게 한 방법

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
