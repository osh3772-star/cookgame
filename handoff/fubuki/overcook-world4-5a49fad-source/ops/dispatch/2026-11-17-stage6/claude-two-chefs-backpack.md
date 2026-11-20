# 구현: 두 셰프 전환·배낭 수급·스모어 완성품

기존 Opus로 실제 기능 구현을 계속한다. 기준 main e9a97ed. 이전 모닥불 코스는 e23eae7에 반영됐다. 검증/리뷰/테스트/빌드/해시 조사/QA 문서 작업은 하지 않는다. 10줄 이내 완료 결과만 남긴다.

1. 주방 모드에 두 셰프가 동시에 보이도록 현재 로드된 기본 셰프 모델을 재사용한다. V로 활성 셰프를 바꾸고 위치·방향·음식/용기 소지 상태를 각각 유지한다. 비활성 셰프는 그 자리에 남고 입력은 활성 셰프에만 적용한다. 현재 카메라·이동·손 소켓·상호작용을 활성 셰프에 연결한다. 슬롯/ID를 명시적으로 관리하며 한 모델만 순간 이동시켜 두 셰프로 가장하지 않는다.
2. 모닥불 코스의 한 셰프가 기존 DLC backpack GLB를 등 위치에 착용한다. KitchenBackpackSupply를 연결해 다른 셰프가 가까이서 Space로 재료(우선 마시멜로)를 꺼내도록 한다. 자신의 배낭/손이 찬 상태는 거부한다. 배낭 공급은 음식 트리 생성 경로에 연결하며 재고는 모듈 기준이다. 장작·풀무·음식의 동시 소지 금지를 유지한다. V로 바꿔 실제 다른 셰프가 배낭에서 꺼내는 전체 흐름을 구현한다.
3. 완료된 `src/visual/fx/KitchenSmoreVisual.ts`를 실제 스모어 접시 내용물에 연결한다. recipe/재료 조합으로 variant를 정하고 들기·내려놓기·제출 때 기존 접시 앵커를 따른다. 레시피 판정과 시각 표시를 분리하고 코스/엔티티 제거 때 자체 자원을 해제한다.
4. Gemini가 KitchenWoodChopFx(anchor), emit(), update(dt), dispose()를 만든다. 모듈이 준비되면 장작 손질 성공 이벤트에 emit을 연결하고 기존 dt 루프/씬 정리에 붙인다. 이 효과 때문에 다른 구현을 기다리지 않는다.

OMH가 새 `src/visual/kitchen/KitchenChefRoster.ts`를 병렬 작성한다. 아래 API로 연결하고 그 파일은 편집하지 않는다:
```ts
export interface ChefPoseSnapshot { readonly actorId: string; readonly position: readonly [number,number,number]; readonly yaw: number; }
export class KitchenChefRoster {
 constructor(initialPoses: readonly [ChefPoseSnapshot,ChefPoseSnapshot]);
 getActiveActorId(): string; getOtherActorId(): string; switchChef(): string;
 getPose(actorId: string): ChefPoseSnapshot | null;
 getAllPoses(): readonly ChefPoseSnapshot[];
 setPose(actorId: string, position: readonly [number,number,number], yaw: number): boolean;
 reset(): void;
}
```

쓰기: Kitchen34InteractiveScene.ts, Kitchen34PlayController.ts, kitchen-simulation.ts, Story16PlayableApp.ts, KeyboardInput.ts, FubukiVerificationPanel.ts(플레이 안내/선택만), 필요한 새 kitchen/두셰프 연결 보조 모듈. KitchenChefRoster/KitchenBackpackSupply 및 Gemini FX 파일은 타 소유자다. 잠금38+5, 고정입력3, 원장, 기본 셰프 에셋 원본, 계약, .gitattributes는 보존한다. 기존 잠금 모델의 교체·재저장은 하지 않는다.

실제 구현 완료 후 `ops/dispatch/2026-11-17-stage6/claude-two-chefs-backpack-result.md`에 변경 경로·사용 키·남은 구현만10줄이내로 적고 worker_done. commit/push는 Astra.
