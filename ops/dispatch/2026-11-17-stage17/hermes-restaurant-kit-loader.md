# 구현: 식당 환경 GLB 부품 로더

터치 보완 완료 보고 수신. 같은 결과를 반복하지 말고 이번 새 Task를 수행한다. Astra는 Blender 환경 부품 GLB를 제작 중이며 public 경로로 곧 복사한다. 기다리지 말고 고정 계약으로 실제 로더 구현.

소유: 새 `src/visual/levels/RestaurantEnvironmentAsset.ts` 및 `ops/dispatch/2026-11-17-stage17/hermes-restaurant-kit-loader-result.md` 4줄 이하만. 기존 UI/앱/Story11/controller/scene는 다른 담당. 기존 Story15GondolaAsset.ts 로더는 읽기 참고만. commit/push Astra.

- GLB URL `/assets/astra/restaurant-environment-v1.glb`.
- GLB의 재사용 root 6개: `RST_FloorPatch`, `RST_WallPanel`, `RST_Drain`, `RST_DiningSet`, `RST_BambooPot`, `RST_LowRail`. 다른 preview ground/카메라/조명은 포함하지 않는다. Blender에서 내보낸 glTF Y-up/미터값을 그대로 사용하고 추가 90도 회전 금지.
- export `RestaurantEnvironmentPart` 이름 union, `loadRestaurantEnvironmentAsset(url?:string):Promise<RestaurantEnvironmentAsset>`, 반환 API `create(part):THREE.Group | null`, `dispose():void`.
- 로드 성공 시 모든 6 root에 mesh가 존재하는지 확인하고 아니면 자원 정리 후 reject. 각 root는 전시를 위해 평행 이동되어 있으므로 원본 root/상위의 world transform을 반영해 분리한 뒤 **전시용 translation만 0으로** 정규화. glTF가 보존한 회전/scale 및 자식 local 위치는 유지. 새 clone마다 position/rotation/scale을 호출자가 수정해도 다른 복제/원본에 영향이 없어야 한다.
- create는 새 Group과 하위 object tree를 복제하되 mesh geometry/material은 라이브러리 내부 공유해 반복 배치 비용을 줄인다. 불필요한 deep GPU 복제 금지. dispose된 library의 create는 null. dispose는 idempotent이며 library 소유 geometries/materials/textures만 Set으로 중복 제거 후 해제. GLBLoader로 읽은 다른 preview mesh 자원도 한 번 정리해 누수 방지. caller는 모든 instance를 장면에서 제거한 뒤 library.dispose를 부른다는 계약을 주석에 명시한다.
- 임의 새 타이머/렌더러/앱 변경 없음. 네트워크 오류/잘못된 root는 reject해 호출자가 기존 procedural fallback을 유지할 수 있게 한다. 코스 전환/late-load 처리는 caller 책임을 명시.

치수: floorpatch 2.64×2.64, top Y0; wall width1.48(roof 포함), height1.25; drain footprint .43×.43; dining set footprint1.62×1.62; bamboo pot height 약1.4; low rail width.98. 개발 에셋이며 원작 측정값 아님. 실행/실기 검수는 후부키. 타입체크/테스트/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 + 이번 Task worker_done.
