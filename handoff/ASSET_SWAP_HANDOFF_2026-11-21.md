# 에셋 교체(v1 GLB) · consolidated-1121 병합 인수인계 — 2026-11-21

작성: Claude Code. 다음 작업자가 바로 이어서 할 수 있도록 현재 상태·결정·미완·주의점만 정리했다.

## 1. 한눈에 보기

| 항목 | 상태 |
| --- | --- |
| 원격 `origin/main` | `14f3d16` (fast-forward 푸시 완료, 강제 푸시 아님) |
| `osh3772-star/consolidated-1121` | `14f3d16` = origin/main 과 동일 |
| 폴리시 4건(앵커·칼·dispose 가드·1-1 코너 카운터) | consolidated-1121-wt 작업트리에 **미커밋**으로 적용됨 |
| 로컬 `main` (OneDrive 체크아웃) | **아직 `6c007a3`** — fast-forward 미완 (6절 참고) |
| 검증 (폴리시 포함 작업트리) | tsc 0건 · vitest 41파일/282테스트 통과 · `npm run build` 성공 |
| 브라우저 실렌더 확인 | **안 함** (스테이션 교체 초기 단계에서만 임시 서버로 확인) |

백업 태그: `backup/main-before-consolidated-1121` → 옛 origin/main `fce7e5c` (**로컬 전용**, 원격에 안 올림).
fast-forward 푸시라서 `fce7e5c` 는 새 main 의 조상이라 히스토리가 보존돼 있다.

## 2. 한 일 (시간 순)

1. 감사 보고서(Google Doc, "오버쿡2 전체 검수 최종 보고서")를 읽고 "있는 에셋을 안 쓰는" 문제를 확인.
   - 보고서의 "`buildStationMesh`가 단일 교체 지점" 이라는 설명은 **낡았다.** 28맵 중 27맵은 `Kitchen34InteractiveScene` → `Kitchen34AssetLibrary.createEquipment` 경로(이미 `equipment.glb` 사용)이고, `buildStationMesh`는 Story 1-6 스테이지 경로다.
   - 환경 GLB는 `public/assets/astra/` 에 이미 있었다. 없던 것은 v1 스테이션 3종.
2. main 작업트리에서 구현 → `story16-playable-prototype` 워크스페이스로 의미 단위 이식 → 커밋 `dd45cfe`.
3. 그 브랜치를 consolidated-1121 에 병합 (충돌 없음, `6c007a3`).
4. origin/main 에만 있던 **132커밋**(주문 만료·팁, 사운드 큐, DEV 별, 4-4 밧줄 다리 등)을 consolidated-1121 에 병합 → 22파일 충돌을 "양쪽 기능의 합집합" 원칙으로 해결 → 커밋·푸시 `14f3d16`.
5. 폴리시 4건 적용 (미커밋).

## 3. 에셋 교체 내용 (무엇이 어디에 있나)

- **GLB 3종** `public/assets/astra/`: `oc2-story11-counter-plate-v01.glb`(27,500B) · `oc2-story11-seafood-crate-shell-v01.glb`(51,256B) · `oc2-chopping-board-knife-v01.glb`(53,428B). v1 원본과 MD5 일치 확인함.
- **fallback 번들** `public/assets/sets/w12-salad-equipment-v0.1/`: `equipment.glb`, `appliances.glb`.
- **`src/visual/story16/Story16StationGlbLibrary.ts`** (신규): GLTFLoader 기반 로더. 번들 `v1`(카운터·재료함·도마), `equipment`(싱크·화구+냄비·배식·반환), `appliances`(쓰레기통). headless(vitest)에서는 fetch 안 함. 종류별 `itemAnchor`/`progressBarY`/`topIconY` 표(STATION_SPECS).
- **`Story16StageSceneBuilder`**: `registerStationGlbSource()` / `mountLibraryStation()`. 라이브러리가 먼저, 없으면 기존 박스 폴백. stage pack 노드보다 우선하는 것은 crate·chopping_board·counter·plate_spawn 뿐이고, sink·stove·service_pass·plate_return·trash 는 pack 이 없을 때만 대체.
- **`Story16PlayableApp.init`**: 첫 스테이지 빌드 전에 v1 번들 로드. 실패해도 막지 않음. `loadStationGlbFallbackBundles()` 는 `fixtures/web/story-1-6/main.ts` 에서 pack 이 없을 때(`?pack=0` 등) 호출.
- **Kitchen34 경로**: `Kitchen34AssetLibrary.load(urls, {stationOverrides})`, `registerStationOverrides()`, `getStationOverrideRoots()`. counter/crate/chopping_board 가 v1 로 교체되고 `userData.k34StationOverride` 태그가 붙는다. `Kitchen34InteractiveScene.crateBadgeCenterY` 로 v1 크레이트 배지 높이(0.91) 보정.
- **Story 2-2**: `Story22SkyVisual` 이 sky-gondola GLB 를 마운트 (`glbUrl` 옵션, 데크 루트 위치 0 초기화, 로딩 중 dispose 가드).
- 테스트: `src/visual/story16/__tests__/station-glb-replacement.test.ts`(실제 GLB 를 디스크에서 파싱), `src/visual/levels/__tests__/story11-corner-counter.test.ts`(미커밋).

