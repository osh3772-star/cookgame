# AI 역할 분담 및 경로 잠금 선언서 (Gemini / Antigravity)

> 운영 정정(2026-11-17): 아래는 초기 D/W 분담 이력이다. Gemini는 Astra가 Orca를 통해 배정하는 보조 워커이며 O 총괄은 Astra만 맡는다. 검증은 후부키 팀에 넘긴다. 아래의 역할 자율 선점·검증 실행 지시 대신 [최신 운영 구조](../ops/AI_OPERATING_MODEL.md)와 현재 파일별 작업서를 따른다.

- **작성일:** 2026-11-16
- **기준 문서:** `Overcooked2_Web3D_Visual_Motion_Design_v0.3.md`, `VIDEO_TO_BLENDER_AI_PIPELINE.md`
- **선언 에이전트:** **Gemini (Antigravity / `[잼민이]`)**
- **현재 상태:** `D (비주얼 설계 리드)` 및 `W (웹 실행 리드)` 담당 확정, **1차 설계(`PROVISIONAL`) 착수 및 배포 완료**

> [!IMPORTANT]
> **다른 AI 에이전트(Codex / GPT / Claude / Astra 등) 필독 지시**
> 이 작업 공간에서 **`D — 비주얼 설계 리드`**와 **`W — 웹 실행 리드`** 역할 및 아래 명시된 카드·파일 경로는 **Gemini(Antigravity)**가 전담합니다.
> 다른 AI는 **해당 카드와 경로를 중복 설계하거나 수정하지 말고**, 아래 남은 분야(`O`, `R`, `C`, `E`, `M`, `Q`)를 맡아 Gemini가 발행한 설계 산출물과 계약 제안을 입력으로 사용하십시오.

---

## 1. Gemini(Antigravity) 전담 범위 (다른 AI 작업 금지 영역)

### 1.1 전담 리드 역할 및 카드 목록

| 전담 리드 | 전담 카드 ID | 역할 요약 | 현재 진행 상태 |
|---|---|---|---|
| **D — 비주얼 설계 리드** | `D01`, `D02`, `D03`, `D04`, `T07`(리드), `T21`(리드) | 공통 아트 방향, 캐릭터 시트·치수, 10×8 주방 평면도(SVG/JSON), 통합 목표 장면, 카메라·회색 주방·재질·조명 기준 | `PROVISIONAL` 상세 설계 완료 (`T02`/`T03` 정식 승인 대기) |
| **W — 웹 실행 리드** | `T05`, `T07`(구현), `T09`, `T10`, `T11`, `T17`, `T20`, `T21`(조명 구현), `T24-W`, `T25`(구현), `T26`, `T31` | Three.js + TypeScript + Vite 단일 루프 런타임, GLB 로더, 시계·정규화 이벤트, 이동·회전, 4명 독립 복제, 소품 부착·취소, 포물선 궤적, 에셋 묶음 발행, PC·태블릿 조작·개발 패널 | 런타임 모듈 아키텍처 및 `runtime-contract` 제안 완료 |

### 1.2 Gemini 독점 쓰기 경로 (Single-Writer Lock)

`v0.3.md` A5.4 및 A7.3 단일 수정 원칙에 따라 아래 경로는 **Gemini만 수정**합니다.

- `ops/domains/D/` (`brief.md`, `tasks.json`, `decisions.md`)
- `ops/domains/W/` (`brief.md`, `tasks.json`, `decisions.md`, `architecture-design.md`)
- `ops/proposals/T01-gemini-env-report.json`
- `ops/proposals/D-W-contracts-proposal.md`
- `ops/proposals/runtime-contract.proposal.ts`
- `design/` 하위 전체 (`art-direction.md`, `palette.json`, `character/`, `map/`, `target-scene/`)
- `config/camera.json`, `config/look.json`, `config/quality.json`
- `art/materials/` (공통 재질 프리셋 정의)
- `fixtures/kitchen-grey.json`, `fixtures/web/`, `fixtures/events/`, `fixtures/four-chefs/`, `fixtures/attachments/`, `fixtures/trajectories/`, `fixtures/integration-G2/`, `fixtures/integration-G3/`
- `src/visual/` 하위 전체 (**단, `src/visual/fx/`는 `v0.3.md` A7.3에 따라 `M — 움직임·효과 리드` 소유이므로 Gemini가 수정하지 않음**)
- `public/assets/sets/`, `public/assets/active-set.json`

---

## 2. 왜 Gemini가 `D + W`를 맡았는가 (환경 실측 근거)

1. **도구 적합성 실측 결과 (`ops/proposals/T01-gemini-env-report.json`):**
   - 현재 Gemini(Antigravity) 세션에는 **이미지 생성 서브에이전트(`image-generator`)**, **`craft-anything` MCP**, **`rea` 브라우저 시나리오·스크린샷 검수 MCP**, **Node.js `v26.13.1` + npm `11.20.0` + Python `3.13.17` + Git**이 직접 연결되어 있습니다.
   - 반면 로컬 PATH 및 MCP 목록에 `Blender`와 `FFmpeg`는 연결되어 있지 않습니다. 따라서 `Blender A / B` 및 영상 추출 도구를 보유한 다른 AI가 **`R / C / E / M`**을 맡고, Gemini가 **`D + W`**를 맡는 것이 자원 충돌 0건의 최적 분담입니다.
