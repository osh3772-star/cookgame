# 구현: 1-1 식당 환경 GLB 연결

로더 완료 보고 수신. 이번 소유 파일은 `src/visual/levels/RestaurantEnvironmentAsset.ts`, `Story11KitchenVisual.ts`, 결과서 `ops/dispatch/2026-11-17-stage17/hermes-story11-environment-result.md` 5줄 이하. Astra가 예약했던 Story11KitchenVisual을 이번 작업에 OMH로 이양한다. Gemini는 1-2와 controller/scene, Copilot은 앱/캠페인 소유이므로 해당 파일 수정 금지. commit/push Astra.

파일 `public/assets/astra/restaurant-environment-v1.glb` 및 README `build/submissions/astra-restaurant-kit/v1/README.md`. Blender revision2 완료, 원본 이미지 직접 복사 없음. 읽고 실제 1-1에 연결한다.

우선 로더 호출 계약을 맞추는 구체적 소스 보완 두 가지:
1. `prepareExtractedRoot`는 현재 worldMatrix.decompose 뒤 전시 translation을 그대로 두고 있으므로 `node.position.set(0,0,0)`를 updateMatrix 앞에 추가한다. 회전/scale은 유지.
2. rootNames.map에서 missing root를 곧바로 throw하면 뒤의 cleanup 분기가 도달하지 못한다. nullable 후보를 먼저 모아 missing 목록 확인→로드된 gltf.scene 자원 정리→throw 후에 모두 있는 root 배열을 확정한다. 추가 QA나 분석 루프 없이 이 두 변경을 수행한다.

Story11KitchenVisual 비동기 반입:
- 기존 procedural 바닥/배수구/외부 식탁을 각각 fallback subgroup으로 묶고, 다른 장비/중앙섬/도마/접시/충돌/스폰은 유지한다.
- loadRestaurantEnvironmentAsset 성공 시 인스턴스를 임시 group에 완성한 뒤 한 번에 root에 부착하고 해당 fallback만 숨긴다. 실패/누락이면 fallback 유지, 재시도 타이머 없음.
- floorPatch는 3×3 배치로 7.8×7.0 방을 채우며 patch X/Z 크기를 각각2.6과7/3으로 scale(.984848,1,.883838) 적용한다. Y=0. 바닥 밑 외부 patio는 유지한다. 중앙/주변 장비는 건드리지 않는다.
- drain 두 개는 STORY11_FLOOR_DRAINS_DEV 좌표에 Y=.004 정도로 배치. 기존 배수구 fallback만 숨긴다.
- diningSet 4개를 기존 외부 식탁 좌표(|x|=4.85)에서 약 .72배로 배치해 주방 동선을 침범하지 않게 한다. 배경 바닥 Y=-.02에 맞춘다. 기존 table/seat fallback만 숨긴다. 화분은 외부 뒤쪽(x±5.4,z-3.5) 두 개, 낮은 난간은 외부 뒤쪽 필요한 위치에만 추가. 높은 장식은 하단 전경에 추가하지 않는다.
- 벽패널은 현재 상단 벽 구조와 중복하지 않게 이번에는 사용하지 않아도 된다. 원작 정확 배치 주장은 하지 않는다.
- disposed 플래그/idempotent dispose, 로드가 늦게 끝나면 부착 없이 library.dispose. 정상 dispose는 GLB instance group을 장면에서 먼저 제거한 뒤 library.dispose, 기존 owned geometry/material 해제는 유지한다. dispose 후 중복 호출 안전. getEnvironmentLoadStatus(): 'loading'|'loaded'|'failed'|'disposed' API 추가(기술 상태를 게임 UI에 노출하지 않는다).

새 타이머/패키지/RAF/오디오 없음. 코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 실제 로딩/시인성/접촉/성능은 후부키 검수 대기. 구현 완료 / 검증 대기 및 이번 Task worker_done.
