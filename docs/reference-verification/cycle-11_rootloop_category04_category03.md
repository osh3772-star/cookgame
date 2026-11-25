# Reference-Verification — Cycle 11: Root Loop Timing, Category 04 Class, Category 03 Matching

**작성일:** 2026-11-21
**검증 대상:** 사이클 10의 남은 3개 항목 확정
**레퍼런스:** `06_정확한연속프레임`, `04_조리대_소품상세`, `03_캐릭터_각도비교`
**프로젝트 코드:** `src/visual/kitchen/Kitchen34PlayController.ts` (stepTicks, simulation), `build/submissions/kitchen-dlc/1/manifest.json`

---

## 1. 요약

사이클 10의 3개 항목을 확정 검증한다:
1. **60fps 타이밍** — 시뮬레이션 고정 타임스탭 0.25s (4Hz) 확인
2. **category 04** — `w12-salad-equipment-v0.1` DLC 장비셋 품목 확인
3. **category 03** — FK-rig 셰프 10종 vs 레퍼런스 캐릭터 매칭

---

## 2. 상세 검증

### 2.1 60fps 타이밍 — 시뮬레이션 고정 타임스탭

**`Kitchen34PlayController.ts` — stepTicks**
```ts
// line 5498
const dtSec = ticks * 0.25;
if (ticks > 0) {
  this.simulation.tick(ticks);
}

// line 5621-5625
this.tickAccumulatorSec += dtSec;
const wholeTicks = Math.floor(this.tickAccumulatorSec / 0.25);
this.tickAccumulatorSec -= wholeTicks * 0.25;
this.simulation.tick(wholeTicks);
```

**분석:**
- 시뮬레이션은 **0.25초 고정 타임스탭** (4Hz) 사용
- `dtSec = ticks * 0.25` — 각 `ticks` = 0.25초
- `tickAccumulatorSec`는 0.25s 단위로 누적
- `presentationFx.update(dtSec)`도 동일한 `dtSec` 사용

**레퍼런스와 비교:**
- 레퍼런스 `06_정확한연속프레임`: **120장 @ 60fps** (1/60s = 0.0167s)
- 로컬 구현: **0.25s 고정 타임스탭** (4Hz 고정)
- **결론:** 로컬 시뮬레이션은 4Hz, 레퍼런스는 60fps. **직접 대응 불가.** 레퍼런스 프레임과 정확히 매칭하려면 로컬 시뮬레이션 타임스텝 변경 필요.

---

### 2.2 Category 04 — w12-salad-equipment-v0.1 DLC 매핑

**`manifest.json` (top-level)**
```json
{
  "release": "...",
  "specVersion": "...",
  "glb": "...",
  "coordinates": "...",
  "equipment": [...]
}
```

**`equipment` 항목 (전체):**
```
anchor_station_trash_bin
anchor_station_blender
anchor_station_grill
anchor_station_sauce_dispenser
anchor_station_drink_dispenser
blender_pitcher (prop, not station)
```

**레퍼런스와 비교 (04_조리대_소품상세):**
```
f000_찜통조리대_전체.png         → steam cooker (찜통)
f102_찜통조리대_다른위치.png     → steam cooker (다른 위치)
f087_재료함과믹서_전체.png       → ingredient box + mixer
f000_도마칼_상세.png             → cutting board + knife
f102_대나무찜통_상세.png         → bamboo steamer
f000_싱크볼과수전.png             → sink + faucet
```

**결론:** DLC `w12-salad-equipment-v0.1`에는:
- 블렌더 ✅
- 그릴(조리기기) ✅
- 소스 디스펜서
- 드링크 디스펜서
- 쓰레기통

**레퍼런스 04의 5종 중 매핑되는 항목:**
- 찜통 조리대 (steam cooker?) — **미확인** (manifest에 명시적 항목 없음)
- 재료함 (ingredient box?) — **미확인**
- 믹서 (blender) ✅ 존재
- 도마+칼 — **미확인**
- 대나무 찜통 — **미확인**
- 싱크대+수전 — **미확인**

**결론:** DLC에는 블렌더만 명확히 대응. **찜통/재료함/도마/칼/싱크대/수전은 매핑 미확인** — GLTF 파일 내용 확인 필요.

---

### 2.3 Category 03 — FK-rig 셰프 vs 레퍼런스

**`ChefRigLibrary.ts` — CHEF_RIG_IDS (10종)**
```
glasses, squirrel, green_human, yellow_alien,
yellow_panda, brown_cat, green_grandma, monkey, walrus, unicorn
```

**레퍼런스 03과의 대응:**
| 레퍼런스 | 로컬 |
|---|---|
| 파랑 셰프 4방향 | (파랑 셰프) — 에셋셋 (FK-rig 아님) |
| 빨강 셰프 앞/뒤 | (빨강 셰프) — 에셋셋 (FK-rig 아님) |
| 노랑 판다 | `yellow_panda` ✅ 존재 |
| 초록 셰프 | `green_grandma` (할머니) ⚠️ 형태 불일치 가능 |

**결론:**
- `yellow_panda` ✅ 레퍼런스 노랑 셰프 해당 가능성 높음
- `green_grandma` ⚠️ 레퍼런스 초록 셰프와 **형태 차이 가능** (할머니 vs 셰프)
- 파랑/빨강 셰프는 FK-rig가 아닌 기존 에셋셋

---

## 3. 검증 결과 (사이클 11)

| 항목 | 검증 결과 | 판정 |
|---|---|---|
| 60fps 타이밍 | 시뮬레이션 0.25s 고정 타임스탭 (4Hz) | 불일치 |
| Category 04 매핑 | 블렌더만 명확, 나머지는 미확인 | 미확인 |
| Category 03 매칭 | yellow_panda ✅, green_grandma ⚠️, blue/red 미확인 | 부분 일치 |

---

## 4. 결론

- **사이클 11 검증 결과:**
  1. 60fps 타이밍: **불일치** — 로컬은 4Hz 고정 타임스탭, 레퍼런스는 60fps
  2. category 04: **미확인** — 블렌더만 명확, 나머지는 GLTF 확인 필요
  3. category 03: **부분 일치** — yellow_panda ✅, green_grandma ⚠️

- **우선순위:** 🔴 높음 (사이클 1·3·4·5·6의 핵심 미해결 항목)

---

## 5. 남은 검증 (사이클 12 후보)

1. **60fps**: 시뮬레이션 타임스탭 0.25s가 레퍼런스 60fps와 불일치 — 변경 필요 여부 결정
2. **category 04**: `w12-salad-equipment-v0.1` GLB 파일 내용 확인 (찜통, 도마, 칼, 싱크, 수전)
3. **category 03**: 레퍼런스 03 프레임과 로컬 셰프 모델 시각적 대응 확인 (이미지 비교)
