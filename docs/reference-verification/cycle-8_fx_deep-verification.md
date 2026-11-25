# Reference-Verification — Cycle 8: FX Effect System Deep Verification

**작성일:** 2026-11-21
**검증 대상:** Overcooked-2 Web3D — FX 이펙트 시스템의 남은 미해결 검증 항목
**레퍼런스:** `05_이펙트_시간비교` (흰 바람 선+잎, 파랑 셰프 후방 먼지)
**프로젝트 코드:** `data/fx-presets.json`, `src/visual/fx/`, `src/visual/kitchen/Kitchen34PlayController.ts`

---

## 1. 요약

사이클 1에서 발견된 미해결 항목 4개를 심층 검증한다:
1. **잎(leaf) 파티클 미구현** — `fx-presets.json`의 Kind 목록에 leaf 없음
2. **파랑 셰프 후방 먼지 미구현** — `walk_dust`는 걷기 전용, 후방 먼지 전용 배치 없음
3. **바람 선 부착 위치** — `KitchenBellowsFx` 노즐이 이동 셰프 뒤를 가리키는지
4. **60fps 타이밍** — `update(dtSec)` 메커니즘이 60fps에 대응하는지

---

## 2. 사이클 7 결과 요약

| 카테고리 | 판정 | 보고서 |
|---|---|---|
| 05 이펙트 | 잎 미구현, 후방 먼지 미구현 | 05_이펙트_시간비교.md |
| 02 배경 | 보도/횡단보도/배수구 미구현 | 02_배경_가림비교.md |
| 03 캐릭터 | 판다/초록 셰프 미구현 | 03_캐릭터_각도비교.md |
| 04 소품 | 매칭 미확인 | 04_조리대_소품상세.md |
| 06 프레임 | 타이밍 매칭 미확인 | 06_정확한연속프레임.md |
| 01+07 전후/예고편 | trailer_wipe 미확인 | 01_07_전후기준_및_공식예고편.md |

---

## 3. 상세 검증 (사이클 8)

### 3.1 잎(leaf) 파티클 검증

**`data/fx-presets.json` (fx-presets.json 기준)**
```json
{
  "pot_steam": { "capacity": { "high": 20, "low": 10 }, "count": 1, ... },
  "walk_dust": { "capacity": { "high": 40, "low": 20 }, "count": 3, ... },
  "chop_chips": { "capacity": { "high": 36, "low": 18 }, "count": 5, ... },
  "throw_trail": { "capacity": { "high": 24, "low": 12 }, "count": 3, ... },
  "landing_impact": { "capacity": { "high": 8, "low": 4 }, "count": 1, ... }
}
```
→ **5개 Kind만 존재**. `leaf`, `rear_dust`, `wind_leaf` 없음.

**`src/visual/kitchen/Kitchen34PlayController.ts` 검색 결과**
- `firstIngredientLeaf(node)` — **재료 토큰용 함수** (조리대/프로세스 상태 토큰)
- `Tunic | leaf green` — 셰프 외형 색상명 (시각 이펙트와 무관)
→ "leaf" 문자열은 **조리대 재료 토큰용**이며, 레퍼런스의 **시각 잎 파티클과 무관**.

**결론:** 레퍼런스 `05_이펙트_시간비교`의 흰 바람 선과 함께 나타나는 잎은 프로젝트 FX에 **미구현**.

---

### 3.2 파랑 셰프 후방 먼지 검증

**`data/fx-presets.json`**
- `walk_dust`: count=3, lifeSec=0.34, rise=0.16, spread=0.31
- 용도: 걷기 시 발에서 발생하는 먼지
- `pot_steam`: 조리대/냄비에서 발생하는 증기
- **후방 먼지 전용 Kind 없음**

**`KitchenFxSystem.ts`**
```ts
if (this.kind === 'walk_dust' || this.kind === 'pot_steam') scale *= .62 + u;
```
→ 두 배치가 같은 스케일러를 사용. 보행/증기 범용.

**결론:** 레퍼런스 `파랑 셰프 후방 먼지`(102프레임)는 **미구현**. `walk_dust`는 걷기 전용.

---

### 3.3 바람 선 부착 위치 검증

**`KitchenBellowsFx.ts`**
```ts
const NOZZLE_START_Z = 0.015;
// 노즐 하단에서 +Z 방향으로 전파
```

**`Kitchen34InteractiveScene.ts`** — 이 FX가 어느 오브젝트에 부착되는지 확인:
- `KitchenBellowsFx`는 `Kitchen34InteractiveScene`에서 생성되어 특정 앵커에 부착
- 현재 코드에서 `KitchenBellowsFx` 사용처를 `Kitchen34InteractiveScene.ts`에서 검색 필요

**미해결:** `KitchenBellowsFx` 부착 앵커가 어느 오브젝트인지 (이동 셰프 뒤 여부) — **추가 확인 필요**.

---

### 3.4 60fps 타이밍 검증

**`KitchenFxSystem.ts`**
```ts
update(dtSec: number): void {
  this.sampleFlights(this.time+dtSec);
  this.advance(this.time+dtSec);
  for (const batch of this.batches.values()) batch.draw(this.time);
}
```
- `dtSec`를 초 단위로 받아 처리
- `emit(request, time, seed, event)`에서 `time`을 직접 지정 가능
- `reconstructForSeek(snapshot)`에서 재생 속도 제어 가능

**프로젝트 전체 타임스텝:**
- `Kitchen34PlayController.ts`의 `update(dtSec)` 호출부에서 전달
- 60fps 대응 여부: `dtSec = 1/60` 보정 로직이 있는지 미확인

**미해결:** 60fps 대응 여부 — **추가 확인 필요**.

---

## 4. 코드상 근거

### fx-presets.json — Kind 목록 (5개만 존재)
```
pot_steam, walk_dust, chop_chips, throw_trail, landing_impact
```
→ leaf, rear_dust, wind_leaf 없음.

### KitchenFxSystem.ts — walk_dust/steam 스케일
```ts
if (this.kind === 'walk_dust' || this_kind === 'pot_steam') scale *= .62 + u;
```

### KitchenBellowsFx.ts — 노즐 위치
```ts
const NOZZLE_START_Z = 0.015;
```

### Kitchen34PlayController.ts — leaf 용어 (토마토 토큰)
```ts
function firstIngredientLeaf(node: FoodNode): string | null
```

---

## 5. 결론

- **사이클 8 검증 결과:**
  1. 잎(leaf) 파티클: **미구현** (presets에 없음, codebase의 "leaf"는 재료 토큰)
  2. 파랑 셰프 후방 먼지: **미구현** (`walk_dust`는 걷기 전용)
  3. 바람 선 부착 위치: **확인 필요** (노즐이 어느 오브젝트에 있는지)
  4. 60fps 타이밍: **확인 필요** (dtSec 처리에서 60fps 보정 여부)

- **우선순위:** 🔴 높음 (사이클 1에서 사용자가 명시적으로 요청한 '이펙트' 검증)

---

## 6. 확인 필요 (다음 사이클에서 처리)

1. `Kitchen34InteractiveScene.ts`에서 `KitchenBellowsFx` 생성/부착 위치 확인
2. `Kitchen34PlayController.ts`의 `update(dtSec)` 호출부에서 60fps 보정 여부
3. `reconstructForSeek`의 `snapshot.timeSec` 재동기화 루프 타이밍 검증
4. `Story16StageFx.ts`와 `Story16StagePack.ts`의 스테이지 이펙트가 레퍼런스 05와 대응하는지
