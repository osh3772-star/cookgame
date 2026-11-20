# D 분야 본편 1-6 비주얼·명암·가독성 기준서 (`story-1-6-visual-spec.md`)

- **작성일 (KST):** 2026-11-17
- **담당:** `Gemini (Lead D)`
- **상태:** `PROVISIONAL` (`G1 PASSED` 수신 및 기존 `D/T07` · `D04` 컴포넌트 `ACCEPTED` 승격 완료, 스토리 1-6 정식 에셋 `Astra E/M` 검수 대기)

---

## 1. 4단계 배경·무드 전환 대비 기준

| 단계 (`Story16StageId`) | 배경색 (`scene.background`) | 바닥/환경 포인트 | 안전장치 (`D` 검수 기준) |
|---|---|---|---|
| `balloon` (`163232`) | `#4a90d9` (맑은 하늘) | 목재 곤돌라 `#c69966` + 중앙 버너 `#fb923c` | 셰프 모자(`#ffffff`)·팀 의상(`#2B6CB0`)·재료 색 대비 유지 |
| `balloon_storm` (`163240`) | `#4a5568` (먹구름 폭풍) | 좌측 도마 섬 내측 이동(`x: -2.4 -> -1.1`) + 3코너 불꽃 | 먹구름 배경 속 셰프 윤곽·비/바람 사선·화재 발광 분리 |
| `descent` (`163254`) | `#64748b` (구름 낙하) | 하단 구름 컬럼 원반(`opacity 0.32`) + 곤돌라 흔들림 | 상단 HUD 기존 샐러드 + 새 오이 초밥 카드 시인성 보존 |
| `sushi_restaurant_after_crash` (`163303`) | `#1f2937` (착지 후 야간 식당) | 회색 타일 `#9ca3af` + 파손 목재 잔해 + `#38bdf8` NEGI SUSHI 네온 | 어두운 배경 대비 작업대 상판·접시·오염 접시(`dirty_plate`) 즉시 식별 |

---

## 2. 재료·접시·오염 접시 가독성 구분

1. **초록 계열 재료 2종 혼동 방지:**
   - **손질 양상추 (`lettuce`):** 옅은 연두 잎형 덩어리(`#48bb78`)
   - **손질 오이 (`cucumber`):** 짙은 청록 껍질 슬라이스(`#2f855a` / `#68d391`) 3단 디스크 배치
2. **오염 접시(`dirty_plate`) vs 빈 접시(`plate`) 구분:**
   - 빈 접시는 순백 도자기(`#f5f4f0`)로 유지하고, 반납된 오염 접시는 갈색 얼룩 패치(`#78350f` / `#92400e`)를 올려 싱크대 설거지(`C` 2타) 필요 상태를 즉시 판별할 수 있게 한다.
3. **도마 칼 파지 가독성:**
   - 썰기(`chop`) 중에는 `chef_1`의 `hand_r_socket`에 `knife` 메쉬를 장착해 맨손 모션과 썰기 모션을 구분한다.

---

## 3. 기존 `D04` · `T07` 승격 완료 상태

- `O`의 `G1 PASSED`(`2026-11-17T12:38:22+09:00`, `ops/project-state.json`) 및 `Q`의 `T06`(`ops/runs/Q/T06/1/result.json`) 정식 수락을 확인한 뒤, `D`는 [T07 result.json](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/ops/runs/D/T07/1/result.json) · [D04 result.json](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/ops/runs/D/D04/1/result.json) 및 [tasks.json](file:///c:/Users/eric5/OneDrive/Desktop/오버쿡/ops/domains/D/tasks.json)을 `ACCEPTED`로 전환해 후부키 `C/T08`을 공식 해금함.
