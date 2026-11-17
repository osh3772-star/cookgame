# W 분야 상세 설계서 — Three.js 웹 3D 실행 아키텍처 (`v0.3-provisional-1`)

- **문서 소유:** `W — 웹 실행 리드` (Gemini / Antigravity)
- **상태:** `PROVISIONAL` (아키텍처 설계 완료, `T03` 정식 계약 발행 후 `T05`부터 구현)
- **기준 규격:** `Overcooked2_Web3D_Visual_Motion_Design_v0.3.md` 부록 B8~B11, D-W, E, F, G

---

## 1. 디렉터리 및 모듈 구조 (`src/visual/`)

`v0.3.md` A7.3 및 E6의 소유권 규칙을 엄격히 반영한 모듈 트리다.

```text
src/visual/
├─ host/
│  ├─ SceneHost.ts              # 단일 requestAnimationFrame 루프, 7단계 틱 파이프라인, dispose()
│  └─ QualityManager.ts         # T31 기본(high)/저사양(low) DPR·그림자·파티클 예산 제어
├─ assets/
│  ├─ AssetStore.ts             # asset-set.json 해시 대조, GLB 로딩, 공유 리소스 참조 카운트
│  └─ chef-instancing.ts        # T11 SkeletonUtils.clone 기반 4셰프 복제 및 슬롯 재질 분리
├─ camera/
│  └─ KitchenCameraRig.ts       # T07 직교(기본)/원근(비교) 카메라, 가로·세로 안전 영역 프러스텀 계산
├─ lighting/
│  └─ KitchenLighting.ts        # T21 주 방향광 1개 + 반구광 + 접촉 그림자(Contact Shadow Blob/Map)
├─ timeline/
│  ├─ TimelineClock.ts          # T09 배속(0.25x/0.5x/1x), 일시정지, dt 클램프(<=0.10s)
│  └─ ActionEventDispatcher.ts  # 정규화 시점 [0,1) 교차 판정, actorId+runId+cycle+eventId 중복 방지
├─ movement/
│  └─ MovementController.ts     # T10 카메라 기준 입력 변환, 2D 원-AABB 슬라이딩 충돌, 회전 보간
├─ chef/
│  ├─ ChefVisual.ts             # T10/B8.3 AnimationMixer, 크로스페이드(0.08~0.15s), runId 상태기
│  └─ SecondaryMotion.ts        # hat_pivot 전용 관성 흔들림 (조상 scale [1,1,1] 불변 보장)
├─ attachments/
│  └─ AttachmentSystem.ts       # T17 world / held / trajectory 단일 소유, gripAnchor 정렬, 취소 정책
├─ trajectories/
│  └─ TrajectorySystem.ts       # T20 시작·목표·최고점·비행시간 결정론 포물선 계산
├─ fx/                          # ⚠️ [M 리드 단독 소유 경로 — W는 IFxSystem 인터페이스만 호출]
├─ input/
│  ├─ KeyboardInput.ts          # T26 PC 이동 + 임시 시연 액션 키, blur/visibilitychange 자동 해제
│  └─ TouchPadOverlay.ts        # T26 태블릿 좌측 가상 조이스틱 + 우측 액션 버튼
├─ viewport/
│  └─ ViewportLayout.ts         # T26 가로(16:9, 4:3) 및 세로(9:16 하단 조작부 분리) 반응형 배치
├─ preview/
│  └─ PreviewController.ts      # T27/E8 고정 시나리오 테이프 재생 및 결정론 seek(t) 상태 재구성
├─ dev-panel/
│  └─ DevPanel.ts               # T26 클립·배속·seek·소켓 기즈모·효과 토글·1명/4명·FPS/p95 계측 UI
└─ integration/
   └─ KitchenDemoApp.ts         # T25 G2/G3 통합 후보 조립 엔트리
```

---

## 2. 단일 렌더 루프 7단계 틱 순서 (`SceneHost`)

별도 모듈에서 독자적인 `requestAnimationFrame`이나 `setInterval`을 생성하는 것을 금지한다. 모든 프레임은 `SceneHost.tick(nowMs)` 안에서 정확히 아래 순서로 실행된다.

```mermaid
flowchart LR
    S1["1. Input & Movement\n(ActorRoot 위치·회전)"] --> S2["2. Animation & Event Substep\n(ChefVisual + Timeline)"]
    S2 --> S3["3. Secondary Motion\n(hat_pivot 보조 회전)"]
    S3 --> S4["4. World Matrix Sync\n(updateMatrixWorld)"]
    S4 --> S5["5. Attachment & Swap\n(grip / release / chop 교체)"]
    S5 --> S6["6. Trajectory & FX\n(포물선 갱신 + FxSystem.update)"]
    S6 --> S7["7. Render & Telemetry\n(WebGLRenderer + p95 기록)"]
```

### 2.1 저-FPS 대비 서브프레임 이벤트 평가 알고리즘 (`T09` + `T17` + `T20`)

