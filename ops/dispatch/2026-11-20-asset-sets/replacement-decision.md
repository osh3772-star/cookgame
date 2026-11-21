# 교체 후보 3종 판정서

## 배경
`ops/dispatch/2026-11-20-asset-sets/replacement-comparison.md`에 map-tools-v0.1 현재본과
story-replacements-v0.1 교체본 3쌍의 실측 비교가 정리되어 있다. 이 문서는 그 수치만 근거로
"어느 것을 장착하는가"를 정한다. GLB는 교체하지 않았고 코드도 건드리지 않았다.

## 판정 요약
| 쌍 | 현재본 | 교체본 | 판정 |
|---|---|---|---|
| A | story33-floor-seam.glb | story33-floor-swatch.glb | 보류 |
| B | story44-rope-bridge.glb | story44-rope-bridge.glb | 유지 |
| C | story45-sushi-neon.glb | story45-sushi-neon-v01.glb | 유지 |

## 쌍 A — story33-floor-seam.glb → story33-floor-swatch.glb: 보류

- 실측 차이(`replacement-comparison.md`):
  - 파일 229,704 B → 111,244 B (118,460 B 감소)
  - 노드 55 → 27, 메시 54 → 26, 프리미티브 54 → 26
  - 바운딩 박스 (2.8, 0.09, 2.8) / min (-1.4, -0.09, -1.4) 동일
  - 재질 5, 이미지 0, 애니메이션 0 동일
  - 루트 이름 `S33_StoneFloor_Swatch_8x4` → `S33_StoneFloorSwatch`
- 보류 이유: 노드가 절반으로 줄어든 것은 슬레이트 조각이 32개에서 16개로 줄었다는 뜻이다.
  바운딩 박스가 같아도 바닥 디테일이 달라지므로, 용량 감소만으로 교체를 확정할 수 없다.
  두 GLB를 같은 카메라에서 나란히 렌더링해 이음매가 더 잘 읽히는 쪽을 고른 뒤 결정한다.
- 교체할 경우 바꿔야 하는 코드(현재 값 확인 완료):
  - `src/visual/levels/Story33FloorSeamAssetLoader.ts:5` — URL 상수
    `/assets/sets/map-tools-v0.1/story33-floor-seam.glb` → `/assets/sets/story-replacements-v0.1/story33-floor-swatch.glb`
  - `src/visual/levels/Story33FloorSeamAssetLoader.ts:8` — 루트 이름 상수
    `S33_StoneFloor_Swatch_8x4` → `S33_StoneFloorSwatch`
  - `src/visual/levels/Story33FloorGeometry.ts:24-28`(import)와 `:31-37`(re-export)는 위 두 상수를
    그대로 재수출하므로 이름만 유지하면 추가 수정이 필요 없다.
- 루트 이름 의존: 상수 정의는 `Story33FloorSeamAssetLoader.ts:8` 한 곳이고, 실제 로드는 같은 파일의
  `loader.loadAsync(STORY33_FLOOR_SEAM_GLB_URL)` 경로다. 씬 탐색 코드가 루트 이름 상수를 직접
  참조하는 곳은 없으므로 이름이 바뀌어도 로더 밖에서 깨지는 곳은 없다.

## 쌍 B — story44-rope-bridge.glb → story44-rope-bridge.glb: 유지

- 파일 187,556 B → 187,536 B (20 B 차이).
- 노드 17, 메시 16, 프리미티브 28, 루트 이름 17개, 바운딩 (2.7885, 1.388, 1.331), 재질 5,
  이미지 0, 애니메이션 0이 모두 동일하다.
- 실측상 얻는 이점이 없으므로 유지한다. 참조 상수 위치(참고): `Story44RopeBridgeAssetLoader.ts:4`
  (URL), `:6` (루트 이름), `:9` (메시 수 기대값), `:12-16` (실측 바운드).

## 쌍 C — story45-sushi-neon.glb → story45-sushi-neon-v01.glb: 유지

- 파일 170,084 B → 223,408 B (53,324 B 증가).
- 노드 13, 메시 12, 프리미티브 12, 루트 이름 13개, 바운딩 (2.35, 0.5007, 0.2438), 재질 4,
  이미지 0, 애니메이션 0이 동일하고 정점만 4,841 → 5,242로 401개 늘었다.
- 용량과 정점만 늘고 얻는 것이 없으므로 유지한다.
- 참고: 현재 Story 4-5 네온은 `Story45NeonSignAssetLoader.ts`의
  `STORY45_NEON_SIGN_GLB_URL`(`/assets/astra/story45-sushi-neon-v02.glb`, 루트 `S45_NejiSushi_Neon`)를
  쓴다. `Story45KitchenVisual.ts:132`의 기본 URL은 이 경로로 대체되므로 v01 후보는 어차피 쓰이지 않는다.

## 다음 작업
1. 쌍 A는 두 GLB를 같은 조건에서 렌더링해 비교한 뒤 교체/유지/보류를 다시 판정한다.
2. 쌍 B, C는 유지로 확정하고 코드 변경을 하지 않는다.
3. A를 교체하기로 정해지면 위 2개 상수만 바꾸고, 로더의 실측 바운드 상수는 그대로 둔다
   (두 파일의 바운딩이 동일하므로 값이 바뀌지 않는다).
