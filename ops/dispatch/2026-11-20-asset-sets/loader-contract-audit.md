# GLB 로더 계약 대조표

**대상** : `src/visual/levels/` 의 GLB 로더 16개
**작성일** : 2026-11-20
**작업 원칙** : 읽기 전용(감사). 코드·GLB 수정 없음. 임시 산출물은 마지막에 삭제.

---

## 1. 감사 범위 및 방법

- **로더 목록** : `src/visual/levels/` 에서 GLB URL 상수와 GLTFLoader 로드를 가진 16개 파일
  (RestaurantEnvironmentAsset.ts, ShuttlePlatformAsset.ts, Story12WatersideLanternAssetLoader.ts,
  Story15GondolaAsset.ts, Story21RiverAsset.ts, Story22SkyAsset.ts,
  Story23ShuttleBasketAssetLoader.ts, Story24MineShellAssetLoader.ts,
  Story31CastleAssetLoader.ts, Story32CastleAssetLoader.ts,
  Story33FloorSeamAssetLoader.ts, Story34CastleAssetLoader.ts,
  Story35RaftAsset.ts, Story36SupplyRaftAsset.ts,
  Story44RopeBridgeAssetLoader.ts, Story45NeonSignAssetLoader.ts)
- **읽기 대상** : `src/visual/levels/*AssetLoader.ts`, `*Asset.ts`, `public/assets/**` (읽기 전용)
- **실측 방법** : 파일 앞 12바이트 헤더 확인 (magic `glTF`, 버전 u32, 청크 길이 u32) →
  JSON 마커(4바이트) 위치 주변 오프셋(12/16/20/24)과 후보 길이로 JSON 청크를 읽어 파싱 →
  노드 수·메시 수·프리미티브 수 집계, 각 메시의 POSITION accessor min/max로 전체 바운딩 박스 계산.
  Python 표준 라이브러리만 사용.
- **확인 불가 항목** : 로더에 선언 상수가 없는 항목은 `선언 없음`(표·목록 모두)로 표기하고 추정을 하지 않음.

---

## 2. 로더 16개 대조표

