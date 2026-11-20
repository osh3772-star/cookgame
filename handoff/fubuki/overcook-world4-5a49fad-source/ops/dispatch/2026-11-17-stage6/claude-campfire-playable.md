# 실제 구현: 모닥불 플레이 코스

사용자가 검증·문서 루프를 중단하고 실제 기능을 구현하라고 재지시했다. 기존 Claude Opus 세션으로 **플레이 가능한 모닥불 코스**를 구현한다. 테스트/타입검사/빌드/코드리뷰/해시조사/QA문서 작성은 하지 않는다. 과거 검수 보고를 재조사하지 않는다. 현재 main ad2fb3c의 기존 기능을 이어간다.

## 구현 결과

기존 CampfireFuelModel API를 실제 게임에 연결한다. 코스를 선택해 장작을 집고 손질하고 모닥불에 넣은 뒤 음식을 굽고 제출하는 경로가 코드상 모두 연결되어야 한다. API나 계획만 납품하지 않는다.

- 코스 `course_dlc_campfire_smores`: 기존 명세 Campfire/14.4에 따라 최소 스모어 한 종류의 주문→재료 준비→굽기→조립→제출을 연결한다. 기존 후보 카탈로그를 활용하며 없는 후보는 동일한 needs_measurement 규칙으로 추가한다. 원작 정밀 수치는 발명하지 않고 development-playable을 유지한다.
- 모닥불, 장작 공급대, 장작 손질대의 접근 지점과 입력을 추가한다. 기존 주방을 막지 않는 코스 전용 배치로 구현한다. Space로 집기·반납·연료 투입, C/F로 손질. 음식 손 상태와 장작 소지를 구분하고 동시에 두 물건을 잡지 못하게 한다.
- 음식과 연료를 분리한다. 손질 장작만 CampfireFuelModel.insertFuel에 넣고, 수락됐을 때만 장작을 소모한다. 연료 고갈은 음식 진행 보존 후 가열 중지, 보충은 재개한다. 기존 그릴/풀무와 별도 열원이다.
- 주어진 프레임 dt로 연료와 시각 상태를 갱신하고 코스/모드 전환·dispose에서 소지/모닥불 상태를 정리한다. 별도 프레임 루프나 타이머는 만들지 않는다.
- 기존 코스 선택 UI에 새 코스를 노출하고 현재 동작 안내·연료 상태를 표시한다. 별도 QA 패널 기능은 확장하지 않아도 된다.

## 병렬 워커 연결 계약

Gemini가 `src/visual/fx/KitchenCampfireVisual.ts`를 만든다(수정 금지):

```ts
export interface CampfireVisualState { fuelUnits: number; capacityUnits: number; heatEnabled: boolean; }
export class KitchenCampfireVisual {
  readonly root: THREE.Group;
  readonly workAnchor: THREE.Object3D;
  constructor();
  setState(state: CampfireVisualState): void;
  update(deltaSeconds: number): void;
  dispose(): void;
}
```

OMH가 `src/visual/kitchen/KitchenWoodSupply.ts`를 만든다(수정 금지):

```ts
export type WoodCarryItem = 'wood_log' | 'chopped_wood' | null;
export interface WoodSupplySnapshot { heldItem: WoodCarryItem; chopProgress: number; chopRequired: number; }
export class KitchenWoodSupply {
  constructor(chopRequired?: number); // 기본 3, 개발값
  pickLog(): boolean;              // 빈손일 때만 wood_log 지급
  chop(): boolean;                 // wood_log에만 작업 1회; 완료 시 chopped_wood
  consumeChoppedWood(): boolean;   // 준비된 장작만 소비 후 빈손
  returnToSupply(): boolean;       // 들고 있는 장작 반납, 진행 초기화
  getSnapshot(): WoodSupplySnapshot;
  reset(): void;
}
```

두 모듈이 작성 중이어도 이 API로 연결 코드를 계속 구현한다. 파일이 없다고 대기하지 않고 파일 소유를 침범하지 않는다. 변경이 필요하면 Astra에 계약 변경을 요청한다.

## 쓰기 범위

`src/visual/kitchen/Kitchen34InteractiveScene.ts`, `Kitchen34PlayController.ts`, `KitchenHeatSource.ts`, `kitchen-simulation.ts`, `kitchen-catalog-data.ts`, `kitchen-core.ts`, `KitchenVisualBridge.ts`, `src/visual/story16/Story16PlayableApp.ts` 및 새 코스 선택 노출에 꼭 필요한 `FubukiVerificationPanel.ts`만 허용한다. 패널은 코스 선택/플레이 안내만 바꾸고 검수 기능을 추가하지 않는다.

잠금 38+5파일, 고정 입력 3파일, contracts/runtime-contract.ts, 승인 원장, .gitattributes, 다른 워커 모듈은 건드리지 않는다. 새 장작 표시에는 기존 DLC wood_log GLB를 우선 사용하며 chopped_wood는 같은 모델의 묶음/축소 표현으로 시작할 수 있다. 모닥불 시각은 Gemini 모듈을 사용한다.

완료 후 변경 파일과 새 코스 이용 방법, 남은 구현 사항만 10줄 이내 `ops/dispatch/2026-11-17-stage6/claude-campfire-playable-result.md`에 적고 worker_done. 상태는 구현 완료/검증 대기. commit/push는 Astra 담당.
