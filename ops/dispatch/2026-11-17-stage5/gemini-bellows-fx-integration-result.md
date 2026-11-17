# Gemini 작업 결과 보고: 풀무 바람 FX 씬 연결 (`Kitchen34InteractiveScene`)

- **작업자**: Gemini (Orca 보조 구현 워커)
- **태스크 ID**: `task_f1ec8286d322`
- **상태**: `구현 완료 / 검증 대기`
  - *참고: 운영 지침에 따라 테스트·타입체크·린트·빌드·코드 리뷰·브라우저/시각 QA는 실행하지 않았으며, Hermes 소유 파일(`KeyboardInput`, `Kitchen34PlayController`, `Story16PlayableApp`)과 원 모듈(`KitchenBellowsFx.ts`), 기존 컵·그릴 랙(`679d632`) 연결 코드는 건드리지 않고 보존했습니다.*

## 1. 변경 및 생성 파일

1. `src/visual/kitchen/Kitchen34InteractiveScene.ts`
2. `ops/dispatch/2026-11-17-stage5/gemini-bellows-fx-integration-result.md`

## 2. 연결 API 명세 (`Kitchen34InteractiveScene`)

- **모듈 연결 (`rebuildStations`)**:
  - `dlcLibrary`가 풀무(`bellows`)를 `bellowsHookAnchor`에 장착한 뒤, `dlcLibrary.manifest?.equipment?.bellows?.points`에 `nozzle`이 선언되어 있고 `dlcLibrary.point('bellows', this.bellowsObj, 'nozzle')`로 실제 `bellows_nozzle` 노드를 조회할 수 있을 때만 `new KitchenBellowsFx(nozzleAnchor)`를 1회 생성합니다.
  - `bellows_nozzle` 노드의 자식으로 부착되므로 `syncBellowsVisual`이 `dlcLibrary.grip('bellows', obj, handSocket)`으로 풀무를 셰프 손 소켓에 이동·회전시키면 바람 FX도 노즐을 그대로 따라갑니다.
- **`syncBellowsVisual(heldByChef: boolean, handSocket?: THREE.Object3D, workActive = false): void`**:
  - 세 번째 인수 `workActive` 기본값은 `false`로 기존 2인수 호출과 호환됩니다.
  - 기존의 `bellowsHookAnchor` (`rest`) 및 `handSocket` (`grip`), headless(`!handSocket`) 시 `visible = false` 처리를 그대로 유지합니다.
  - `heldByChef && workActive`일 때만 `this.bellowsFx?.setActive(true)`를 호출하고, 그 외 모든 경우(미소지, 비활성, 조기 반환, `grip/rest` 예외 시)에는 `this.bellowsFx?.setActive(false)`를 호출합니다.
- **시간 갱신 (`syncApplianceLoops`)**:
  - 씬의 기존 `dtSec` 갱신 경로인 `syncApplianceLoops(..., dtSec, ...)`에서 `this.applianceFx.update(dtSec)` 직후 `this.bellowsFx?.update(dtSec)`를 호출합니다. 별도 `requestAnimationFrame` 루프나 타이머를 추가하지 않았습니다.
- **관측 헬퍼 (`hasBellowsFx(): boolean`)**:
  - 기존 `getMountSummary()` / `DlcInteractiveAnchorSummary` 구조를 변경하지 않고 `KitchenBellowsFx` 연결 여부(`this.bellowsFx !== null`)만 조회할 수 있는 `hasBellowsFx()`를 추가했습니다.

## 3. 앵커·모델 누락 시 동작

- `this.dlcLibrary`가 없거나 `bellows` GLB 모델 생성이 실패해 `this.bellowsObj === null`인 경우 `KitchenBellowsFx`를 생성하지 않습니다(`this.bellowsFx = null`).
- `manifest.equipment.bellows.points`가 존재하면서 `'nozzle'`이 없거나, `this.dlcLibrary.point('bellows', this.bellowsObj, 'nozzle')` 호출이 `bellows_nozzle` 노드 부재로 예외를 던지면 `catch`에서 `this.bellowsFx = null`로 유지합니다.
- 대체용 가짜/절차 앵커를 만들지 않으며, `hasBellowsFx()`가 `false`를 반환하고 성공 판정 값을 기록하지 않습니다.

## 4. 자원 해제 순서 (`rebuildStations` / `dispose`)

1. **`rebuildStations()`** (라이브러리 재부착 및 재구성 시):
   1) `this.applianceFx.dispose()` 호출
   2) `this.bellowsFx?.dispose(); this.bellowsFx = null;` 선행 호출 (`KitchenBellowsFx` 그룹을 `bellows_nozzle`에서 분리하고 FX 자체 geometry/material/InstancedMesh만 해제)
   3) `stationsGroup` / `dlcDisplayGroup` 내 `proceduralOwned` 객체 해제 및 제거
   4) `this.bellowsObj?.removeFromParent(); this.bellowsObj = null; this.bellowsHookAnchor = null;` (외부 `dlcLibrary` GLB geometry/material은 해제하지 않음)
2. **`dispose()`** (코스/모드/씬 최종 종료 시):
   1) `this.applianceFx.dispose()` 호출
   2) `this.bellowsFx?.dispose(); this.bellowsFx = null;` 선행 호출 (풀무가 `handSocket`에 붙어 `rootGroup` 밖에 있는 경우에도 먼저 안전 해제)
   3) `this.clearDynamicEntities()` 및 `this.disposeObject(this.rootGroup)`로 씬 소유 절차 자원 정리
   4) `this.bellowsObj?.removeFromParent();` 후 참조 초기화 (외부 GLB 라이브러리 자원은 호출자 소유 유지)

## 5. 후부키(Fubuki) 팀 검수 항목

1. **타입체크 및 Hermes 연속 입력 연동 검수 (Meta / Muse)**
   - `Kitchen34InteractiveScene.ts` 타입체크 및 Hermes가 구현하는 `Kitchen34PlayController.ts`의 `syncBellowsVisual(held, handSocket, workActive)` 3인수 전달 연동이 오류 없이 컴파일·동작하는지 확인.
   - 기존 `mountSummary` `toEqual` 테스트 및 `679d632` 컵·그릴 랙 연결 회귀가 없는지 확인.
2. **앵커 바인딩 및 누락 안전성 검수 (Muse / Meta)**
   - 정상 `appliances.glb` 연결 시 `hasBellowsFx() === true`이며 `KitchenBellowsFx` 그룹이 `bellowsObj` 내 `bellows_nozzle` 아래 1회만 부착되는지 확인.
   - `bellows` 루트 또는 `bellows_nozzle`이 없는 라이브러리 연결 시 가짜 앵커나 FX가 생성되지 않고(`hasBellowsFx() === false`) 예외 없이 진행되는지 확인.
3. **손 소켓 추종·활성 조건·자원 해제 검수 (Muse / Pickle)**
   - 풀무를 집어 `handSocket`으로 이동한 뒤 `workActive=true`일 때만 바람 FX가 활성화되고 셰프 회전/이동을 따라 노즐 로컬 `+Z`로 방출되는지, `workActive=false` 또는 걸이 반납 시 방출이 멈추고 짧게 소멸하는지 확인.
   - `attachDlcAssetLibrary()` 재호출 및 `scene.dispose()` 시 `KitchenBellowsFx`가 먼저 해제되며, 외부 `dlcLibrary` GLB geometry/material이 훼손되지 않는지 확인.
