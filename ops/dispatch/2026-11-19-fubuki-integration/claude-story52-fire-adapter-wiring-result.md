# Story 5-2 화염 씬 어댑터 연결 — 구현 완료 / 검증 대기

- 작업 트리: `C:/Users/eric5/orca/workspaces/오버쿡/fubuki-story-integration-1119`, 미커밋
- 타입 검사, 빌드, 브라우저 QA는 하지 않았습니다.
- `Story52FireSceneAdapter.ts`(Gemini)는 읽기만 했고, 실제 API에 맞춰 연결했습니다.
  - 생성자 옵션: `{ includeStationFireLoops?, healthBarTiltXRad? }`
  - 메서드: `mount(parent)`, `applySnapshot(snapshot, dtSec)`, `update(dtSec, snapshot?)`, `dispose()`, `getSnapshot()`
- **증분 패치**
  - 경로: `C:\Users\eric5\AppData\Local\Temp\overcook-story52-fire-adapter-patch\story52-fire-adapter-incremental.patch` (210줄)
  - 기존 `story52-fire-rules-6f5125c.patch` 바로 위에 이어서 적용합니다. 4-6 변경과 4-6 옛 ID 정규화는 빠져 있습니다.
  - `6f5125c` + fire-rules 패치를 적용한 사본에서 `git apply --check` 통과. 패키징 확인일 뿐 코드 검증은 아닙니다.

## 연결 내용
- **mount**
  - 5-2 레이아웃을 만들 때 `new Story52FireSceneAdapter({ includeStationFireLoops: false })`를 만들어 5-2 코스 그룹에 붙입니다.
  - 작업대 화재는 기존 `syncApplianceLoops`가 이미 그리므로 어댑터 쪽은 꺼서 이중 표시를 막았습니다.
  - 마지막 스냅샷이 있으면 바로 적용합니다.
- **snapshot/update**
  - 컨트롤러가 매 시뮬레이션 틱마다 `setStory52FireSnapshot(snapshot, dtSec)`를 보내고, 씬은 이를 `adapter.applySnapshot(snapshot, dtSec)`로 넘깁니다. 불꽃 애니메이션은 시뮬레이션 시간을 따라 움직입니다.
  - 일시정지 중에는 호출이 없으므로 멈춥니다. 코스를 활성화할 때 동기화는 dt 0으로 보냅니다.
- **dispose**
  - 5-2 teardown에서 어댑터를 먼저 `dispose`해 루트를 분리한 뒤, 작업대 일괄 정리를 합니다. 어댑터가 가진 지오메트리·FX가 이중으로 해제되지 않게 하기 위해서입니다.
  - dispose 중 예외가 나면 루트만 분리합니다.
- **재시작/전환**
  - 코스를 다시 선택하면 컨트롤러는 새 화염 런타임을 만들고, 씬은 레이아웃을 다시 만들어 새 어댑터를 붙입니다.
  - 비활성화할 때 스냅샷과 어댑터를 비웁니다.
- **표시 실패 처리 (보이지 않는 불 방지)**
  - 어댑터가 생성·적용 중 예외를 내면 해제하고 상태를 `failed`로 둡니다 (`getStory52FireVisualStatus()`).
  - 컨트롤러는 `isStory52FireVisible()`이 참일 때만 바닥 불에 보행 차단, 충돌, 셰프 밀어내기를 적용합니다.
  - 실패했거나 씬이 이 기능을 지원하지 않으면 바닥 불은 막지 않습니다. 불 자체는 계속 진행하고, 분사로 끌 수 있으며, 작업대 화재 표시와 사용 금지도 유지됩니다.
  - 기존 FX(`KitchenApplianceFx`, `KitchenCampfireVisual`)는 파일을 로드하지 않으므로, 실패는 생성이나 적용 중 예외로만 생길 수 있습니다.
- **메뉴**
  - `STORY52_FIRE_VISIBLE_IN_SCENE_DEV`를 `true`로 바꿨습니다.
  - 그래도 코스 파일의 `STORY52_COURSE_READINESS.fireHazardRuntime`이 아직 `data_only_not_wired`라서 5-2는 여전히 `planned`입니다.
  - 코스 소유자(OpenCode)가 이 값을 갱신하면 `candidate`로 열립니다. 이 파일은 수정하지 않았습니다.

## 완료 파일 (이번 증분)
- `src/visual/kitchen/Kitchen34InteractiveScene.ts` (5-2 어댑터 장착·스냅샷·dispose·표시 상태)
- `src/visual/kitchen/Kitchen34PlayController.ts` (dt 전달, 표시 여부에 따른 바닥 불 차단)
- `src/visual/campaign/CampaignLevelCatalog.ts` (메뉴 플래그)
- `ops/dispatch/2026-11-19-fubuki-integration/claude-story52-fire-adapter-wiring-result.md` (이 문서)

## Gemini/후부키 참고
- 어댑터 기본값 `includeStationFireLoops: true`를 공용 씬에서 쓰면 작업대 화재가 이중으로 표시됩니다. 통합에서는 `false`로 씁니다.
- 어댑터 안에 새로 만든 절차 메시가 있습니다: 버너 케이싱·그릴·코일, 환기구 판·링, 체력 바.
  - 이는 "새 Three.js 절차 외형 금지" 규칙과 충돌할 수 있습니다. 소유자 판단과 후부키 검수 항목입니다. 통합 측에서는 수정하지 않았습니다.

## 후부키 확인 항목
1. 5-2 진입 시 중앙 버너가 표시되고, 경고 칸이 깜빡인 뒤 불이 붙는지. 체력 바가 분사에 따라 줄어드는지
2. 작업대 화재가 한 번만 표시되는지 (이중 불꽃 없음)
3. 재시작·코스 전환 후 불·체력 바·FX가 남지 않는지. 반복 진입 시 해제가 중복되지 않는지
4. 어댑터 생성을 강제로 실패시켰을 때 바닥 불이 셰프를 막거나 밀지 않고 플레이가 계속되는지
