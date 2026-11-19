# Story 5-1 운하 뗏목 주방 중앙 연결 — 구현 완료 / 검증 대기

- 작업 트리: `C:/Users/eric5/orca/workspaces/오버쿡/fubuki-story-integration-1119`, 미커밋
- 타입 검사, 빌드, 브라우저 QA는 하지 않았습니다.
- 코스 ID는 레이아웃 상수 `STORY51_COURSE_ID`(`course_story_5_1_kitchen`)를 직접 사용합니다.

## 변경 파일과 소유 범위
| 파일 | 소유 | 내용 |
|---|---|---|
| `src/visual/levels/Story51RaftRuntime.ts` (신규) | Claude | 뗏목 X축 이동, 조이스틱 잡기·놓기, 탑승 운반, 뗏목 작업대 이동, 보행·낙수 판정 |
| `src/visual/levels/Story51RaftSceneAdapter.ts` (신규) | Claude | 기존 3-5 뗏목 GLB 셸(대체 외형)과 뗏목 작업대 그룹 |
| `src/visual/kitchen/Kitchen34PlayController.ts` | 공용 (5-1 부분만 추가) | 아래 "컨트롤러" 항목 |
| `src/visual/kitchen/Kitchen34InteractiveScene.ts` | 공용 (5-1 부분만 추가) | 아래 "씬" 항목 |
| `src/visual/campaign/KitchenCampaignRound.ts` | 공용 (5-1 블록만 추가) | 5-1 라운드 240초 (DEV) |
| `src/visual/campaign/CampaignLevelCatalog.ts` | 공용 (5-1 부분만 추가) | 5-1 메뉴 등록 |
| `ops/dispatch/2026-11-19-fubuki-integration/claude-story51-integration-contract.md` | Claude | 모듈 계약 |
| 이 문서 | Claude | 결과 보고 |

- 다른 워커의 4-6 변경(부리토 코스 ID·프리셋·그룹 이름)은 그대로 두었습니다.
- `Story51KitchenLayout.ts`(Gemini)와 `Story51KitchenCourse.ts`(OpenCode)는 읽기만 했습니다.

## 연결 내용
- **컨트롤러**
  - 5-1을 공용 코스 표 `World4CourseKey`에 `'story51'`로 넣고, 프리셋 `[STORY51_COURSE_ID]`를 추가했습니다.
  - `Story51RaftRuntime`이 실시간 정보를 공급합니다.
    - 작업대: 고정 작업대 + 현재 오프셋의 뗏목 작업대
    - 충돌: 고정 충돌 + 뗏목 중앙 작업대 줄
    - 보행: 둑·갑판 위에 발 영역 전체가 있어야 하며, 접안했을 때만 건너갑니다.
    - 투척 바닥 판정, 플랫폼 위치(바닥에 놓인 재료가 뗏목과 함께 이동), 탑승자 운반
  - **조종 (DEV)**
    - 빈손으로 조이스틱 칸에서 상호작용하면 조종을 잡습니다.
    - 조종 중인 셰프가 다시 상호작용하면 놓습니다. 조이스틱에서 멀어지면 자동으로 풀립니다.
    - 조종 중인 셰프는 걷지 않고, 이동 입력의 월드 X 성분이 뗏목을 움직입니다 (`resolveCourseMovementForActor`).
    - 손에 무언가를 들고 있으면 조이스틱 칸은 일반 작업대처럼 동작합니다.
  - 소화기는 우측 거치대에서 활성화합니다.
  - 공개 조회: `getStory51RaftSnapshot()`, `getWorld4Snapshot().story51Raft`
- **씬**
  - `setStory51CourseActive`와 `setStory51RaftSnapshot`을 추가했습니다.
  - 고정 작업대는 코스 그룹에, 뗏목 작업대는 어댑터 `stationRoot`에 뗏목 기준 좌표로 붙여 함께 움직이게 했습니다.
  - 소화기 표시, 독점 레이아웃 목록, 소화기 코스 목록에 5-1을 추가했습니다.
- **메뉴**
  - `STORY51_COURSE_READINESS.status === 'playable_dev'`일 때만 `candidate`로 열고, 실행 경로를 붙입니다.
  - 그 외 상태면 `planned`이고 실행 경로는 `null`입니다.

## 확인되지 않은 것 (DEV)
- 조이스틱 입력 방식(토글/홀드/근접), 가속·관성, 접안 스냅, 무인 이동 여부, 운하 진입·낙수 (진입 금지로 둠)
- 속도 2.1 u/s: 측정한 횡단 시간 약 1.2–1.6초와는 맞지만 축척은 DEV입니다.
- 외형
  - 원작은 판자 뗏목인데 3-5 대나무 뗏목 셸로 대체했습니다.
  - 운하 물, 둑 바닥, 다리, 벽 환경 모델이 없습니다. 4-3/4-4처럼 기본 주방 바닥을 그대로 보여 줍니다.
  - 초록 모서리 조명은 그리지 않았습니다.
  - 모두 후부키 제작 항목입니다.

## 후부키 확인 항목
1. 메뉴에서 5-1 진입 → 240초 라운드, 셰프가 우측 접안 뗏목 갑판에 스폰되는지
2. 조이스틱에서 조종을 잡고 좌/우 입력 시
   - 뗏목, 탑승 셰프, 뗏목 작업대, 그 위의 물건이 함께 이동하는지
   - 조종 중인 셰프가 걷지 않는지
3. 접안했을 때만 둑↔갑판으로 건너가는지, 이동 중에는 갑판 가장자리에서 막히는지
4. 코스를 전환·재시도할 때 뗏목 셸이 남거나 두 번 해제되지 않는지
5. 기본 바닥 위에 운하가 표시되지 않는 화면이 플레이를 오해하게 만드는지 (환경 모델 필요 여부)
