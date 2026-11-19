# Story 5-2 화염 런타임 · 조리 규칙 공용 연결 — 구현 완료 / 검증 대기

- 작업 트리: `C:/Users/eric5/orca/workspaces/오버쿡/fubuki-story-integration-1119`
- 기준: HEAD `6f5125c`, 미커밋
- 타입 검사, 빌드, 브라우저 QA는 하지 않았습니다.
- 대상 파일: `Story52FireRuntime.ts`(Gemini), `Story52KitchenRules.ts`(OpenCode). 둘 다 읽기만 했습니다.
- 전용 패치 (4-6 변경과 4-6 옛 ID 정규화는 빠져 있음)
  - 경로: `C:\Users\eric5\AppData\Local\Temp\overcook-story52-fire-rules-patch\story52-fire-rules-6f5125c.patch` (329줄)
  - 대상: `Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, `CampaignLevelCatalog.ts`
  - `6f5125c` 사본에서 `git apply --check` 통과. 패키징 확인일 뿐 코드 검증은 아닙니다.

## 화염 (`Story52FireRuntime` 실제 API 기준)
- **플레이 틱**
  - `advanceWorld4Course`에서 `step(dt, chefs, { extinguisher })`를 호출합니다.
  - 파도 일정, 연소 종료, 작업대로의 번짐이 시뮬레이션 시간에 맞춰 진행됩니다. 일시정지(dt ≤ 0)이면 멈춥니다.
  - 새로 붙은 불에 겹친 셰프는 `pushedChefs`로 밀려나 탑승자 위치 채널로 전달됩니다.
  - 점화되면 메시지를 표시하고, 씬에 `setStory52FireSnapshot`을 보냅니다.
- **이동**
  - 보행 판정은 `isPointWalkable`(바닥 − 작업대/구덩이 − 불타는 바닥 칸)입니다.
  - 충돌은 코스 충돌에 `colliders()`(중앙 구덩이 + 불타는 바닥 칸)를 더합니다.
- **작업대**
  - 불타는 작업대는 상호작용 대상에서 빠집니다 (DEV 규칙).
  - 불타는 작업대와 진압 중인 작업대는 기존 `syncApplianceLoops` 화재·연기 표시를 그대로 씁니다.
- **소화기**
  - 기존 분사 프레임 처리에서 불탄 냄비를 먼저 찾고, 없으면 `applyExtinguisherSpray`를 호출합니다.
  - 분사 범위, 정면 판정, 진압 누적은 공용 소화기 상태를 그대로 씁니다.
  - 분사 버튼 메시지는 진압 %를 보여 줍니다. 중앙 버너를 향하면 "끌 수 없음"으로 안내합니다.
- **재시작/전환**
  - 코스를 선택할 때마다(재시도 포함) 런타임을 새로 만들어 0초부터 시작합니다. 소화기는 기존 `reset('course_changed')`를 따릅니다.
  - 해제하면 `null`로 둡니다. 씬은 비활성화될 때 스냅샷을 비웁니다.
- 조회: `getStory52FireSnapshot()` (컨트롤러·씬)

## 조리 규칙 (`Story52KitchenRules`, OpenCode 인계서 B~E)
- **배식**: `evaluateStory52Serve`로 먼저 거부를 걸러냅니다. 허용되면 반환된 `tipValue`로 기존 `serveHeldDish`를 호출합니다.
- **접시·팬 투입**: 서빙 용기면 `evaluateStory52PlateInsert`, 팬이면 `evaluateStory52PanInsert`로 먼저 걸러낸 뒤 기존 투입을 호출합니다.
- **도마**
  - `evaluateStory52BoardWork` 메시지(`토마토 손질 1/3`)를 표시합니다.
  - 칼 FX의 `ingredientId`에 실제 재료 ID를 넘깁니다. 5-2에서만 바꿨습니다.
- 모든 분기는 `world4.key === 'story52'` 안에 있어 다른 맵에는 영향이 없습니다. `prepDurationTicks`는 같은 값(3)이라 그대로 두었습니다.

## 메뉴
- 5-2는 계속 `planned` 상태입니다.
- 바닥 불 칸을 그리는 화염 씬 어댑터(Gemini)가 아직 없습니다. 지금은 불이 보이지 않은 채 통로를 막게 됩니다.
- 그래서 `CampaignLevelCatalog`에 `STORY52_FIRE_VISIBLE_IN_SCENE_DEV = false`를 두었습니다.
  - 어댑터를 5-2 씬 그룹에 붙이면 통합 측에서 `true`로 바꿉니다.
  - 코스 준비 상태 `fireHazardRuntime`도 함께 확인합니다 (현재 `data_only_not_wired`, 코스 소유자가 갱신).

## 남은 일
- Gemini 화염 씬 어댑터가 오면 `setStory52FireSnapshot`에서 어댑터로 전달하고, 5-2 teardown에서 `dispose`한 뒤 메뉴 플래그를 켭니다.
- 화염 일정은 코스를 선택한 순간부터 계산됩니다. READY/GO 대기와 정확히 맞는지는 QA 항목입니다.

## 후부키 확인 항목
1. URL로 5-2에 진입 → 약 68초에 동쪽 통로 불, 86초에 4개 수직 화염과 북쪽 도마/팬 번짐 (일정 DEV)
2. 불타는 바닥 칸은 지나갈 수 없고, 점화될 때 그 칸에 있던 셰프가 밀려나는지
3. 소화기를 잡고 분사 → 진압 % 증가 → 꺼짐. 중앙 버너는 끌 수 없는지. 불탄 냄비 진압도 그대로 되는지
4. 불타는 작업대는 사용할 수 없고 기존 화재 FX가 나오는지
5. 재시작하면 불이 모두 꺼지고 일정이 처음부터 시작하는지
6. 손질 안 된 토마토/소고기 → 접시·팬 거부, 손질 메시지, 해치 외 배식 거부, 정상 버거 배식
