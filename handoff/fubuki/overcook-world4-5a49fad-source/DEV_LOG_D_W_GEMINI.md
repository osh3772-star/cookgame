# 오버쿡2 참고 웹 3D 시연 — D·W 분야 개발 과정 기록 (`DEV_LOG_D_W_GEMINI.md`)

- **담당 에이전트:** Gemini (Antigravity) — **`D (비주얼 설계 리드)` + `W (웹 실행 리드)`**
- **기준 문서:** `Overcooked2_Web3D_Visual_Motion_Design_v0.3.md`, `contracts/runtime-contract.ts`, `ops/resource-locks.json`
- **기록 원칙:** 모든 단계마다 설계 근거, 구현 파일, 방지한 실수(경계 침범·축 변환·이벤트 중복·자원 누수), 자동화 테스트 및 브라우저 검수 결과를 사실대로 기록한다. 임시(`PROXY`) 자산 검증과 최종(`FINAL`) 블렌더 자산 검증을 엄격히 구분한다.

---

## 0. 착수 전 경계 및 실수 방지 체크리스트 (Phase 0)

1. **타 AI 소유 경로 절대 침범 금지:**
   - `contracts/` (`O` 소유) → 직접 생성·수정하지 않고, G0 이전에는 `ops/proposals/runtime-contract.proposal.ts`를 브리지로 참조하다가 `O`가 `contracts/runtime-contract.ts`를 정식 발행(`G0_PASSED`)한 직후 `src/visual/contracts-bridge.ts`의 import 경로만 `../../contracts/runtime-contract`로 전환했다.
   - `src/visual/fx/` (`M` 소유) → Gemini가 직접 수정·생성하지 않는다. `M`이 `KitchenFxSystem.ts`를 구현하기 전까지는 `W` 소유 경로인 `src/visual/host/ProxyFxFallback.ts`를 폴백으로 두었고, `M` 구현 이후 `src/main.ts` 기본 진입점에서 `KitchenFxSystem` 팩터리를 연결했다.
   - `art/character/`, `art/chef.blend`, `art/kitchen.blend`, `art/props.blend`, `art/animation/`, `art/fx/`, `data/*-manifest.json`, `data/fx-presets.json`, `evidence/`, `fixtures/scenarios/` → 타 담당(`C`·`E`·`M`·`Q`) 파일은 읽기 전용으로만 참조했다.
2. **범위 외 게임 규칙 추가 금지 (`v0.3.md` A1, A10.1):** 점수, 주문서, 레시피 판정, 제한 시간, 저장, 온라인 멀티플레이 로직 없음.
3. **단일 렌더 루프 (`E6`):** `SceneHost.ts` 외 어느 `W` 모듈도 `requestAnimationFrame`을 호출하지 않는다.
4. **비균일 Scale 금지 (`E2`):** `ActorRoot` → `ChefRig` → 본 → 소켓(`hand_r_socket`, `carry_socket`, `hat_pivot`) 전체 `scale = [1, 1, 1]` 검증.
5. **저-FPS 서브프레임 이벤트 정합 (`E6`, `E7`):** `ActionEventDispatcher` + `ChefVisual.stepAndEvaluateEvents`로 이벤트 정규화 시점의 서브프레임 포즈를 선평가한 뒤 `grip`·`release`·`impact`를 실행한다.
6. **4셰프 복제 및 `dispose()` 멱등성 (`E9`, `V08`, `V12`):** `SkeletonUtils.clone` 시 `mat_chef_cloth_tint` 슬롯만 인스턴스별 복제하고, `AssetStore.dispose()` / `SceneHost.dispose()`를 2회 이상 호출해도 안전하다.
7. **임시 자산(`PROXY`) 명시 (`A3.6`, `T18`, `T25`):** `proxy-v0.1`과 `pilot-e-m-v0.1` 모두 `"isProxy": true`로 표시하고, UI 배지·원장에 프록시 검증으로만 구분 기록한다.

---

## 1. 진행 로그

