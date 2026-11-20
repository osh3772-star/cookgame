# 오버쿡2 참고 웹 3D 시연 — D·W 분야 개발 과정 기록 (`DEV_LOG_D_W_GEMINI.md`)

- **담당 에이전트:** Gemini (Antigravity) — **`D (비주얼 설계 리드)` + `W (웹 실행 리드)`**
- **기준 문서:** `Overcooked2_Web3D_Visual_Motion_Design_v0.3.md`, `AI_ROLE_CLAIM_GEMINI.md`
- **기록 원칙:** 모든 단계마다 설계 근거, 구현 파일, 방지한 실수(경계 침범·축 변환·이벤트 중복·자원 누수), 자동화 테스트 및 실제 브라우저 검수 결과를 사실대로 기록한다. 임시(`PROXY`) 자산 검증과 최종(`FINAL`) 블렌더 자산 검증을 엄격히 구분한다.

---

## 0. 착수 전 경계 및 실수 방지 체크리스트 (Phase 0)

구현 시작 전 다중 AI 충돌과 기술 결함을 막기 위해 다음 7개 불변 규칙을 고정했다.

1. **타 AI 소유 경로 절대 침범 금지:**
   - `contracts/` (`O` 소유) → 직접 생성/수정하지 않고 `ops/proposals/runtime-contract.proposal.ts`를 `src/visual/contracts-bridge.ts`로 참조한다.
   - `src/visual/fx/` (`M` 소유) → 디렉터리조차 생성하지 않는다. `M`의 실제 모듈이 연결되기 전까지 `W`가 자체 검증에 사용할 프록시 효과 어댑터는 `W` 소유 경로인 `src/visual/host/ProxyFxFallback.ts`에 둔다.
   - `art/character/`, `art/chef.blend`, `art/kitchen.blend`, `art/props.blend`, `art/animation/`, `art/fx/`, `data/*-manifest.json` (`C`·`E`·`M` 소유) → 건드리지 않는다. `W`의 조기 검증용 프록시 `.glb`와 매니페스트는 `W-BUILD` 소유 경로인 `public/assets/sets/proxy-v0.1/`에만 생성한다.
   - `evidence/`, `docs/*review*`, `fixtures/scenarios/` (`Q` 소유) → 건드리지 않는다.
2. **범위 외 게임 규칙 추가 금지 (`v0.3.md` A1, A10.1):**
   - 점수, 주문서, 레시피 판정, 제한 시간, 저장, 온라인 멀티플레이 로직은 일절 넣지 않는다.
3. **단일 렌더 루프 (`E6`):**
   - `SceneHost.ts` 외 어느 모듈도 `requestAnimationFrame`을 호출하지 않는다.
4. **비균일 Scale 금지 (`E2`):**
   - `ActorRoot` → `ChefRig` → 본 → `hand_r_socket` / `carry_socket` / `hat_pivot` 경로 전체 `scale = [1, 1, 1]`을 생성 시점과 로딩 시점 양쪽에서 강제 검증한다.
5. **저-FPS 서브프레임 이벤트 정합 (`E6`, `E7`):**
   - 프레임 델타가 커도 `grip`·`release`·`impact` 정규화 시점의 정확한 포즈 행렬을 먼저 평가한 뒤 부착·분리·궤적 출발을 수행한다.
6. **4셰프 복제 및 `dispose()` 멱등성 (`E9`, `V08`, `V12`):**
   - `SkeletonUtils.clone` 시 `mat_chef_cloth_tint` 슬롯만 인스턴스별 복제하고, 참조 카운트 기반으로 1명 제거 시 나머지 3명이 정상 동작하며 장면 3회 재생성 시 GPU 리소스가 누적 증가하지 않게 한다.
7. **임시 자산(`PROXY`) 명시 (`A3.6`, `T18`, `T25`):**
   - `W`가 생성한 `proxy-v0.1` 에셋 세트는 `"isProxy": true`로 표시하며, UI 배지와 원장에 `PROXY_VERIFIED`로만 기록하고 최종 자산 완료로 허위 표기하지 않는다.

---

## 1. 진행 로그

- **[2026-11-16 Phase 0 완료]** 작업 공간 파일 재점검 완료(타 AI 추가 파일 충돌 없음 확인). `DEV_LOG_D_W_GEMINI.md` 초기화 완료. Phase 1(프로젝트 스캐폴딩 및 표준 glTF 2.0 프록시 `.glb` 에셋 세트 생성기 구현) 착수.

- **[2026-11-16 Phase 1 완료 — 스캐폴딩 및 프록시 `.glb` 세트 생성·검증]**
  - `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `scripts/build-proxy-glb-set.mjs` 작성 및 `npm install` 완료.
  - **방지한 실수 1 (Node 환경 `GLTFExporter` 호환):** Node.js v26에 `FileReader` 전역이 없는 문제를 사전에 식별해 `Blob.arrayBuffer()` 기반 폴리필을 추가, 순수 CLI에서 바이너리 `.glb` 생성 성공.
  - **방지한 실수 2 (`THREE.PropertyBinding` 본 이름 점(`.`) 파싱 충돌):** `upper_arm.L` 형태 대신 `upper_arm_L` 언더스코어 규칙을 적용해 `AnimationMixer` 트랙 바인딩 누락을 원천 차단.
  - **방지한 실수 3 (손-소품 접촉 좌표 수치 검수):** 생성 직후 Node에서 `GLTFLoader` 재로딩 및 `AnimationMixer` 포즈 평가를 실행해 초기 A-포즈 대비 손 벌어짐(`X=±0.31u`)을 발견, 즉시 오일러 각도를 보정하여 `carry_idle`에서 양손 `[±0.15, 0.56, 0.21]`이 `carry_socket [0, 0.60, 0.32]` 좌우를 정확히 감싸고 `pickup (u=0.45)`에서 조리대 상판 높이(`Y=0.73u`)에 도달함을 수치로 검증함.
  - 생성된 프록시 번들(`public/assets/sets/proxy-v0.1/`, `"isProxy": true`):
    - `chef.glb` (`953,936 B`, SHA-256 `4bff807e...`, 8개 클립·3개 소켓·단위 스케일 `[1,1,1]` 왕복 검증 통과)
    - `kitchen.glb` (`230,280 B`, SHA-256 `33bec564...`)
    - `props.glb` (`103,684 B`, SHA-256 `84b94257...`, 통재료 3종 + 손질재료 3종 + 칼·냄비·접시)
    - 총 에셋 용량 **약 1.29 MB** (`B11` 초기 목표 `15 MB` 대비 8.6% 수준).
