# 구현: 본편 1-3 밤 식당 배경

주문 도착 상태 완료 보고 수신. 이번 소유 파일은 새 `src/visual/levels/Story13KitchenVisual.ts` 및 결과서 `ops/dispatch/2026-11-17-stage20/hermes-story13-visual-result.md`(5줄 이하)만이다. 기존 Story11/12, controller/scene, 앱, 데이터 파일은 수정하지 않는다. Astra가 이미 만든 `Story13KitchenCourse.ts`를 단일 좌표 출처로 읽는다. commit/push는 Astra.

근거는 같은 폴더의 `story13-reference-notes.md`와 00:14 이미지다. 방을 나누는 작업대, 음식, 도마, 화구, 싱크, 반환대는 controller/scene이 배치하므로 이 파일에서 중복 생성하지 않는다. 바닥·배수구·식당 외곽·화분·간판 같은 환경만 만든다.

공개 API: `export class Story13KitchenVisual`, `public readonly root: THREE.Group`, `constructor(options?: { readonly includeFallbackExtinguisher?: boolean })`, `getEnvironmentLoadStatus(): 'loading'|'loaded'|'failed'|'disposed'`, `dispose(): void`.

- 기존 1-1의 RestaurantEnvironmentAsset 비동기 반입 패턴을 읽고 재사용한다. fallback 바닥/배수구/화분을 먼저 만들고, 성공하면 임시 group의 인스턴스를 완성한 뒤 해당 fallback만 숨긴다. 실패/누락 때 유지, 무한 재시도 없음. GLB 여섯 root 전체를 장면에 전시용으로 넣지 말고 필요한 부품만 create한다.
- 바닥은 7.8×7.0, 높이0. floorPatch 3×3 배치 또는 같은 치수에 맞춘 재사용. 배수구는 데이터의 STORY13_FLOOR_DRAINS_DEV 위치, 얇은 높이. STORY13_PLANTERS_DEV 위치에는 0.5~0.6배 bambooPot을 배치해 셰프와 조리대를 가리지 않는다. 원래 정적 collider는 데이터가 담당하며 배경에서 임의 추가하지 않는다.
- 북쪽 배경과 외부 좌우 식당 통로를 만들되 플레이 bounds 밖에 둔다. 검은 차양·짙은 석벽·작은 붉은 조명 색과 오른쪽 위 청록 `SUSHI` 간판으로 밤 식당 분위기를 준다. 글자는 직접 만든 CanvasTexture/단순 자체 형상으로 표현 가능하며 원본 이미지 픽셀을 붙이지 않는다. CanvasTexture는 직접 소유/해제하고 문서 없는 환경에는 작은 색 패널 fallback을 둔다. 새 실시간 조명 여러 개/후처리/애니메이션 루프를 추가하지 않는다.
- 중앙 출입문 배경은 남겨두고, **아래쪽 두 구역 연결 통로는 비워둔다**. 아래 전경은 낮은 연석만, 높은 간판/벽을 두지 않는다. 좌우 외부 테이블/식물은 조리 공간 밖. source의 윗 조리대/카운터를 환경으로 중복 생성하지 않는다.
- options.includeFallbackExtinguisher !== false면 데이터의 STORY13_EXTINGUISHER_STAND_XZ_DEV 위에 간단한 작은 빨간 소화기 prop만 놓는다. 같은 받침 카운터는 scene이 배치하므로 중복 생성 금지. 기능 여부는 controller 소유이며 이 visual에서 가짜 상호작용을 만들지 않는다.
- dispose는 idempotent, 늦게 도착한 asset은 부착하지 않고 정리. 정상 dispose는 instance들을 먼저 제거한 뒤 library.dispose, fallback/CanvasTexture 소유 자원도 한 번만 해제. 다른 맵과 공유하는 라이브러리 인스턴스를 무단 해제하지 않는다.

새 패키지/타이머/RAF/오디오 없음. 코드 검증/테스트/타입체크/린트/빌드/브라우저 QA 금지. 원작 치수/배경 완전 재현/실기 통과 주장은 하지 않는다. 구현 완료 / 검증 대기 및 이번 Task worker_done.
