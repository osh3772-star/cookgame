# S2 분석 보고서 — World 2 (Story 2-1 ~ 2-6 + 변형 상태 + W01/W03 키트·음식)

- 작성일: 2026-11-22
- 담당 범위: World 2 (`Story 2-1` ~ `Story 2-6` + `t30` 변형 상태 + W01 `03/04/09` + W03 `07/08/10/11`)
- 상태: **분석 완료 / 검증 대기**
- 근거 대조 방식:
  - 모든 미리보기 원본(`handoff/fubuki/오버쿡2_확장_03차_12장/png/*.png`, `handoff/fubuki/오버쿡2_확장_01차_16장/png/*.png`), 최신 게임 캡처(`handoff/PREVIEW_VS_MAP_DIFF_2026-11-21/captures/*.png`), 나란히 비교 이미지(`handoff/PREVIEW_VS_MAP_DIFF_2026-11-21/side-by-side/*.png`)를 `read_file`로 직접 육안 확인함.
  - `wave-03-source-index.csv` 및 `wave-01-source-index.csv`를 기준으로 **원작 확정**과 **컨셉 해석**을 구분함.
  - `handoff/fubuki/오버쿡2_GLB_25개_적용표_2026-11-21_최종.md` §4는 과거 시점 기록이므로, 최신 캡처 및 현재 `src/visual/`·`public/assets/` 코드를 직접 재검증하여 **GLB 사용 여부 vs Three.js 절차 폴백 여부**를 명시함.

---

## 0. GLB 적용 현황 재검증 요약 (구 적용표 §4 대비 현재 코드·최신 캡처)

| 대상 맵 | 신규 25종 / 전용 GLB 파일 | 구 §4 기록(과거) | 현재 코드·최신 캡처 재검증 결과 |
|---|---|---|---|
| **2-1** | `story21-river-rafts-v1.glb` + `s21-river-bank-layered-v01.glb` | 녹색 직육면체 둑 | **GLB 2종 모두 렌더 확인.** 통나무 뗏목(`S21_PrepRaft`/`S21_CookRaft`) + 층상 암석 둑(`s21-river-bank-layered-v01.glb`) 17개(좌6·우6·북5) 적용됨. 단, ㄷ자 직각 반복 배치 및 수면/연잎 버그 잔존. |
| **2-2** | `story22-sky-gondolas-v1.glb` + `s22-roof-steam-vent-v01.glb` | 지붕·배기관 없음 | **GLB 2종 모두 렌더 확인.** 3바구니 GLB 적용 + `s22-roof-steam-vent-v01.glb` 마운트됨. 단, 지붕이 우측 덱과 떨어져 허공(`[6.8, 0.2, -3.6]`)에 떠 있고 증기 FX 미연결. |
| **2-3** | `story23-shuttle-basket.glb` + `s23-dining-checkered-v01.glb` | 식탁 카메라 밖 / 미확인 | **GLB 2종 모두 렌더 확인.** 셔틀 외피 GLB 적용(좌·우 주방은 절차 박스). **`s23-dining-checkered-v01.glb`는 하단 셔틀 위가 아닌 반대편 북쪽 허공(`-0.35, 0, -3.65`, `scale=0.56`)에 1개만 오배치됨.** |
| **2-4** | `story24-mine-shell-v1.glb` | (25종 대상 외) | **전용 쉘 GLB 렌더 확인.** `S24_MineEnvironment` 적용되어 절차 메시 숨김. 단, 외곽 동굴 암벽·발광 광석·랜턴 대비 부족. |
| **2-5** | `s25-crystal-cluster-blue-v01.glb` + `s25-crystal-cluster-green-v01.glb` | 작은 조각만 보임 | **청/녹 수정 GLB 각 5군집 렌더 확인.** 반면 바닥·절벽·비계·교량·레일·랜턴은 전부 Three.js 절차 프리미티브이며, 동측 터널 밖 허공에 오프스테이지 광차 상자 3개가 노출되는 버그 발견. |
| **2-6** | `story26-mine-floor-v02.glb` + `s26-turntable-rail-trim-v01.glb` | 민짜 갈색 원판 | **GLB 2종 모두 렌더 확인.** 황토 바닥 GLB + 판자·철제 링 원판 GLB 적용 및 `t30` +90° 회전 작동 확인. 단, 직선 교차 레일·광차 바퀴·배경 동굴/벽/식당이 전면 부재. |
| **W03 음식** | `build/submissions/kitchen34/1/ingredients.glb` (개별 재료 5상태) | — | **개별 재료 GLB 존재, 완성 요리 전용 GLB 부재.** `layoutDishContents`가 접시 위 재료를 수평 링으로 나란히 배치하여 치즈버거 수직 적층·파스타 면 바닥 적층 불가. 초기 캡처는 빈 접시 상태. |

---

## 1. Story 2-1 (+ W01 03 raft stage, 04 raft kit)

- 비교 파일:
  - 미리보기: `01-story-2-1-raft.png`, `03-raft-stage.png`, `04-raft-kit.png`
  - 게임 캡처: `story-2-1.png`, `story-2-1-t30.png`
  - Side-by-side: `w03-01-story-2-1.png`, `w01-03-raft-stage.png`, `w01-04-raft-kit.png`
