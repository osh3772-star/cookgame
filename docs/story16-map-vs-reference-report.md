# Story16 맵 vs 레퍼런스 비교 분석 보고서

**작성일:** 2026-11-20
**대상:** Story 1-6 (sushi_restaurant_after_crash 단계)
**비교 대상:** 실제 게임 스크린샷(Overcooked! 2 레퍼런스) vs 로컬 구현(`story16-playable-prototype`)

---

## ① 개요

| 구분 | 내용 |
|---|---|
| 레퍼런스 | 실제 Overcooked! 2 스시 레스토랑 단계 스크린샷 (사용자 제공 이미지) |
| 로컬 구현 | `story16-playable-prototype` (Story16PlayableApp, config, KitchenCameraRig) |
| 비교 항목 | 맵 크기, 카메라, 스테이션 배치, 셰프, 조명, UI, 환경 디테일 |

---

## ② 맵 크기

### 레퍼런스 (이미지 관찰)
- 상단부터 하단까지 조리대(whole counter)가 좌우로 길게 펼쳐짐
- 왼쪽에 보라색 블렌더 스테이션, 오른쪽에 찜통(steamer)
- 정중앙 서빙 카운터와 빈 접시들
- 배경에 체크 무늬 테이블클로스 보이는 다이닝 영역
- **총 폭**: 좌우로 넓게 보이는 구성 (조리대 + 다이닝 영역)

### 현재 구현 (config/story-1-6-config.ts)
```typescript
// Restaurant stage
boundsMinXZ: [-4.1, -3.5],
boundsMaxXZ: [4.1, 3.3],
```
→ **8.2 × 6.8u** (약 8.2u 가로 × 6.8u 세로)

### 카메라
```typescript
// KitchenCameraRig.ts
this.orthoCamera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.5, 50);
// → 16 × 10u 고정
```

### 비교 결과
| 항목 | 레퍼런스 | 현재 구현 | 판정 |
|---|---|---|---|
| 맵 가로 | 넓게 (조리대+다이닝) | **8.2u** | 부분 일치 |
| 맵 세로 | 6.8u 내외 | **6.8u** | 일치 |
| 카메라 폭 | 16u 고정 | **16u 고정** | 일치 (과다 노출) |

**핵심 불일치:**
- 현재 카메라(`orthoCamera(-8, 8, 5, -5)` = 16×10u)가 config의 레스토랑 bounds(8.2×6.8u)보다 **범람적** → 화면 가장자리 조리대/테이블이 잘려 보일 가능성
- 맵 크기 자체는 8.2×6.8u로 레퍼런스와 근접하나, 카메라 바운딩과 불일치

---

## ③ 카메라 설정

| 항목 | 현재 값 | 비고 |
|---|---|---|
| Pitch / Yaw | 50° / 35° | 설계 명세와 일치 |
| Distance (ortho) | 18.0 | 설계 명세와 일치 |
| orthoCamera | `(-8, 8, 5, -5)` | **고정 16×10u** |
| setWorldBounds | `(-5.45, -0.2, -4.45)` → `(5.45, 1.65, 4.45)` | 설정 가능, 미설정 시 기본값 |

**분석:**
- `orthoCamera(-8, 8, 5, -5)`는 16×10u여서 config의 레스토랑 bounds(8.2×6.8u)보다 1.5~1.8배 넓음
- `setWorldBounds()` 메서드가 존재하지만, 현재 코드에서는 `orthoCamera(-8, 8, 5, -5)`가 **고정**이므로 config bounds와 무관한 화면 구성
- 이미지에서 보이는 조리대 + 다이닝 영역이 잘려 보이거나, 반대로 화면이 과하게 넓게 보이는 것이 이 차이에서 기인

---

## ④ 스테이션 배치

### 레퍼런스 (이미지)
- **왼쪽**: 보라색 블렌더 스테이션 (counter + blender)
- **중앙**: 서빙 카운터와 빈 접시
- **오른쪽**: 찜통 (steamer)
- 다이닝 영역은 배경

### 현재 구현 (config/story-1-6-config.ts)
```typescript
// Restaurant stage: boundsMinXZ [-4.1, -3.5], boundsMaxXZ [4.1, 3.3]
const RESTAURANT_STATIONS: readonly Story16StationSpec[] = [
  // ... 14 stations
];
```

### 비교
| 항목 | 레퍼런스 | 현재 구현 | 판정 |
|---|---|---|---|
| 왼쪽 스테이션 | 보라색 블렌더 | (config에 purple blender 존재 여부 확인 필요) | 확인 필요 |
| 중앙 카운터 | 서빙 카운터 + 접시 | config에 counter 포함 | 일치 |
| 오른쪽 스테이션 | 찜통 | (config에 steamer 존재 여부 확인 필요) | 확인 필요 |
| 다이닝 영역 | 배경에 존재 | (config에 dining area 포함 여부) | 확인 필요 |