- **[Phase 0–1] 스캐폴딩 및 프록시 `.glb` 세트 생성·검증**
  - `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `scripts/build-proxy-glb-set.mjs` 작성 및 `npm install` 완료.
  - **방지한 실수 1 (Node 환경 `GLTFExporter` 호환):** Node.js v26에 `FileReader` 전역이 없어 `Blob.arrayBuffer()` 기반 폴리필을 추가해 순수 CLI에서 바이너리 `.glb` 생성 성공.
  - **방지한 실수 2 (`THREE.PropertyBinding` 본 이름 점(`.`) 충돌):** `upper_arm.L` 대신 `upper_arm_L` 언더스코어 규칙을 적용해 `AnimationMixer` 트랙 바인딩 누락을 차단.
  - **방지한 실수 3 (손-소품 접촉 좌표 수치 검수):** `GLTFLoader` + `AnimationMixer` 포즈 평가로 `carry_idle` 양손 `[±0.15, 0.56, 0.21]`이 `carry_socket [0, 0.60, 0.32]` 좌우를 감싸고 `pickup (u=0.45)`에서 조리대 높이(`Y=0.73u`)에 도달함을 확인.

- **[Phase 2–4] `D+W` 런타임 모듈, `T24-W` 패키저, 고정 fixture 7종, 단위·통합 검증 구축**
  - 런타임 모듈 전체 작성 완료 (`src/visual/` 하위 `assets/`, `attachments/`, `camera/`, `chef/`, `dev-panel/`, `host/`, `input/`, `integration/`, `lighting/`, `movement/`, `preview/`, `timeline/`, `trajectories/`, `viewport/`).
  - **방지한 실수 4 (중복 `KitchenCameraRig` 할당 및 `ClipName` 미사용 경고):** `KitchenDemoApp.ts`의 초기 중복 `new KitchenCameraRig()` 생성 및 미사용 `ClipName` import 제거, `tsconfig.json` strict 검사 통과.
  - **방지한 실수 5 (`KitchenCameraRig` 세로/원근 8모서리 안전영역):** `boundsMin [-5.45, -0.2, -4.45]` ~ `boundsMax [5.45, 1.65, 4.45]`의 8모서리를 `orthoCamera`와 `perspCamera` 양쪽 카메라 공간에서 투영·계산해 가로(`1280×720`, `1024×768`)뿐 아니라 세로(`768×1024`, `390×844`) 상단 74% 영역에서도 클리핑 0건 보장.
  - **방지한 실수 6 (`T04/G1` 1클립 왕복 GLB 지원 + `T24-W` 불변 번들 검증기):** `AssetStore.inspectRoundtripFixtureGlb` 및 `KitchenDemoApp.initRoundtripFixture`(`?roundtrip=...`)를 구현해 1클립(`walk`) GLB도 즉시 검수 가능하게 했고, `build/assets/publish-asset-set.mjs`가 `files[]` 배열 형식 및 SHA-256/`clip-events`/`rig`·`socket`·`unit scale`을 엄격히 대조하도록 구현·검증 완료.
  - 고정 검수 fixture 7종 작성:
    - `fixtures/web/loader-smoke.json`, `fixtures/events/ten-cycle-chop.json`, `fixtures/four-chefs/instancing-check.json`, `fixtures/attachments/cancel-matrix.json`, `fixtures/trajectories/arc-targets.json`, `fixtures/integration-G2/g2-proxy-sequence.json`, `fixtures/integration-G3/g3-candidate-sequence.json`.

- **[Phase 4.5] 타 AI(`O`·`E`·`M`·`Q`) 병렬 산출물과 정식 결합**
  - `O`의 `G0_PASSED` 및 `contracts/runtime-contract.ts` 정식 발행에 맞춰 `src/visual/contracts-bridge.ts`를 공식 계약으로 전환.
  - `M`의 `src/visual/fx/KitchenFxSystem.ts`를 `src/main.ts` 기본 진입점에 연결하고, `KitchenDemoApp`에 `getEnvironmentSteamOrigin()` 및 `locatePropWorldPosition()` 공개 헬퍼를 추가.
  - **원본 불변 원칙 준수 (`T24-W`):** 기존 `public/assets/sets/proxy-v0.1`은 그대로 보존한 채, `E`의 블렌더 주방·소품 GLB(`build/submissions/E-layout-pilot/1/`)와 `data/{environment-manifest,prop-manifest,fx-presets}.json` 및 프록시 `chef.glb`를 조합한 불변 번들 `public/assets/sets/pilot-e-m-v0.1`(`"isProxy": true`, 총 `1,703,412 B`)을 발행하고 `public/assets/active-set.json`에 활성화.
  - `src/visual/__tests__/runtime-verification.test.ts`를 공식 계약/`src/visual/fx/` 존재 환경에 맞게 갱신해 전체 통과:
    - `npm run typecheck` (`tsc --noEmit`) → 0 errors
    - `npm test` (`vitest run`) → 3개 파일 / **15개 테스트 전부 PASS** (`pilot.test.ts` 5 + `measure.test.ts` 1 + `runtime-verification.test.ts` 9)
    - `npm run build` (`vite build`) → `dist/index.html 3.79 kB`, `dist/assets/index-CknvkL6A.js 687.10 kB (gzip 179.84 kB)`

- **[Phase 5 완료 및 G1 컴포넌트 수락 기록] Chrome CDP 실브라우저 재검수, `T04-v0.1` 왕복 테스트, `D01~D03`·`T05` 수락 발행 (`2026-11-17 09:53`)**
  - **방지한 실수 7 (`vite preview` vs `vite dev` 서빙 차이):** `vite preview`(`dist/`)는 프로젝트 루트의 `/fixtures/...` 바이너리를 서빙하지 않고 SPA fallback HTML(`text/html 3794 B`)을 반환하므로, `fixtures/assets/roundtrip/roundtrip.glb` 브라우저 왕복 검수는 `vite` 개발 서버(`127.0.0.1:5173`, `model/gltf-binary 152,484 B`)를 사용하도록 검증·문서화했다(`DEC-W-005`).
  - **실브라우저 Chrome WebGL + CDP 최종 재검수 (`index.html`·`DevPanel.ts` 수정본 반영):**
    - `http://127.0.0.1:4173/` (`vite preview`, `pilot-e-m-v0.1`):
      - `1280×720` 초기 화면: `devPanelInitialDisplay === "none"`, 상단 HUD·주방 10×8 프레이밍·냄비 증기 깔끔히 표시.
      - 개발 패널 오픈 + 4셰프 + `소켓·기준점` ON: 4인 독립 동작(`chop`·`walk`·`idle`), 손·머리 소켓 축 및 주황 투척 목표 링 가시화, `avgFps=108.1`, `p95=8.50 ms`.
      - `verifySeekDeterminism()`: `"PASS (0.8→0.2→0.8 일치: tomato=held, FX=4)"`.
      - `768×1024` 세로 화면(3회 `rebuildSceneCycle(4)` 후): `hintDisplay === "none"`, `hudBottom=54`, 주방 상단 74%·터치 조작계 하단 26% 겹침 0건, `avgFps=117`.
    - `http://127.0.0.1:5173/?roundtrip=/fixtures/assets/roundtrip/roundtrip.glb&sha256=de4f07a84a4b0ed2133c06b0ac554a554e555919da4b34e33234f128aca992fd`:
      - 배지 `"G1 ROUNDTRIP (walk · de4f07a8)"`, `roundtripErrorVisible: false`, 1u 표식·+Z 정면 화살표·`hand_r_socket` 축·`GripProbe` 부착 시각 확인 완료.
    - 전 구간 `consoleErrors: []`, `exceptions: []`, `failedRequests: []` (0건).
  - **`T04-v0.1` 디스크/SHA-256 자동 테스트 편입 (`src/visual/__tests__/runtime-verification.test.ts`):**
    - 실제 `fixtures/assets/roundtrip/roundtrip.glb` (`de4f07a8...`)를 `AssetStore.inspectRoundtripFixtureGlb`로 로드해 `walk` 클립·`hand_r_socket`·1u 표식·정면 화살표·`GripProbe` 부모 연결을 회귀 테스트에 포함 (`vitest run`: 3 files / 15 tests PASS).
  - **`D02` 실루엣 기준 보강 (`chef-scale` 반영) 및 컴포넌트 수락(`ACCEPTED`) 발행:**
    - `evidence/chef-scale/model-readiness.json` 실측 근거에 따라 [character-spec.md](design/character/character-spec.md) 6절·[decisions.md](ops/domains/D/decisions.md) `DEC-D-004` 추가(플레이 런타임은 `proxy-v0.1` 유지, 차후 `C` `T08/T12` 외형 레퍼런스로 정적 안경 셰프의 하늘색 모자 굴곡·주황 머리 윤곽 채택).
    - 정식 컴포넌트 수락 영수증 발행:
      - `D01`: `ops/runs/D/D01/1/result.json` (`ACCEPTED`, `component`)
      - `D02`: `ops/runs/D/D02/1/result.json` (`ACCEPTED`, `component`)
      - `D03`: `ops/runs/D/D03/1/result.json` (`ACCEPTED`, `component`)
      - `T05`: `ops/runs/W/T05/1/result.json` (`ACCEPTED`, `component`, 38파일 `source_sha256: 38ebebbf66d4532a0ddd898bf869f1e3a8dbf3b1191a53726ea18ca3bbbe9b8a`)
    - 백그라운드 프리뷰/개발 서버 태스크 전부 안전 종료.

