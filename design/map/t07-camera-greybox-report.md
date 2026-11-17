# T07 카메라 프레이밍 및 회색 주방 검수 보고서 (`design/map/t07-camera-greybox-report.md`)

- **작성:** `D — 비주얼 설계 리드` (Gemini) · **협업:** `W` (`KitchenCameraRig.ts`, `KitchenDemoApp.ts`), `E` (`environment-manifest.json`)
- **상태:** `PROVISIONAL` (`T06 / G1` 정식 통합 판정 대기 중; 기술·브라우저 실검수 완료)

## 1. 카메라 프리셋 검증 수치 (`config/camera.json` ↔ `contracts/visual-contract.json`)

| 항목 | `ortho_default` | `persp_comparison_candidate` |
|---|---|---|
| 투영 방식 | `OrthographicCamera` | `PerspectiveCamera` (저왜곡 망원) |
| 내려다보는 각도 (Pitch) | `50.0°` | `50.0°` |
| 수평 방위각 (Yaw) | `35.0°` | `35.0°` |
| 주시점 (`target`) | `(0.0, 0.35, 0.0)` | `(0.0, 0.35, 0.0)` |
| 기본 거리 / FOV | `18.0 u` | `24.5 u` / 동적 `22°~78°` |

## 2. 4개 뷰포트 8모서리 안전 영역 (`boundsMin [-5.45, -0.2, -4.45]` ~ `boundsMax [5.45, 1.65, 4.45]`)

| 뷰포트 | 비율 | 안전 영역 규칙 | 자동화 검증 (`V02`) | 브라우저 실측 |
|---|---|---|---:|---|
| PC 가로 (`1280×720`) | `16:9` | `|NDC x|, |NDC y| < 0.995` | **PASS** | `01`, `02`, `06` 캡처 확인 |
| 태블릿 가로 (`1024×768`) | `4:3` | `|NDC x|, |NDC y| < 0.995` | **PASS** | 프러스텀 자동 보정 |
| 태블릿 세로 (`768×1024`) | `3:4` | 상단 74% (`NDC y > -0.495`), 하단 26% 터치패드 분리 | **PASS** | `04` 캡처 겹침 0건 |
| 소형 모바일 세로 (`390×844`) | `~9:19.5` | 상단 74% (`NDC y > -0.495`), 컨트롤 힌트 자동 축약 | **PASS** | `@media (max-width: 820px)` 적용 |

## 3. 회색 주방 ↔ E 파일럿 주방 좌표 대조 (`?greybox=1`)

- `fixtures/kitchen-grey.json`의 `10×8` 바닥, `grey_north_bank`, `grey_island_left/right`, `grey_chop_board_marker`, `marker_chop_work_point` (`[-1.5, 0.84, -0.42]`), `marker_putdown_target` (`[1.5, 0.80, -0.5]`), `marker_floor_throw_target` (`[1.5, 0.0, 2.0]`)이 E의 GLB 주방 좌표와 동일함을 `?greybox=1` 4인 장면 및 단위 테스트로 확인 완료.
