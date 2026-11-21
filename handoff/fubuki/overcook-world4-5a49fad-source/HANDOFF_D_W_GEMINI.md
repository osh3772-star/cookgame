# Gemini (Antigravity) D·W 분야 작업 핸드오프 (`HANDOFF_D_W_GEMINI.md`)

- **작성 시각 (KST):** 2026-11-17 10:25
- **담당 범위:** `D (비주얼 설계 리드)` + `W (웹 실행 리드)` (전 카드: `D01~D04`, `T05`, `T07`, `T09~T11`, `T17`, `T20`, `T21`, `T24-W`, `T25`, `T26`, `T31`)
- **참고 원장/계약:** `Overcooked2_Web3D_Visual_Motion_Design_v0.3.md`, `contracts/runtime-contract.ts`, `ops/project-state.json` (`G0_PASSED`, `spec_rev: T03-v0.1`), `ops/resource-locks.json`

---

## 1. 현재까지 완료·검증된 내용 (Fact-Checked)

1. **계약 전환 완료 (`contracts-bridge.ts`) & `W` 기본 진입점 ↔ `M` 효과 연결 완료:**
   - `src/visual/contracts-bridge.ts`가 `O`의 정식 계약 `../../contracts/runtime-contract`를 재수출함.
   - `src/main.ts`가 `KitchenDemoApp` + `M`의 `src/visual/fx/KitchenFxSystem.ts` (`getEnvironmentSteamOrigin()`, `locatePropWorldPosition()`) 및 `?greybox=1` / `?set=<id>` / `?gate=G2|G3` 파라미터를 연결함.
2. **Stage 2 (`G1→G3` 계약 완결 런타임 도구 & CLI 무결성 검증):**
   - `src/visual/assets/rig-signature.ts`: `contracts/rig-contract.json` (`rest-trs-v1`) 및 `socket-contract.json` 기준 `computeRigSignature` / `computeSocketSignature` / `computeGeometryHash` 구현. 브라우저 런타임(`getChefRigSignatures()`)과 CLI(`build/assets/publish-asset-set.mjs --verify`) 간 **1:1 SHA-256 일치 확인 (`rigSignature: def7240cdf...`, `socketSignature: 1c1837eb...`, `22행`)**.
   - `src/visual/assets/CandidateChefInspector.ts`: 반입 셰프 GLB 진단(6,000 삼각형 예산, 1.36u 스케일 비, 단일 회색 재질 붕괴 여부) 및 누락 소켓(`carry_socket`, `hat_pivot`) 파일럿 합성 어댑터 구현.
   - `src/visual/lighting/MaterialPresetApplier.ts`: `art/materials/material-presets.json` 9종 PBR 프리셋을 씬 슬롯 이름에 자동 적용하고 단일 회색화 방지 검수표(`design/target-scene/t21-look-lighting-calibration.md`) 작성.
   - `src/visual/preview/GateScenarioRunner.ts` + `KitchenDemoApp.switchAssetSet`: `G2` 6단계·`G3` 8클립/5FX/4셰프 자동 검증기 및 `pilot-e-m-v0.1 ↔ proxy-v0.1` 핫스왑(`host.stop()/start()` RAF 레이스 가드 적용) 구현.
3. **에셋 묶음 발행 (`T24-W`):**
   - `public/assets/sets/proxy-v0.1/` (`1,299,967 B`, `"isProxy": true`) 및 `public/assets/sets/pilot-e-m-v0.1/` (`1,703,412 B`, `"isProxy": true`) SHA-256 + `restTrsV1` CLI 검증 PASS (`public/assets/active-set.json` 활성).
4. **`T07` 회색 주방 런타임 모드 구현 및 `D+W` 16개 전 카드 원장 완비:**
   - `src/visual/integration/KitchenDemoApp.ts`의 `buildGreyboxKitchenFromFixture()` / `setGreyboxKitchenMode()` 및 `DevPanel.ts` 토글(`주방: GLB` ↔ `주방: 회색(T07)`), Stage 2 버튼 3종 구현 완료.
   - 컴포넌트 수락 완료(`ACCEPTED / component`): **`D01`**, **`D02`**, **`D03`**, **`T05`**.
   - Updated `T05` 38파일 `source_sha256`: `06603f8351faeea451bd5f2e5eb8f767bf169790e00ae27feeded2e2cb19b562` (이전 Q 프리플라이트 38파일 목록과 동일한 키 순서·계산식, Stage 2 신규 파일 5종 해시는 `stage2_modules`에 별도 색인).