- **[Phase 6 완료] `T07` 회색 주방 실시간 전환 구현, 전 카드 실행 원장 16종 구축 및 후부키 R/C 최신 드라이브 인계서 검토 (`2026-11-17 10:04`)**
  - **후부키 R/C 최신 인계 문서(`00_먼저읽기_최신파일과_인계상태.md`, Drive ID `1XFuqyPzGPrjL2qopk7SbLX2U7AG6W63V`, `09:58 KST`) 수신·검토 완료:**
    - `R/T02` `ACCEPTED(component)`, `C/T04` `SUBMITTED`(3/3 SHA-256 일치), `W/T05` `ACCEPTED(component)`, `Q/T06` `PROVISIONAL`, `O/G1` `NOT_EVALUATED` 상태 상호 대조 확인.
    - 7종 캐릭터 초벌·정적 GLB·도로주방 콘셉트 PNG 19장·안경 셰프 리토폴로지/리깅 v0.2(`1P1dmpQ-s6ofz6KUkcfk5U_sh0G36RyOb`)가 개인 드라이브에서 관리 중이며 공식 `C/T08` 선행 조건(`D02`, `T03`, `T07` ACCEPTED) 충족 후 정식 착수하기로 합의 확인.
  - **`T07` 절차적 회색 주방(`fixtures/kitchen-grey.json`) 런타임 통합 (`src/visual/integration/KitchenDemoApp.ts`, `DevPanel.ts`, `src/main.ts`):**
    - `buildGreyboxKitchenFromFixture()` 및 `setGreyboxKitchenMode(enabled)` 구현: `10×8` 격자 타일, 조리대·도마·반벽·낮은 경계 림 및 4개 표면 마커를 실물 배치하고 URL 파라미터(`?greybox=1`) 및 개발 패널 버튼(`주방: GLB` ↔ `주방: 회색(T07)`)으로 실시간 전환 가능하게 함.
    - Vitest 단위 검사 추가 통과 (`V02 / T07 / T26`: 15/15 PASS) 및 Chrome CDP `?greybox=1` (`PROXY SET (pilot-e-m-v0.1) · T07 GREYBOX`, 4인 셰프) 스크린샷·콘솔 0오류 검증 완료.
  - **`D+W` 16개 전 카드 실행 기록(`ops/runs/{D,W}/*/1/result.json`) 및 38파일 `source_sha256` 완비:**
    - `ops/runs/D/{D01,D02,D03,D04,T07,T21}/1/result.json` 및 `ops/runs/W/{T05,T09,T10,T11,T17,T20,T24-W,T25,T26,T31}/1/result.json` 전체 기록·SHA-256 색인 완료 (`T05` 최신 38파일 `source_sha256: 5765c6d40037c5c12252eee28be48a9950de6c295516a8b4526e3ff562b472a9`).
    - **`T07` 공식 기록 경로 (`C/T08` 착수 확인용):** 주 실행 기록 `ops/runs/D/T07/1/result.json`, 도메인 상태표 `ops/domains/D/tasks.json` (`tasks.T07`). 현재 `status: "WAITING"`, `provisional_status: "PROVISIONAL_IMPLEMENTED_AND_VERIFIED"` 상태이며 `C` `T04` 수락 + `Q` `T06`/`G1 PASSED` 완료 즉시 `ACCEPTED`로 전환 예정.

