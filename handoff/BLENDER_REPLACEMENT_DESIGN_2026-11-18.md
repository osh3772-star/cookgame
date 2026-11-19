# Three.js 임시 모델 → Blender 교체 설계 (2026-11-18)

## 목표
- Three.js 코드로 즉석 생성하는 임시 모델(박스·실린더·구 조합)을
  Blender로 만든 정식 GLB 모델로 교체한다.
- 게임이 절대 안 깨지게, **교체 중에도 절차 모델을 폴백으로 유지**한다.
- 교체가 검증된 모델부터 절차 코드를 제거한다.

## 현재 상태 (실측)
- **이미 GLB인 것 (Astra 제작, `public/assets/astra/`):** 11개.
  kevin-platform, restaurant-environment, story15-gondola, story21-river-rafts,
  story22-sky-gondolas, story24-mine-shell, story31-castle-backdrop,
  story32-castle-library, story34-castle-backdrop, story35-bamboo-rafts,
  story36-supply-raft. 셰프/주방/소품 세트(`sets/pilot-e-m-v0.1`, `sets/proxy-v0.1`),
  스토리 1-6 DLC(`dlc-ingredients`, `dlc-vessels`)도 GLB로 있음.
- **Blender 원본:** `art/kitchen.blend`, `art/props.blend`,
  `build/submissions/astra-<스토리>-<이름>/v1/*.blend` — Astra가 스토리별로
  .blend를 만들고 GLB로 내보내는 구조가 이미 있음.
- **아직 절차 모델인 것 (코드 내 Geometry 생성 횟수):**
  Story25MineVisual 29, Story12KitchenVisual 23, Story42SwampRaftVisual 22,
  Story36RiverMineVisual 22, Story15GondolaVisual 22, ShuttlePlatformVisual 22,
  Story23SkyVisual 21, Story13KitchenVisual 19, Story41StreetVisual 18,
  Story26MineVisual 18, Story14KitchenVisual 18, RotatingIslandVisual 18,
  SurfStory34WaveVisual 16, Story24MineVisual 14, Story22SkyVisual 14,
  Story35RiverVisual 12, Story31CastleVisual 12, HangryHorde11KitchenVisual 10,
  Story32CastleVisual 6, 기타 다수. 주방 공용(Kitchen34InteractiveScene)도 27.
- **이미 있는 교체 패턴 (따라 할 것):** Story24MineShellAssetLoader.
  GLB 로드 → 루트 노드 추출 → 캐시/클론/dispose 패턴.
  비주얼 파일은 절차 메시를 `proceduralMeshes` Set에 모아두고,
  GLB가 들어오면 그 Set에 있는 것만 숨긴다. GLB가 없거나 실패하면
  절차 모델이 그대로 보여서 플레이가 안 막힌다. 이게 안전장치다.

## 교체 파이프라인 (모델 1개당)
1. **Blender 모델링** — `build/submissions/astra-<스토리>-<이름>/v1/<이름>.blend`를
   만든다. 기존 .blend가 있으면 그걸 기준으로 확장한다.
   - 스케일·원점·축을 게임 좌표계에 맞춘다 (기존 GLB와 동일 기준).
   - 노드 이름을 계약대로 짓는다 (예: `S24_MineEnvironment`).
     노드 이름은 로더가 찾는 키라서, 바꾸면 로더도 같이 바꿔야 한다.
2. **GLB 내보내기** — `public/assets/astra/<이름>-v1.glb`로 저장한다.
   텍스처 포함, Draco 압축은 기존 파일과 동일하게 (없으면 안 함).
   파일명은 버전 포함 (`-v1`, 교체 시 `-v2`).
3. **AssetLoader 작성** — `src/visual/levels/<이름>AssetLoader.ts`를 만든다.
   Story24MineShellAssetLoader를 그대로 본뜬다 (복붙 후 이름만 변경):
   `load*()`, `getGlbLoadStatus()`, `getGlbLoadError()`, `dispose()`,
   캐시/클론/dispose, `Loaded*` 인터페이스.
4. **비주얼 파일 연결** — 해당 `<이름>Visual.ts`에서:
   - 절차 메시를 `proceduralMeshes` Set에 모은다 (Story24MineVisual 패턴).
   - `load*()`를 호출하고, 성공 시 GLB 루트를 붙이고 절차 메시를 숨긴다.
   - 실패 시 절차 모델이 그대로 보이게 둔다 (폴백 유지).
5. **검증** — 스토리 페이지에서 GLB가 뜨는지, 절차 모델이 숨겨졌는지,
   충돌/스폰/장비 부착 위치가 안 틀어졌는지 확인한다.
   `tsc --noEmit` 0개, esbuild 변환 통과, Playwright로 페이지 로딩 확인.
6. **절차 코드 제거** — 검증이 끝난 뒤에만 절차 생성 코드를 지운다.
   (폴백을 바로 지우지 말 것. GLB 검증 → 한 번 더 플레이 확인 → 제거.)