클립 길이 $D$초인 활성 액션(`activeRunId`)이 직전 클립 시간 $t_0$에서 현재 $t_1 = t_0 + \Delta t \cdot \text{speed}$로 진행할 때:

1. 정규화 구간 $[u_0, u_1]$ (루프 시 래핑 구간 `[u_0, 1.0)` 및 `[0.0, u_1]`로 분할, 각각 `cycle` 번호 부여) 안에 등록된 이벤트를 시간순으로 정렬한다.
2. 각 이벤트 $e = (\text{eventId}, \text{kind}, u_e)$에 대해:
   - 중복 방지 키 `key = "${actorId}:${runId}:${cycle}:${eventId}"`가 이미 처리되었으면 건너뛴다.
   - 페이드아웃 중인 이전 클립(`runId !== chef.activeRunId`)은 **자세 블렌딩만 수행하고 이벤트를 절대 발생시키지 않는다**.
   - `grip` 또는 `release` 또는 `impact` 이벤트인 경우:
     1. 이벤트 발생 시각까지의 증분 $\delta t_e = (u_e - u_{cursor}) \cdot D$만큼만 `mixer.update(δt_e)`를 먼저 적용한다.
     2. `SecondaryMotion` 및 `actorRoot.updateMatrixWorld(true)`를 갱신해 **정확히 이벤트 프레임에서의 소켓 월드 행렬** $M_{\text{socket}}(t_e)$를 얻는다.
     3. `AttachmentSystem` / `TrajectorySystem` / `FxSystem.emit()`을 호출한다.
     4. $u_{cursor} \leftarrow u_e$로 갱신한다.
3. 모든 이벤트를 처리한 뒤 남은 시간 $\delta t_{rem} = (u_1 - u_{cursor}) \cdot D$만큼 `mixer.update(δt_rem)` 및 새로 출발한 궤적의 초기 진행 시간($\delta t_{rem}$)을 반영한다.

---

## 3. 소품 상태기 및 중단(Cancel) 정책 (`AttachmentSystem` — `T17`, `E7`)

### 3.1 단일 소품 상태 (`PropVisualState`)

모든 소품 인스턴스는 오직 하나의 상태만 가진다:
- `world`: 조리대(`counter_surface` / `work_point`) 또는 바닥(`Y = 0`)에 고정. 로컬 기준점은 `restAnchor`가 표면 기준점과 일치하도록 배치:
  $$T_{\text{prop}} = T_{\text{surfacePoint}} \cdot T_{\text{restAnchor}}^{-1}$$
- `held`: 특정 셰프(`holderActorId`)의 `hand_r_socket` 또는 `carry_socket` 자식으로 부착. 로컬 변환은:
  $$T_{\text{propLocal}} = T_{\text{gripOffset}} \cdot T_{\text{gripAnchor}}^{-1}$$
- `trajectory`: 투척 비행 중. 월드 루트 직속 자식으로 분리되어 `TrajectorySystem`이 매 프레임 위치·회전을 갱신.

### 3.2 동작 취소 시 상태 전이표 (`v0.3.md` E7 완전 준수)

| 진행 중인 액션 | 취소 발생 시점 | 소품 상태 처리 | 미실행 이벤트 처리 | 복귀 클립 |
|---|---|---|---|---|
| `pickup` | `grip` 이전 | `world` 유지 (원래 자리 보존) | 해당 `runId` 폐기 | `idle` 또는 `walk` |
| `pickup` | `grip` 이후 | `held` 유지 (이미 집은 소품 보유) | `finish` 폐기 | `carry_idle` 또는 `carry_walk` |
| `putdown` | `release` 이전 | `held` 유지 | `release`·`finish` 폐기 | `carry_idle` 또는 `carry_walk` |
| `putdown` | `release` 이후 | `world` 유지 (이미 내려놓음) | `finish` 폐기 | `idle` 또는 `walk` |
| `throw` | `release` 이전 | `held` 유지 (던지지 않음) | `release`·`finish` 폐기 | `carry_idle` 또는 `carry_walk` |
| `throw` | `release` 이후 | `trajectory` 계속 비행 → 착지 시 `world` + 착지 충격 FX | `finish` 폐기 | `idle` 또는 `walk` |
| `chop` | 임의 시점 | 도마 위 재료 상태(통째 또는 이미 `impact` 교체된 잘린 모델) 유지 | 이후 주기 `impact` 폐기 | 빈손 `idle`/`walk` (칼이 손 소품이면 보유 정책 적용) |

---

## 4. 결정론적 포물선 투척 수식 (`TrajectorySystem` — `T20`)

시작 월드 좌표 $P_0 = (x_0, y_0, z_0)$, 목표 표면 월드 좌표 $P_1 = (x_1, y_1, z_1)$ (`restAnchor` 보정 포함), 최고점 여유 높이 $h_{\text{arc}} > 0$ (기본 `0.95u`), 비행 시간 $T_{\text{flight}}$ (기본 `0.36s`)가 주어질 때, 정규화 진행률 $s = \text{clamp}(t / T_{\text{flight}}, 0, 1)$에 대한 위치 $P(s)$는 물리 엔진 난수 없이 닫힌 식(Closed-form)으로 계산한다:

