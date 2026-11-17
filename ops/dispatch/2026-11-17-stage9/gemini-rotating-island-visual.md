# 구현: W21 참고 회전섬 씬 부품

기존 Gemini 세션. 새 `src/visual/levels/RotatingIslandVisual.ts` 및 `ops/dispatch/2026-11-17-stage9/gemini-rotating-island-visual-result.md`(10줄 이내)만 소유. 기존 후부키 파일·맵원본·셰프·GLB 수정금지. 새로운 게임 씬 부품이며 기존1-6대체금지.

참고이미지 로컬 `work/references/surf33-w21/surf-3-3-rotation-two-states.png`, 설명 `work/references/surf33-w21/README.md`. Astra는 이미 이미지를 확인했다: 둥근 나무/잎 섬의 4분면장비(재료 NW, 접시 NE, 배식 SW, 팬 SE)가 180도후대각선교체. 남쪽별도발판의 노란버튼은 고정. 이건 한 섬의 참고시안이고 전체 Surf3-3 맵배치/치수의정본이아니다.

```ts
export type IslandStationSlot='ingredient'|'plates'|'serve'|'pan';
export class RotatingIslandVisual {
 readonly root:THREE.Group;
 readonly rotatingRoot:THREE.Group;
 readonly fixedButtonAnchor:THREE.Object3D;
 constructor();
 getStationAnchor(slot:IslandStationSlot):THREE.Object3D;
 setAngle(angleRadians:number):void;
 setButtonPressed(pressed:boolean):void;
 dispose():void;
}
```

- Three geometry로 반지름2.2u 정도의 목재 원형 데크와 낮은 녹색 잎/부유테두리를 구현. 이 치수는 개발값이지 원작실측아님. 장비는 실제라이브러리모델을 호출자가 나중에 anchor에붙일것이므로 복제장비모델을 만들지 않는다. anchors local y=.8, 각x/z±.85(북=-z). root바닥기준y0.
- root직속 rotatingRoot 아래에 데크/테두리/4anchor. 고정남쪽발판과 버튼은 rotatingRoot의 형제가되어 회전에움직이지않음. fixedButtonAnchor는 버튼상호작용 중심근처 z3.1 y.8. 작은노란버튼 눌림상태표현.
- setAngle은 finite값일때 rotatingRoot.rotation.y만 변경. setButtonPressed는 자체버튼의높이/색만갱신. 외부아이템/셰프/장비transforms나자원변경금지.
- 별도 물/배경/조명/카메라/RAF/타이머/외부이미지 없음. 생성자에서geometry/material선할당. dispose는자체geometry/material만한번정리, 외부anchor자식모델자원dispose금지. root는detach. renderer/physics는Opus가연결.
- 구현완료/검증대기로 API·치수개발값·한계만보고. 코드리뷰/타입체크/빌드/테스트/브라우저QA금지. commit/push Astra.