## 4. 병합 시 내린 결정 (되돌릴 때 참고)

원칙: consolidated 의 이식분(플로팅 조이스틱, 전체화면, 패널 게이트, 별 임계값)과 에셋 교체를 유지하고 main 의 새 기능을 얹는다.

- **전체화면**: consolidated 방식 유지(오버레이가 자체 버튼, `fullscreenchange` 로 선호도 저장). main 의 `onToggleFullscreen`/`toggleStory16Fullscreen` 은 **연결 안 함**(버튼 이중화 방지). 페이지 이동 시 `fullscreenchange` 가 저장값을 지울 가능성은 미확인.
- **`leaveToCampaignSelect`** 는 consolidated 의 `FRONTEND_MAP_SELECT_URL` 로 간다.
- **HUD**: consolidated 의 CSS/스프라이트 DOM 기반 위에 main 의 티켓 수명 바, `+N` 칩(5장 상한), 실패 배너, 팁 배수 배지, 첫 실행 가이드를 이식. 주문 바의 직계 자식이 `.story16-order-slot` 래퍼로 바뀜. main 의 옛 요소 id 를 단정하는 테스트가 있다면 깨질 수 있음. 새 요소 스타일은 `HUD_EXTRA_STYLE` 문자열(HudOverlay 내부)에 있고 `story16-hud.css` 는 건드리지 않음.
- **라벨**: 일시정지 메뉴는 main 의 '재시작'/'나가기' 를 채택(consolidated 는 '다시 하기'/'맵 선택').
- **결과 화면**: 별 모름(null)일 때 빈 별 3개 + '별 기준 미측정' 표시(consolidated 의 "행 숨김" 대신).
- **`Story16StagePack`**: consolidated 의 `registerStory16Backdrop` 방식 유지, main 의 `ServicePassTemplate` 훅은 제거(참조 없음).
- **4-4 밧줄 다리**: main 의 동기 마운트 + `y=0.02` 채택(consolidated 의 seq 방식 제거). 주석의 "0.05u below floor" 는 낡은 문구.
- **접시 내용물 렌더**: consolidated 의 `syncDishContents` 방식 유지(main 의 링 스프레드 `syncPlateContents` 는 없음). 시각 동등성 미검증.
- **`Story44RopeBridgeAssetLoader.ts`**: add/add 충돌 → 양쪽 export 를 합친 하나의 모듈.
- **`index.html`**: main 의 인라인 랜딩 런처는 루트 `index.html` 에 없다. 필요하면 `git show origin/main:index.html > public/prototype.html` 로 복원하고 타이틀 화면 링크를 다시 넣을 것.
- `fixtures/web/story-1-6/index.html` 에 main 쪽 boot-progress CSS 가 죽은 규칙으로 남아 있음(무해, 제거 가능).

## 5. 미적용 · 보류 (이유와 대안)

- **4-3 컨베이어 벨트 / 3-3 바닥 이음매**: 이 계열에 이미 다른 구현이 있어 main 방식(`Story43BeltVisualManager`, `Story33FloorSeamAssetLoader`)은 **적용하지 않음.**
  - 4-3: `Kitchen34InteractiveScene.mountStory43BeltTiles()` + `Story43BeltTileAssetLoader` 가 `story43-belt-tile.glb` 를 이미 깐다. 대안: 현 구현 유지.
  - 3-3: `Story33CastleVisual` 이 `Story33StoneFloorAssetLoader` 로 `story33-floor-seam-8x4.glb` 를 이미 로드한다. 대안: 현 구현 유지.
  - 알려진 잔여: 4-3 벨트가 일반 바닥 평면(8.2×7.2)보다 넓어 바깥 타일이 빈 배경 위에 놓임. 4-3/4-4 는 바닥 메시 자체가 없음(보고서 D5) — 에셋 교체와 별개 문제.
