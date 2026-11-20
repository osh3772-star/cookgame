# 실제 구현: 모닥불 3D와 불꽃·연기

검증 대응은 종료하고 기존 Gemini 세션에서 실제 게임용 모닥불 시각 모듈을 구현한다. 코드/시각 검수, 빌드, 타입체크, 테스트, 해시조사, QA문서 작성 금지.

소유 파일은 `src/visual/fx/KitchenCampfireVisual.ts`와 10줄 이내 `ops/dispatch/2026-11-17-stage6/gemini-campfire-visual-result.md`뿐이다. Claude가 scene/controller/app을 연결하므로 그 파일은 편집하지 않는다.

공개 API는 다음대로 유지한다.

```ts
import * as THREE from 'three';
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

- root 로컬 원점은 바닥. 지름 약 0.65m, 돌 테두리·교차 장작·숯과 음식/용기 지지대가 보이는 양식화된 실제 3D mesh를 만든다. workAnchor는 중심 위 y=0.80m의 조리 용기 받침 위치. 치수는 개발 제작값이다.
- 기존 게임 팔레트에 맞는 따뜻한 돌/나무/금속 재질. 외부 이미지/패키지 없이 Three.js 기본 geometry/material을 사용한다. 빈 placeholder나 설명용 그림을 반환하지 않는다.
- heatEnabled와 연료 비율에 따라 숯 밝기·불꽃·작은 불티/연기를 표시한다. 연료가 0이면 불꽃은 꺼지고 잔여 입자는 소멸한다. 새로운 상태를 매 프레임 받아도 geometry/material을 재생성하지 않는다.
- 불티/연기는 고정 풀, dt는 update 인수만 사용한다. 자체 RAF/타이머 없음. 음수/비유한 dt는 무시한다.
- dispose는 자체 자원과 root만 해제하며 여러 번 호출해도 무해하게 한다. 외부 부모나 빌린 자원은 해제하지 않는다.
- 이 컴포넌트는 제작된 개발 시각물이며 승인 GLB를 로드했다고 보고하지 않는다. 애니메이션 재생·렌더 확인은 하지 않는다.

코드를 완성하고 짧은 결과서와 worker_done을 보낸다. commit/push는 Astra 담당. 검수 문서나 추가 조사에 시간을 쓰지 않는다.
