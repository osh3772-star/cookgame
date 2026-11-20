# 구현: Story 1-4 컨베이어 식당 배경

소유는 새 `src/visual/levels/Story14KitchenVisual.ts`와 결과서 `ops/dispatch/2026-11-18-stage21/hermes-story14-visual-result.md`(6줄 이하)뿐이다. 공유 `Story14KitchenLayout.ts`와 `story14-reference-notes.md`는 이미 존재한다. Gemini의 Course/controller/scene, Copilot의 앱, 기존 Story13Visual 수정 금지. commit/push Astra.

공개 API: `new Story14KitchenVisual(options?:{includeFallbackExtinguisher?:boolean})`, public `root:THREE.Group`, `getEnvironmentLoadStatus()`, `setBeltTravel(travel:Readonly<Record<string,number>>):void`, `dispose()`. travel은 벨트 ID별 부호 있는 누적 이동거리(units). 생성 시 0. 외부 controller가 simulation dt로 전달하며 자체 타이머/RAF/벽시계는 없다.

- 방 9.6×8.4 바닥, RestaurantEnvironmentAsset의 자체 제작 floor/drain/bamboo/dining 재사용. floorPatch 축척/중심을 맞추고 기존 fallback 바닥·배수구·식물만 각각 교체한다. GLB 성공 때도 자체 간판/벨트/바위/불 장식을 없애지 않는다. 공통 식당 props의 root presentation translation은 제거된 loader 경로 그대로 사용한다.
- 공유 RING_CENTERS_DEV 두 곳의 중앙에 낮은 바위와 불 장식. 장식은 고리 내부 1.32×1.32 이하에 두고 셰프/접시/작업대를 가리지 않는다. 작업대 고리 자체와 설비/접시는 scene이 mount하므로 중복 생성 금지. **섬 자체는 고정**이다. 장식 불은 요리 화재와 별개의 자체 mesh로 표현하고 gameplay fire/점수/소화 상태를 만들지 않는다.
- STORY14_FLOOR_BELTS_DEV의 위아래 2줄을 검은 바닥 슬랫/가장자리로 표시한다. 벨트는 걸을 수 있는 바닥, 높이 .015 정도. setBeltTravel이 슬랫의 local offset 또는 texture phase를 주어진 범위 안에서 반복시킨다. 동일 방향 이동거리와 일치하도록 하고 pause 때 저절로 움직이지 않는다. 형상 개수 제한, geometry/material 공유로 H255 부담을 줄인다.
- 야간 식당 청록/붉은 간판과 외부 길·낮은 화분·테이블로 원본 분위기를 자체 형상으로 만든다. 카메라 전면(아래)은 낮게 비우고 양쪽 통로를 침범하지 않는다. 원본 이미지 픽셀이나 불필요한 외부 서비스 없이 기존 kit로 진행한다.
- includeFallbackExtinguisher!==false일 때만 공유 stand 위 작은 빨간 소화기. 게임 scene은 false를 쓸 예정. 고유 도구를 중복 만들지 않는다.
- dispose idempotent, late GLB attachment 방지, 공유 library 리소스와 자체 geometry/material/CanvasTexture를 각각 한 번 정리한다.

코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 잠금/수락 파일 보호. 구현 완료 / 검증 대기 및 worker_done. 다음 기능을 기다리며 검증하지 않는다.