- **셰프 GLB 7종**(FK 리그 포함): 로스터 경로가 작은 변경으로 받을 구조가 아님. 셰프는 `Story16PlayableApp` chefSlots 가 일반 형태로 그림.
- **UI PNG 41개**(약 30.7MB): HUD 가 인라인 CSS 라 이미지 훅이 없음. 패널별 비율 맞춤 + 축소본 필요 → 후속.
- **Horde 1-1, 4-6, 2-5, 2-6, 4-2, 5-2 환경**: 맞는 GLB 가 없거나 작업이 큼.
- **`w12_salad_props.glb`, `roundtrip.glb`**: 게임 로더 없음 / QA 픽스처라 복사 안 함.
- Story 1-6 일반 플레이에서 싱크·화구·배식·반환·쓰레기통은 stage pack 이 계속 담당(라이브러리는 pack 이 없을 때만).
- D1(2-3 셰프 미렌더)은 런타임 재현이 필요한 별도 버그.

## 6. 미완 — 로컬 `main` 이동 (중요)

- 목표: 로컬 `main` 을 `osh3772-star/consolidated-1121`(= origin/main `14f3d16`)로 fast-forward.
- 막힌 이유: OneDrive 체크아웃(`C:\Users\eric5\OneDrive\Desktop\오버쿡`)의 `handoff/`, `build/` 아래에 **git 이 추적하지 않는 파일**이 수백 개 있고, 병합으로 들어올 같은 경로 파일과 겹쳐 `git merge --ff-only` 가 중단된다.
- 이미 한 정리(내용이 바이트 단위로 커밋과 같은 파일만 삭제 → git 이 복원 가능, 약 460개): 이후 사용자가 "파일 지우는 중?" 하고 물어 **중단함.** 내용이 다른 파일은 지우지 않고 `*.local-before-ff` 로 이름만 바꿔 보관(10개, `handoff/fubuki/overcook-world4-5a49fad-source/…` 아래).
- 중단 직전 `ChefDashState.ts` 삭제가 `Permission denied`, 다른 파일은 `No such file` → OneDrive 동기화/잠금으로 정리가 불안정.
- 결정 필요: ① 사용자가 직접 해당 폴더를 정리한 뒤 `git merge --ff-only osh3772-star/consolidated-1121`, ② 이 체크아웃은 그대로 두고 다른 워크트리에서 main 을 맞춤, ③ 안전하게 확인 후 계속. **임의로 더 지우지 말 것.**
- 보관 파일 `*.local-before-ff` 는 확인 후 필요 없으면 사용자가 정리.

## 7. 폴리시 4건 (미커밋, consolidated-1121-wt)

변경 파일: `Story16StationGlbLibrary.ts`, `Story16StageSceneBuilder.ts`, `Story16PlayableApp.ts`, `Story11KitchenVisual.ts`, `Kitchen34InteractiveScene.ts`, `station-glb-replacement.test.ts`, 신규 `story11-corner-counter.test.ts`.

1. 앵커 높이: counter/plate_spawn `0.84→0.805`, crate `0.84→0.86`. 화구 냄비 앵커(1.09)는 쌀이 떠 보일 수 있으나 **equipment.glb 로 확인 안 해 미변경.**
2. 도마 칼: 판 위에 아이템이 있으면(`itemOnSurface != null`) 칼을 숨김(기존엔 썰 때만).
3. `Story16PlayableApp.init`: 라이브러리 로드 중 dispose 되면 라이브러리를 해제하고 return.
4. Story 1-1 코너 카운터: `Story11KitchenVisual` 에 옵션 `{createCornerCounter}` 추가, `Kitchen34InteractiveScene` 이 `createEquipment('counter')`(v1 오버라이드일 때만)를 넘김. null/예외면 박스 폴백.
   - 검증 한계: 축별 비균등 스케일로 맞추며 테스트는 합성 박스(0.9×0.8×0.9)라 **실제 GLB 비율에서 늘어나는지 미확인.** Kitchen34 레벨 팩토리 통합 테스트 없음(tsc 로만 확인).

