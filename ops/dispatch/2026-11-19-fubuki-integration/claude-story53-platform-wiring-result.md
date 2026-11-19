# Story 5-3 2D 승강 플랫폼 중앙 연결 — 구현 완료 / 검증 대기

- 작업 트리: `C:/Users/eric5/orca/workspaces/오버쿡/fubuki-story-integration-1119`
- 기준: HEAD `deba170`, 미커밋
- 타입 검사, 빌드, 브라우저 QA는 하지 않았습니다.
- 입력 파일 (모두 읽기만 함)
  - `story53-platform-runtime-contract.md`
  - `Story53PlatformRuntime.ts`, `Story53PlatformSceneAdapter.ts`
  - `Story53KitchenLayout.ts`
  - `Story53KitchenCourse.ts` (OpenCode, 미추적)
- **5-3 전용 패치**
  - 경로: `C:\Users\eric5\AppData\Local\Temp\overcook-story53-platform-patch\story53-platform-deba170.patch` (602줄)
  - 대상: 공용 4파일. 4-6 변경과 4-6 옛 ID 정규화는 빠져 있습니다.
  - `deba170` 사본에서 `git apply --check` 통과. 패키징 확인일 뿐 코드 검증은 아닙니다.

## 연결 (캠페인 → 라운드 → 씬)
- **컨트롤러 (`Kitchen34PlayController.ts`)**
  - 공용 코스 표에 `story53`, 프리셋 `[STORY53_COURSE_ID]`를 추가했습니다.
  - 주문 순서 `[beef, mushroom] → chicken`은 03:56 첫 주문 2장과 맞습니다.
  - 동쪽 소화기를 활성화했습니다.
  - 코스를 선택할 때마다(재시도 포함) `new Story53PlatformRuntime({ platformStationsLocal })`를 만듭니다. 플랫폼은 시작 위치에서, 조종자 없이 시작합니다.
  - **조이스틱**: 빈손으로 `s53_platform_joystick`에서 상호작용하면 조종을 잡고, 조종자가 다시 상호작용하면 놓습니다. 멀어지면 런타임이 자동으로 풀어 줍니다 (DEV).
  - **X/Z 조작**: 조종 중인 셰프는 `resolveCourseMovementForActor`에서 제자리에 고정됩니다. 이동 방향 단위벡터가 `setSteerInput(actor, x, z)`로 전달되고, 틱마다 0으로 초기화됩니다.
  - **매 틱**: `step(dt, chefs)`
    - 이동했으면 섬 작업대 6칸의 위치·작업점을 `activeStationMap`에 갱신하고, 탑승 셰프는 탑승자 위치 채널로 운반합니다.
    - 장면에 `setStory53PlatformSnapshot`을 보냅니다. 일시정지(dt ≤ 0)이면 진행하지 않습니다.
  - **질의**
    - 작업대: 고정 링 + `activeStations()`
    - 충돌: `STORY53_FIXED_STATION_COLLISION_BOXES_DEV` + `colliders()`(현재 위치의 섬)
    - 보행: `isMovementAllowed` (통로 링만, 구덩이 진입 금지)
    - 투척 바닥: `sampleFloor`(갑판이면 플랫폼, 아니면 abyss)
    - 플랫폼 위치: `platformPose`
  - 공개 조회: `getStory53PlatformSnapshot()`
- **씬 (`Kitchen34InteractiveScene.ts`)**
  - `setStory53CourseActive`, `setStory53PlatformSnapshot`, `getStory53PlatformShellStatus`를 추가했습니다.
  - 고정 링 작업대는 코스 그룹에, 섬 작업대는 `adapter.stationRoot`에 로컬 좌표로 붙여 플랫폼과 함께 움직입니다. 2칸 싱크·배식은 2칸 폭에 맞췄습니다.
  - 소화기 표시를 추가하고, 독점 레이아웃·소화기 코스 목록에 넣었습니다.
  - teardown 순서: 섬 작업대 해제 → `adapter.dispose()` → 고정 링 해제
- **라운드 (`KitchenCampaignRound.ts`)**: 5-3 240초 (관찰 04:00 → 00:00, 시작 규칙 DEV)
- **메뉴 (`CampaignLevelCatalog.ts`)**
  - 5-3 제목을 등록했습니다. 5-1과 같은 규칙으로 `STORY53_COURSE_READINESS.status === 'playable_dev'`일 때만 `candidate`로 열고 실행 경로를 붙입니다.

## 계약과 다른 점 / OpenCode 조율 필요
1. `STORY53_COURSE_READINESS`에 전체 `status`가 없습니다 (항목별 `platformRuntime: 'pending_host_wiring'` 등).
   - 그래서 5-3은 메뉴에서 `planned` 상태이고, 직접 URL `?mode=kitchen34&course=course_story_5_3_kitchen`으로만 들어갈 수 있습니다.
   - 플랫폼 연결이 끝났으므로 `status: 'playable_dev'`를 추가하고 `platformRuntime` 값을 갱신해 달라고 요청합니다.
2. `STORY53_COLLISION_BOXES_DEV`에 초기 위치의 섬 충돌 상자가 들어 있습니다. 계약은 "섬 제외"였습니다.
   - 통합에서는 `STORY53_FIXED_STATION_COLLISION_BOXES_DEV`를 쓰므로 동작에는 문제가 없습니다. 코스 파일은 수정하지 않았습니다.
3. `Story53KitchenRules.ts`(배식·조리 판정)가 워크트리에 없어 5-3 조리 규칙은 연결하지 않았습니다. 지금은 공용 엔진 경로를 그대로 씁니다.

## 표시 관련
- 플랫폼 바닥은 3-5 대나무 뗏목 셸로 대체했습니다.
  - 셸 로드가 실패하면 섬 작업대는 그대로 보이고 통로는 걸을 수 있지만, 바닥판이 보이지 않습니다 (`getStory53PlatformShellStatus() === 'failed'`).
- 구덩이·암벽 환경이 없어 기본 주방 바닥을 그대로 보여 줍니다 (5-1과 같은 방식). 후부키 항목입니다.

## 후부키 확인 항목
1. URL로 5-3에 진입 → 셰프가 플랫폼 통로에서 스폰되고, 240초 라운드가 시작되며, 첫 주문이 소고기·버섯인지
2. 조이스틱에서 조종을 잡고 W/A/S/D(스틱)로 입력할 때
   - 플랫폼, 탑승 셰프, 섬 작업대, 그 위 물건이 X/Z로 함께 이동하는지
   - 조종 중인 셰프가 걷지 않는지
3. 사방 외곽에 접안했을 때 상자·싱크·도마·화구·배식·반환·쓰레기통·소화기를 사용할 수 있는지
4. 통로 밖 구덩이로 걸어 나갈 수 없는지, 던진 재료가 구덩이에서 사라지는지
5. 재시작·코스 전환 후 플랫폼이 시작 위치로 돌아가고 조종이 풀리는지. 셸·작업대가 남거나 두 번 해제되지 않는지
