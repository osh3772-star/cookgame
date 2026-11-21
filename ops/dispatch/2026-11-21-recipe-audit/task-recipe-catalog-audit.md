# 코스 프리셋 ↔ 레시피/재료 카탈로그 정합성 감사

읽기 전용 문서 작업이다. 코드·데이터를 수정하지 마라.

## 산출물

`ops/dispatch/2026-11-21-recipe-audit/recipe-catalog-audit.md` 한 파일만 새로 만든다.

## 배경

`Kitchen34PlayController.ts`의 `Kitchen34CoursePreset` 39종은 각각 `recipeIds`와 `crateIngredients`를 갖는다. 이 값이 실제 레시피·재료 카탈로그에 없으면 코스 시작 시 주문이 비거나 예외가 난다.

## 조사 대상

- 프리셋 정의: `src/visual/kitchen/Kitchen34PlayController.ts`의 `Kitchen34CoursePreset` 목록
- 레시피 카탈로그: `src/visual/kitchen/kitchen-catalog-data.ts`(또는 레시피 ID를 정의한 파일)
- 재료 카탈로그: 같은 파일의 재료 항목

## 확인 항목

1. **프리셋 39종 목록**: id, `recipeIds` 개수, `crateIngredients` 개수를 표로 적는다.
2. **레시피 참조 정합성**: 프리셋이 참조하는 모든 `recipeIds`가 카탈로그에 존재하는가. 없는 ID를 모두 적어라(프리셋 id + 없는 레시피 id).
3. **재료 참조 정합성**: `crateIngredients`의 모든 값이 카탈로그 재료 id로 존재하는가. 없는 값을 모두 적어라.
4. **역방향**: 카탈로그에 있으나 어떤 프리셋도 참조하지 않는 레시피 id를 적어라(개수와 목록).
5. **중복**: 한 프리셋 안에서 `recipeIds`가 중복되는 경우, `crateIngredients`가 중복되는 경우를 적어라.

## 표 형식 예시

| 프리셋 id | recipeIds 수 | 없는 레시피 | crateIngredients 수 | 없는 재료 | 비고 |

## 규칙

- 한국어로만 쓴다. 같은 문단을 두 번 쓰지 마라.
- 수치는 실제로 세어 적는다. 셀 수 없으면 "확인 불가"와 이유를 적는다.
- 셸 명령·스크립트 파일을 만들지 마라. 파일 읽기와 검색 도구만 쓴다.
- 저장소에 임시 파일을 만들지 마라.
- 커밋·푸시 금지.