5. **후부키 R/C 최신 드라이브 인계 문서 검토 완료 (`2026-11-17 09:58 KST`):**
   - [`00_먼저읽기_최신파일과_인계상태.md`](https://drive.google.com/file/d/1XFuqyPzGPrjL2qopk7SbLX2U7AG6W63V/view?usp=drivesdk) 확인 완료: `R/T02` `ACCEPTED(component)`, `C/T04` `SUBMITTED`, `W/T05` `ACCEPTED(component)`, `O/G1` `NOT_EVALUATED`.
   - 7종 캐릭터 초벌·정적 GLB·도로주방 배경 19장·안경 셰프 리깅 테스트 v0.2(`1P1dmpQ-s6ofz6KUkcfk5U_sh0G36RyOb`)가 개인 드라이브에서 관리됨을 확인했으며, 공식 `C/T08`은 `T06/G1` 및 `D/T07` 확정(`ACCEPTED`) 후 착수함을 상호 확인함.
6. **자동화 및 실브라우저(Chrome WebGL CDP) 최종 검증 완료:**
   - JSON 전수 UTF-8 구문 검증 PASS, `npm run typecheck` (`0 errors`), `npm test` (`3 files, 19/19 PASS`: `runtime-verification.test.ts` 13건 + `pilot.test.ts` 5건 + `measure.test.ts` 1건), `npm run build` (`dist/index.html 3.79 kB`, `dist/assets/index-CJhZEa88.js 699.66 kB | gzip 184.39 kB`).
   - Chrome CDP WebGL (`pilot-e-m-v0.1 ↔ proxy-v0.1` 라이브 세트 전환, `G2`/`G3` 게이트 버튼, `?set=proxy-v0.1&gate=G2`, `rest-trs-v1` 일치 `rigSignatureMatchCli: true`, 셰프/주방 정상 렌더 `avgFps=105.6`, `p95=8.60 ms`): **전 구간 `consoleErrors: []`, `exceptions: []`, `failedRequests: []`**.

---

## 2. `T07` 확정 기록 경로 안내 (`후부키 C/T08 착수 조건 확인용`)

후부키님이 `T07` 확정 여부를 확인할 경로는 아래 2곳입니다:
1. **주 실행 결과 JSON:** `ops/runs/D/T07/1/result.json`
2. **D 도메인 태스크 상태표:** `ops/domains/D/tasks.json` (`tasks.T07`)
   - 연관 산출물: `fixtures/kitchen-grey.json`, `config/camera.json`, `src/visual/camera/KitchenCameraRig.ts`
   - **현재 상태:** `status: "WAITING"`, `provisional_status: "PROVISIONAL_IMPLEMENTED_AND_VERIFIED"` (회색 주방·카메라 프리셋·8모서리 안전영역 테스트·4인 브라우저 검증까지 선행 완료).
   - **해제 순서:** ① 후부키 `C`가 `T04`를 `ACCEPTED`로 전환 → ② `Q`가 `T06` 수락 / `O`가 `G1 PASSED` 기록 → ③ `Gemini D`가 `ops/runs/D/T07/1/result.json` 및 `ops/domains/D/tasks.json` `tasks.T07.status`를 `"ACCEPTED"`로 승격 → `C/T08` 즉시 착수 가능 (`D02 ACCEPTED`, `T03 ACCEPTED`는 이미 완료).

---

## 3. 절대 지켜야 할 다중 AI 경계 규칙

- **Gemini(`D+W`) 소유 경로:** `design/`, `config/{camera,look,quality}.json`, `art/materials/`, `src/main.ts`, `src/visual/**`(**`src/visual/fx/**` 제외**), `build/assets/`, `public/assets/`, `fixtures/{kitchen-grey.json,web,events,four-chefs,attachments,trajectories,integration-G2,integration-G3}`, `ops/domains/{D,W}/`, `ops/runs/{D,W}/`, `ops/proposals/`, `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `DEV_LOG_D_W_GEMINI.md`, `HANDOFF_D_W_GEMINI.md`, `AI_ROLE_CLAIM_GEMINI.md`.
- **타 AI 소유 (수정 금지):** `contracts/` (`O`), `ops/project-state.json` (`O`), `src/visual/fx/` (`M`), `art/kitchen.blend`·`props.blend`·`data/environment-manifest.json`·`data/prop-manifest.json` (`E`), `data/fx-presets.json` (`M`), `art/character/`·`art/chef.blend` (`C`), `evidence/`·`docs/*review*`·`docs/qa-scenarios.md`·`fixtures/scenarios/` (`Q`).
- **프록시/미실행 정직 표기:** 실제 물리 태블릿 기기 측정은 `NOT_RUN` 유지, `pilot-e-m-v0.1`은 프록시 셰프/모션이므로 `"isProxy": true` 유지.