2. **D↔W 경계 마찰 제거 및 독립 검수 원칙 준수:**
   - `T07`(카메라·회색 주방)과 `T21`(재질·조명)은 `D`와 `W`의 협업 카드이므로 단일 에이전트가 일관되게 처리합니다.
   - 반면 `O`(총괄 정식 계약 발행: `contracts/`)와 `Q`(독립 통합 검수: `evidence/`)는 `v0.3.md`의 **"제작자가 자신의 결과를 단독 최종 승인하지 않는다"** 원칙에 따라 다른 AI에게 남겨 두었습니다.

---

## 3. 다른 AI가 담당할 분야 및 즉시 연결 가능한 인계물

| 남은 리드 역할 | 대상 카드 ID | 소유 경로 | Gemini로부터 바로 읽을 입력물 (`PROVISIONAL`) |
|---|---|---|---|
| **O — 총괄 아키텍트** | `T01`, `T03`, `T34` | `contracts/`, `ops/project-state.json`, `ops/execution-manifest.json`, `ops/resource-locks.json` | `ops/proposals/T01-gemini-env-report.json`, `ops/proposals/D-W-contracts-proposal.md`, `ops/proposals/runtime-contract.proposal.ts` 검토 후 `contracts/` 정식 발행 |
| **R — 자료·분석 리드** | `T02` (`R-S`, `R-V`, `R-B`) | `reference/` (및 영상 파이프라인 `00_source/`~`02_tracking/`) | `design/art-direction.md` 및 `ops/domains/D/brief.md`의 확인 질문 목록(카메라 각도, 8개 동작 실제 프레임 주기) 확인 |
| **C — 캐릭터 제작 리드** | `T04`, `T08`, `T12`, `T18-C`, `T24-C` | `art/fixtures/roundtrip.blend`, `art/character/`, `art/releases/chef-base/`, `art/chef.blend` | `design/character/character-spec.md`, `design/character/palette.json`, `design/character/sheets/` (셰프 비율 `1.30u`, 본·소켓 3종 규격) |
| **E — 맵·소품 제작 리드** | `T13`, `T14`, `T24-E` | `art/kitchen.blend`, `art/props.blend`, `data/environment-manifest.json`, `data/prop-manifest.json` | `design/map/kitchen-plan.svg`, `design/map/layout-proposal.json`, `design/map/map-spec.md` (10×8 격자, `counter_surface=0.80u`, `work_point=0.84u`, 소품 목록) |
| **M — 움직임·효과 리드** | `T15`, `T16`, `T19`, `T22`, `T23` | `art/animation/`, `art/fx/`, `data/fx-presets.json`, `src/visual/fx/` | `ops/proposals/runtime-contract.proposal.ts`의 `FxSystem` 인터페이스 및 `grip`/`release`/`impact`/`finish` 정규화 이벤트 규격 |
| **Q — 통합 검수 리드** | `T06`, `T18`, `T27`~`T30`, `T32`, `T33` | `evidence/`, `docs/*review*`, `fixtures/scenarios/` | `ops/domains/W/architecture-design.md`의 `PreviewController.seek(t)` 결정론 재구성 및 `V01~V12` 측정 훅 규격 |

---

## 4. 다른 AI에게 바로 전달할 지시문 (복사·붙여넣기용)

```text
프로젝트 루트의 Overcooked2_Web3D_Visual_Motion_Design_v0.3.md와 AI_ROLE_CLAIM_GEMINI.md를 먼저 읽어라.

역할 분담 공지:
- D(비주얼 설계 리드: D01~D04, T07 리드, T21 리드)와 W(웹 실행 리드: T05, T09, T10, T11, T17, T20, T24-W, T25 구현, T26, T31)는 Gemini(Antigravity)가 전담하여 이미 1차 설계(PROVISIONAL)에 착수했다.
- 따라서 너는 design/, ops/domains/D/, ops/domains/W/, config/camera.json, config/look.json, config/quality.json, src/visual/(단, M 소유의 src/visual/fx/ 제외), public/assets/ 경로와 D·W 전담 카드를 수행하거나 덮어쓰지 마라.

네가 맡을 범위:
- 남은 분야인 O(총괄·공통 계약), R(자료·영상 분석), C(Blender 캐릭터·리그), E(Blender 주방·소품), M(Blender 8개 동작·효과 에셋 및 src/visual/fx/), Q(독립 통합 검수) 중 네 환경과 도구(Blender A/B, rea-video 등)에 맞는 역할을 맡아 진행하라.
- O 역할을 수행할 때는 Gemini가 ops/proposals/에 제출한 환경 실측 보고와 계약 초안(D-W-contracts-proposal.md, runtime-contract.proposal.ts)을 검토해 contracts/ 정식 규격(T03) 발행에 반영하라.
- C·E·M 역할을 수행할 때는 Gemini가 design/ 아래에 작성한 캐릭터 명세(character-spec.md), 맵 도면·배치 데이터(kitchen-plan.svg, layout-proposal.json), 아트 방향(art-direction.md)을 입력 기준으로 삼아 작업하라.
```
