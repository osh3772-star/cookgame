# 구현: 강 위 뗏목 주방의 공통 배경

Story14KitchenVisual 완료를 수신했다. 다음 소유는 새 `src/visual/levels/RiverEnvironmentVisual.ts`와 결과서 `ops/dispatch/2026-11-18-stage22/hermes-river-environment-result.md`(6줄 이하)뿐이다. 다른 소스/잠금/수락 파일, commit/push 금지.

원본 https://www.youtube.com/watch?v=lGd6lL2VSXM 의 2-1 강 주방을 Astra가 직접 보았다. 청록 물, 얇은 밝은 물결, 강둑의 주황 갈색 바위와 넓은 녹색 잎, 연잎과 분홍 연꽃, 뗏목 주변 포말이 특징이다. 중앙에 분리된 나무 뗏목 2개가 있으나 **뗏목과 설비는 이번 파일에서 만들지 않는다**. Astra가 Blender로 뗏목 shell을 제작하고 레벨 연결은 Gemini가 맡을 예정이다.

공개 API:
- `new RiverEnvironmentVisual(options?:{halfX?:number;halfZ?:number;waterY?:number})`
- `root:THREE.Group`, `setFlowDistance(distance:number):void`, `dispose():void`.
기본 halfX7.5/halfZ7.0/waterY-.24. 유효한 유한 양수 범위만 받고 무효면 기본값. units와 치수는 DEV.

중앙 water plane, 자체 만든 간단한 물결/포말 문양, 위쪽·양옆 먼 강둑의 저폴리 주황 바위, 넓은 잎 몇 묶음, 소량 연잎/연꽃을 제작한다. 게임중심 absX<4.8, absZ<5.0에는 물결 외 오브젝트를 놓지 않는다. 아래 전경에는 큰 바위/잎을 놓지 않아 주방을 가리지 않는다. 원본 픽셀을 복사하거나 새로운 생성 모델/외부 URL을 쓰지 않는다.

물 흐름은 외부 simulation dt에서 받은 부호 있는 누적 distance로만 이동한다. 얕은 water pattern 또는 소량 재사용 geometry를 repeat시키며 경계에서 갑자기 큰 물체가 튀지 않게 한다. 자체 RAF/Date.now/setInterval/오디오/물리/셰프 이동 없음. dt0은 호출 값이 고정되므로 배경도 멈춘다. PNG/GLB 반입을 기다리지 말고 자체 형상으로 완성한다.

H255 고려: 불필요한 투명 겹침/고폴리/실시간 반사/복잡한 shader를 피하고 geometry/material 공유, 가능하면 반복 소품은 InstancedMesh로 합친다. 리소스는 이 모듈이 소유한 것만 dedupe dispose, dispose idempotent. 배경 생성 결과는 검수 전이며 렌더링 성능 수치를 추정하지 않는다.

코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 worker_done.
