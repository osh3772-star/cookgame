# Story 5-1 · 5-2 코스 작업대 대조표

읽기 전용 문서 작업이다. 코드·GLB·설정을 수정하지 마라.

## 산출물

`ops/dispatch/2026-11-20-story16-quality/audit-story5-courses.md` 한 파일만 새로 만든다.

## 조사 대상

- `src/visual/levels/Story51KitchenCourse.ts`, `Story51KitchenLayout.ts`
- `src/visual/levels/Story52KitchenCourse.ts`, `Story52KitchenLayout.ts`

## 표 형식

| 코스 ID | 작업대 목록 상수(파일:줄) | 작업대 수 | stationId 중복 | workPoint 범위(x/z) | 코스 바운드 상수(파일:줄) | 범위 안 여부 |

- 코스 ID는 각 파일의 `STORY51_COURSE_ID` / `STORY52_COURSE_ID` 상수 값을 그대로 옮긴다. 문자열을 추정해서 적지 마라(이전 감사에서 이 부분이 틀린 적이 있다).
- 작업대 수는 배열 원소를 직접 세어 적고, 실제 생성자 이름(`createStation(` / `localSpec(` / `entry(` 등)을 함께 적는다.
- 이동·회전 작업대가 있으면 고정/이동으로 나눠 적는다.
- 두 코스 모두 아직 미완성(candidate) 상태일 수 있다. 없는 상수나 비어 있는 배열은 "없음"으로 적고, 그 사실이 게임에서 어떤 동작이 되는지(폴백 여부) 한 줄로 적는다.

## 절 구성

1. 코스별 작업대 대조표
2. 세부 검증 내역
3. 요약: 총 작업대 수, stationId 중복 건수, 바운드 이탈 건수, 확인 불가 항목 수

## 규칙

- 한국어로만 쓴다. 같은 문단을 두 번 쓰지 마라.
- 한 번에 완성해 저장하고, 저장 후 파일을 다시 읽어 표 행 수와 문단 중복을 확인한다.
- 확인하지 못한 값은 추정하지 말고 "확인 불가"로 적고 이유를 쓴다.
- 커밋·푸시 금지.
