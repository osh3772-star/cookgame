# Story 4-5 북·동 네온 간판 GLB 마운트 — 구현 완료 / 검증 대기
작업 트리: `C:/Users/eric5/orca/workspaces/오버쿡/fubuki-story-integration-1119`
브랜치: `osh3772-star/fubuki-story-integration-1119`, HEAD `e29097b` 기준, 미커밋
타입 검사·빌드·브라우저 QA·커밋은 하지 않았습니다.

## 입력 (후부키 원본, Drive `overcook-drive-4-1-20261118`)
| 파일 | 용도 | sha256 |
|---|---|---|
| `story45-neon/export-qa/story45-sushi-neon-v02.glb` (170084 B) | **탑재 대상** | `12cb6921fd9be6e212f14af6429499d018616bc00efe6c97b33175ab111227ac` |
| `story45-placement/story45-sushi-neon-v01.glb` (223408 B) | 참고 전용 (미탑재) | `184c3100b211bead3afc9ff2c5c8598d4e1a9f2e83d42823f1a870a983610c69` |
| `story45-placement/placement/STORY45_SIGN_PLACEMENT.md`, `placement_verification.json`, `STORY45_TWO_SIGN_SOURCE.jpg` (원작 02:16 프레임 주석) | 배치 근거 | — |

- **v01 → v02 관계**
  - 후부키 `export-qa/verification.json` 기준으로 v01과 v02의 형상 해시가 `0c77762e…`로 같고, 삼각형 수도 7400개로 같습니다.
  - v02는 UV 출력만 제거된 파일입니다 (`issues` 0/0/0/0).
  - 그래서 v01로 계산한 배치 검증 값을 v02에 그대로 적용했습니다.
- **v02 구조** (GLB JSON 확인)
  - 루트는 `S45_NejiSushi_Neon` 하나이고 메시는 12개입니다 (글자 9개, `Housing_Rounded`, `Inset_Face`, `Inset_Rim`).
  - 재질은 4종입니다 (`Cyan_Neon_Tube`는 `KHR_materials_emissive_strength` 사용). 텍스처는 없고 정점 속성은 POSITION/NORMAL뿐입니다.
  - 원점은 하우징 아래쪽 뒷면 중앙입니다. 크기는 폭 X ±1.175, 높이 Y 0~0.385, 깊이 약 0.176이고, 글자 면은 +Z를 향합니다.

## 변경 파일
- **`public/assets/astra/story45-sushi-neon-v02.glb`** (신규)
  - v02를 바이트 그대로 복사했습니다. 복사 후 sha256 `12cb6921…`, 170084 B로 원본과 같습니다.
- **`src/visual/levels/Story45NeonSignAssetLoader.ts`** (신규)
  - Story12 랜턴 로더와 같은 수명 규칙을 따릅니다.
    - 계약 루트만 남기고 나머지 리소스는 즉시 해제합니다.
    - `create()`는 지오메트리와 재질을 공유하는 복제본을 돌려줍니다.
    - `dispose()`는 한 번만 동작합니다.
    - 카메라와 조명은 제거하고, 축 회전·중심 맞춤·스케일 보정은 하지 않습니다.
  - 메시가 12개가 아니면 경고만 남기고 그대로 사용합니다.
  - 벽면 발광 간판이므로 `castShadow=false`, `receiveShadow=true`로 두었습니다.
- **`src/visual/levels/Story45KitchenVisual.ts`** (수정)
  - **배치 상수** `STORY45_NEON_SIGN_PLACEMENTS_DEV`
    - 북쪽 `(0, 1.55, -4.16)`, yaw 0
    - 동쪽 `(6.26, 1.55, 0.55)`, yaw -90°
    - `placement_verification.json`의 값을 그대로 옮겼습니다.
  - **로드와 배치**
    - `neonSignRoot`에 같은 에셋에서 만든 복제본 두 개(`s45_neon_sign_north` / `s45_neon_sign_east`)를 붙입니다. GLB는 한 번만 로드합니다.
    - 옵션 `loadNeonSignGlb`(기본 true)로 끌 수 있습니다.
    - `getNeonSignLoadStatus()`와 `getNeonSign(id)`를 추가했습니다.
  - **수명 규칙**
    - 로드가 끝나기 전에 dispose되면 에셋을 해제하고 아무것도 붙이지 않습니다.
    - dispose할 때는 복제본을 떼어 낸 뒤에 에셋을 해제합니다.
    - 로드에 실패하면 `failed` 상태로 두고 간판 없이 진행합니다. 기존에 절차 생성 간판이 없었으므로 대체물을 만들지 않았습니다.
  - **그대로 둔 것**
    - 공용 장비 경로(`stationLibrary` / `mountStations`)
    - `RestaurantEnvironmentAsset` 바닥·대나무 화분·식탁 배치
    - 앵커 API
