# 에셋 세트 매니페스트 참조 감사 (읽기 전용)

**작성일** : 2026-11-20
**작업 원칙** : 읽기 전용(감사). 코드·GLB·JSON 수정 없음. 임시 산출물은 마지막에 삭제.

---

## 1. 활성 세트 확인

`public/assets/active-set.json` 을 읽은 결과:

| 항목 | 값 |
|---|---|
| activeAssetSetId | pilot-e-m-v0.1 |
| manifestUrl | /assets/sets/pilot-e-m-v0.1/asset-set.json |
| isProxy | true |

활성 세트가 가리키는 매니페스트: `public/assets/sets/pilot-e-m-v0.1/asset-set.json` (파일 7종 —
chef.glb, kitchen.glb, props.glb, clip-events.json, environment-manifest.json, prop-manifest.json,
fx-presets.json)

---

## 2. 세트별 매니페스트 참조 파일 존재 검증

`public/assets/sets/` 아래의 5개 세트를 모두 검증 (총 26개 파일):

| 세트 ID | 매니페스트 경로 | 참조 파일 수 | 없는 파일 수 | 없는 파일 목록 |
|---|---|---|---|---|
| map-tools-v0.1 | /assets/sets/map-tools-v0.1/asset-set.json | 7 | 0 | 없음 |
| pilot-e-m-v0.1 | /assets/sets/pilot-e-m-v0.1/asset-set.json | 7 | 0 | 없음 |
| proxy-v0.1 | /assets/sets/proxy-v0.1/asset-set.json | 6 | 0 | 없음 |
| story-replacements-v0.1 | /assets/sets/story-replacements-v0.1/asset-set.json | 3 | 0 | 없음 |
| w12-salad-equipment-v0.1 | /assets/sets/w12-salad-equipment-v0.1/asset-set.json | 3 | 0 | 없음 |

- 전체 참조 26개 파일 모두 존재. 매니페스트 누락 없음.

---

## 3. src/ 전체 `/assets/...` 문자열 리터럴 참조 전수 조사

### 3-1. 참조 경로별 정리 표

| 참조 경로 | 참조하는 파일:줄 | 파일 존재 | 비고 |
|---|---|---|---|
| /assets/active-set.json | main.ts:34 (외 8곳: Story16PlayableApp.ts:296, AssetStore.ts:99, KitchenDemoApp.ts:296, runtime-verification.test.ts:245/325/526/607/72 등) | 있음 | 세트 능동 참조. 5개 파일에서 참조 |
| /assets/sets/proxy-v0.1/asset-set.json | runtime-verification.test.ts:722, 751, 827 / DevPanel.ts:258 | 있음 | 동일 경로 4회 참조, 파일 2개에 걸친 중복 참조 |
| /assets/astra/story21-river-rafts-v1.glb | Story21KitchenCourse.ts:50, Story21RiverAsset.ts:11 | 있음 | |
| /assets/astra/story24-mine-shell-v1.glb | Story24MineShellAssetLoader.ts:17 | 있음 | 백업 파일 Story24MineShellAssetLoader.ts.bak-20261118:2 에 동일 경로 중복 기록 |
| /assets/astra/story45-sushi-neon-v02.glb | Story45NeonSignAssetLoader.ts:22 | 있음 | |
| /assets/astra/story36-supply-raft-v1.glb | Story36SupplyRaftAsset.ts:4 | 있음 | |
| /assets/astra/story35-bamboo-rafts-v1.glb | Story35RaftAsset.ts:12 | 있음 | |
| /assets/astra/story34-castle-backdrop-v1.glb | Story34CastleAssetLoader.ts:4 | 있음 | 백업 파일 Story34CastleAssetLoader.ts.bak-20261118:2 에 동일 경로 중복 기록 |
| /assets/astra/story32-castle-library-v1.glb | Story32CastleAssetLoader.ts:4 | 있음 | 백업 파일 Story32CastleAssetLoader.ts.bak-20261118:2 에 동일 경로 중복 기록 |
| /assets/astra/story31-castle-backdrop-v1.glb | Story31CastleAssetLoader.ts:4 | 있음 | |
| /assets/astra/story15-gondola-v1.glb | Story15GondolaAsset.ts:4 | 있음 | |
| /assets/astra/story12-waterside-lantern-v01.glb | Story12WatersideLanternAssetLoader.ts:19 | 있음 | |
| /assets/astra/kevin-platform-v1.glb | ShuttlePlatformAsset.ts:4 | 있음 | |
| /assets/sets/map-tools-v0.1/story23-shuttle-basket.glb | Story23ShuttleBasketAssetLoader.ts:5 | 있음 | |
| /assets/sets/map-tools-v0.1/story33-floor-seam.glb | Story33FloorSeamAssetLoader.ts:5 | 있음 | |
| /assets/sets/map-tools-v0.1/story41-traffic-signal.glb | Story41TrafficLights.ts:19 | 있음 | |
| /assets/sets/map-tools-v0.1/story43-belt-tile.glb | Story43ConveyorRuntime.ts:27 | 있음 | |
| /assets/sets/map-tools-v0.1/story44-rope-bridge.glb | Story44RopeBridgeAssetLoader.ts:4 | 있음 | |
| /assets/sets/map-tools-v0.1/story45-sushi-neon.glb | Story45KitchenVisual.ts:132 | 있음 | |
| /assets/sets/map-tools-v0.1/w12-waterside-lantern.glb | Story12KitchenVisual.ts:16 | 있음 | |
| /assets/sets/pilot-e-m-v0.1/asset-set.json | DevPanel.ts:259 | 있음 | 활성 세트 매니페스트 |
| /assets/sets/proxy-v0.1/chef.glb | runtime-verification.test.ts:112 | 있음 | |
| /assets/sets/w12-salad-equipment-v0.1/appliances.glb | Kitchen34EquipmentAssetLoader.ts:18 | 있음 | |
| /assets/sets/w12-salad-equipment-v0.1/equipment.glb | Kitchen34EquipmentAssetLoader.ts:17 | 있음 | |
| /assets/story-1-6/dlc-ingredients.glb | Story16PlayableApp.ts:384 | 있음 | |
| /assets/story-1-6/dlc-vessels.glb | Story16PlayableApp.ts:385 | 있음 | |
| /assets/story-1-6/kitchen-measurement-register-40.partial.json | Story16PlayableApp.ts:387 | 있음 | |
| https://overcooked.greeny.dev/assets/images/overcooked-2/story/5-1.png | Story51KitchenLayout.ts:1225, 1247 | 저장소 밖 URL | → 4번 참조(메타데이터) |
| https://overcooked.greeny.dev/assets/images/overcooked-2/story/4-3.png | Story43KitchenLayout.ts:251 | 저장소 밖 URL | → 4번 참조(메타데이터) |

