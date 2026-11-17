# W 분야 아키텍처 결정 기록 (`decisions.md`)

## DEC-W-001: 서브프레임(Sub-frame) 이벤트 시점 포즈 평가로 저-FPS 투척·부착 오차 제거
- **배경:** `v0.3.md` 부록 E6(2505행)는 프레임 간격(`dt`)이 커서 `release` 또는 `grip` 정규화 시점 $u_{ev} \in [0, 1)$을 건너뛰었을 때 프레임 마지막 손 위치에서 소품을 떼면 투척 출발점이 어긋난다고 지적함.
- **결정:** `SceneHost` 루프에서 활성 액션이 $[u_{prev}, u_{curr}]$ 구간 동안 이벤트 시점 $u_{ev}$를 통과하면:
  1. `AnimationMixer`를 정확히 $t_{ev}$ 시점으로 서브스텝 평가(`mixer.setTime(t_ev)`에 상응하는 델타 적용)하고 `actorRoot.updateMatrixWorld(true)`를 호출한다.
  2. 해당 정확한 소켓 월드 행렬에서 `AttachmentSystem.grip()` 또는 `release()`(및 `TrajectorySystem.launch()`의 초기 경과 시간 $t_{rem} = t_{curr} - t_{ev}$ 보정)를 실행한다.
  3. 남은 시간 $t_{rem}$만큼 `AnimationMixer`와 `TrajectorySystem`을 마저 전진시킨다.
- **효과:** 15 FPS 스파이크(`V09`)에서도 60 FPS와 동일한 소켓 출발 위치와 이벤트 순서를 보장함.

## DEC-W-002: `ActorRoot` / `VisualRigRoot` 2계층 분리 및 비균일 Scale 원천 금지
- **배경:** `THREE.Object3D.attach()`는 조상 계층에 비균일 scale이 있으면 월드 행렬 분해가 깨짐(`v0.3.md` E2, S24).
- **결정:**
  - `ActorRoot` (`position`, `Y-yaw` 회전만 담당, `scale = [1,1,1]` 불변)
    - `RigRoot` (`Armature` 및 `hand_r_socket`, `carry_socket`, `hat_pivot` 포함 — 모든 본과 소켓 조상 경로 `scale = [1,1,1]` 강제 검증)
  - 소켓 정렬은 `Object3D.attach()` 단독에 의존하지 않고, `grip` 시에는 `prop.gripAnchor`의 로컬 역변환(`inverse(gripAnchorLocalMatrix)`)을 소켓 로컬 변환으로 고정하고, `release` 시에는 `prop.matrixWorld`를 분해해 월드 루트 아래로 재배치한다.
  - 착지 스쿼시 효과는 소켓 조상 경로 밖인 **독립 착지 소품 시각 자식 노드(`PropVisualMesh`)** 또는 `FxSystem`의 충격 링으로만 표현한다.

## DEC-W-003: 탭 비활성 복귀 시 `dt` 상한 클램프(`MAX_FRAME_DT = 0.10s`)와 이벤트 무결성
- **배경:** 브라우저 탭 전환 후 복귀(`V11`)하면 `requestAnimationFrame`의 `delta`가 수 초~수십 초로 튀어 캐릭터가 벽을 뚫거나 루프 이벤트가 수십 번 폭주할 위험이 있음.
- **결정:** 실시간 플레이 모드에서는 단일 프레임 `rawDt`를 최대 `0.10s`(100ms)로 클램프하고, 이동 충돌은 반경 절반(`0.15u`) 이하의 서브스텝 슬라이딩으로 처리한다. 포커스 해제(`blur` / `visibilitychange`) 즉시 모든 키·터치 입력 벡터를 `[0, 0]`으로 초기화한다.

## DEC-W-004: 실시간 모드와 완전 분리된 결정론적 `PreviewController.seek(t)`
- **배경:** `V09` 및 `T27`은 `0.8s → 0.2s → 0.8s` 왕복 seek 시 동일한 자세·소품·효과 화면이 재현되고 누적 이벤트가 중복 발생하지 않을 것을 요구함.
- **결정:** 검수 프리뷰 모드는 시나리오 입력 타임라인(`ScenarioTape`)과 고정 PRNG 시드(`mulberry32(seed)`)로부터 시점 `t`의 **(1) 위치·회전, (2) 활성 클립 로컬 시간, (3) 마지막 유효 부착 전이 결과(`world`/`held`/`trajectory`), (4) 생존 구간 `[t_emit, t_emit + lifetime]` 안에 있는 효과 파티클 상태**를 순수 함수형으로 재구성(`reconstructAt(t)`)한다.

## DEC-W-005: 정식 계약(`contracts/runtime-contract.ts`) 브리지 전환, `M` 효과 연결 및 `?roundtrip=` G1 로더 (`2026-11-17`)
- **배경:** `O`의 `G0_PASSED` 및 `contracts/runtime-contract.ts` 발행, `E`의 주방/소품 GLB 파일럿, `M`의 `KitchenFxSystem`, `C`의 `T04-v0.1` (`fixtures/assets/roundtrip/roundtrip.glb`) 반입이 차례로 완료됨.
- **결정:**
  1. `src/visual/contracts-bridge.ts`의 참조 대상을 제안 스텁에서 정식 발행본 `../../contracts/runtime-contract`로 전환해 계약 단일 진실 원천(`O`)을 유지한다.
  2. `src/main.ts` 기본 진입점에서 `KitchenDemoApp`에 `FxSystemFactory`로 `M`의 `KitchenFxSystem`과 `getEnvironmentSteamOrigin()`·`locatePropWorldPosition()` 콜백을 연결하고, `E+M+Proxy` 결합 불변 세트 `pilot-e-m-v0.1`(`isProxy: true`)을 발행·활성화한다.
  3. 1클립(`walk`) 기반 `T04`/`G1` 왕복 검수는 `AssetStore.inspectRoundtripFixtureGlb()` + `?roundtrip=...` 경로(`vite` 개발 서버 포트 `5173` 등 프로젝트 루트 서빙)로 8클립 풀세트 로더와 분리해 지원한다. (`vite preview` 정적 빌드 `dist/`는 `/fixtures/`를 포함하지 않으므로 `?roundtrip=/fixtures/...` 실검수는 `vite` 개발 서버를 사용한다.)