| 로더 파일 | URL 상수 값 | GLB 파일 존재 | 선언 루트 이름 | 실제 루트 이름 일치 | 선언 메시 수 | 실제 메시 수 일치 | 선언 바운드 | 실제 바운드 일치 |
|---|---|---|---|---|---|---|---|---|
| RestaurantEnvironmentAsset.ts | /assets/astra/restaurant-environment-v1.glb | 있음 (680,168 B) | 선언 루트 6개: RST_FloorPatch, RST_WallPanel, RST_Drain, RST_DiningSet, RST_BambooPot, RST_LowRail | 불일치 (선언 6개 vs 최상위 실제 루트 28개, 계약 루트 6개는 모두 존재) | 선언 없음 | 선언 없음 — 실제 19개 | 선언 없음 | 선언 없음 |
| ShuttlePlatformAsset.ts | /assets/astra/kevin-platform-v1.glb | 있음 (724,336 B) | KEVIN_PLATFORM_HERO_NODE_NAME: HERO_KevinPlatform | 일치 | 선언 없음 | 선언 없음 — 실제 94개 | 선언 없음 | 선언 없음 |
| Story12WatersideLanternAssetLoader.ts | /assets/astra/story12-waterside-lantern-v01.glb | 있음 (138,736 B) | S12_WatersideLantern | 일치 | 선언 없음 | 선언 없음 — 실제 19개 | 선언 없음 | 선언 없음 |
| Story15GondolaAsset.ts | /assets/astra/story15-gondola-v1.glb | 있음 (2,002,036 B) | NODE_NAMES: mainDeck=S15_MainDeck, servingDeck=S15_ServingDeck, prepBench=S15_PrepBench | 일치 | 선언 없음 | 선언 없음 — 실제 19개 | 선언 없음 | 선언 없음 |
| Story21RiverAsset.ts | /assets/astra/story21-river-rafts-v1.glb | 있음 (2,465,552 B) | NODE_NAMES: prepRaft=S21_PrepRaft, cookRaft=S21_CookRaft | 일치 | 선언 없음 | 선언 없음 — 실제 11개 | 선언 없음 | 선언 없음 |
| Story22SkyAsset.ts | /assets/astra/story22-sky-gondolas-v1.glb | 있음 (1,307,240 B) | NODE_NAMES: serveDeck=S22_ServeDeck, prepDeck=S22_PrepDeck, cookDeck=S22_CookDeck | 일치 | 선언 없음 | 선언 없음 — 실제 22개 | 선언 없음 | 선언 없음 |
| Story23ShuttleBasketAssetLoader.ts | /assets/sets/map-tools-v0.1/story23-shuttle-basket.glb | 있음 (274,236 B) | S23_ShuttleBasket_Skin | 일치 | 5 | 실제 5 — 일치 | 선언 [min -2.047,-0.308,-1.341] max [2.047,0.279,1.341] size [4.095,0.587,2.683] | 불일치 (크기 Y 0.587 vs 실제 0.485) |
| Story24MineShellAssetLoader.ts | /assets/astra/story24-mine-shell-v1.glb | 있음 (322,740 B) | S24_MineEnvironment | 일치 | 선언 없음 | 선언 없음 — 실제 25개 | 선언 없음 | 선언 없음 |
| Story31CastleAssetLoader.ts | /assets/astra/story31-castle-backdrop-v1.glb | 있음 (658,308 B) | S31_CastleBackdrop | 일치 | 선언 없음 | 선언 없음 — 실제 14개 | 선언 없음 | 선언 없음 |
| Story32CastleAssetLoader.ts | /assets/astra/story32-castle-library-v1.glb | 있음 (1,545,228 B) | S32_CastleLibraryBackdrop | 일치 | 선언 없음 | 선언 없음 — 실제 17개 | 선언 없음 | 선언 없음 |
| Story33FloorSeamAssetLoader.ts | /assets/sets/map-tools-v0.1/story33-floor-seam.glb | 있음 (229,704 B) | S33_StoneFloor_Swatch_8x4 | 일치 | 선언 없음 | 선언 없음 — 실제 54개 | 선언 AABB min [-2.8,-0.09,-1.4] max [2.8,0,1.4] size [5.6,0.09,2.8] | 불일치 (선언 크기 [5.6,0.09,2.8] vs 실제 [2.8,0.09,2.8] — X·Z가 절반) |
| Story34CastleAssetLoader.ts | /assets/astra/story34-castle-backdrop-v1.glb | 있음 (1,838,548 B) | S34_CastleBackdrop | 일치 | 선언 없음 | 선언 없음 — 실제 26개 | 선언 없음 | 선언 없음 |
| Story35RaftAsset.ts | /assets/astra/story35-bamboo-rafts-v1.glb | 있음 (2,367,416 B) | NODE_NAMES: prepRaft=S35_PrepRaft, fryerRaft=S35_FryerRaft | 일치 | 선언 없음 | 선언 없음 — 실제 11개 | 선언 없음 | 선언 없음 |
| Story36SupplyRaftAsset.ts | /assets/astra/story36-supply-raft-v1.glb | 있음 (909,484 B) | S36_SupplyRaft | 일치 | 선언 없음 | 선언 없음 — 실제 6개 | 선언 없음 | 선언 없음 |
| Story44RopeBridgeAssetLoader.ts | /assets/sets/map-tools-v0.1/story44-rope-bridge.glb | 있음 (187,556 B) | S44_RopeBridge | 일치 | 16 | 실제 16 — 일치 | 선언 min [-1.394,-0.232,-0.694] max [1.394,0,0.694] size [2.788,0.232,1.388] | 불일치 (Y: -0.232~0 vs 실제 -0.694~0.694, Z max 0.694 vs 0.6655) |
| Story45NeonSignAssetLoader.ts | /assets/astra/story45-sushi-neon-v02.glb | 있음 (170,084 B) | S45_NejiSushi_Neon | 일치 | 12 | 실제 12 — 일치 | 선언(헤더 프레임) X ±1.175, Y 0~0.385, Z -0.068~0.176 | 불일치 (실제 Y -0.1925~0.3082, 크기 Y 0.5007 vs 선언 0.385, 중심 Y -0.1925) |

