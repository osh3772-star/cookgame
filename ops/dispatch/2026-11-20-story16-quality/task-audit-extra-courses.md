# DLC · 자유 · 서프 · 호드 코스 작업대 대조표

읽기 전용 문서 작업이다. 코드·GLB·설정을 수정하지 마라.

## 산출물

`ops/dispatch/2026-11-20-story16-quality/audit-extra-courses.md` 한 파일만 새로 만든다.

## 조사 대상

`src/visual/kitchen/Kitchen34CoursePreset*.ts` 또는 `Kitchen34PlayController.ts`의 `Kitchen34CoursePresetId` 목록에서 **본편 스토리 1~5장에 속하지 않는 코스**를 모두 찾아라. 예: 자유 요리, DLC(모닥불·해변 등), 서프, 호드 계열.

각 코스의 작업대 정의가 있는 파일(주로 `src/visual/levels/Story*.ts` 또는 `Kitchen34*Course*.ts`)과 그 코스의 이동/뷰 바운드 상수를 조사한다.

## 표 형식

| 코스 ID | 작업대 목록 상수(파일:줄) | 작업대 수 | stationId 중복 | workPoint 범위(x/z) | 코스 바운드 상수(파일:줄) | 범위 안 여부 |

- 코스 ID는 `Kitchen34CoursePresetId`에 실제로 선언된 문자열을 그대로 옮긴다. 추정 금지.
- 작업대 수는 **런타임 배열 길이**를 기준으로 적는다. 정적 카운트가 어려우면 `npx tsx -e "import('./경로').then(m=>console.log(m.상수.length))"`로 확인해도 된다. 이 명령은 읽기 전용이며 저장소를 바꾸지 않는다.
- 작업대 정의가 코드에 없고 GLB에만 있는 코스는 "코드 정의 없음"으로 적고, 그 코스가 실제로 플레이 가능한지(`KitchenCampaignRound.ts` 또는 `CampaignLevelCatalog.ts`의 launchPath 유무)를 한 줄로 적는다.

## 절 구성

1. 코스별 작업대 대조표
2. 세부 검증 내역
3. 요약: 조사한 코스 수, 총 작업대 수, 중복 건수, 바운드 이탈 건수, 코드 정의가 없는 코스 수

## 규칙

- 한국어로만 쓴다. 같은 문단을 두 번 쓰지 마라.
- 한 번에 완성해 저장하고, 저장 후 파일을 다시 읽어 표 행 수와 문단 중복을 확인한다.
- 확인하지 못한 값은 추정하지 말고 "확인 불가"로 적고 이유를 쓴다.
- 저장소에 임시 스크립트 파일을 만들지 마라. `-e` 인라인만 쓴다.
- 커밋·푸시 금지.