이 변경을 커밋·푸시할지는 사용자 결정. (이 md 도 같은 작업트리의 미커밋 파일이다.)

## 8. 검증 결과

- consolidated-1121-wt (폴리시 포함, 미커밋 상태): `npx tsc --noEmit` 0건 · `npx vitest run` 41파일/282테스트 통과 · `npm run build` 성공.
- 푸시된 `14f3d16` 자체: tsc 0건 · vitest 40파일/278테스트 · build 성공(병합 직후 확인).
- 잡음(실패 아님): vitest 가 node 에서 상대경로 GLB URL(`/assets/...`)을 못 불러 `ERR_INVALID_URL` 경고를 낸다. 로더는 폴백으로 동작하도록 설계됨. `vite build` 는 story16 청크 크기 경고가 있었음.
- **브라우저 실렌더 미확인 항목**: Story41 신호등 위치(z -3.8→-1.4), Story22 소품, Story25 다리 데크 y 오프셋, HUD 추가 스타일, 결과/일시정지 화면, 폭풍 스테이지의 스테이션 방향(stand point 기준 yaw 계산이라 칼름 단계와 반대로 보일 수 있음), 크레이트 배지·아이콘 높이(1-1, 1-6 balloon 만 확인).

## 9. 5196 서버에 대해

`:5196` 은 `story16-playable-prototype` 워크스페이스의 `vite preview`(정적 `dist`)다. git 상태를 보여주지 않는다.
이 워크스페이스에서 `npm run build` 를 돌리면 `dist` 가 덮어써지므로 5196 화면은 그 빌드를 반영한다.
원격 main 이 새 커밋을 가리키는지는 `gh api repos/osh3772-star/overcook/branches/main` 으로 확인했다(`14f3d16`).

## 10. 주의사항 · 환경

- **푸시 인증**: 이 PC 의 `~/.gitconfig` 에 `credential.https://github.com.username oauth` 가 있어 기본 푸시가 `oauth@github.com` 으로 시도돼 실패한다. 푸시는 아래처럼 했다(gh 로그인 사용):
  `git -c credential.helper= -c credential.https://github.com.username=osh3772-star -c 'credential.helper=!gh auth git-credential' push origin HEAD:main`
- **보안**: 작업 중 `git config` 출력에 `~/.gitconfig` 의 GitHub 토큰(`gho_…`)이 세션에 노출됐다. 사용·저장은 안 했지만 **폐기·재발급 권장.**
- git 이 `.git/worktrees/overcooked-duo-pristine-check`, `…/story-verify-2073438` 삭제 시 `Permission denied` 를 낸다. 오래된 워크트리 메타 정리 실패이며 동작에는 영향 없음.
- consolidated 워크트리 경로: `C:\Users\eric5\consolidated-1121-wt`. 프로토타입 워크스페이스: `C:\Users\eric5\orca\workspaces\오버쿡\story16-playable-prototype` (현재 `dd45cfe` 기준, 변경분은 이미 병합됨; `nul` 이라는 빈 미추적 파일이 있음, 무시).
- 줄바꿈(LF/CRLF) 경고가 여러 파일에서 난다. `Story11KitchenVisual.ts` 는 프로토타입 워크스페이스에서 내용 변화 없이 `M` 으로 보인 적 있음(줄바꿈 때문).
- 원본 감사 보고서의 위치·라인 인용은 일부 낡았다(Story16StageSceneBuilder 984줄 스냅샷 기준). 코드는 항상 현재 저장소를 기준으로 볼 것.
- CLAUDE.md 규칙 10: 필요한 폴더만 열람(토큰 절약).

## 11. 다음 작업자 체크리스트

- [ ] 로컬 main 이동 방식 결정 후 실행(6절). 파일을 더 지우기 전에 사용자 확인.
- [ ] 폴리시 4건 + 이 md 커밋 여부 결정, 푸시는 위 인증 방식으로.
- [ ] 브라우저로 1-1, 1-6, 2-2, 4-1, 4-4, 결과/일시정지 화면을 직접 보고 8절 미확인 항목 확인.
- [ ] 화구 냄비 앵커(쌀 높이) equipment.glb 로 확인.
- [ ] (후속) 셰프 GLB, UI PNG, 4-3/4-4 바닥, Horde 1-1 환경.