## 우선순위 (먼저 할 것)
| 순위 | 대상 | 이유 |
|---|---|---|
| 1 | 주방 공용 (Kitchen34InteractiveScene, 절차 27) | 모든 스토리에 나오는 핵심. 단, `kitchen.glb`/`props.glb`가 이미 있어서, 먼저 이 GLB가 어디까지 커버하는지 확인하고 남는 부분만 Blender로 만든다 |
| 2 | 스토리 1-6 플레이 경로 (Story11/12/13/14 + 주방) | 지금 플레이 가능한 구간이라 가장 눈에 띔. Story12(23), Story13(19), Story14(18) 순 |
| 3 | 이미 GLB가 있는 스토리의 나머지 절차 부분 | Story22(14), Story24(14), Story31(12), Story32(6), Story35(12) — GLB 로더가 이미 있어서 연결만 하면 됨 |
| 4 | 큰 절차 파일들 | Story25(29), Story42(22), Story36(22), Story15(22), Story23(21), Story41(18), Story26(18), RotatingIsland(18), SurfStory34(16) |
| 5 | 나머지 | Story21(3), Story11(3), RiverEnvironment(3) 등 작은 것들 |

## 작업 분담 (오케스트레이터가 워커에게 할당)
- **Astra(오케스트레이터)가 할당한다.** 워커가 알아서 가져가지 않는다.
- **모델 1개 = 워커 1명 = 파일 1개.** 한 워커가 한 모델의 .blend + GLB +
  AssetLoader + 비주얼 연결까지 책임진다. (프로젝트 규칙: 파일당 워커 1명.)
- 워커는 커밋/푸시하지 않는다. Astra만 커밋한다.
- **Fubuki(QA)가 검증한다.** GLB 로딩, 절차 모델 숨김, 충돌/스폰 위치,
  화면 캡처 비교. 검증 전에는 `구현 완료 / 검증 대기`로 보고한다.
- 한 번에 여러 모델을 병렬로 하되, 같은 비주얼 파일을 두 명이 건드리지 않는다.

## 모델 1개당 체크리스트 (완료 기준)
- [ ] .blend가 `build/submissions/astra-<스토리>-<이름>/v1/`에 있음
- [ ] GLB가 `public/assets/astra/<이름>-v1.glb`에 있음
- [ ] AssetLoader가 있고 `load*()`가 GLB를 불러옴
- [ ] 비주얼 파일이 GLB 성공 시 절차 메시를 숨김
- [ ] GLB 실패 시 절차 모델이 그대로 보임 (폴백)
- [ ] `tsc --noEmit` 0개, esbuild 통과
- [ ] 스토리 페이지 Playwright 로딩 확인 (캔버스 + 앱 객체)
- [ ] Fubuki QA 통과
- [ ] 검증 후 절차 코드 제거 (별도 커밋)

## 주의할 것
- **절차 코드를 GLB 검증 전에 지우지 말 것.** GLB가 안 뜨면 게임이 빈 화면이 된다.
- **노드 이름·스케일·원점을 함부로 바꾸지 말 것.** 충돌 박스·스폰 위치·장비
  부착점이 노드 위치에 의존한다. 바꾸면 Kitchen34PlayController 쪽도 같이 봐야 한다.
- **GLB 파일 크기를 볼 것.** story-1-6 dlc-ingredients가 5.8MB로 제일 크다.
  새 GLB는 되도록 2MB 이하로, 텍스처를 과하게 넣지 않는다.
- **버전 관리:** GLB를 바꾸면 파일명을 `-v2`로 올리고 로더의 URL도 같이 바꾼다.
  같은 파일명을 덮어쓰면 캐시가 꼬인다.
- **커밋 전 `npm run typecheck` 필수.** 타입 오류가 155개까지 쌓였던 전례가 있다.

## 참고
- 본뜰 로더: `src/visual/levels/Story24MineShellAssetLoader.ts`
- 본뜰 연결: `src/visual/levels/Story24MineVisual.ts` (proceduralMeshes Set 패턴)
- GLB 목록: `public/assets/astra/` (11개), `public/assets/sets/`, `public/assets/story-1-6/`
- Blender 원본: `art/`, `build/submissions/astra-*/v1/`

## 기존 칼 소품 재사용 (2026-11-19 추가)
- `public/assets/sets/pilot-e-m-v0.1/props.glb`의 `knife` 노드에 칼날·나무 손잡이 메시가 이미 있다. 새 칼 GLB를 만들지 않는다.
- 1-6 기본 장면은 이 노드를 셰프 `hand_r_socket`에 붙여 손질 중에 표시한다. 공용 주방(`Kitchen34`)도 같은 노드를 재사용해 손질 클립 동안 표시한다.
- 다른 장면도 같은 `knife` 노드를 재사용한다. 칼이 필요한 장면은 먼저 이 노드의 메시·그립 앵커를 확인하고, 부족할 때만 새 모델을 검토한다.
