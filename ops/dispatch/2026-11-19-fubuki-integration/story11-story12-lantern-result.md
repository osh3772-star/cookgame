# Story 1-1 v2 장착 수정 + Story 1-2 수변 랜턴 GLB 연결 결과

- **상태**: `구현 완료 / 검증 대기` (AGENTS.md에 따라 타입체크·테스트·린트·빌드·브라우저 실행 미수행)
- **작업 워크트리**: `C:/Users/eric5/orca/workspaces/오버쿡/fubuki-story-integration-1119` (기준 `d77b058`)
- **담당 작업**: `task_c6cd789d21ef`
- **소유 범위**: `src/visual/levels/Story11KitchenVisual.ts`, `src/visual/levels/Story12KitchenVisual.ts`, 신규 랜턴 로더, 랜턴 GLB 배치
- **미변경**: `Story13KitchenVisual.ts`, `Kitchen34InteractiveScene.ts`(타 워커 변경분), `Story11KitchenCourse.ts`, `Story12KitchenCourse.ts`, 모델 원본·`.blend`·재수출 없음

## 1. Story 1-1 — 후부키 v2 장착 수정 적용

- **원본 패키지**: `C:/Users/eric5/AppData/Local/Temp/overcook-drive-4-1-20261118/Story11_GLB_Mount_QA_v2.zip`
  - `packs/story11v2/story11_visual_candidate_v2.patch` (적용 대상 blob `75913414…`, 작업본과 일치 확인)
- **수정 파일**: `src/visual/levels/Story11KitchenVisual.ts` (+31 / −69)
  - `loadStatus`·`environmentGroup`·`fallbackFloor` 필드 추가, `getEnvironmentLoadStatus()`가 실제 상태 반환.
  - `buildTileFloor()`: 항상 비어 있던 3×3 루프 대신 단일 폴백 바닥(`Story11FallbackFloor`, 7.8×0.08×7.0, Y=−0.04)을 먼저 깔고, GLB 성공 시 숨김.
  - `buildRestaurantSurround()`: attach 실패를 catch해 `failed` 기록, 폴백 유지.
  - `loadRestaurantEnvironmentAsync()`: 바닥 패치 누락 시 라이브러리 dispose 후 throw, 화분 2개를 `group`에 +5.4/−5.4로 배치, 사용하지 않는 `wallPanel` 블록 제거.
  - `dispose()`: `environmentGroup`을 먼저 분리한 뒤 `restaurantAsset.dispose()` 1회, 이후 절차 지오메트리/머티리얼 해제.
  - **추가 수정(2026-11-19)**: 원본에 누락돼 있던 `RestaurantEnvironmentPart` import 복원. `logs/build-after-port.txt`의 TS2552 5건(162·191·206·215·225행)이 이 누락 때문이며, import 복원으로 해소된다. 사용하지 않는 `STORY11_ROOM_BOUNDS_DEV` import는 제거.
- **GLB 자체 변경 없음** — 기존 `public/assets/astra/restaurant-environment-v1.glb` 그대로 사용.

## 2. Story 1-2 — 수변 랜턴 GLB 연결

- **원본 패키지**: `C:/Users/eric5/AppData/Local/Temp/overcook-drive-4-1-20261118/Story12_Waterside_Lantern_v01.zip`
- **GLB 배치 (바이트 동일 복사, 재수출 없음)**
  - 원본: `C:/Users/eric5/AppData/Local/Temp/overcook-drive-4-1-20261118/packs/story12lantern/story12-waterside-lantern-v01.glb` (138,736 B)
  - 대상: `public/assets/astra/story12-waterside-lantern-v01.glb`
  - SHA-256: `6489c3fb28420e347dddaf8866092ade1660bc320ac96893d83f52cea17716fa` (원본·대상 일치)
- **신규 로더**: `src/visual/levels/Story12WatersideLanternAssetLoader.ts`
  - URL `/assets/astra/story12-waterside-lantern-v01.glb`, 계약 루트 `S12_WatersideLantern` (19 mesh, 카메라/라이트 0, 재질 4종, 텍스처 0, `KHR_materials_emissive_strength` 사용).
  - `create()`가 캐시 루트의 clone을 반환(지오메트리/머티리얼 공유), `dispose()`가 캐시 리소스를 1회 해제. 저작 원점·회전·스케일 유지, 추가 축 회전 없음.
- **비주얼 연결**: `src/visual/levels/Story12KitchenVisual.ts`
  - 기존 단색 박스 랜턴 2개를 `STORY12_LANTERN_POSITIONS_DEV`(`[3.62,1.15,-2.35]`, `[-3.62,1.15,2.05]`)로 유지하되 폴백으로만 사용.
  - GLB 성공 시 같은 파일의 clone 2개를 같은 좌표에 배치하고 절차 박스 2개만 `visible=false`. 실패 시 절차 박스 유지.
  - 로드 전 이탈 시 라이브러리 1회 해제 후 미부착, `dispose()`는 인스턴스 분리 → 라이브러리 해제 → 절차 리소스 해제 순서. `getLanternLoadStatus()` 제공.
  - 수변·다리·바닥·충돌·게임 규칙 변경 없음. 랜턴 외형만 교체.

## 3. 검증 대기 항목 (후부키/Muse)

- 1-1: 실제 GLB 로드 시 바닥 9패치 표시·폴백 숨김, 로드 실패 시 폴백 유지, 이탈/재진입 시 잔류·중복 해제 없음.
- 1-2: 두 좌표에서 랜턴 표시, 절차 박스 숨김, 가림·색·방향이 원작 HUD 01:11 참조와 맞는지, 로드 실패 시 박스 폴백.
- 두 맵 모두 실제 브라우저·동일 SHA 빌드에서 미검증. 커밋/푸시/VM/배포 없음.
