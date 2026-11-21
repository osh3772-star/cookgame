# Story 1-1 ~ 1-6 코스 작업대 대조표

읽기 전용 문서 작업이다. 코드·GLB·설정을 수정하지 마라.

## 산출물

`ops/dispatch/2026-11-20-story16-quality/audit-story1-courses.md` 한 파일만 새로 만든다.

## 조사 대상

`src/visual/levels/Story11KitchenCourse.ts` ~ `Story16KitchenCourse.ts`(없으면 `Story1xKitchenLayout.ts`의 작업대 정의)와 각 코스의 `STORY1x_MOVEMENT_BOUNDS_DEV` / `STORY1x_VIEW_BOUNDS_DEV` 상수.

## 표 형식

기존 `audit-story2-courses.md`와 같은 6열 표를 쓴다.

| 코스 ID | 작업대 목록 상수(파일:줄) | 작업대 수 | stationId 중복 | workPoint 범위(x/z) | 코스 바운드 상수(파일:줄) | 범위 안 여부 |

- 코스 ID는 추정해서 쓰지 마라. `Kitchen34PlayController.ts` 또는 각 코스 파일의 실제 문자열을 그대로 옮긴다.
- 작업대 수는 배열 원소를 직접 세어 적는다. `createStation(` / `localSpec(` / `entry(` 등 실제 생성자 이름을 함께 적는다.
- 이동 작업대(뗏목·데크·바구니·턴테이블)가 있으면 고정/이동을 나눠 적는다.
- workPoint 범위는 배열에 적힌 x/z 최소·최대값이다. 회전·이동 엔벨로프가 있으면 별도로 적는다.

## 절 구성

1. 코스별 작업대 대조표
2. 세부 검증 내역(코스별 소제목)
3. 요약: 총 작업대 수, stationId 중복 건수, 바운드 이탈 건수, 확인 불가 항목 수

## 규칙

- 한국어로만 쓴다. 같은 문단을 두 번 쓰지 마라.
- 한 번에 완성해 저장하고, 저장 후 파일을 다시 읽어 표 행 수와 문단 중복을 확인한다.
- 확인하지 못한 값은 추정하지 말고 "확인 불가"로 적고 이유를 쓴다.
- 커밋·푸시 금지.
