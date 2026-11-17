# 통합 목표 장면 및 색·명암·조명 기준 (`D04` & `T07`·`T21` — `PROVISIONAL`)

- **문서 소유:** `D — 비주얼 설계 리드` (Gemini / Antigravity)
- **상태:** `PROVISIONAL` (`T07` 회색 주방 카메라 검증 완료 후 정식 승인 전환)
- **참고 목표 이미지:** `design/target-scene/target_scene_provisional_v0.1.png`
- **연동 설정 파일:** `config/camera.json`, `config/look.json`, `art/materials/material-presets.json`

> [!CAUTION]
> **목표 이미지 해석 주의 (`v0.3.md` D04 완료 기준 준수)**
> `target_scene_provisional_v0.1.png`는 색온도·베벨 하이라이트·접촉 그림자·캐릭터/배경 분리도를 정의한 **시각 목표 이미지**이며, 실제 브라우저에서 실행된 게임 캡처 화면으로 표현하지 않는다.
> 또한 콘셉트 이미지 내 타일 개수나 보조 칼 묘사는 분위기 표현이며, **정확한 타일 수(`10 × 8`), 북쪽 10칸 연속 조리대(`N0~N9`), 도마 위 칼 1개 배치는 `design/map/layout-proposal.json`이 우선한다.**

---

## 1. 카메라 프레이밍 및 뷰포트 반응형 규칙 (`T07` 기준)

1. **기본 카메라 (`OrthographicCamera`):**
   - `target`: `(0.0, 0.35, 0.0)`
   - `pitchDeg`: `50.0°` (수평면 기준 내려다보는 각도)
   - `yawDeg`: `35.0°` (남동쪽 `+X, +Z` 방향에서 원점을 바라봄; 비교 범위 `30°~45°`)
   - 카메라 거리 `distance`: `18.0u` → 카메라 월드 위치:
     $$(x, y, z) = (0 + 18 \cos 50^\circ \sin 35^\circ,\; 0.35 + 18 \sin 50^\circ,\; 0 + 18 \cos 50^\circ \cos 35^\circ) \approx (6.64,\; 14.14,\; 9.48)$$
2. **비교 후보 카메라 (`PerspectiveCamera`):**
   - `fov`: `28.0°` (낮은 원근 왜곡 망원 시점), 같은 시선 각도에서 거리를 조정해 `10 × 8` 바닥 외곽 크기를 직교 카메라와 일치시켜 `T07`에서 시각 비교 수행.
3. **가로·세로 화면 잘림 방지 수식 (`V02`, `T26`):**
   - 주방 바운딩 볼륨 `X ∈ [-5.4, +5.4], Y ∈ [-0.2, +1.6], Z ∈ [-4.4, +4.4]`의 8개 꼭짓점을 카메라 뷰 공간으로 투영해 `halfWidthReq`, `halfHeightReq`를 계산한다.
   - 가로 화면(`aspect >= 1.0`): 상하좌우 `10%` 여백 확보.
   - 세로 화면(`aspect < 1.0`, 모바일/태블릿 세로): 하단 `26%` 영역을 가상 패드·버튼 전용 안전 영역으로 분리하고 상단 `74%` 뷰포트 중앙에 주방 전체가 잘리지 않게 직교 `zoom` / `top·bottom`을 재계산한다.

---

## 2. 조명 및 그림자 레시피 (`T21` 기준 — `config/look.json`)

`B11` 성능 예산("실시간 그림자는 주요 광원 1개부터 시작")을 지키면서 `target_scene_provisional_v0.1.png`의 따뜻한 입체감을 재현하는 3요소 조명 구성이다.

| 광원 / 요소 | 타입 | 색상 / 강도 | 방향 / 설정 | 시각적 역할 |
|---|---|---|---|---|
| **Key Light (주 광원)** | `DirectionalLight` | `#FFF6E8` / `1.85` | 위치 `(-6.5, 13.0, 5.5)` → 원점 (좌상단 전방 광원) | 상판(`윗면`)을 밝게 비추고 조리대 우측·북동쪽에 부드러운 입체 그림자 형성 |
| **Sky / Ground Fill** | `HemisphereLight` | Sky `#EBF3FF` / Ground `#C7B299` / `0.85` | 수직 `+Y` | 그림자 내부가 검게 죽어 검은 신발·칼자루가 묻히는 현상 방지 |
| **Contact Shadow** | 단일 그림자 맵 (`1024²` high / `512²` low) + 발밑/소품 AO 원판 보조 | 감광 강도 `0.38` | `shadow.bias = -0.0004`, `normalBias = 0.02`, 프러스텀 `[-7, 7, -7, 7]` | 셰프 발과 조리대 위 접시·도마가 표면에서 뜨지 않도록 접지감 고정 |

---

## 3. 톤매핑 및 색공간 정합 (`Blender ↔ Three.js`)

- `renderer.outputColorSpace = THREE.SRGBColorSpace`
- `renderer.toneMapping = THREE.ACESFilmicToneMapping` (또는 `NeutralToneMapping` 비교 후 색 채도 보존이 우수한 `NeutralToneMapping`, `toneMappingExposure = 1.05` 기본 채택 — ACES로 인한 노란색/빨간색 채도 저하 방지!)
- 모든 베이스컬러 텍스처는 `texture.colorSpace = THREE.SRGBColorSpace`, 거칠기/메탈니스 텍스처는 `NoColorSpace`(Linear)로 엄격히 구분한다.