- **`ops/dispatch/2026-11-19-fubuki-integration/claude-story45-neon-sign-result.md`** (이 문서)

`Kitchen34InteractiveScene.ts`는 수정하지 않았습니다. 기존 `new Story45KitchenVisual({ stationLibrary: null })` 호출에서 간판이 기본으로 로드됩니다.

## 좌표 확인 (계산)
- **북쪽 간판**
  - Three.js 기준 X −1.175~1.175, Y 1.55~1.935, Z −4.16~−3.984입니다.
  - 정면은 +Z(방 안쪽)를 향합니다.
  - 후부키 Blender AABB(Blender Y = −Three Z)와 일치합니다.
- **동쪽 간판**
  - yaw −90°로 로컬 +Z가 −X를 향합니다.
  - X 6.084~6.26, Z −0.625~1.725입니다. 후부키 AABB와 일치합니다.
- **경계와의 관계**
  - 두 간판의 뒷면은 `STORY45_ROOM_BOUNDS_DEV`(±6.3 / ±4.2) 안쪽에 있습니다.
  - 앞면은 이동 경계(±6 / ±3.9)에서 0.0842u 떨어져 벽 충돌 상자 구역 안에 있습니다.
  - 아래쪽 1.55는 기존 조리대 상판보다 높습니다.
- **기존 소품과의 겹침**
  - 대나무 화분(`±6.15, ±3.35`)과는 수평으로 겹치지 않습니다.
  - 남동쪽 식탁(`7.15, 2.4`, 스케일 0.78)과는 계산상 거리가 있습니다. 다만 식탁 외곽 크기는 측정하지 않았습니다.

## 원작 캡처에서 확인되는 범위 / 불확실성 (DEV)
- **확인됨**
  - 원작 02:16 프레임에서 북쪽 중앙 벽 위에 청록 글자와 파란 케이스의 간판이 정면으로 보입니다.
  - 동쪽 벽면에도 같은 계열의 간판이 서쪽을 향해 비스듬히 보입니다.
- **불확실**
  - 동쪽 간판은 화면 오른쪽에서 잘려 끝 모양과 길이를 확인할 수 없습니다. 같은 모델을 재사용한 것은 후부키의 제안입니다.
  - 좌표는 후부키 Blender 검증 파일의 배치 후보입니다. 원작에서 실측한 값이 아닙니다.
  - 벽 앵커 정렬, 부착 높이, HUD/UI 가림, 카메라에서의 가독성, 실제 게임 GLB 로딩은 모두 미검증입니다 (`runtime_tested: false`).
  - 이 코스에는 아직 실제 벽 메시가 없습니다. 간판 뒷면이 보이는지, 공중에 떠 보이는지는 화면에서 확인해야 합니다.
  - 동쪽 간판의 Z 중심(0.55, 화면 기준 남쪽으로 약간 치우침)은 위쪽 시점의 원근 때문에 높은 물체가 화면에서 위로 보이는 효과를 감안한 후보값입니다. 실제 캡처 위치와 맞는지는 QA에서 비교해야 합니다.

## 후부키 확인 항목
1. **로딩과 형상**: Story 4-5에 진입하면 `getNeonSignLoadStatus() === 'loaded'`이고, `Story45NeonSigns` 아래 복제본 2개가 각각 메시 12개, 공유 지오메트리로 구성되어야 합니다.
2. **원작 비교**: 원작 02:16 프레임과 비교해 북쪽 간판의 중앙 정렬·높이, 동쪽 간판의 방향(서쪽을 향함)·Z 위치, HUD 가림, 발광 강도를 확인합니다.
3. **수명 규칙**: 코스를 반복해서 들어갔다 나오거나, 로드 도중에 이탈해도 간판이 남거나 해제가 중복되지 않아야 합니다.
4. **실패 시 진행**: GLB 경로 404를 재현해 `failed` 상태에서도 플레이가 계속되는지 확인합니다.