---

## 3. 불일치 목록

`로더:줄 — 선언값 vs 실제값 — 영향`

| 로더 | 선언값 vs 실제값 | 영향 |
|---|---|---|
| Story33FloorSeamAssetLoader.ts:14-17 | AABB 선언 size [5.6,0.09,2.8] (8x4 플로어 전체) vs 실제 크기 [2.8,0.09,2.8] (단일 타일) | 바운딩 보정 오차 |
| Story23ShuttleBasketAssetLoader.ts:13-16 | MEASURED_BOUNDS 크기 Y 0.587 vs 실제 0.485 | 바운딩 보정 오차 |
| Story44RopeBridgeAssetLoader.ts:12-15 | MEASURED_BOUNDS Y -0.232~0 vs 실제 -0.694~0.694, Z max 0.694 vs 0.6655 | 바운딩 보정 오차 |
| Story45NeonSignAssetLoader.ts:10-11 | 헤더 프레임 Y 0~0.385 vs 실제 Y -0.1925~0.3082 (크기 0.5007, 중심 Y -0.1925) | 바운딩 보정 오차 |

- 추가 관찰 : RestaurantEnvironmentAsset.ts:114 — 선언 루트 6개 vs 최상위 실제 루트 28개(이름 없는 노드 1개 포함). 다만 로더가 getObjectByName으로 계약 루트 6개를 모두 탐색하므로 폴백 미발생.
- 메시 수 불일치 : 없음 (S23: 5=5, S44: 16=16, S45: 12=12 모두 일치)
- 루트 이름 불일치 : Story12·Story15·Story21·Story22·Story23·Story24·Story31·Story32·Story33·Story34·Story35·Story36·Story44·Story45 모두 일치 (선언된 계약 루트 존재). 예외: RestaurantEnvironmentAsset.ts (위 추가 관찰).

---

## 4. 확인 불가 항목

- 선언 메시 수 : 13개 로더 — 선언 상수 없음 (S23=5, S44=16, S45=12만 선언)
- 선언 바운드 : 12개 로더 — 바운드 선언 상수 없음 (S23, S44, S33, S45만 선언)
- 루트 이름 선언 : 16개 로더 전부 선언 존재 (값은 파일별 상이)

## 5. 측정 한계 (중요)

이 표의 "실제 바운드"는 각 메시 프리미티브의 POSITION accessor `min`/`max`만으로 계산했다.
노드에 걸린 `scale`·`translation`·`rotation`을 적용하지 않았으므로, 노드 변환이 있는 에셋은
월드 기준 크기와 다르게 나온다.

따라서 3절의 "바운딩 보정 오차" 4건은 **버그로 단정할 수 없다.** 예를 들어
`Story33FloorSeamAssetLoader.ts`는 8x4 스와치(5.6m × 2.8m)를 선언하는데, accessor 기준으로는
2.8m × 2.8m로 읽힌다. 실제 배치 코드(`STORY33_FLOOR_SEAM_TILE_OFFSETS`)는 X 간격 5.6m로 타일을
놓으므로, GLB가 노드 스케일로 5.6m 폭을 만든다면 선언값이 맞고 표의 실측값이 틀린 것이다.

수정 전에 반드시 다음을 확인한다.
1. GLB를 Three.js로 로드해 `new THREE.Box3().setFromObject(scene)`으로 월드 바운드를 잰다.
2. 그 값이 로더 선언과 다를 때만 상수를 고친다.
3. 고칠 때는 폴백 절차 메시 크기(`0.68 × 0.02 × 0.68` 타일 등)와 배치 간격도 함께 확인한다.

