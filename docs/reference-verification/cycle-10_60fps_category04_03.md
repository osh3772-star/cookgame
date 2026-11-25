# Reference-Verification — Cycle 10: 60fps Timing, Category 04 Mapping, Category 03 Rigs

**작성일:** 2026-11-21
**검증 대상:** 남은 3개 미해결 항목 중 3개 연속 스캔 (사이클 10)
**레퍼런스:** `06_정확한연속프레임`, `04_조리대_소품상세`, `03_캐릭터_각도비교`
**프로젝트 코드:** `src/visual/kitchen/Kitchen34PlayController.ts`, `src/visual/kitchen/Kitchen34EquipmentAssetLoader.ts`, `src/visual/assets/ChefRigLibrary.ts`

---

## 1. 요약

사이클 10은 사이클 5·4·3의 '확인 필요' 항목 중 3개 핵심을 검증한다:
1. **60fps 타이밍** — `update(dtSec)` 호출자 의존 확인
2. **category 04 소품 매핑** — `w12-salad-equipment-v0.1` DLC 장비셋 vs 레퍼런스 소품
3. **category 03 셰프 리그** — FK-rig 셰프 10종 vs 레퍼런스 캐릭터

---

## 2. 상세 검증

### 2.1 60fps 타이밍 메커니즘

**`Kitchen34PlayController.ts` — `update(dtSec)` 호출부 (주요 지점만 표시)**
```ts
// line 5548, 5629, 5688, 6004, 6879, 7172, 7310, 7373, 7395, 7436
this.presentationFx.update(dtSec);
this.story22Motion.update(dtSec);
this.story34PortalTransit.update(dtSec, portalInputs);
this.story41Supply?.update(dtSec);
this.shuttleState.update(dtSec);
this.islandRotation.update(dtSec);
const snap = this.story25Cart.update(dtSec);
```
- `.update(dtSec)`의 `dtSec`는 **호출부에서 경과 시간(초)** 그대로 전달
- `setInterval` / `requestAnimationFrame` 호출 **없음**
- `KitchenFxSystem.update(dtSec)`도 `dtSec`를 그대로 사용
- **결론:** 60fps 보정은 `Kitchen34PlayController`의 루트 루프에서 관리 — `dtSec` 계산 방식에 따라 60fps 응답 속도 달라짐. **레퍼런스 06의 60fps 기준과의 직접 매칭은 미확인.**

---

### 2.2 Category 04 소품 매핑

**`Kitchen34EquipmentAssetLoader.ts`**
```ts
export const KITCHEN34_EQUIPMENT_GLB_URL = '/assets/sets/w12-salad-equipment-v0.1/equipment.glb';
export const KITCHEN34_APPLIANCES_GLB_URL = '/assets/sets/w12-salad-equipment-v0.1/appliances.glb';
```
- 로더는 **DLC 장비셋** (`w12-salad-equipment-v0.1`)의 `equipment.glb` + `appliances.glb`만 로드
- `registerScene()`은 `anchor_station_*` 루트만 템플릿화
- **레퍼런스 04 소품 vs DLC 매핑 미확인:** 찜통 조리대, 재료함+믹서, 도마+칼, 대나무 찜통, 싱크볼+수전 — 모두 이 DLC에 포함되는지 미확인
- **결론:** category 04의 5종 소품이 로컬 구현에 대응하는지는 **DLC 에셋 내용 확인 전 확정 불가** (미확인).

---

### 2.3 Category 03 셰프 리그 (FK-rig)

**`src/visual/assets/ChefRigLibrary.ts`**
```ts
export const CHEF_RIG_IDS = [
  'glasses', 'squirrel', 'green_human', 'yellow_alien',
  'yellow_panda', 'brown_cat', 'green_grandma', 'monkey', 'walrus', 'unicorn'
] as const;
```
- FK-rig 셰프 10종 로드. `yellow_panda` + `green_grandma` 포함.
- 주석: "7개 rig GLBs는 **애니메이션 클립 없음** — `AssetStore.validateChefGltf` 통과 못 함"
- 리그 VG는 `oc2-chef-7-fk-rigs-v01` + 3개 신규
- `CHEF_RIG_ID_BY_APPEARANCE`: `panda` → `yellow_panda`, `grandma` → `green_grandma`
- **레퍼런스 03과의 대응:**
  - 레퍼런스: 파랑 셰프 4방향, 빨강 셰프 앞/뒤, 노랑 판다, 초록 셰프
  - 로컬: blue/red 셰프는 기존 에셋셋(프리셋), 노랑 판다(`yellow_panda`) + 초록 그랜드마(`green_grandma`)는 FK-rig
- **결론:** 노랑 판다는 `yellow_panda`로 존재하나 **레퍼런스 03의 노랑 셰프**와 동일하는지 미확인. 초록 셰프는 `green_grandma`(할머니)로 레퍼런스의 초록 셰프와 **형태 불일치 가능**.

---

## 3. 검증 결과 (사이클 10)

| 항목 | 검증 결과 | 판정 |
|---|---|---|
| 60fps 타이밍 | `dtSec` 호출자 의존, `requestAnimationFrame` 없음, 60Hz 보정 없음 | 확인 필요 |
| Category 04 매핑 | `w12-salad-equipment-v0.1` DLC 장비셋, 레퍼런스 5종 매핑 미확인 | 미확인 |
| Category 03 리그 | `yellow_panda` + `green_grandma` 존재, 레퍼런스와의 형태 대응 미확인 | 불일치 의심 |

---

## 4. 결론

- **사이클 10 검증 결과:**
  1. 60fps 타이밍: **확인 필요** (호출자 의존, 60Hz 보정 미확인)
  2. category 04: **미확인** (DLC 에셋 매핑 필요)
  3. category 03: **불일치 의심** (노랑 판다 존재, 초록 셰프는 `green_grandma`로 불일치 가능)

- **우선순위:** 🔴 높음 (사이클 3·4·5의 핵심 미해결 항목)

---

## 5. 남은 검증 (사이클 11 후보)

1. **60fps**: `Kitchen34PlayController` 루트 루프의 `dtSec = 1/60` 보정 로직 확인
2. **category 04**: `w12-salad-equipment-v0.1`의 `equipment.glb` + `appliances.glb` 전체 품목 목록 확인
3. **category 03**: 레퍼런스 03 프레임과 로컬 셰프 모델 시각적 대응 확인