- **[Phase 7 완료 — Stage 2] `G1→G3` 계약 완결 런타임 도구, `rest-trs-v1` CLI/Web 1:1 일치, 자동 게이트 검증기 및 PBR 슬롯 교정기 (`2026-11-17 10:25`)**
  - **설계 문서 4종 작성 (타 AI 소유 파일 및 동결 파일 미변경):**
    - `ops/domains/W/stage2-g1-g3-design.md`, `ops/domains/D/stage2-t07-d04-t21-design.md`, `design/map/t07-camera-greybox-report.md`, `design/target-scene/t21-look-lighting-calibration.md`.
  - **Stage 2 런타임 모듈 4종 및 CLI 확장 구현:**
    - `src/visual/assets/rig-signature.ts` (`contracts/rig-contract.json` `rest-trs-v1` 규격 1e-6 정수 양자화, `-0→0` 정규화, `(w,x,y,z)` 기준 사원수 정준 부호화, `computeRigSignature` / `computeSocketSignature` / `computeGeometryHash`).
    - `src/visual/assets/CandidateChefInspector.ts` (`inspectCandidateChefScene()`: 6000 삼각형 예산, 1.36u 규격 스케일 가이드, `roundtrip.glb` 등 누락 소켓 `hand_R`/`chest`/`head` 합성 어댑터, 단일 회색 재질 붕괴 진단).
    - `src/visual/lighting/MaterialPresetApplier.ts` (`art/materials/material-presets.json`의 `baseColor`·`metalness`·`roughness`를 주방/소품 메쉬 슬롯 이름에 자동 적용).
    - `src/visual/preview/GateScenarioRunner.ts` (`fixtures/integration-G2/g2-proxy-sequence.json` 6단계 연속 접촉 + `0.8→0.2→0.8s` 결정론 및 `fixtures/integration-G3/g3-candidate-sequence.json` 8클립·5 FX·4셰프 체크 자동화).
    - `build/assets/publish-asset-set.mjs`: `--verify` 출력에 `restTrsV1` (`rigSignature`, `socketSignature`, `rigRowCount`) 자동 검증 추가 (`proxy-v0.1`, `pilot-e-m-v0.1` 모두 `def7240cdf...` / `1c1837eb...` / `22행`).
    - `KitchenDemoApp.ts` / `DevPanel.ts` / `src/main.ts` / `AssetStore.ts`: 실시간 번들 핫스왑(`switchAssetSet`), URL 파라미터(`?set=<id>`, `?gate=G2|G3`), 개발 패널 Stage 2 검증 버튼 3종 추가.
  - **방지한 실수 8 (`ChefScene -> ChefRig` 중첩 이름 & 포즈 시점 해시 차이):**
    - `AssetStore.instantiateChef` 복제 시 바깥 루트(`ChefRig_chef_1`) 안에 원본 `ChefRig` 자식이 함께 존재하는 구조에서 상위 노드를 `'ChefRig'`로 덮어쓰면 중복 이름 예외가 발생함을 단위 테스트에서 조기 포착해 경계 탐색·테스트를 정확히 정리함. 또한 애니메이션 재생 중 인스턴스 대신 `AssetStore.getChefTemplateScene()` 원본 바인드 포즈를 측정해 WebGL 런타임과 CLI `publish-asset-set.mjs` 간 `rigSignature`가 바이트 단위로 1:1 일치(`def7240cdf15c6dc8f5b3e916d3285be03a758c2f37de54d21b2ef20d3021e86`)하도록 교정함.
  - **방지한 실수 9 (`switchAssetSet` 비동기 로딩 중 `SceneHost` RAF 레이스 차단):**
    - 1차 Chrome CDP 검증에서 `switchAssetSet()`가 `disposeSceneGraphObjects()`·`assetStore.loadSet()` 비동기 대기 중 `SceneHost.loop()`의 `tickFrame()`이 `getLoadedBundle()`을 호출해 예외를 던지고 RAF 루프가 멈춰 셰프 렌더가 누락되는 레이스 버그를 실측 포착함. `AssetStore.hasLoadedBundle()` + `KitchenDemoApp.isSwitchingAssetSet` + `this.host?.stop()/start()` 가드를 적용한 뒤 Chrome CDP 재검수에서 **셰프/주방 정상 렌더, `consoleErrors: []`, `exceptions: []`, `failedRequests: []` 0건**을 확인함 (`07_pc_1280x720_stage2_gates_and_switch.png`, `avgFps=105.6`, `p95=8.60 ms`).
  - **Stage 2 검증 결과:**
    - `npm run typecheck` (`0 errors`), `npm test` (`3 files, 19/19 PASS`: `runtime-verification.test.ts` 13 + `pilot.test.ts` 5 + `measure.test.ts` 1), `npm run build` (`dist/assets/index-CJhZEa88.js 699.66 kB | gzip 184.39 kB`), `npm run verify:assets` + `pilot-e-m-v0.1 --verify` 전부 `exit 0`.
    - 갱신된 38파일 `source_sha256`: `06603f8351faeea451bd5f2e5eb8f767bf169790e00ae27feeded2e2cb19b562`.