$$y_{\text{peak}} = \max(y_0, y_1) + h_{\text{arc}}$$

1. 수평 보간:
   $$x(s) = x_0 + (x_1 - x_0)s, \quad z(s) = z_0 + (z_1 - z_0)s$$
2. 수직 2구간 연속 포물선 ($s_{\text{apex}}$에서 정점 $y_{\text{peak}}$, 1차 미분 연속):
   $$\Delta y_{\text{up}} = y_{\text{peak}} - y_0, \quad \Delta y_{\text{down}} = y_{\text{peak}} - y_1$$
   $$s_{\text{apex}} = \frac{\sqrt{\Delta y_{\text{up}}}}{\sqrt{\Delta y_{\text{up}}} + \sqrt{\Delta y_{\text{down}}}}$$
   $$y(s) = \begin{cases} y_{\text{peak}} - \Delta y_{\text{up}} \left(\dfrac{s_{\text{apex}} - s}{s_{\text{apex}}}\right)^2 & (0 \le s \le s_{\text{apex}}) \\[8pt] y_{\text{peak}} - \Delta y_{\text{down}} \left(\dfrac{s - s_{\text{apex}}}{1 - s_{\text{apex}}}\right)^2 & (s_{\text{apex}} < s \le 1) \end{cases}$$

- **장점:** 시작 높이(손 소켓 `Y ≈ 0.62u`)와 도착 높이(바닥 `Y = 0.00u` vs 조리대 `Y = 0.80u`, `V06`)가 달라도 정확히 $s=0$에서 손에서 출발하고 $s=1$에서 목표 표면에 안착하며, `PreviewController.seek(t)`에서 임의 시각 $t$만 대입하면 즉시 복원된다.
- $s = 1$ 도달 시: `AttachmentSystem`이 소품을 `world` 상태로 전환하고 `FxSystem.emit({ type: 'landing_impact', position: P_1 })`을 1회 호출한다.

---

## 5. 4명 셰프 독립 복제 및 GPU 자원 수명 (`AssetStore` — `T11`, `E9`, `V08`, `V12`)

1. **원본 템플릿 불변 보관:** `AssetStore`가 `chef.glb`를 1회 로드한 뒤 원본 `GLTF` 씬은 화면에 직접 추가하지 않고 템플릿으로 동결한다.
2. **복제(`instantiateChef(actorId, colorVariant)`):**
   - `SkeletonUtils.clone(templateScene)`으로 본 계층과 `SkinnedMesh` 바인딩을 독립 복제한다.
   - `BufferGeometry`와 공용 텍스처는 복제하지 않고 참조를 공유한다(`refCount++`).
   - 재질 중 색상 변경 슬롯(`mat_chef_cloth_tint`)만 인스턴스 전용 `MeshStandardMaterial`로 `.clone()`하여 색상 변경이 다른 셰프에게 전파되지 않게 한다(`V08`).
   - 각 인스턴스는 독립된 `AnimationMixer`, `activeRunId`, `heldPropId`를 가진다.
3. **해제(`releaseChef(actorId)` 및 `SceneHost.dispose()`):**
   - 인스턴스 해제 시 해당 셰프의 `mixer.stopAllAction()`, `mixer.uncacheRoot(root)`, 복제된 전용 tint `material.dispose()`만 수행하며 공유 `geometry`/`texture`는 건드리지 않는다.
   - 에셋 세트 전체 해제 시 `refCount === 0`이 된 공유 `BufferGeometry`, `Material`, `Texture`를 일괄 `.dispose()`하고 내부 `disposed = true` 플래그로 **2회 이상 중복 `dispose()` 호출 시 no-op 안전성**을 보장한다(`V12`).

---

## 6. 에셋 세트 무결성 검증 (`T24-W`, `E5`)

`AssetStore.loadSet(assetSetUrl)`은 런타임 시작 시 아래 불일치를 발견하면 **조용히 폴백하지 않고 개발 오버레이에 명시적 검증 오류 배너를 띄운다**:
1. `asset-set.json`에 기록된 `chef.glb`, `kitchen.glb`, `props.glb`, `clip-events.json`의 `SHA-256` 해시와 실제 fetch 바이트 해시 불일치.
2. `clip-events.json` 내 `targetChefGlbSha256` 또는 `assetSetId` 불일치.
3. 로드된 `chef.glb`에 필수 8개 클립(`idle`, `walk`, `carry_idle`, `carry_walk`, `pickup`, `putdown`, `chop`, `throw`) 또는 필수 3개 소켓(`hand_r_socket`, `carry_socket`, `hat_pivot`) 누락, 혹은 소켓 조상 노드의 `scale !== [1, 1, 1]`.
