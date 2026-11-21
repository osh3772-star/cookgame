# 공통 규격 초안 제안서 (`D`·`W` → `O` 총괄 제출용)

- **제안 ID:** `PROP-DW-001`
- **제출 리드:** `D — 비주얼 설계 리드` & `W — 웹 실행 리드` (Gemini / Antigravity)
- **수신 리드:** `O — 총괄 아키텍트` (`T03` 정식 `contracts/` 발행용)
- **규격 상태:** `PROVISIONAL` (`v0.3.md` 부록 E 기반 구체화, `O` 검토·확정 전까지 `contracts/`에 직접 쓰지 않음)

---

## 1. `contracts/visual-contract.json` 반영 제안값

`v0.3.md` 부록 E2의 범위를 작업자 간 불일치가 없도록 단일 수치로 고정 제안한다.

| 항목 | 제안 고정값 (`PROVISIONAL`) | 비고 |
|---|---|---|
| 웹 좌표계 | 오른손 좌표계, `+Y` Up, 캐릭터 정면 `+Z` | Three.js 표준 |
| Blender 제작 좌표계 | `+Z` Up, 캐릭터 정면 `-Y`, `1m = 1 unit` | glTF exporter `+Y Up` 켜고 내보낸 뒤 추가 회전 금지 |
| 주방 격자 | `10 × 8` units (`X: -5.0..+5.0`, `Z: -4.0..+4.0`), `1 tile = 1.0u` | 월드 원점 `(0, 0, 0)` = 주방 바닥 중앙 |
| 셰프 전고 / 충돌 반경 | 전고 `1.30u` (머리·몸통 `1.05u` + 모자 `0.25u`), 원점 `(0,0,0)` 발밑 중앙, 원형 충돌 반경 `0.32u` | `v0.3` 범위 `1.2~1.4u` 중앙값 |
| 조리대 모듈 / 작업점 | 모듈 `1.0 × 1.0u`, 상판 `counter_surface Y = 0.80u`, 도마 위 `work_point Y = 0.84u` | `v0.3` 범위 `0.75~0.85u` 중앙값 |
| 카메라 기본 프리셋 | `OrthographicCamera`, Pitch `50°` (수평 기준 하향), Yaw `35°` (남동→북서 시선), 타깃 `(0, 0.35, 0)` | `T07`에서 저왜곡 원근(`FOV 28°`)과 비교 검증 |
| 조상 Scale 규칙 | `ActorRoot` ~ 모든 본 ~ 소켓 경로 `scale = [1, 1, 1]` 엄수 | `Object3D.attach()` 및 행렬 정합 보장 |

---

## 2. `contracts/socket-contract.json` 반영 제안값

| 소켓/기준점 이름 | 소유 대상 | 부모 본/노드 | 로컬 위치 `(x, y, z)` (Web Y-up 기준, `PROVISIONAL`) | 로컬 회전 `[x,y,z,w]` | 용도 |
|---|---|---|---|---|---|
| `hand_r_socket` | 셰프 리그 (`C`) | `hand.R` | `(0.00, -0.02, 0.06)` | `[0, 0, 0, 1]` | 칼(`knife`) 등 한 손 도구 부착 |
| `carry_socket` | 셰프 리그 (`C`) | `chest` | `(0.00, 0.02, 0.34)` | `[0, 0, 0, 1]` | 접시·냄비·재료 양손 운반 단일 기준점 |
| `hat_pivot` | 셰프 리그 (`C`) | `head` | `(0.00, 0.43, 0.00)` | `[0, 0, 0, 1]` | 웹 보조 모자 흔들림 회전 전용 |
| `counter_surface` | 조리대 (`E`) | 모듈 루트 | `(0.00, 0.80, 0.00)` | `[0, 0, 0, 1]` | 일반 소품 안착 기준면 |
| `work_point` | 도마 조리대 (`E`) | 모듈 루트 | `(0.00, 0.84, 0.08)` | `[0, 0, 0, 1]` | 썰기 접촉 및 통재료↔잘린재료 교체점 |

---

## 3. `contracts/clip-contract.json` 초기 타이밍 및 정규화 이벤트 제안값

원작 영상 실측(`T02`) 전 초기 구현·검증용 제안값(`reference_status: "UNMEASURED"`, `PROVISIONAL`)이다.

| 클립 이름 | 반복(`loop`) | 초기 길이 제안(`durationSec`) | 이동 트랙 | 필수 정규화 이벤트 (`u ∈ [0, 1]`) |
|---|---|---|---|---|
| `idle` | `true` | `1.50` | 금지 (`in_place`) | 없음 |
| `walk` | `true` | `0.60` | 금지 (`in_place`) | (선택) 발 접지 `footstep_l: 0.25`, `footstep_r: 0.75` → 걷기 먼지 트리거 보조 |
| `carry_idle` | `true` | `1.50` | 금지 (`in_place`) | 없음 |
| `carry_walk` | `true` | `0.64` | 금지 (`in_place`) | (선택) `footstep_l: 0.25`, `footstep_r: 0.75` |
| `pickup` | `false` | `0.24` | 금지 (`in_place`) | `grip: 0.45`, `finish: 1.00` |
| `putdown` | `false` | `0.24` | 금지 (`in_place`) | `release: 0.45`, `finish: 1.00` |
| `chop` | `true` | `0.32` | 금지 (`in_place`) | `impact: 0.55` (주기마다 1회 칼 접촉·조각 FX) |
| `throw` | `false` | `0.30` | 금지 (`in_place`) | `release: 0.50` (포물선 출발), `finish: 1.00` |

---

## 4. `contracts/runtime-contract.ts` 제안 파일

TypeScript 모듈 간 정적 타입 계약 전체 본문은 같은 폴더의 `ops/proposals/runtime-contract.proposal.ts`에 작성 완료하였다. 특히 `M` 리드가 `src/visual/fx/`를 단독 구현할 수 있도록 `IFxSystem`, `FxEmitRequest`, `FxKind` 인터페이스를 명확히 분리했다.