- 출처 성격(`wave-03-source-index.csv` #01, `wave-01-source-index.csv` #03/04):
  - **원작 확정**: 푸른 물로 분리된 주황 통나무 뗏목 2척, 근경 조리·배식 설비, 상단 뗏목 이동 존재.
  - **컨셉 해석**: `01-story-2-1-raft.png` 상단 뗏목의 싱크 2개 vs `03-raft-stage.png` 상단 뗏목의 도마 2개·닭다리(원작 2-1은 도마 2개), `04-raft-kit.png` 목재 캐비닛·물결 파츠 단품, 정확한 이동 위상·속도 미측정.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | 푸른 수로로 나뉜 상단 준비 뗏목 + 하단 조리·배식 뗏목 2단 배치 `[원작 확정]` | 상단 이동 뗏목(`5.6×2.1`) + 하단 고정 뗏목(`6.3×2.8`) 2단 배치 | `일치` (세부 치수는 `_DEV` 설정) | 일치 | `src/visual/levels/Story21KitchenLayout.ts:6-7`, `Story21KitchenCourse.ts:118-220` |
| 2 | 바닥 | 주황색 굵은 원통 통나무 + 끝단 V자 홈 + 굵은 밧줄 매듭·말뚝 데크(`01`, `03`, `04-raft-kit`) `[원작 확정]` | `story21-river-rafts-v1.glb`(`S21_PrepRaft`, `S21_CookRaft`) 로드·렌더됨 | **GLB 사용.** 기본 통나무·밧줄 형태는 구현되었으나 키트(`04`) 대비 통나무 광택·끝단 갈라짐·중앙 결속 매듭 3곳의 입체감이 단순함 | 하 | `public/assets/astra/story21-river-rafts-v1.glb`, `src/visual/levels/Story21RiverAsset.ts:11-16`, `Story21RiverVisual.ts:392-405` |
| 3 | 벽·외곽·건물 | 북측(화면 상단)에만 자연스럽게 굴곡진 주황 층상 암석 둑 + 초록 잎이 수변을 감쌈(`01`) `[원작 확정]` | `s21-river-bank-layered-v01.glb`를 좌(`x=-7.2`, 6개)·우(`x=+7.2`, 6개)·북(`z=-5.2`, 5개) 3면에 직각 ㄷ자 형태로 총 17개 반복 배치 (구 §4 녹색 박스는 교체됨) | **GLB 사용.** 원작에 없는 좌·우 직선 암석 벽이 수로를 닫아 사각 수조처럼 보이며, 동일 모듈 17개가 균일 간격·동일 각도로 기계적 반복됨 | 상 | `public/assets/astra/s21-river-bank-layered-v01.glb`, `src/visual/levels/Story21RiverVisual.ts:246-284` (`_loadRiverbankGlb`, 절차 `Story21Riverbanks` 숨김) |
| 4 | 배경·환경 | 선명한 밝은 청록색(터콰이즈) 강물 + 흰색 유속 파문 + 뗏목 가장자리 흰 물보라(`01`, `03`, `04-raft-kit` 우하단) `[원작 확정]` | 화면 전체가 매우 어두운 남청색(다크 네이비) 평탄 수면으로 보이며 흰색 파문·물보라·뗏목 주변 포말 없음 | **Three.js 절차 폴백(`RiverEnvironmentVisual`).** `_enhanceWaterContrast()`가 `0x1da8c8`을 지정하나 실제 렌더는 극도로 어두운 남청색이며 유속 파문·물보라 텍스처(`mat.map = null`)가 제거되어 물결감이 전무함 | 상 | `src/visual/levels/RiverEnvironmentVisual.ts:175-227`, `Story21RiverVisual.ts:170-190` |
| 5 | 소품·장식 | 수면 위 입체 녹색 연잎 군집 + 분홍 연꽃 + 물가 관목(`01`) `[원작 확정]` | 수면 위 **밝은 청록색 직사각형 8개**, 외곽 단순 분홍 삼각형 4개, 주황 육각기둥 바위 12개 분산 배치 | **Three.js 절차 폴백 + 버그.** `Story21RiverVisual._enhanceWaterContrast()`가 `geometry.type === 'PlaneGeometry'` 조건으로 순회하면서 `RiverEnvironmentVisual`의 `leafMeshInstances`(`PlaneGeometry(0.5, 0.25)`) 8장의 녹색 재질(`0x4a8a3a`)까지 청록색(`0x1da8c8`)으로 덮어씀. 연꽃도 삼각 평면 1장(`ShapeGeometry`)에 불과함 | 상 | `src/visual/levels/Story21RiverVisual.ts:172-189`, `RiverEnvironmentVisual.ts:229-384` |
| 6 | 조리대·스테이션 | 따뜻한 갈색 목재 판자 캐비닛(`04-raft-kit` 좌하단), 빨간 히트램프 2개 달린 은색 배식대, 빨간 테두리 튀김기 2대, 보라색 반환대, 초록 테두리 사각 쓰레기통, 상단 도마 2개(`03` 원작) vs 싱크 2개(`01` 컨셉) `[원작 확정 + 컨셉 혼재]` | 공용 청록/다크그레이 `equipment.glb` 카운터·검은 철망형 튀김기·히트램프 없는 그릴 배식대·원통형 쓰레기통·목재 뚜껑 상자; 상단 뗏목은 도마 2개(`03` 원작 일치, 무세척 반환 정책) + 소화기 1개 | **공용 GLB 사용(테마 미적용).** 목재 캐비닛(`04-raft-kit`)·빨간 히트램프 배식대·주황 튀김기·사각 초록 쓰레기통 외형이 미반영되어 주황 통나무 뗏목과 짙은 청록 스테이션의 색감 이질감이 큼 | 중 | `src/visual/fx/Kitchen34AssetLibrary.ts:27-76` (`equipment.glb` + v1 override), `Story21KitchenCourse.ts:118-220` |
| 7 | 기믹 | 상단 뗏목 X/Z 수로 이동(단일 스틸이라 정확한 경로·속도 미측정) `[원작 확정: 이동 존재]` | `story-2-1.png` → `story-2-1-t30.png` 비교 시 상단 준비 뗏목이 우측·전방으로 실제 이동함 확인 | `일치` (X/Z 주기 이동 정상 동작; 세부 주기는 `_DEV` 정책) | 일치 | `src/visual/levels/Story21RiverMotion.ts:31-84`, `Story21KitchenLayout.ts:8-9` |
| 8 | 재료·요리 모델 | `03-raft-stage.png`에 생닭다리·감자튀김·음료컵·접시 위 조리품 표시 `[컨셉 해석]` | 초기 캡처(`story-2-1.png`, `t30`)는 조리 시작 전 상태라 빈 접시 4장·상자 뚜껑 아이콘만 표시 | 실제 튀김 조리·접시 위 감자튀김/닭고기 튀김 3D 모델은 정지 캡처에서 `미캡처/확인 불가` | 미캡처/확인 불가 | `build/submissions/kitchen34/1/ingredients.glb` (`potato_*`, `chicken_*`), `Kitchen34InteractiveScene.ts:5806-5934` |
| 9 | 셰프 | 미리보기 무인 `[컨셉 해석]` | `chef.glb` 빨강(하단 뗏목)·파랑(상단 뗏목) 셰프 2명 정상 스폰 및 선택 링 표시 | `일치` | 일치 | `public/assets/sets/pilot-e-m-v0.1/chef.glb`, `src/visual/chef/ChefVisual.ts` |
| 10 | 조명·색감·FX | 화사한 낮 햇빛, 밝은 수면 반사, 뗏목 주변 물보라 FX(`01`, `03`) `[원작 확정]` | 전반적 저명도·저대비 조명, 물보라/파문 FX 부재 | 낮 강변의 청량한 채광·수면 하이라이트 및 물결 FX 부재 | 중 | `src/visual/lighting/KitchenLighting.ts`, `Story21RiverVisual.ts:170-190` |
| 11 | 카메라·구도 | 정면 수평 고각(Yaw ≈ 0°), 두 뗏목이 화면 가로로 정렬되며 강물이 화면을 가득 채움(`01`, `03`) `[원작 확정]` | 직교 사선뷰(Pitch 50°, Yaw 35°)로 뗏목이 대각선 회전 배치되고 사각 외곽이 어두운 빈 여백으로 남음 | 정면 수평 구도 대비 35° 사선 틀어짐 및 화면 외곽 여백 과다 | 중 | `src/visual/camera/KitchenCameraRig.ts:35-38`, `Story21KitchenLayout.ts:11` |
| 12 | HUD | 클린 스테이지 컷 `[컨셉 해석]` | 좌상단 주문서 2장(감자튀김·닭고기 튀김, 감자는 텍스트 배지), 상단 타이틀, 우하단 타이머 + 하단 중앙 개발 문구(`개발 배치 ... _DEV`)·`임시 제한시간`·`개발 점수` 노출 | 개발자용 `_DEV`/임시 문구 잔존 및 감자 아이콘 미표시(텍스트 배지) | 하 | `src/visual/campaign/KitchenCampaignHud.ts`, `src/visual/frontend/ingredient-icon-atlas.ts` |

---

## 2. Story 2-2 + middle displaced

- 비교 파일:
  - 미리보기: `02-story-2-2-balloon.png`, `12-story-2-2-middle-displaced.png`
  - 게임 캡처: `story-2-2.png`, `story-2-2-t30.png`
  - Side-by-side: `w03-02-story-2-2.png`, `w03-12-story-2-2-displaced.png`
- 출처 성격(`wave-03-source-index.csv` #02, #12):
  - **원작 확정**: 3개의 공중 목재 바구니(더 좁은 중앙 덱), 중앙 덱이 화면 상단(-Z)으로 분리 이동하며 좌·우 덱은 위치 유지(`12` PS4 실기 영상 근거), 중앙 덱 도마 2개(`12`), 우상단 기와 지붕·배기관, 우하단 풍차, 좌측 식당 발코니.
  - **컨셉 해석**: `02-story-2-2-balloon.png` 중앙 덱의 싱크 2개(실제 원작 `12`는 도마 2개), 정확한 상승 거리·유지 시간 미측정.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | 공중 3바구니(좌 배식·중 좁은 이동 덱·우 대형 조리 덱) 배치 `[원작 확정]` | 좌(`2.8×2.8`)·중(`2.8×2.8`)·우(`4.9×4.9`) 3바구니 배치 | 중앙 덱 폭이 좌측과 동일(`2.8m`)해 원작의 "더 좁은 중앙 덱" 비율이 다소 완화되고 덱 간격이 밀착됨 | 하 | `src/visual/levels/Story22KitchenLayout.ts:6-9` |
| 2 | 바닥 | 밝은 목재 널판지 + 두꺼운 크림색 파이프 난간 + 굵은 밧줄 감김 + 위커(등나무) 바구니 외벽(`02`, `12`) `[원작 확정]` | `story22-sky-gondolas-v1.glb`(`S22_ServeDeck`, `S22_PrepDeck`, `S22_CookDeck`) 로드·렌더됨 + `Story22Decorations` 절차 박스 3개(남측 갈색 판·중앙 북측 떠 있는 작은 베이지 판·우측 회색 정사각 슬래브) | **GLB + 절차 혼용.** 바구니 GLB는 적용되었으나 난간 굵기·모서리 황동 브래킷·매듭 디테일이 얇고, `Story22Decorations`의 절차 박스 3개가 덱 바깥 허공에 용도 불명의 판 조각처럼 떠 있음 | 중 | `public/assets/astra/story22-sky-gondolas-v1.glb`, `src/visual/levels/Story22SkyAsset.ts:13-19`, `Story22SkyVisual.ts:387-433` |
| 3 | 벽·외곽·건물 | ① 좌측 식당 발코니(체크 식탁·손님·`THE SKY` 간판·연결 목교), ② 우상단 우측 덱에 붙은 기와 지붕+증기 배기관, ③ 우상단 거대 빨간 열기구 본체·현수 로프, ④ 우하단 빨간 돛 풍차(`02`, `12`) `[원작 확정]` | ① 좌측은 **갈색 수직 평면(`PlaneGeometry(6, 2.4)`) 1장**과 의자 1개뿐, ② `s22-roof-steam-vent-v01.glb`는 마운트되었으나 **우측 덱에서 멀리 떨어진 허공(`[6.8, 0.2, -3.6]`)에 분리 부유** (구 §4 "없음"에서 "로드되나 분리 부유"로 재검증), ③ 거대 열기구·현수 로프 전무, ④ 풍차 대신 회색 사각 슬래브 1장 | **GLB 오배치 + 핵심 구조물 3종 누락.** 지붕 GLB가 덱과 단절된 채 허공에 떠 있고, 좌측 식당이 단순 갈색 띠로 왜곡되며, 열기구 본체·풍차가 전혀 없음 | 상 | `public/assets/astra/s22-roof-steam-vent-v01.glb`, `src/visual/levels/Oc2Glb25AssetLoader.ts:257-258`, `Story22SkyVisual.ts:435-481, 498-516` |
| 4 | 배경·환경 | 화면 전체를 채우는 선명한 파란 하늘 + 구름 + 하단 원경 지상 섬 + 소형 빨간 열기구(`02`, `12`) `[원작 확정]` | 수직 배경막 `PlaneGeometry(40, 24)`(`z=-8`)가 사선 카메라에서 **화면 정중앙을 대각선으로 가르는 흑남색/회청색 절단선**을 만듦; 구름·원경 풍선은 저폴리 흰 타원구/이코사헤드론 10개뿐; 원경 섬·소형 빨간 열기구 없음 | **Three.js 절차 폴백 결함.** 수직 평면 skyMesh가 화면 절반만 덮어 좌하단이 어두운 검남색 공허로 절단되며, 구름이 돌멩이 같은 저폴리 구체로 보임 | 상 | `src/visual/levels/Story22SkyVisual.ts:189-281` (`_createSkyBackground`) |
| 5 | 조리대·스테이션 | 좌 배식대(2램프)·소고기/파스타 상자, 중앙 도마 2(`12` 원작; `02`는 싱크 2 컨셉)·새우/생선 상자, 우측 U자 냄비 2·팬 3·접시 3·반환대·쓰레기통·소화기 `[원작 확정(12)]` | 모든 기능·배치가 원작(`12`)과 일치(중앙 도마 2 적용). 단, 공용 청록/회색 `equipment.glb` 스킨 사용 | **공용 GLB 사용.** 기능 배치는 일치하나 원작의 목재 카운터·빨간 화구·은색 2램프 배식대·사각 초록 쓰레기통 외형 미반영 | 중 | `src/visual/fx/Kitchen34AssetLibrary.ts`, `Story22KitchenCourse.ts`, `Kitchen34InteractiveScene.ts:3069-3109` |
| 6 | 기믹 | 중앙 덱이 현수 로프 2가닥에 매달려 화면 상단(-Z)으로 **덱 깊이 상당량 완전 분리 이동**(`12`) `[원작 확정: 방향·분리 / 시간 미측정]` | `story-2-2.png` → `story-2-2-t30.png`에서 중앙 덱이 -Z로 이동하나 `STORY22_PREP_Z_MOTION_DEV = { from: 0.7, to: -0.7 }`(총 1.4m, 덱 깊이 2.8m의 50%)로 변위가 작아 `t30`에서도 좌·우 덱과 크게 겹쳐 보임; 상단 현수 로프 2가닥 없음 | 이동 방향은 일치하나 변위 폭이 `12` 대비 작아 분리 체감이 약하고, 현수 로프 부재로 공중 이동 개연성이 떨어짐 | 중 | `src/visual/levels/Story22KitchenLayout.ts:8`, `Story22SkyMotion.ts:28-76` |
| 7 | 소품·장식 | 좌·우 덱 사각 화덕 위 활활 타는 버너 불꽃 2곳, 구명환 2~3개, 다채로운 삼각 가랜드, 모래주머니(`02`, `12`) `[원작 확정]` | `createSkyBurnerProp` 절차 메시(회색 원통+갈색 노즐+정적 단색 주황 원뿔 1개) 2개; 소형 구명환 1개·하단 소형 가랜드는 덱 GLB에 포함; 모래주머니 없음 | **Three.js 절차 폴백(버너).** 버너가 정적 주황 콘으로 단순화되어 화덕 프레임·화염이 없고 모래주머니·대형 깃발 줄 부재 | 중 | `src/visual/kitchen/Kitchen34InteractiveScene.ts:3027-3051, 3094-3107` |
| 8 | 재료·요리 모델 | 소고기 파스타·해산물 파스타 조리·플레이팅(`10-pasta-two-meals.png` 연계) `[원작 확정]` | 초기 캡처(`story-2-2.png`, `t30`)는 빈 접시 3장·상자 뚜껑 아이콘만 표시 | 조리 중/완성 파스타 3D 모습은 캡처상 `미캡처/확인 불가` (코드/GLB 상세는 §7 참조) | 미캡처/확인 불가 | `build/submissions/kitchen34/1/ingredients.glb`, `Kitchen34InteractiveScene.ts:5806-5934` |
| 9 | 셰프 | 미리보기 무인 `[컨셉 해석]` | `chef.glb` 파랑(좌 덱)·빨강(우 덱) 2명 정상 스폰 | `일치` | 일치 | `public/assets/sets/pilot-e-m-v0.1/chef.glb` |
| 10 | 조명·색감·FX | 청명한 하늘 채광 + 배기관 흰 증기 + 타오르는 버너 불꽃 FX(`02`, `12`) `[원작 확정]` | 어두운 배경 톤, `s22-roof-steam-vent-v01.glb` 내부 `fx_steam_outlet` 앵커에 런타임 증기 FX 미연결, 버너 화염 파티클 없음 | 증기·화염 FX 전면 부재 및 하늘 채광 부족 | 중 | `Story22SkyVisual.ts:498-516`, `KitchenLighting.ts` |
| 11 | 카메라·구도 | 정면 수평(Yaw ≈ 0°), 3바구니 가로 정렬 `[원작 확정]` | Pitch 50° / Yaw 35° 직교 사선뷰로 대각선 배치 | 사선 각도로 인해 수직 skyMesh 대각선 절단선과 분리 지붕이 부자연스럽게 노출됨 | 중 | `src/visual/camera/KitchenCameraRig.ts:35-38`, `Story22KitchenLayout.ts:11` |
| 12 | HUD | 클린 컷 `[컨셉 해석]` | 주문서 2~3장(소고기 파스타·해산물 파스타) 정상 표시되나 **`파스타 면` 항목이 2D 아이콘 없이 남색 텍스트 배지**로 표시됨 + 하단 `_DEV` 개발 배너 노출 | `pasta` HUD 스프라이트 누락 및 개발 문구 잔존 | 중 | `src/visual/frontend/ingredient-icon-atlas.ts:8`, `KitchenCampaignHud.ts` |

---

## 3. Story 2-3 (★ `s23-dining-checkered` 위치·크기·구도 집중 검증)

- 비교 파일:
  - 미리보기: `03-story-2-3-balloon.png`
  - 게임 캡처: `story-2-3.png`, `story-2-3-t30.png`
  - Side-by-side: `w03-03-story-2-3.png`
- 출처 성격(`wave-03-source-index.csv` #03):
  - **원작 확정**: 좌·우 분리 곤돌라 주방 2개 + 하단 손님 식당 발코니(빨간 체크 식탁·의자·화분 + 전달 카운터 4칸).
  - **컨셉 해석**: 연결 상세 및 이동 타이밍 미측정.

> [!IMPORTANT]
> **`s23-dining-checkered-v01.glb` 집중 검증 결과 (`CAP/story-2-3.png`, `CAP/story-2-3-t30.png`, `Story23SkyVisual.ts:491-558, 613-634`)**
> - 구 적용표 §4는 "카메라 밖 / 화면에 없음"으로 판정했으나, 최신 캡처 육안 확인 결과 **`s23-dining-checkered-v01.glb`는 실제 화면에 렌더링되고 있음**.
> - 그러나 **위치·소속·개수·크기가 모두 원작(`03-story-2-3-balloon.png`)과 정반대**임:
>   1. **위치/소속 오류**: 원작의 체크 식탁 3세트는 **하단 이동 셔틀 발코니(`shuttleGroup`, `z = +3.5`) 위**에 탑승해 좌·우로 함께 이동해야 하나, 현재 코드는 고정 그룹 `decorationsGroup`의 **북쪽 허공(`(-0.35, 0, -3.65)`)**에 배치함. 그 결과 하단 셔틀 바구니 바닥은 완전히 텅 비어 있고, 식탁 1개만 두 주방 사이 북쪽 허공에 떠 있음.
>   2. **크기/개수/구도 오류**: `scale.setScalar(0.56)`으로 절반 가까이 축소되어 1세트만 떠 있으며, 바로 뒤에 미텍스처 베이지 원통+구체 손님 실루엣(`y=0.2/0.6, z=-4.12`)과 거대한 갈색 납작 원반(`hill1/hill2`)이 겹쳐 매우 기이한 구도를 형성함.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | 좌·우 분리 공중 주방 2개 + 하단 X축 왕복 전달·식당 발코니 1개 `[원작 확정]` | 좌(`4.2×4.2`)·우(`4.9×4.9`) 고정 주방 + 하단(`z=3.5`, `4.2×2.8`) X축 왕복 셔틀 배치 | `일치` | 일치 | `src/visual/levels/Story23KitchenLayout.ts:6-9` |
| 2 | 바닥 | 황토색 목재 널판지 바닥 + 굵은 크림색 파이프 난간·로프 + 위커 바구니 외벽(`03`) `[원작 확정]` | 좌·우 주방은 **100% Three.js 절차적 단색 갈색 박스(`0x8B7355`) + 가는 원통 난간**(GLB 없음); 하단 셔틀만 `story23-shuttle-basket.glb`(`S23_ShuttleBasket_Skin`) 외피 적용, 바닥 상판은 여전히 단색 황갈색(`0x8B6914`) | **좌·우 주방 절차 폴백 / 셔틀 부분 GLB.** 좌·우 주방에 널판지·위커 디테일이 전혀 없고, 셔틀 바닥도 민짜 단색임 | 중 | `src/visual/levels/Story23SkyVisual.ts:261-489`, `public/assets/sets/map-tools-v0.1/story23-shuttle-basket.glb`, `Story23ShuttleBasketAssetLoader.ts:4-17` |
| 3 | 소품·장식 | 하단 셔틀 발코니 위 4칸 카운터 뒤쪽에 **빨간 체크 식탁 3개 + 빨간 의자 + 화분 2개** 탑승(`03`) `[원작 확정]` | **`s23-dining-checkered-v01.glb` 1개가 `scale=0.56`으로 북쪽 허공(`-0.35, 0, -3.65`)에 고정 부유** + 뒤에 절차적 베이지 원통/구체 손님 1명; 실제 하단 셔틀 바닥은 텅 빔 + 화분 2개 없음 | **GLB 사용되나 심각한 오배치.** 위치 정반대(남쪽 셔틀→북쪽 허공), 소속 오류(`shuttleGroup` 미부착), 개수 부족(3→1), 과소 스케일(`0.56`), 화분 누락 | 상 | `public/assets/astra/s23-dining-checkered-v01.glb`, `src/visual/levels/Story23SkyVisual.ts:491-558, 613-634` |
| 4 | 벽·외곽·건물 | 좌상단 거대 빨간 열기구·로프·가랜드·당근 깃발 + 우상단 기와 지붕 + 셔틀 양측 구명환·모래주머니(`03`) `[원작 확정]` | 열기구 본체·기와 지붕·가랜드·당근 깃발·구명환·모래주머니 **전부 없음** | 공중 열기구 무대 건축·장식 요소 전면 누락 | 상 | `src/visual/levels/Story23SkyVisual.ts` (미구현) |
| 5 | 배경·환경 | 선명한 파란 하늘 + 구름 + 하단 원경 지상 지형(`03`) `[원작 확정]` | ① 수직 `skyMesh`(`z=-8`)로 **화면 대각선 흑남색/회청색 절단선** 발생. ② `Story23ExternalBackground`의 납작한 갈색 원반 2개(`hill1/hill2`, `CylinderGeometry(3,3,0.05)`)와 흰 원반 2개가 **우상단 하늘을 가로지르는 거대한 갈색 블롭과 흰 얼룩**으로 노출됨. ③ 좌하단에 저폴리 흰 이코사헤드론 5개 부유 | **Three.js 절차 폴백 결함.** `hill1/hill2` 원반이 하늘 위 거대한 갈색 이물질처럼 화면을 가리고 하늘이 대각선으로 절반 절단됨 | 상 | `src/visual/levels/Story23SkyVisual.ts:216-259, 560-599` |
| 6 | 조리대·스테이션 | 좌: 배식대(2램프)·반환대·버너·상자 3(파스타/버섯/소고기)·싱크·도마 1; 우: U자 접시 4·냄비 4(원작 `03`)·쓰레기통·도마 1·버너; 셔틀: 전달 카운터 4칸 `[원작 확정]` | 좌 배식대·반환대·상자 3·싱크·도마 1, 우 접시 4·**팬 2+냄비 2**(버섯/소고기 파스타 레시피 대응)·쓰레기통·도마 1·소화기, 셔틀 카운터 4칸; 전부 공용 청록/회색 `equipment.glb` 스킨 | **공용 GLB 사용.** 전체 동선·슬롯 구성은 근접하나 목재/적색 화구/2램프 배식대 외형 미적용 및 우측 상단 기구(냄비 4 vs 팬 2+냄비 2) 차이 | 중 | `src/visual/fx/Kitchen34AssetLibrary.ts`, `Story23KitchenCourse.ts`, `Kitchen34InteractiveScene.ts:4905-4941` |
| 7 | 기믹 | 하단 전달 바구니 X축 좌·우 왕복 이동 `[원작 확정]` | `story-2-3.png`(우측 주방 접속) → `story-2-3-t30.png`(좌측 주방 접속) 정상 왕복 확인 | `일치` (단, 식탁 미탑승으로 빈 바구니만 이동) | 일치 | `src/visual/levels/Story23ServiceShuttleMotion.ts`, `Story23KitchenLayout.ts:9` |
| 8 | 재료·요리 모델 | 버섯 파스타·소고기 파스타 `[원작 확정]` | 초기 캡처(`story-2-3.png`, `t30`)에는 빈 접시 4장·상자 아이콘만 노출 | 조리·플레이팅 3D 상태 `미캡처/확인 불가` | 미캡처/확인 불가 | `build/submissions/kitchen34/1/ingredients.glb`, `Kitchen34InteractiveScene.ts:5806-5934` |
| 9 | 셰프 | 미리보기 무인 `[컨셉 해석]` | `chef.glb` 파랑(좌 주방)·빨강(우 주방) 2명 정상 스폰 | `일치` | 일치 | `public/assets/sets/pilot-e-m-v0.1/chef.glb` |
| 10 | 조명·색감·FX | 화사한 하늘 채광 + 좌·우 버너 불꽃 FX(`03`) `[원작 확정]` | 좌·우 버너가 정적 주황 원뿔(`createSkyBurnerProp`), 화염 FX 없음, 어두운 대비 | 버너 화염 FX 및 밝은 야외 채광 부족 | 중 | `src/visual/kitchen/Kitchen34InteractiveScene.ts:3027-3051, 4926-4939` |
| 11 | 카메라·구도 | 정면 수평(Yaw ≈ 0°), 하단 셔틀 다이너 테라스가 전경 하단 중앙에 크게 노출(`03`) `[원작 확정]` | Pitch 50° / Yaw 35° 사선 직교뷰로 덱이 대각선 배치되고 북쪽 허공 식탁·갈색 블롭이 시선을 분산시킴 | 사선 구도 및 전경/배경 위계 붕괴 | 중 | `src/visual/camera/KitchenCameraRig.ts:35-38`, `Story23KitchenLayout.ts:11` |
| 12 | HUD | 클린 컷 `[컨셉 해석]` | 주문서 2~3장(버섯 파스타·소고기 파스타) 표시되나 **`파스타 면`·`버섯` 모두 아이콘 대신 남색 텍스트 배지** + 하단 `_DEV` 문구 노출 | 파스타 면·버섯 2D HUD 아이콘 누락 및 개발 문구 잔존 | 중 | `src/visual/frontend/ingredient-icon-atlas.ts`, `KitchenCampaignHud.ts` |

---

## 4. Story 2-4

- 비교 파일:
  - 미리보기: `04-story-2-4-mine.png`
  - 게임 캡처: `story-2-4.png`
  - Side-by-side: `w03-04-story-2-4.png`
- 출처 성격(`wave-03-source-index.csv` #04):
  - **원작 확정**: 중앙 협곡으로 분할된 광산 주방, 호박색 랜턴, 중앙 로프, 하단 연결 다리.
  - **컨셉 해석**: 가려진 표면 및 경사 치수 미측정.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | 중앙 검은 협곡으로 분리된 좌·우 광산 주방 + 하단 중앙 목교 연결(`04`) `[원작 확정]` | 좌(`3.5×6.3`)·우(`3.5×6.3`) 렛지 + 하단 다리(`2.1×0.7`) 구성 일치 | `일치` | 일치 | `src/visual/levels/Story24KitchenLayout.ts`, `Story24FloorGeometry.ts` |
| 2 | 바닥 | 따뜻한 오렌지 황토 바닥 + 다수의 회갈색 판석 군집 + 우측 북쪽 절벽 파임 + 굵은 3장 널판지 하단 다리(`04`) `[원작 확정]` | `story24-mine-shell-v1.glb`(`S24_MineEnvironment`) 로드·렌더됨(절차 바닥 숨김) — 황토 바닥·하단 목교·소수 판석 표시 | **GLB 사용.** 바닥 톤이 원작 대비 탁한 갈황색이고 판석 분포가 극소수이며 우측 북쪽의 자연스러운 절벽 파임 굴곡이 직사각형에 가까움 | 중 | `public/assets/astra/story24-mine-shell-v1.glb`, `src/visual/levels/Story24MineShellAssetLoader.ts:17-21`, `Story24MineVisual.ts:165-176` |
| 3 | 벽·외곽·건물 | 화면 사방을 가득 채우는 계단식 주황 암벽 + 좌·우측 굵은 교차 목재 비계 + 우측 사선 고가 철로 + 북쪽 횡단 철로(`04`) `[원작 확정]` | `story24-mine-shell-v1.glb`에 북쪽 직선 철로·소형 외곽 목재 프레임·렛지 하부 절벽 스커트만 포함; **바깥쪽 동굴 암벽 전체 부재**, 좌측 배식대 뒤에는 용도 불명의 **갈색 상자 위 초록 사각 패치 3개** 노출 | **GLB 사용(범위 협소).** 주방 바깥을 감싸는 동굴 계단식 암벽·우측 고가 트레슬·좌측 교차 비계가 없어 사각 검정 받침 위에 섬처럼 떠 보임 | 상 | `public/assets/astra/story24-mine-shell-v1.glb`, `src/visual/levels/Story24MineVisual.ts:165-176` |
| 4 | 배경·환경 | 깊은 검은 협곡 벽면에서 빛나는 황금/호박색 광석 덩어리 + 협곡 횡단 처진 밧줄 3~4쌍(`04`) `[원작 확정]` | 중앙 협곡은 단색 암흑, 발광 광석·협곡 횡단 로프 없음; 검정 사각 바닥 바깥 전체가 짙은 남회색 뷰포트 여백 | 협곡 발광 광석·횡단 로프 및 동굴 배경 연속성 전면 부재 | 상 | `public/assets/astra/story24-mine-shell-v1.glb`, `Story24MineVisual.ts:250-264` |
| 5 | 조리대·스테이션 | 좌: 배식대(2램프)·반환대·접시·상자 2(쌀/토르티야)·냄비 2·안쪽 접시 2; 우: 안쪽 도마 2+접시 1, 우측 소화기·싱크·팬 2·상자 2(소고기/버섯)·쓰레기통(`04`) `[원작 확정]` | 좌·우 모든 스테이션 위치·종류·개수가 원작(`04`)과 매우 높은 정합성으로 일치; 단 공용 청록/회색 `equipment.glb` 스킨 사용 | **공용 GLB 사용.** 배치 정합성은 우수하나 광산 목재 카운터·빨간 화구·2램프 배식대·사각 초록 쓰레기통 외형 미적용 | 중 | `src/visual/fx/Kitchen34AssetLibrary.ts`, `Story24KitchenCourse.ts`, `Kitchen34InteractiveScene.ts:4864-4875` |
| 6 | 기믹 | 고정 좌·우 주방 + 하단 고정 다리 통행(동적 기믹 없음, `04`) `[원작 확정]` | 고정 렛지 + 하단 다리 보행 구현 | `일치` | 일치 | `src/visual/levels/Story24FloorGeometry.ts` |
| 7 | 소품·장식 | 중앙 협곡 가장자리 황금빛 기둥+밧줄 난간(좌 하단·우 상단) + 매달린 호박색 광산 랜턴 6개 이상(`04`) `[원작 확정]` | 우측 협곡 가장자리 얇은 로프 난간은 GLB에 존재하나 좌측 하단 난간이 미약하고, 호박색 발광 랜턴 시인성이 거의 없음 | 광산 랜턴(호박색 등불) 발광·볼륨 및 좌측 협곡 로프 기둥 부족 | 중 | `public/assets/astra/story24-mine-shell-v1.glb`, `Story24MineVisual.ts:442-464` (절차 램프는 GLB 로드 시 숨김) |
| 8 | 재료·요리 모델 | 소고기 부리토·버섯 부리토 `[원작 확정]` | 초기 캡처(`story-2-4.png`)는 빈 접시 4장·냄비 2·팬 2·상자 아이콘만 표시 | 조리/완성 부리토 3D 상태 `미캡처/확인 불가` | 미캡처/확인 불가 | `build/submissions/kitchen34/1/ingredients.glb` (`tortilla_*`, `rice_*`, `beef_*`, `mushroom_*`) |
| 9 | 셰프 | 미리보기 무인 `[컨셉 해석]` | `chef.glb` 파랑·빨강 2명 좌측 주방 정상 스폰 | `일치` | 일치 | `public/assets/sets/pilot-e-m-v0.1/chef.glb` |
| 10 | 조명·색감·FX | 따뜻한 호박색 랜턴 포인트라이트 + 암벽/협곡 가장자리 글로우 대비(`04`) `[원작 확정]` | `story24-mine-shell-v1.glb` 로드 시 절차 램프/조명이 숨겨지거나 광량(`0.4`)이 미미해 전반적으로 평탄·어두운 조명 | 광산 특유의 따뜻한 호박색 국부 조명 대비 및 광석 글로우 부재 | 중 | `Story24MineVisual.ts:148-176, 442-473`, `KitchenLighting.ts` |
| 11 | 카메라·구도 | 정면 수평(Yaw ≈ 0°), 동굴 암벽이 화면 끝까지 채움(`04`) `[원작 확정]` | Pitch 50° / Yaw 35° 직교 사선뷰 + 광활한 다크 네이비 빈 여백 | 사선 각도 및 외곽 공백 과다 | 중 | `src/visual/camera/KitchenCameraRig.ts:35-38`, `Story24KitchenLayout.ts` |
| 12 | HUD | 클린 컷 `[컨셉 해석]` | 주문서 2장(소고기 부리토·버섯 부리토) 표시, **`버섯` 항목이 아이콘 대신 남색 텍스트 배지** + 하단 `_DEV` 개발 문구 노출 | 버섯 HUD 아이콘 누락 및 개발 문구 잔존 | 중 | `src/visual/frontend/ingredient-icon-atlas.ts`, `KitchenCampaignHud.ts` |

---

## 5. Story 2-5 (+ W03 07 mineshaft kit)

- 비교 파일:
  - 미리보기: `05-story-2-5-crystal-mine.png`, `07-mineshaft-kit.png`
  - 게임 캡처: `story-2-5.png` (※ `story-2-5-t30.png` 미생성)
  - Side-by-side: `w03-05-story-2-5.png`, `w03-07-mineshaft-kit.png`
- 출처 성격(`wave-03-source-index.csv` #05, #07):
  - **원작 확정**: 바위 속 청색·녹색 광물(수정) 군집, 목재 교량·레일, 좌·우 분할 광산 주방.
  - **컨셉 해석**: `07-mineshaft-kit.png`의 개별 부품 접합부·두께 추론, 접점·부품 치수 미측정.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | 중앙 협곡으로 분리된 좌·우 광산 주방 + 중앙 횡단 레일/교량 축(`05`) `[원작 확정]` | 좌(`4.9×5.6`)·우(`4.9×5.6`) 고정 렛지 + 중앙 `z=-0.35` 고정 목교·철로 배치 일치 | `일치` | 일치 | `src/visual/levels/Story25KitchenLayout.ts:6-7`, `Story25KitchenCourse.ts` |
| 2 | 바닥 | 주황빛 흙바닥 + 다수 판석 + 우하단 부서진 목재 구덩이(입체 함몰) + 넓은 주황 널판지+금속 레일 중앙 교량(`05`, `07-mineshaft-kit` 하단 좌/우) `[원작 확정]` | **100% Three.js 절차적 박스**(`Story25MineVisual.ts`, 바닥 GLB 미사용) — 단색 황토 직육면체 슬래브 2개, 판석 6쌍, 우하단 장식 균열(평면 검정 박스+나무 막대 7개), 좁은 중앙 교량·침목 | **Three.js 절차 폴백.** 암석 가장자리 요철이 전혀 없는 직육면체 바닥이며, 우하단 구덩이가 평면 패치 수준이고 중앙 다리 폭·널판지가 키트(`07`) 대비 좁고 투박함 | 중 | `src/visual/levels/Story25MineVisual.ts:336-462` (`buildFixedLedges`, `buildRightLowerDecorativeFissure`, `buildFixedBridgeAndRails`) |
| 3 | 소품·장식 | 좌측 **청색 수정 군집**, 중앙 협곡·우측 **녹색 수정 군집**(`05`, `07-mineshaft-kit` 상단 좌측) `[원작 확정]` | `s25-crystal-cluster-blue-v01.glb` 5군집 + `s25-crystal-cluster-green-v01.glb` 5군집 로드·렌더되어 청색·녹색 수정이 선명히 노출됨 (구 §4 "작은 조각만"은 현재 GLB 적용으로 개선됨 재검증) | **GLB 사용.** 수정 자체 형상·색상은 키트(`07`)와 매우 유사하나, 절벽 암벽에 자연스럽게 박히지 않고 검은 바닥/원시 바위 옆에 고립 배치되며 주변 반사 발광이 약함 | 하 | `public/assets/astra/s25-crystal-cluster-blue-v01.glb`, `s25-crystal-cluster-green-v01.glb`, `src/visual/levels/Story25MineVisual.ts:618-671` |
| 4 | 벽·외곽·건물 | 사방을 감싸는 이끼 낀 계단식 암벽 + 밧줄 감긴 굵은 목재 비계·고가 레일 + 부서진 전경 철로 + 놋쇠 매달린 랜턴 기둥(`05`, `07-mineshaft-kit` 상단 우측) `[원작 확정]` | **100% Three.js 절차 프리미티브** — 저폴리 갈색 다면체 바위(`DodecahedronGeometry`) 12개, 밋밋한 직육면체 기둥·트레슬 막대, 단순 구+원뿔 랜턴 5개, 우상단 갈색 박스 위 초록 박스+노란 구 2개(손님 식탁) | **Three.js 절차 폴백.** 동굴 암벽·밧줄 결속 목재 비계·키트(`07`) 랜턴 기둥이 전혀 없고 원시 기하 도형만 검은 직사각 바닥(`19×14`) 위에 배치됨 | 상 | `src/visual/levels/Story25MineVisual.ts:556-583, 673-772` |
| 5 | 배경·환경 | 깊은 검은 협곡 + 협곡 횡단 로프 다리/밧줄 + 양측 갱도 입구(`05`) `[원작 확정]` | 검은 직사각 협곡 바닥(`y=-2.5`), 얇은 직선 원통 로프 3개, 박스형 좌·우 터널 입구; 검은 사각 바닥 바깥은 다크 네이비 공허 | 동굴 외곽이 검은 직사각형 테두리로 인위적으로 잘려 보이고 협곡 로프가 처짐 없이 직선 막대로 표현됨 | 중 | `src/visual/levels/Story25MineVisual.ts:327-334, 464-491, 691-697` |
| 6 | 조리대·스테이션 | 좌: 상단 냄비 2·좌측 싱크·소화기·하단 도마 3·중앙 재료 상자 4(토르티야/소고기/닭고기/쌀)+접시 2; 우: 상단 배식대(2램프)·반환대·중앙 접시 2·우측 쓰레기통·하단 팬 4(`05`) `[원작 확정]` | 좌·우 모든 고정 스테이션 및 중앙 재료 상자 4개 배치가 원작(`05`)과 일치; 단 공용 청록/회색 `equipment.glb` 스킨 사용 | **공용 GLB 사용.** 배치·기능은 일치하나 광산 목재 카운터·빨간 화구·2램프 배식대·사각 초록 쓰레기통 외형 미적용 | 중 | `src/visual/fx/Kitchen34AssetLibrary.ts`, `Story25KitchenCourse.ts:131-223`, `Kitchen34InteractiveScene.ts:4776-4821` |
| 7 | 기믹 | 중앙 `z=-0.35` 단일 레일에서 5칸 광차(재료 상자 4 + 빈 작업대 1)가 좌·우 갱도 사이를 왕복 교대 이동 `[원작 확정]` | **★ 시각 버그 확인(`CAP/story-2-5.png` 우하단):** `Story25MineVisual.syncCartBayOcclusion`은 광차 차체 베이만 `\|worldX\| >= 5.6`에서 숨기고, `Kitchen34InteractiveScene.ts:4785,4814-4818`가 `story25RightCartGroup`에 마운트한 **오프스테이지 재료 상자 3~4개는 숨기지 않아 동측 터널 바깥 검은 허공에 상자 3개가 공중 노출됨!** (※ `t30` 캡처 없음) | 오프스테이지 광차 상자 가림(occlusion) 누락으로 갱도 밖 허공에 상자가 떠 있는 심각한 버그 + 실제 이동 시점 `t30` 미캡처 | 상 | `src/visual/levels/Story25MineVisual.ts:221-227`, `Story25RailCart.ts:135-147`, `Kitchen34InteractiveScene.ts:4766-4818` |
| 8 | 재료·요리 모델 | 소고기 부리토·닭고기 부리토 `[원작 확정]` | 초기 정지 캡처(`story-2-5.png`)에는 상자 아이콘·빈 접시 4장·냄비 2·팬 4만 노출 | 조리/완성 부리토 3D 상태 `미캡처/확인 불가` | 미캡처/확인 불가 | `build/submissions/kitchen34/1/ingredients.glb`, `Kitchen34InteractiveScene.ts:5806-5934` |
| 9 | 셰프 | 미리보기 무인 `[컨셉 해석]` | `chef.glb` 파랑(좌상단)·빨강(우하단) 2명 정상 스폰 | `일치` | 일치 | `public/assets/sets/pilot-e-m-v0.1/chef.glb`, `Story25KitchenCourse.ts:244-249` |
| 10 | 조명·색감·FX | 청색·녹색 수정 자체 발광 + 따뜻한 호박색 랜턴 글로우의 보색 대비(`05`) `[원작 확정]` | `PointLight('#ff9d3b', 0.42)` 2개뿐이어서 수정 주변 청·녹 반사광 및 랜턴 후광이 거의 느껴지지 않음 | 수정·랜턴의 보색 발광 연출 미흡 | 중 | `src/visual/levels/Story25MineVisual.ts:143-158, 762-771` |
| 11 | 카메라·구도 | 정면 수평(Yaw ≈ 0°), 동굴 암벽이 화면을 가득 채움(`05`) `[원작 확정]` | Pitch 50° / Yaw 35° 사선 직교뷰 + 검은 사각 매트 + 다크 네이비 여백 | 사선 구도 및 외곽 공백 과다 | 중 | `src/visual/camera/KitchenCameraRig.ts:35-38`, `Story25KitchenLayout.ts:9` |
| 12 | HUD | 클린 컷 `[컨셉 해석]` | 주문서 2장(소고기 부리토·닭고기 부리토) 아이콘 정상 표시; 단 하단 배너에 **구버전 미연결 문구(`연결 통로 기믹은 관찰 확정 후 연결`) 및 `_DEV` 표기** 잔존 | 실제 광차·통로가 구현되었음에도 구버전 `_DEV` 안내문 잔존 | 하 | `src/visual/campaign/KitchenCampaignHud.ts` |

---

## 6. Story 2-6 + horizontal + W01 09 mine kitchen + W03 08 rail turntable kit

- 비교 파일:
  - 미리보기: `06-story-2-6-rail-mine.png`, `09-story-2-6-rail-horizontal.png`, `08-rail-turntable-kit.png`, `09-mine-kitchen-stage.png`
  - 게임 캡처: `story-2-6.png`, `story-2-6-t30.png`
  - Side-by-side: `w03-06-story-2-6.png`, `w03-09-story-2-6-horizontal.png`, `w03-08-rail-turntable-kit.png`, `w01-09-mine-kitchen.png`
- 출처 성격(`wave-03-source-index.csv` #06, #08, #09, `wave-01-source-index.csv` #09):
  - **원작 확정**: 원형 레일 턴테이블 + 7칸 회전 카운터(초기 수직 `06` ↔ 수평 `09`·`W01 09` 회전), 북측 번/고기/치즈 상자·소화기·쓰레기통, 좌측 싱크·황금 광차, 우측 도마, 우하단 배식/반환.
  - **컨셉 해석**: `08-rail-turntable-kit.png` 모듈 크기·조립 방식 추론, 회전 주기·속도 미측정.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | 중앙 원형 회전판(팬 3+접시 4 = 7칸) + 북측 1자 상자/소화기/쓰레기통 + 좌측 싱크 + 우측 도마 2 세로 벽 + 우하단 배식/반환 돌출부(`06`, `09`, `W01 09`) `[원작 확정]` | 중앙 7칸 턴테이블, 북측 번/고기/치즈 상자·소화기·쓰레기통, 좌측 카운터 2+싱크, 우측 도마 2, 우하단 반환대+배식대 배치 일치 (※ 원작 북측 중앙 돌무더기 자리에 빈 카운터 2칸 추가 배치됨) | `일치` (핵심 동선 및 7칸 회전 바 배치 정합) | 일치 | `src/visual/levels/Story26KitchenLayout.ts`, `Story26KitchenCourse.ts:105-180` |
| 2 | 바닥 | 주황빛 흙바닥 + 다수 판석 + 불규칙한 계단식 절벽 테두리(`06`, `09`, `08-rail-turntable-kit` 우하단) + 남측 부서진 선로 틈 `[원작 확정]` | `story26-mine-floor-v02.glb`(`S26_MineFloorVisual_Only`) 로드·렌더됨 — 황토 질감 바닥·남측 어두운 노치 표시; 단 **바닥 전체가 완벽한 직사각 평판**으로 잘려 있고 절벽 암석 두께·요철·입체 판석 부재 | **GLB 사용(평면 슬래브 한정).** 키트(`08` 우하단)의 계단식 절벽 암반 테두리 없이 직사각 판자처럼 허공에 떠 있음 | 중 | `public/assets/astra/story26-mine-floor-v02.glb`, `src/visual/levels/Story26FloorAssetLoader.ts:17-21`, `Story26MineVisual.ts:126-151` |
| 3 | 기믹 | 원형 판자 턴테이블 + 철제 링 레일 + 고정구 + **원판 위/바닥 좌·우·남·북 직선 교차 철로** + 7칸 카트 바퀴 하부 + 수직(`06`)↔수평(`09`, `W01 09`) +90° 회전(`08-rail-turntable-kit` 상단 좌/우) `[원작 확정]` | ① `s26-turntable-rail-trim-v01.glb` 실제 렌더되어 **판자 원판 + 철제 외곽 링 레일** 선명히 표시(구 §4 "민짜 원판"은 현재 GLB 적용으로 해결됨 재검증). ② `story-2-6.png`(수직 0°) → `story-2-6-t30.png`(수평 +90°) 회전 정상 작동 확인. ③ **그러나** 원판 위 직선 교차 철로·침목, 좌·우·남·북 바닥 연결 선로(현재 바닥 밖에 검은 막대 3개만 돌출), 7칸 카트 및 좌측 싱크 하부의 **광차 바퀴 섀시**가 보이지 않음(`centralRailMesh`/`cartBodyMesh`/`cartWheels`가 `y < 0` 원판 아래 매몰) | **GLB 적용 및 90° 회전 작동 확인 / 레일·바퀴 누락.** 직선 교차 철로·연결 선로·광차 바퀴 프레임이 시각적으로 전면 미노출됨 | 중 | `public/assets/astra/s26-turntable-rail-trim-v01.glb`, `src/visual/levels/Story26MineVisual.ts:296-466`, `Story26Turntable.ts:14-85` |
| 4 | 벽·외곽·건물 | 북측 광산 갱도 벽·나무 창틀·붕괴된 갱도 입구(돌무더기)·밧줄 감긴 목재 문틀(`08-rail-turntable-kit` 하단 좌측)·좌상단 고가 목교·우상단/우측 절벽 위 **초록 식탁보 손님 식당 3곳**(`06`, `09`) `[원작 확정]` | **전무(0%)** — `Story26MineVisual.ts`에 북측 갱도 벽, 암벽, 목재 문틀, 돌무더기, 배경 손님 식당, 고가 목교가 단 하나도 구현되어 있지 않음 | 광산 배경 건축·절벽·식당·갱도 구조물 **100% 누락** (직사각 주방 1장만 공허에 부유) | 상 | `src/visual/levels/Story26MineVisual.ts` (배경 건축 코드 없음) |
| 5 | 배경·환경 | 깊은 검은 협곡 + 암벽 곳곳의 황금빛 발광 광석 덩어리 + 절벽 사이 로프 연결 다리(`06`, `09`) `[원작 확정]` | 협곡 환경·황금 광석·로프 전무; 화면 60% 이상이 단색 다크 네이비 빈 여백 | 광산 동굴 배경 환경 전면 부재 | 상 | `src/visual/levels/Story26MineVisual.ts:258-274` (바닥 바로 아래 얇은 검정 평면 1장뿐) |
| 6 | 소품·장식 | 좌측 선로 끝 **황금 광석 가득 실린 광차** + 벽 밧줄 코일 + 호박색 매달린 랜턴 3개 + 바닥 금덩이(`W01 09`) + 남측 부서진 선로 지지목(`06`, `09`, `W01 09`) `[원작 확정]` | 황금 광차·벽 밧줄·랜턴·바닥 금덩이 전부 없음(남측 노치에 어두운 철 기둥 몇 개만 존재) | 2-6 광산 상징 소품 전면 누락 | 중 | `src/visual/levels/Story26MineVisual.ts:408-466` |
| 7 | 조리대·스테이션 | 목재 판자 카운터 + 바퀴 달린 은색 철제 레일 프레임 위 싱크·팬 3(빨간 화구)·접시 4 + 우하단 2램프 배식대·보라 반환대 + 번/고기/치즈 원형 라벨 상자(`06`, `09`, `W01 09`) `[원작 확정]` | 배치·기능은 일치하나 공용 청록/회색 `equipment.glb` 스킨 적용(바퀴 프레임·빨간 화구·목재 카운터·2램프 배식대 미적용) | **공용 GLB 사용.** 광산 목재·철제 광차 카운터 테마 외형 미적용 | 중 | `src/visual/fx/Kitchen34AssetLibrary.ts`, `Story26KitchenCourse.ts`, `Kitchen34InteractiveScene.ts:4676-4715` |
| 8 | 재료·요리 모델 | `09-story-2-6-rail-horizontal.png`·`W01 09`에 접시 위 완성 치즈버거·생고기 표시(`11-mine-burger-parts.png` 연계) `[원작 확정]` | 초기 정지 캡처(`story-2-6.png`, `t30`)에는 상자 아이콘·빈 접시 4장·빈 팬 3개만 표시 | 조리 패티·완성 치즈버거 3D 상태는 캡처상 `미캡처/확인 불가` (코드/GLB 상세는 §7 참조) | 미캡처/확인 불가 | `build/submissions/kitchen34/1/ingredients.glb`, `Kitchen34InteractiveScene.ts:5806-5934` |
| 9 | 셰프 | 미리보기 무인 `[컨셉 해석]` | `chef.glb` 파랑(좌상단)·빨강(우측) 2명 정상 스폰 | `일치` | 일치 | `public/assets/sets/pilot-e-m-v0.1/chef.glb`, `Story26KitchenCourse.ts:211-216` |
| 10 | 조명·색감·FX | 따뜻한 호박색 랜턴 광원 + 협곡 황금 광석 글로우 + 화구 적열(`06`, `09`, `W01 09`) `[원작 확정]` | `Story26MineVisual.setAtmosphereTime`이 빈 메서드(무동작)이고 원판 위 소형 `PointLight(0.15)` 1개뿐이라 평탄·차분한 조명 | 따뜻한 광산 조명 대비·발광 연출 부재 | 중 | `src/visual/levels/Story26MineVisual.ts:111-114, 373-384` |
| 11 | 카메라·구도 | 정면 수평(Yaw ≈ 0°), 원형 회전판과 직선 선로가 정십자 배향으로 명확히 읽힘(`06`, `09`, `W01 09`) `[원작 확정]` | Pitch 50° / Yaw 35° 사선 직교뷰 + 넓은 다크 네이비 빈 여백 | 사선 회전 구도 및 화면 점유율 저하 | 중 | `src/visual/camera/KitchenCameraRig.ts:35-38`, `Story26KitchenLayout.ts:18-25` |
| 12 | HUD | 클린 컷 `[컨셉 해석]` | 주문서 2~4장(기본 버거·치즈버거)의 번·고기·치즈 아이콘 모두 선명하게 정상 표시; 단 하단 `_DEV` 배너 및 `임시 제한시간`·`개발 점수` 잔존 | 주문 아이콘 완성도 높으나 개발자용 `_DEV` 문구 잔존 | 하 | `src/visual/frontend/ingredient-icon-atlas.ts:171-235`, `KitchenCampaignHud.ts` |

---

## 7. W03 음식 2종 (`10-pasta-two-meals.png`, `11-mine-burger-parts.png`)

- 비교 파일:
  - 미리보기: `10-pasta-two-meals.png`, `11-mine-burger-parts.png`
  - 게임 캡처: `story-2-2.png`, `story-2-6.png`
  - Side-by-side: `w03-10-pasta-meals.png`, `w03-11-mine-burger-parts.png`
- 출처 성격(`wave-03-source-index.csv` #10, #11):
  - **원작 확정**: 2-2 주문 카드의 소고기 파스타·해산물(생선+새우) 파스타 레시피(`10`), 2-6의 치즈·소고기·참깨 번 재료 및 완성 치즈버거(`11`).
  - **컨셉 해석**: `10-pasta-two-meals.png`의 접시 위 3D 조형은 재구성 해석본이며 전체 변형 상태를 정의하지 않음; `11`은 미촬영 조리 상태를 주장하지 않음.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 재료·요리 모델 | **파스타 2종 완성 접시**(`10-pasta-two-meals.png`): 크림색 접시 위에 노란 원통형 파스타 면을 바닥에 수북이 깔고, ① 소고기 파스타 = 그릴 자국 갈색 소고기 큐브 4조각, ② 해산물 파스타 = 분홍 곡선 새우 2마리 + 그릴 자국 흰살 생선 3조각을 **상단 적층** `[원작 확정: 2-2 레시피 / 접시 3D는 컨셉 해석]` | ① `CAP/story-2-2.png`는 초기 빈 접시 상태라 실기 완성 파스타 미노출. ② **코드·GLB 검증**: `ingredients.glb`에 개별 재료 5상태(`pasta_*`, `beef_*`, `fish_*`, `shrimp_*`)만 있고 **완성 파스타 통합 GLB 없음**. `Kitchen34InteractiveScene.layoutDishContents()`가 고형 재료 토큰들을 **동일 높이 수평 원형 링(`ox=cos*r, oz=sin*r`)에 축소 나열**함 | **개별 재료 GLB만 사용 / 완성 요리 적층 불가.** 파스타 면을 바닥에 깔고 위에 토핑을 얹는 표현이 구조적으로 불가하며, 접시 위에 개별 토큰이 나란히 흩어져 보임 | 상 | `build/submissions/kitchen34/1/manifest.json:640-703` (`ingredients.glb`), `src/visual/kitchen/Kitchen34InteractiveScene.ts:5806-5934` (`syncDishContents`, `layoutDishContents`) |
| 2 | HUD | **파스타 2종 주문 카드 재료 표시**(`10` 연계 ↔ `CAP/story-2-2.png`) `[원작 확정]` | `story-2-2.png` 주문서에서 소고기·생선·새우·냄비·팬은 2D 스프라이트로 표시되나 **`파스타 면`만 스프라이트 미등록으로 남색 텍스트 배지(`파스타 면`) 폴백** | 핵심 재료 `pasta`의 2D HUD 아이콘 누락 | 중 | `src/visual/frontend/ingredient-icon-atlas.ts:7-8` ("Tokens without a dedicated staged sprite (such as `pasta`) resolve to `null`") |
| 3 | 재료·요리 모델 | **광산 버거 부품 3종**(`11-mine-burger-parts.png` 좌상/우상/좌하): 상·하 분리된 참깨 번, 그릴 자국 둥근 패티, 구멍 뚫린 노란 체다 치즈 슬라이스 `[원작 확정]` | ① `CAP/story-2-6.png` 상자 뚜껑 위에 `burger_bun_whole`·`beef_whole`·`cheese_whole` GLB 소형 아이콘만 확인(근접·조리 상태 미캡처). ② **코드·GLB 검증**: `ingredients.glb`에 `burger_bun_*`, `beef_*`, `cheese_*` 5상태는 있으나 **3D 번이 `bun_top`/`bun_bottom`으로 분리되지 않은 단일 루트**임(2D 아틀라스에만 상·하 번 분리 존재) | **개별 재료 GLB 존재 / 3D 상·하 번 미분리.** 패티·치즈를 번 사이에 끼워 넣는 3D 샌드위치 구조 미지원 | 중 | `build/submissions/kitchen34/1/manifest.json:697-738` (`ingredients.glb`), `src/visual/frontend/ingredient-icon-atlas.ts:171-235` (`03-burger-pantry.png`, `burger-components.png`) |
| 4 | 재료·요리 모델 | **광산 치즈버거 완성 접시**(`11-mine-burger-parts.png` 우하단 & `09-story-2-6-rail-horizontal.png`): 흰 접시 중앙에 **밑번 → 그릴 패티 → 녹은 치즈 → 참깨 윗번** 수직 적층 `[원작 확정]` | ① `CAP/story-2-6.png`·`t30`은 빈 접시 4장 상태라 완성 버거 미노출. ② **코드·GLB 검증**: `Kitchen34InteractiveScene.syncDishContents()`는 `entry.smore`를 제외한 모든 접시 요리를 `layoutDishContents()` **수평 원형 링 배치**로 그리므로, 번+패티+치즈가 **수직 버거가 아닌 3조각 수평 나열**로 렌더링되는 구조 | **완성 버거 전용 GLB·수직 적층 로직 부재.** 원작의 수직 적층 치즈버거 실루엣을 재현하지 못함 | 상 | `src/visual/kitchen/Kitchen34InteractiveScene.ts:5806-5934`, `src/visual/fx/Kitchen34AssetLibrary.ts:81-83` |
| 5 | HUD | **버거 2종 주문 카드 아이콘**(`11` 연계 ↔ `CAP/story-2-6.png`) `[원작 확정]` | `story-2-6.png`·`t30` 좌상단 `기본 버거`·`치즈버거` 주문서의 번·소고기·치즈·팬 2D 아이콘 모두 누락 없이 선명하게 표시됨 | `일치` | 일치 | `src/visual/frontend/ingredient-icon-atlas.ts:171-215` (`03-burger-pantry.png`) |
| 6 | 재료·요리 모델 | **재료 5상태(whole/prepared/cooking/warning/ruined) 실기 렌더링** `[코드·캡처 대조]` | `Kitchen34AssetLibrary`(`ingredients.glb`) + 실패 시 `CylinderGeometry`/`SphereGeometry` 단색 절차 폴백(`KitchenVisualBridge.ts:76-183`) 구조는 코드로 확인되나, `CAP/story-2-2.png`·`story-2-6.png`가 모두 조리 전 정지 프레임이라 실기 조리·플레이팅 3D 외형은 확인 불가 | 조리 중/완성 플레이팅 실기 캡처 부재로 `미캡처/확인 불가` | 미캡처/확인 불가 | `src/visual/kitchen/KitchenVisualBridge.ts:76-183`, `Kitchen34InteractiveScene.ts:5878-5906` |

---

## S2 맵별 요약 집계

| 맵/시트 | 상 | 중 | 하 | 일치 | 미확인 |
|---|---:|---:|---:|---:|---:|
| Story 2-1 (+ W01 03 raft stage, 04 raft kit) | 3 | 3 | 2 | 3 | 1 |
| Story 2-2 (+ middle displaced) | 2 | 7 | 1 | 1 | 1 |
| Story 2-3 (checkered dining 집중 검증 포함) | 3 | 5 | 0 | 3 | 1 |
| Story 2-4 | 2 | 6 | 0 | 3 | 1 |
| Story 2-5 (+ W03 07 mineshaft kit) | 2 | 5 | 2 | 2 | 1 |
| Story 2-6 (+ horizontal + W01 09 + W03 08 kit) | 2 | 6 | 1 | 2 | 1 |
| W03 음식 2종 (`10-pasta-two-meals`, `11-mine-burger-parts`) | 2 | 2 | 0 | 1 | 1 |
| **합계 (총 78항목)** | **16** | **34** | **6** | **15** | **7** |

---

## S2 우선 수정 Top 5

1. **Story 2-3 체크 식탁(`s23-dining-checkered-v01.glb`) 오배치 수정 및 하늘 갈색 원반 제거 (`상`)**
   - 대상: `src/visual/levels/Story23SkyVisual.ts:491-599, 613-634`
   - 이유: `s23-dining-checkered-v01.glb`가 원작의 남쪽 셔틀 발코니(`shuttleGroup`)가 아닌 북쪽 허공(`-0.35, 0, -3.65`, `scale=0.56`)에 1개만 고정 부유하고, `Story23ExternalBackground`의 `hill1/hill2` 납작 갈색 원반 2개가 화면 우상단 하늘을 기이하게 가로막음. 식탁 3세트+화분을 `shuttleGroup` 자식으로 정상 이관하고 갈색 원반 제거 필요.
2. **Story 2-2 / 2-3 수직 하늘 배경막 대각선 절단선 해결 및 2-2 분리 지붕(`s22-roof-steam-vent`) 접합 (`상`)**
   - 대상: `src/visual/levels/Story22SkyVisual.ts:189-281, 435-516`, `Oc2Glb25AssetLoader.ts:257-258`, `Story23SkyVisual.ts:216-259`
   - 이유: 수직 `PlaneGeometry(40, 24)`(`z=-8`) 때문에 35° 사선 카메라에서 화면 절반이 검남색 공허로 절단됨. 하늘을 전방위 배경(스카이돔/씬 배경 그라데이션)으로 전환하고, 2-2의 허공 부유 지붕 GLB(`[6.8, 0.2, -3.6]`)을 우측 덱 북동단에 접합하며 `fx_steam_outlet` 증기 FX 연결 및 좌측 갈색 평면 벽 교체 필요.
3. **Story 2-1 수면 색감 복원 + `_enhanceWaterContrast()` 연잎 청록 변색 버그 수정 + ㄷ자 강둑 재구성 (`상`)**
   - 대상: `src/visual/levels/Story21RiverVisual.ts:170-190, 246-284`, `RiverEnvironmentVisual.ts:175-384`
   - 이유: `geometry.type === 'PlaneGeometry'` 일괄 순회로 `leafMeshInstances` 8장이 밝은 청록 사각형으로 변색되는 명백한 버그가 발생 중이며, 강물은 어두운 남청색 평면이고 `s21-river-bank-layered-v01.glb` 17개가 좌·우·북 3면 ㄷ자 직선 벽으로 둘러쳐져 있음. 수면만 타겟팅해 밝은 청록+파문/포말을 복원하고 북측 자연 수변 위주로 둑 재배치 필요.
4. **Story 2-5 오프스테이지 광차 상자 노출 버그 수정 + 2-4/2-5/2-6 광산 동굴 외곽 환경 구축 (`상`)**
   - 대상: `src/visual/kitchen/Kitchen34InteractiveScene.ts:4766-4818`, `Story25MineVisual.ts:221-227`, `Story26MineVisual.ts`
   - 이유: 2-5에서 동측 터널 밖 허공에 `story25RightCartGroup` 오프스테이지 상자 3개가 그대로 떠 있는 시각 버그가 즉각 수정 대상이며, 2-6은 배경 암벽·갱도·식당·직선 교차 레일이 100% 비어 직사각 판자 1장만 공허에 떠 있음. 2-5 오프스테이지 셀 가시성 동기화 후, 2-6/2-5/2-4 공통 광산 외곽 암벽·목재 비계·호박색 랜턴·발광 광석 보강 필요.
5. **완성 요리 플레이팅 구조 개선(치즈버거 수직 적층·파스타 적층) + 누락 HUD 아이콘(`pasta`, `mushroom`, `potato`) 보완 (`상`)**
   - 대상: `src/visual/kitchen/Kitchen34InteractiveScene.ts:5806-5934`, `src/visual/frontend/ingredient-icon-atlas.ts`
   - 이유: `layoutDishContents()`의 수평 링 나열 방식은 치즈버거(`밑번→패티→치즈→윗번`)와 파스타(`면 바닥→고기/해산물 토핑`)의 핵심 요리 실루엣을 깨뜨림. 버거 수직 적층(또는 완성 요리 GLB)·파스타 레이어링 지원과 함께 2-1~2-4 주문 카드에서 텍스트 배지로 빠지는 `pasta`·`mushroom`·`potato` 2D HUD 스프라이트 보완 및 조리 완료 상태 실기 캡처 추가 검증 필요.

---

**최종 상태**: `분석 완료 / 검증 대기`
