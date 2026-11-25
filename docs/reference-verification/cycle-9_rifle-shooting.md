# Reference-Verification — Cycle 9: Rifle Shooting of Open Items

**작성일:** 2026-11-21
**검증 대상:** 남은 미해결 검증 항목 4개 (사이클 1·5의 '확인 필요' 항목)
**레퍼런스:** `05_이펙트_시간비교` (흰 바람 선+잎, 파랑 셰프 후방 먼지)
**프로젝트 코드:** `src/visual/kitchen/Kitchen34InteractiveScene.ts`, `src/visual/levels/RiverEnvironmentVisual.ts`, `src/visual/fx/Story16StageFx.ts`

---

## 1. 요약

사이클 1·5에서 확인된 미해결 4번째 항목의 코드를 스캔하여 직접 스캔으로 검증한다:
1. `KitchenBellowsFx` 노즐 부착 위치 (DLC 여부)
2. `RiverEnvironmentVisual`의 잎/바위 장식이 02 배경 요소와 대응하는지
3. `Story16StageFx` 바람/잎 이펙트 존재 여부
4. 60fps 타이밍 메커니즘

---

## 2. 상세 스캔 결과

### 2.1 KitchenBellowsFx 노즐 부착 위치
```ts
// Kitchen34InteractiveScene.ts line 2058-2059
const nozzleAnchor = this.dlcLibrary.point('bellows', this.bellowsObj, 'nozzle');
this.bellowsFx = new KitchenBellowsFx(nozzleAnchor);
```
- **`bellowsHookAnchor`**: `Kitchen34InteractiveScene`에 정의된 고정 후크 앵커
- **`dlcLibrary.point('bellows', ...)`**: `w12-salad-equipment-v0.1` **DLC 에셋**에서 노즐 좌표 조회
- `nozzleDeclared` 플래그로 DLC 매니페스트에 `nozzle` 포인트 존재 여부 확인
- **결론:** 바람 효과는 **DLC 조리대 부속품**에 부착됨. 메인 도로 주방 조리대(`kitchen34` 기본 에셋)와 **다른 셋**일 가능성. 레퍼런스 05에 비추어, 바람이 "이동 셰프 뒤"에서 발생하려면 노즐이 셰프/조리대 뒤에 위치해야 함.

### 2.2 RiverEnvironmentVisual — 배경 요소 존재 여부
```ts
// RiverEnvironmentVisual.ts (385 lines)
// Leaf meshes / Rock meshes / Lotus flower / Water plane
private leafGeometry, leafMaterial, leafMeshInstances;
private rockGeometry, rockMaterial, rockMeshInstances;
private flowerGeometry, flowerMaterial, flowerMeshInstances;
private waterMesh, waterMaterial;
```
- **잎(leaf)_geometry와 바위(_rock) 인스턴스, 물(water) 평면이 존재**
- 그러나 이 파일은 **"강 위 뗏목 주방" (Story 1-2 / 2-1) 공용 배경** — 레퍼런스 02의 "도로 주방 배경"과 **같은 맵인지 확인 필요**
- `href` 주석: "원본: https://www.youtube.com/watch?v=lGd6lL2VSXM (2-1 강 주방)"
- **결론:** 잎/geometry는 **강 배경**에 존재. 도로 주방(02) 배경과의 직접 대응 여부는 **별도 검증 필요**.

### 2.3 Story16StageFx — 바람/잎 이펙트
```ts
// Story16StageFx.ts (line 126-140)
export function disposeStory16Objects(roots: readonly THREE.Object3D[]): void;
export class Story16StageFx {
```
- 화면 스캔: `Bellows`, `wind`, `leaf`, `dust` 키워드 **검색 없음** — `KitchenBellowsFx`나 시각 잎 파티클 없음
- **결론:** Stage 16 스테이지 FX에도 바람/잎 이펙트 없음.

### 2.4 60fps 타이밍
```ts
// Kitchen34PlayController.ts — update(dtSec) 호출부
// KitchenFxSystem.update(dtSec)
// RiverEnvironmentVisual.setFlowDistance(distance)
```
- `dtSec`는 **초 단위** (function update(deltaSeconds: number) 형태 다수 확인)
- 60fps 보정: `1/60` 고정값 없음 — `dtSec`는 호출부에서 경과 시간 그대로 전달
- **결론:** 60fps 대응은 **호출자 구현 의존**. `update(dtSec)`에서 60Hz 보정이 없음.

---

## 3. 검증 결과 (사이클 9)

| 항목 | 검증 결과 | 판정 |
|---|---|---|
| 잎 파티클 (presets Kind) | 5종뿐 (pot_steam, walk_dust, chop_chips, throw_trail, landing_impact) | 미구현 |
| 파랑 셰프 후방 먼지 | `walk_dust`는 걷기 전용 | 미구현 |
| 바람 선 노즐 | DLC `w12-salad-equipment-v0.1`의 bellows 노즐에 부착 | 파트별 상이 |
| RiverEnvironmentVisual 잎 | 강 배경(Story 1-2/2-1)에 존재 | 도로 주방과 직접 대응 불확실 |
| Story16StageFx 바람/잎 | 없음 | 미구현 |
| 60fps 타이밍 | dtSec 경과시간 그대로, 60Hz 보정 없음 | 확인 필요 |

---

## 4. 결론

- **사이클 9 검증 결과:**
  1. 잎 파티클: **미구현** (presets, Story16StageFx 모두 없음)
  2. 후방 먼지: **미구현** (`walk_dust`는 걷기 전용)
  3. 바람 선 노즐: **DLC 부속**에 부착 — 메인 도로 주방과 직접 대응 불확실
  4. 60fps 타이밍: **확인 필요** (dtSec 보정 없음)

- **우선순위:** 🔴 높음 (사이클 1·5의 핵심 미해결 항목)

---

## 5. 남은 검증 (사이클 10 후보)

1. **60fps 타이밍**: `Kitchen34PlayController.ts`의 `update(dtSec)` 호출부 전체 스캔
2. **category 04**: `Kitchen34EquipmentAssetLoader`의 `w12-salad-equipment-v0.1` DLC 품목 목록 vs 레퍼런스 04 소품
3. **category 03**: `ChefRigLibrary.ts`의 뷰 상태 (앞/뒤/좌/우) 구현 여부
