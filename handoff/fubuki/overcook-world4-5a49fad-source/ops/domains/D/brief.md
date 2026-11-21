# D 분야 브리프 — 비주얼 설계 리드 (Visual Design Lead)

- **담당 에이전트:** Gemini (Antigravity)
- **규격 버전:** `v0.3-provisional-1`
- **현재 단계:** 1차 선행 설계 완료 (`PROVISIONAL` — `T02` 참고 자료 배포본 및 `T03` 정식 공통 계약 확정 시 정식 배포본으로 승격)

## 1. 완성할 결과 (사용자에게 보일 모습)

50도 내려다보는 고정 직교(또는 저왜곡 원근) 카메라 한 화면 안에 `10 × 8` 규격의 **테스트 주방 A** 전체가 들어온다. 큰 머리와 벙어리장갑 형태의 큰 손을 가진 SD 셰프(기본형 1종, 고대비 4색 변형)가 밝은 상판과 입체감 있는 측면 명암을 가진 조리대 사이를 이동하며, 작은 태블릿 화면에서도 **손·칼·도마·접시·재료(통째/손질됨)**의 접촉 순간이 배경 무늬나 그림자에 묻히지 않고 명확히 읽힌다.

## 2. 책임 카드 및 산출물 매핑

| 카드 ID | 산출물 경로 | 상태 | 수신 팀 |
|---|---|---|---|
| `D01` | `design/art-direction.md`, `design/palette.json` | `PROVISIONAL` 설계 완료 | C, E, M, W, Q |
| `D02` | `design/character/character-spec.md`, `design/character/palette.json`, `design/character/sheets/` | `PROVISIONAL` 설계 완료 | C, M |
| `D03` | `design/map/kitchen-plan.svg`, `design/map/layout-proposal.json`, `design/map/map-spec.md` | `PROVISIONAL` 설계 완료 | E, W, Q |
| `D04` | `design/target-scene/target-scene-spec.md`, `design/target-scene/` | `PROVISIONAL` 설계 완료 | C, E, M, W, Q |
| `T07` | `config/camera.json`, `fixtures/kitchen-grey.json` (W와 공동) | `PROVISIONAL` 프리셋 설계 완료 (`T06` 왕복 후 브라우저 검증 예정) | C, E, M, W, Q |
| `T21` | `config/look.json`, `art/materials/material-presets.json` | `PROVISIONAL` 프리셋 설계 완료 (`T12~T14` 자산 입고 후 웹 실측 조정) | C, E, W, Q |

## 3. 타 팀(`R`, `O`, `C`, `E`, `M`)에 요청하는 확인 항목

1. **`O (총괄)` 요청:** `ops/proposals/D-W-contracts-proposal.md`의 단일 초기 고정 치수(셰프 전고 `1.30u`, 조리대 상판 `0.80u`, 도마 작업점 `0.84u`, 카메라 Pitch `50°` / Yaw `35°`)를 `T03`의 `contracts/visual-contract.json` 초안으로 채택 검토 요청.
2. **`R (자료·분석)` 요청 (`T02`):** 참고 영상 확보 시 ① 원작 카메라가 순수 직교에 가까운지 저-FOV 원근인지, ② 조리대 높이 대비 셰프 어깨·손 높이 비율을 측정해 공유 요청 (미확보 시 현 제안값 유지, `UNMEASURED` 표기).
3. **`C (캐릭터 제작)`·`M (움직임)` 요청:** `design/character/character-spec.md`의 `carry_socket` 위치(`chest` 기준 전방 `+0.34u`)와 큰 손 직경(`0.16u`)이 모델링·접촉 자세에 적합한지 확인 요청.
4. **`E (맵·소품 제작)` 요청:** `design/map/layout-proposal.json`의 격자 좌표 및 남·동쪽 개방형 낮은 경계 림(`0.15u`) 규격 확인 요청.