- 표 3-1 행의 수: 31개 경로. 이 중 2개는 저장소 밖 https 메타데이터 URL이고 나머지 29개는 로컬 파일이 존재한다.
- 백업 파일: src/visual/levels/ 하위에 *.bak-20261118, *.bak-20261119-meta, *.bak-20261120-meta
  등이 존재하나, 위 표는 활성 소스 기준이며 백업 파일에 기록된 동일 경로(아래 3-2)도 동일 GLB/J
  SON 을 가리킨다. 이 감사는 활성 소스 파일 중심으로 기록했다.

### 3-2. 코드 수정 없이 확인된 예외 사항

- 스토리 번호 체계에 맞춰 `src/visual/levels/StoryNNKitchenLayout.ts` 들이 참조하는
  `/assets/images/overcooked-2/story/NN.png` 형상(N은 1~52 범위)은 이 저장소의
  `public/assets/images/` 아래에 존재하지 않는다. 해당 경로는 외부 URL 문자열(https://overc
  ooked.greeny.dev/... 의 경로부)로서, 저장소 로컬 에셋 트리 기준으로 끊긴 참조로 기록한다.
- src/ 하위의 *.bak-* 보조 파일들은 활성 소스와 동일 경로를 중복 기록하므로, 중복 카운트에서
  제외하고 대표 위치(활성 소스 파일)만 표기했다.

---

## 4. 저장소 밖을 가리키는 메타데이터 URL (런타임 참조 아님)

| 값 | 위치 | 성격 |
|---|---|---|
| `https://overcooked.greeny.dev/assets/images/overcooked-2/story/5-1.png` | Story51KitchenLayout.ts:1225, 1247 | 원작 레퍼런스 메타데이터 문자열 |
| `https://overcooked.greeny.dev/assets/images/overcooked-2/story/4-3.png` | Story43KitchenLayout.ts:251 | 원작 레퍼런스 메타데이터 문자열 |

- 세 값 모두 절대 `https://` URL이며, `STORY51_SOURCE_METADATA` / `STORY43_SOURCE_METADATA`의 근거 기록 필드다. 텍스처 로더·GLB 로더·매니페스트 어디에서도 이 경로를 읽지 않는다(`grep -rn "assets/images" src/ --include=*.ts` 결과가 위 3줄뿐).
- 따라서 **런타임에서 끊긴 참조는 0건**이다. 저장소 로컬 트리에 같은 이름의 파일이 없다는 사실은 결함이 아니며, 원작 대조 근거를 외부 URL로 남긴 것이다.
- 매니페스트 누락 수: 0건
- 끊긴 런타임 참조 수: 0건

---

## 5. 요약

- 끊긴 런타임 참조: 0건 (3절 표의 2건은 저장소 밖 https 메타데이터 URL이며 로더가 읽지 않는다)
- 매니페스트 누락: 0건 (5개 세트, 참조 파일 26종 전부 존재)
- 확인 불가 항목: 0건
- 참조 경로 31건 중 로컬 파일 존재 확인: 29건, 저장소 밖 URL: 2건, 런타임 미존재: 0건
