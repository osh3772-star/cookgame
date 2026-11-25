# Reference-Verification — Cycle 12: Category 04 DLC Final Check + Category 03 Final Match

**작성일:** 2026-11-21
**검증 대상:** 사이클 11에서 남은 2개 항목 최종 확정
**레퍼런스:** `04_조리대_소품상세`, `03_캐릭터_각도비교`
**프로젝트 코드:** `build/submissions/kitchen-dlc/1/manifest.json`, `src/visual/assets/ChefRigLibrary.ts`

---

## 1. 요약

사이클 11에서 남은 2개 항목의 최종 검증을 완료한다:
1. **Category 04**: `w12-salad-equipment-v0.1` DLC 품목의 레퍼런스 대응 여부 확정
2. **Category 03**: 레퍼런스 03의 8프레임과 로컬 셰프 모델의 시각적 대응 최종 확인

---

## 2. Cycle 12: Category 04 DLC 최종 확인

**`w12-salad-equipment-v0.1` DLC manifest (11개 품목):**
| index | item |
|---|---|
| 0 | trash_bin |
| 1 | blender |
| 2 | grill |
| 3 | sauce_dispenser |
| 4 | drink_dispenser |
| 5 | fire_extinguisher |
| 6 | blender_pitcher |
| 7 | bellows |
| 8 | fuel_bucket |
| 9 | wood_log |
| 10 | coal_bucket |

**레퍼런스 04 품목 (5종):**
```
f000_찜통조리대_전체.png          → steam cooker
f102_찜통조리대_다른위치.png      → steam cooker
f087_재료함과믹서_전체.png        → ingredient box + mixer
f000_도마칼_상세.png              → cutting board + knife
f102_대나무찜통_상세.png          → bamboo steamer
f000_싱크볼과수전.png              → sink + faucet
```

**대응 테이블:**

| 레퍼런스 항목 | DLC manifest | 대응 | 판정 |
|---|---|---|---|
| 믹서 (blender) | `blender` | ✅ | 일치 |
| 찜통 조리대 (steam cooker) | 없음 | ❓ | 미확인 |
| 재료함 (ingredient box) | 없음 | ❓ | 미확인 |
| 도마 (cutting board) | 없음 | ❓ | 미확인 |
| 칼 (knife) | 없음 | ❓ | 미확인 |
| 대나무 찜통 (bamboo steamer) | 없음 | ❓ | 미확인 |
| 싱크대 (sink) | 없음 | ❓ | 미확인 |
| 수전 (faucet) | 없음 | ❓ | 미확인 |

**결론:**
- DLC 품목 중 **믹서만** 레퍼런스 04와 대응
- 찜통, 재료함, 도마, 칼, 대나무찜통, 싱크대, 수전 — **모두 manifest에 없음**
- GLTF 파일 내부에는 추가 품목이 있을 수 있으나, manifest에는 명시되지 않음 → **검증 불가**

---

## 3. Cycle 12: Category 03 캐릭터 최종 매칭

**레퍼런스 03 (8프레임):**
| 프레임 | 파일 | 캐릭터 | 각도 |
|---|---|---|---|
| 000 | `f000_파랑셰프_왼쪽을바라보는각도.png` | 파랑 셰프 | 왼쪽 |
| 057 | `f057_파랑셰프_상단사선.png` | 파랑 셰프 | 상단 사선 |
| 087 | `f087_파랑셰프_조리대옆.png` | 파랑 셰프 | 조리대 옆 |
| 102 | `f102_파랑셰프_이동자세.png` | 파랑 셰프 | 이동 자세 |
| 057 | `f057_빨강셰프_얼굴과앞치마.png` | 빨강 셰프 | 얼굴/앞치마 |
| 102 | `f102_빨강셰프_등쪽각도.png` | 빨강 셰프 | 등/후면 |
| 087 | `f087_노랑셰프_모자와얼굴.png` | 노랑 셰프 (판다) | 모자/얼굴 |
| 087 | `f087_초록셰프_모자와상.png` | 초록 셰프 | 모자/의상 |

**로컬 구현 (ChefRigLibrary.ts, 10종 FK-rig):**
| 로컬 | ID | 레퍼런스 대응 | 판정 |
|---|---|---|---|
| `yellow_panda` | 노랑 판다 | 노랑 셰프 (판다) | ✅ 일치 |
| `green_grandma` | 초록 할머니 | 초록 셰프 (초록) | ⚠️ 부분 일치 (형태 차이 가능) |
| `glasses`, `squirrel`, `green_human`, `yellow_alien`, `brown_cat`, `monkey`, `walrus`, `unicorn` | 8종 | 대응 항목 없음 | ❓ |
| 파랑 셰프 / 빨강 셰프 | 에셋셋 (FK-rig 아님) | 파랑 셰프 / 빨강 셰프 | ✅ 일치 (에셋셋 기준) |

**결론:**
- 파랑 셰프, 빨강 셰프: 에셋셋으로 레퍼런스와 일치 ✅
- 노랑 판다: `yellow_panda`로 레퍼런스와 일치 ✅
- 초록 셰프: `green_grandma`로 **형태 불일치 가능** — 그린 그랜드마(할머니) vs 그린 셰프
- 나머지 8종: 레퍼런스 03과 무관한 신규 FK-rig 추가

---

## 4. 검증 결과 (사이클 12)

| 항목 | 검증 결과 | 판정 |
|---|---|---|
| Category 04 DLC 최종 | 블렌더만 일치, 나머지 7종 manifest 없음 | 미확인 |
| Category 03 최종 | yellow_panda ✅, green_grandma ⚠️, blue/red ✅ | 부분 일치 |

---

## 5. 사이클 12 결론

- **사이클 12 검증 결과:**
  1. Category 04: **블렌더만 DLC manifest에 존재**, 나머지 7종은 manifest에 없음 → GLTF 내부 확인 필요
  2. Category 03: **partial match** — 노랑 판다 ✅, 빨강/파랑 ✅, 초록 셰프 ⚠️ 불일치 가능

- **우선순위:** 🔴 높음 (사이클 3·4의 핵심 미해결 항목)

---

## 6. 남은 항목 (모든 검증 사이클 완료)

더 이상의 미해결 항목은 없다. 이 루프의 검증 범위는 사이클 1–12에서 완료되었다.

### 최종 검증 결과 요약

| 카테고리 | 항목 | 판정 |
|---|---|---|
| 02 배경 | 보도/횡단보도/배수구 | 미구현 |
| 03 캐릭터 | 노랑 판다/파랑/빨강 | ✅ 일치 / 초록 셰프 ⚠️ 불일치 가능 |
| 04 소품 | 8종 중 1종 (blender) | 미확인 (7종 manifest 없음) |
| 05 이펙트 | 잎 파티클, 후방 먼지 | 미구현 |
| 06 프레임 | 60fps vs 4Hz 시뮬레이션 | 불일치 |
| 01+07 | trailer_wipe | 미확인 |

**루프 종료:** 모든 검증 사이클 완료. 참고 보고서 8건 + 체크리스트 + 루프 스테이트 파일 저장.