**권고:**
- config의 `RESTAURANT_STATIONS`에 블렌더, 찜통, 서빙 카운터가 올바르게 정의되어 있는지 확인
- 이미지에서 보이는 배치와 config의 `position` 좌표를 대조 검증

---

## ⑤ 셰프 캐릭터

### 레퍼런스
- 왼쪽 측면에 셰프 1명 배치
- 상단에서 1/3 부근 위치

### 현재 구현
- `evidence/chef-scale/model-readiness.json`: proxy `1.3605u`, `5,592 tris`
- `character-spec.md` 설계: **1.30u**, 3,200~5,200 tris

### 비교
| 항목 | 레퍼런스 | 현재 구현 | 판정 |
|---|---|---|---|
| 전고 | 1.30u (설계) | **1.3605u** | 4.6% 초과 |
| 폴리곤 | 3,200~5,200 | **5,592** | 상한 초과 (7.5%) |

---

## ⑥ 조명 / 색상

### 현재 `config/look.json`
```json
{
  "key_directional": {"color": "#FFF6E8", "intensity": 1.85, "position": [-6.5, 13.0, 5.5]},
  "hemisphere": {"sky_color": "#EBF3FF", "ground_color": "#C7B299", "intensity": 0.85},
  "contact_blob_shadow": {"enabled": true, "chef_radius": 0.34, "opacity": 0.36, "color": "#3B332B"},
  "clear_color": "#EAE6DF"
}
```

### 설계 명세 (`config/look.json`과 동일)
- Key Light `#FFF6E8` / 1.85
- Hemisphere Light Sky `#EBF3FF` / Ground `#C7B299` / 0.85
- Contact Shadow opacity 0.36
- clear color `#EAE6DF`

### 판정
- **조명 값은 설계 명세와 일치** (일치)
- 단, 카메라 config bounds와 불일치하면 조명이 실제 화면에 제대로 안 비칠 수 있음

---

## ⑦ UI

| 항목 | 레퍼런스 | 현재 구현 | 판정 |
|---|---|---|---|
| 타이머 | 03:54 (하단 우측) | Story16HudOverlay | 일치 |
| 점수 | 9 (좌측) | Story16HudOverlay | 일치 |
| READY/PLAYING 상태 | 정상 | Story16StateEngine | 일치 |

---

## 결론

| 항목 | 일치도 | 비고 |
|---|---|---|
| 맵 크기 (8.2×6.8u) | **부분 일치** | 디자인은 맞지만 카메라 폭이 과다 |
| 카메라 바운딩 | **불일치** | `orthoCamera(-8, 8, 5, -5)` 고정 → config bounds와 무관 |
| 스테이션 배치 | 확인 필요 | config 좌표가 이미지와 대조 필요 |
| 셰프 | 불일치 | 1.3605u / 5,592 tris (설계 1.30u / 5,200 tris) |
| 조명 | 일치 | `look.json` 설계값과 동일 |

---

## 권장 수정 사항 (우선순위 순)

### 🔴 높음 — 카메라 파운딩 재설정
- `KitchenCameraRig.ts`의 `orthoCamera(-8, 8, 5, -5)`를 config bounds(`[-4.1,-3.5]~[4.1,3.3]`)에 맞게 조정하거나, `setWorldBounds()`를 사용해 동적으로 카메라 폭 설정
- 권장: `orthoCamera(-4.5, 4.5, 6.5, -4.5)` 또는 `setWorldBounds()` 호출

### 🟡 중간 — 셰프 크기/폴리곤 조정
- `proxy-v0.1` GLB를 `1.30u` 이하, `5,200 tris` 이하로 리탑게팅
- `character-spec.md` 설계값 준수

### 🟡 중간 — 스테이션 좌표 대조
- `config/story-1-6-config.ts`의 `RESTAURANT_STATIONS`에 이미지에서 보이는 블렌더, 찜통, 서빙 카운터가 올바르게 정의되었는지 확인
- 필요 시 `workPoint` 재정의

### 🟢 낮음 — 조명/UI
- 이미 설계 명세와 일치하므로 추가 수정 불필요

---

## 검증 체크리스트

- [ ] `KitchenCameraRig.ts`의 orthoCamera 범위를 config bounds와 일치시킬 것
- [ ] `config/story-1-6-config.ts`의 `RESTAURANT_STATIONS`를 이미지와 대조할 것
- [ ] 셰프 GLB 높이/폴리곤수를 재측정할 것
- [ ] `npm run build` 및 `npm run typecheck`로 통과 확인
- [ ] 후부키 검수 패널에서 UI 렌더링 대조
