# 오버쿡2 신규 Blender GLB 25개 오케스트레이션 작업서 및 결정표 (2026-11-21)

- 오케스트레이터: Orca (현재 세션 `af49e749-1014-4804-b6d6-58d73ee87d95`)
- 근거 문서:
  - `handoff/fubuki/오버쿡2_GLB_25개_적용표_2026-11-21_최종본.md`
  - `handoff/fubuki/oc2-glb-manifest-2026-11-21_v2.md`
  - `handoff/fubuki/oc2-glb-manifest-2026-11-21_v2.json`
- 병렬 세션 충돌 방지: `b4e76e6f-9ff4-4d36-a8d8-28ea05b34c28` 수정 파일(`vite.config.ts`, `ChefRigLibrary.ts`, `Story16PlayableApp.ts`, `Story44FloorVisual.ts`, `Kitchen34InteractiveScene.ts`) 비수정. `Story23SkyVisual.ts`, `Story43FloorVisual.ts`, `HangryHorde11KitchenVisual.ts`는 기존 변경 보존 후 최소 가산 통합.

## 1. 담당자 확인 필요 7건 실측 결정

| # | 항목 | 대상 GLB | 실측 월드 바운즈 (glTF) | 확정 결정 | 적용 대상 파일 |
|---|---|---|---|---|---|
| 1 | 2-6 회전판 배율 | `s26-turntable-rail-trim-v01.glb` | 외경 4.788m (반경 2.394m, 링 중심선 반경 2.20m) | **`scale = 1.0`**, `turntableGroup` 원점 `(0, 0, 0)` 장착 후 절차 `railRingMesh`/`plankMesh` 숨김 | `src/visual/levels/Story26MineVisual.ts` |
| 2 | 5-1 판자 레인 배율 | `s51-plank-lanes-v01.glb` | `[2.794, 0.178, 4.204]` (뗏목 폭 2.8m와 6mm 이내 일치) | **`scale = 1.0`**, `shellRoot` 중심 정렬 장착 (`y=0`) | `src/visual/levels/Story51RaftSceneAdapter.ts` |
| 3 | Horde 1-2 오븐 배율 | `horde12-oven-cabinet-visual-v01.glb` | `[0.686, 0.78, 0.686]` (`nominal_dev_slot: [0.7, 0.7, 0.8]`) | **`scale = 1.0`**, `h12_oven_1`, `h12_oven_2`, `h12_core_hearth_counter` 위치 장착 | `src/visual/levels/HangryHorde12KitchenVisual.ts` |
| 4 | 5-2 화덕 하우징 배율 | `s52-burner-housing-v01.glb` | `[0.871, 0.261, 0.871]` (`Col 5, Rows 4..5` 셀 폭 0.7m) | **`scale = 0.80`**, 중앙 화덕 2셀 `(pit.x, 0, rowZ(4))` 및 `(pit.x, 0, rowZ(5))` 각각 장착 | `src/visual/levels/Story52FireSceneAdapter.ts` |
| 5 | 4-1 연석 x 좌표 | `s41-street-edge-v01.glb` | `[3.0, 0.11, 0.345]` (도로 폭 `4.2m`, `minX=-2.1, maxX=+2.1`) | **`x = -2.1` (`rotY = +π/2`)**, **`x = +2.1` (`rotY = -π/2`)**, `z = -9..+9` (3m 간격 7모듈씩) | `src/visual/levels/Story41StreetVisual.ts` |
| 6 | 2-2 · 4-3 · Surf 3-4 부모 그룹 | `s22-roof-steam-vent-v01.glb`, `s43-moss-wall-v01.glb`, `surf34-boardwalk-trim-v01.glb` | 2-2 `[2.252, 0.91, 1.5]` / 4-3 `[3.583, 0.657, 0.516]` / Surf34 `[2.579, 0.812, 0.308]` | 2-2: `Story22ExternalBackground` `(6.8, 0.2, -3.6)` / 4-3: `Story43MossPerimeterWalls` `(±4.2, 0, -3.45)` / Surf 3-4: `surf34_boardwalk_trim_group` 북쪽 해안 `z = -(maxZ+0.28)` 4모듈 | `Story22SkyVisual.ts`, `Story43FloorVisual.ts`, `SurfStory34WaveVisual.ts` |
| 7 | 1-6 스터디 루트 평탄화 | `s16-airborne-study-v02.glb` | 래퍼 `S16_AirborneStudy` 아래 17개 계약 노드 존재 (오차 0.000m) | 고정 입력 `balloon.glb` 보존 + `flattenWrappedStageRoot()` 헬퍼로 단일 래퍼 루트 자동 평탄화 | `src/visual/fx/Story16StagePack.ts` |

## 2. 배치 소유권 및 검증 정책

- 공용 로더: `src/visual/levels/Oc2Glb25AssetLoader.ts` (headless 안전, GLB 비동기 로드 실패 시 기존 절차 메시 폴백 유지)
- 비충돌 비주얼 18개 파일 연결 후 `b4e76e6f` 터치 파일 3개 최소 가산 연결
- 완료 보고 전 `npx tsc --noEmit`, `npx vitest run`, `npm run build` 직접 수행 및 결과 기반 판정. (후부키 실기 캡처 검수 전까지는 `구현 완료 / 검증 대기` 표기)
