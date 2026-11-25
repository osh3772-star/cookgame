# S5 분석 보고서 — Kevin 5 (19장) · W01 07/08/11/12 · Part B 개별 Blender/GLB 에셋 (World 5/6 · Surf · Horde 포함)

- **작성일**: 2026-11-22
- **담당 범위**:
  1. Kevin 5 도로주방 콘셉트 19장 (`00-stage-clean-plate.png` ~ `18-curb-and-lane-parts.png` + `00_레퍼런스와_사용법.md`) ↔ `kevin-5.png`, `kevin-5-t30.png`, `side-by-side/kevin5-00-clean-plate.png`, `src/visual/levels/Kevin5*.ts`
  2. W01 `07-alien-platform-stage.png`, `08-alien-kit.png` ↔ `story-5-*`, `story-6-*`, `kevin-*` 전체 대조
  3. W01 `11-shared-cookware.png`, `12-base-food-starters.png` ↔ 실기 맵 캡처(`story-1-1`, `story-1-2`, `story-1-5`, `story-2-6`, `story-5-1`, `story-5-2`, `kevin-5`, `kevin-7`) 및 `Kitchen34AssetLibrary.ts` / `Story16StationGlbLibrary.ts`
  4. Part B 개별 Blender/GLB 에셋 preview 전체:
     - **B-1**: Astra 5종 (`story15`, `story22`, `story24`, `story31`, `story32`)
     - **B-2**: GLB Checkpoint W1~W5 / Surf / Horde + Reopened Story 5-3~6-6 & Horde 1-2 (34개 preview 전체, `Oc2Glb25AssetLoader.ts` 및 `오버쿡2_GLB_25개_적용표_2026-11-21_최종.md` 대조)
     - **B-3**: 단독 Blender 에셋 13개 + `Story12_Waterside_Lantern_v01` (총 14개)
     - **B-4**: Surf / Horde Wave 22~25 맵 시안 4종 + Story 5-1~6-6 전체 맵 구성 점검
- **검증 방법**: 모든 preview 이미지·`side-by-side/*.png`·`captures/*.png`를 직접 육안 확인 후 기록. 정지 프레임에서 확인 불가능한 동적 상태는 `미캡처/확인 불가`로 표기.
- **최종 상태**: `분석 완료 / 검증 대기`

---

## 1. Kevin 5 · 도로주방 19장 전체 대조

- **대조 근거**:
  - 콘셉트: `handoff/fubuki/케빈5_도로주방_19장_미리보기.png`, `handoff/fubuki/케빈5_도로주방_배경_이미지에셋_19장_v01/00-stage-clean-plate.png` ~ `18-curb-and-lane-parts.png`, `00_레퍼런스와_사용법.md`
  - 실기 캡처: `captures/kevin-5.png`, `captures/kevin-5-t30.png`, `side-by-side/kevin5-00-clean-plate.png`
  - 코드: `src/visual/levels/Kevin5KitchenLayout.ts`, `Kevin5KitchenCourse.ts`, `Kevin5KitchenVisual.ts`

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | `00-stage-clean-plate`: 중앙 2차선 도로 양측 보도에서 조리하고, 좌/우 석벽 바깥은 객석 식당(출입 불가), 양측 벽에 배식창 2개 배치 | 좌/우 보라 타일 식당 내부가 셰프 보행 구역(`-6.3..6.3`)에 포함되고, 보도-식당 분리벽 및 객석 가구 없음. 배식창은 서쪽 단독 1개 | 플레이 공간과 배경 식당의 경계가 붕괴되었고 우측 배식 동선 누락 | 상 | `Kevin5KitchenLayout.ts`, `Kevin5KitchenCourse.ts` |
| 2 | 바닥 | `01-road-straight-crosswalk`: 중앙 흰 점선, 하단 6줄 크림 횡단보도+상하 정지선, 양측 이중 노란선·곡선 연석, 미세 입자 아스팔트 | 단색 짙은 회색 평면 아스팔트(`#4a4643`) 위에 중앙 점선, 6줄 횡단보도+상하 정지선, 양측 직선 이중 노란선 구현 | 핵심 도로 표식은 구현되었으나 아스팔트 표면 질감·패치 및 하단 곡선 확장부 미반영 | 하 | `Kevin5KitchenVisual.ts` (`buildBaseSurfaces`, `buildRoadMarkings`) |
| 3 | 바닥 | `02-sidewalk-corner-module`: 베이지 석판 3×N 격자 타일, 둥근 코너 연석+이중 노란선, 매립형 사각 배수구 그릴 | 단색 회갈색 평면(`#a89f8f`) + 직선 얇은 박스 연석(`0.022m`)만 배치 | 보도 석판 줄눈, 둥근 교차로 코너, 배수구 그릴 전무 | 중 | `Kevin5KitchenVisual.ts:209-241` |
| 4 | 기믹 | `03-cyan-car`: 중앙 도로 주행 청록 세단(차량 통과 및 회피·작업대 교체 보조 레퍼런스) | `kevin-5.png`(03:58) 및 `kevin-5-t30.png`(03:49) 모두 차량 전무, 코드에도 차량 엔티티 없음 | 도로 주행 차량 및 충돌/회피 기믹 완전 미구현 | 상 | `Kevin5KitchenVisual.ts` (차량 코드 없음) |
| 5 | 기믹 | `04-green-car`: 중앙 도로 주행 연두 배송 트럭 | `kevin-5.png`·`kevin-5-t30.png` 모두 미등장, 관련 메시/스폰 로직 없음 | 연두 차량 에셋 및 도로 통행 기믹 완전 미구현 | 상 | `Kevin5KitchenVisual.ts` (차량 코드 없음) |
| 6 | 벽·외곽·건물 | `05-restaurant-left-shell`: 회색 석재 벽돌+적갈색 상단 캡, 북/서측 붉은 커튼 창문 4개, 우상단 빨간 차양, 우측 벽매립 배식구(빨간 벨 2개) | 서/북서/남서 외곽에 단색 회색 박스+적갈색 평면 캡만 둘러싸고, 서쪽 외벽 바깥에 무관한 Story 4-5 스시 네온 간판(`Kevin5ExteriorWestNeon`) 장착 | 석재 벽돌·창문·커튼·차양·벽매립 구조 전무, 타 맵 스시 네온 오배치 | 상 | `Kevin5KitchenVisual.ts:103-115, 372-397`, `story45-sushi-neon-v02.glb` |
| 7 | 벽·외곽·건물 | `06-restaurant-right-shell`: 우측 식당 컷어웨이, 북측 커튼 창문 2개+액자, 좌측 벽매립 배식구(빨간 벨 2개) | 동/북동/남동 단색 낮은 박스 벽만 존재, 동쪽 외벽 바깥에 스시 네온 간판(`Kevin5ExteriorEastNeon`) 오배치, 우측 벽매립 배식구 없음 | 우측 식당 건축물·창문·액자·우측 배식구 전면 누락, 네온 오배치 | 상 | `Kevin5KitchenVisual.ts:103-115, 372-397` |
| 8 | 소품·장식 | `07-dining-furniture`: 빨간 체크 식탁, 주황 원형 등받이 의자, 버건디 부스 의자, 테라코타 실내 화분 | 좌/우 보라 타일 구역에 식탁·의자·부스·화분 단 1개도 없음 | 식당 객석 연출 소품 전면 누락 | 상 | `Kevin5KitchenVisual.ts` (장식 없음) |
| 9 | 소품·장식 | `08-street-props`: 가로수 2그루, 사각 배수구, 원형 맨홀, 빨간 소화전 3개, 주황 라바콘 3개, 목재 벤치, 볼라드, 풀 | 거리 소품 8종 전무. 대신 시안에 없는 Story 4-1 신호등 2기(`Kevin5North/SouthTrafficSignal`)를 도로 북서/남동 끝에 배치 | 거리 생활 소품 전면 누락 및 타 맵 신호등 임의 배치 | 중 | `Kevin5KitchenVisual.ts:88-101`, `story41-traffic-signal.glb` |
| 10 | 조리대·스테이션 | `09-island-steamer-prep`: 2×5 원목 작업대(열린 밀가루 상자, 칼+도마 3개, 빨간 버너 위 대나무 찜기 2개, 빈 상판 3개; 교체 이동 작업대) | 서쪽 보도에 2×3 고정 청록 카운터(밀가루 1, 도마 2, 찜기 2, 빈 작업대 1). `kevin-5-t30.png`에서도 위치 고정 | 원목→청록 외형 불일치, 도마 1개·빈 상판 2개 축소, 빨간 버너 받침 누락, 작업대 교체 이동 기믹 미구현 | 중 | `Kevin5KitchenCourse.ts:95-108` |
| 11 | 조리대·스테이션 | `10-island-mixers-ingredients`: 2×4 원목 작업대(보라 스탠드 믹서 2대+보라 패드, 소고기·생선·새우·당근 원형 접시 상자 4개, 빈 상판 2개) | 동쪽 보도에 2×4 고정 청록 카운터(빨간 스탠드 믹서 2대, 소고기·생선·새우·당근 상자 4개, 빈 작업대 2개) | 스탠드 믹서 색상 불일치(보라→빨강), 원목→청록 카운터, 원형 접시형 뚜껑 부재, 이동 기믹 미구현 | 중 | `Kevin5KitchenCourse.ts:111-132` |
| 12 | 조리대·스테이션 | `11-sink-station`: 우측 벽 인접 원목 양문 캐비닛+브러시드 스틸 수조/물빠짐 판+아치형 수전 | 동쪽 외벽에 공용 청록 큐브 싱크대(`kv5_east_sink`, `equipment.glb`) 배치 | 기능·우측 위치는 대응되나 원목 캐비닛·물빠짐 판 디테일과 재질 불일치 | 하 | `Kevin5KitchenCourse.ts:136`, `Story16StationGlbLibrary.ts` |
| 13 | 조리대·스테이션 | `12-serving-hatch`: 석재 기둥+적갈색 캡+빨간 서비스 벨 2개+조명 화살표 선반이 좌/우 식당 벽에 각 1개(총 2개) 매립 | 서쪽 외벽에 독립형 공용 청록 배식대(`kv5_west_serving`) 1개만 배치. 동쪽 배식창 완전 누락 | 좌/우 이중 배식창 중 동쪽 누락 및 벽매립 석재·벨 외형 전면 불일치 | 상 | `Kevin5KitchenCourse.ts:89` |
| 14 | 조리대·스테이션 | `13-prep-parts`: 원목 블록, 크림 도마, 빨간 손잡이 칼, 엮은 대나무 찜기/뚜껑, 빨간 가스버너, 보라 믹서, 크림 접시 | 공용 `equipment.glb`·v1 오버라이드 사용(대나무 찜기·도마·접시 존재, 보라→빨간 믹서, 빨간 가스버너 미적용, 원목→청록/슬레이트) | 가스버너 받침 부재 및 믹서·카운터 팔레트 불일치 | 중 | `Kitchen34AssetLibrary.ts`, `Story16StationGlbLibrary.ts` |
| 15 | 조리대·스테이션 | `14-fixed-utility-parts`: 2단 원목 접시 선반, 녹색 하단 테두리 사각 쓰레기통, 보라 테두리 접시 반환 패드, 원목 단독 테이블(+동쪽 소화기) | 서쪽 평면 접시 카운터 2개, 원형 초록 쓰레기통(`kv5_west_trash`), 청록 반환대(`kv5_west_plate_return`), 동쪽 접시 카운터 1개. 소화기 없음 | 2단 선반·사각 쓰레기통·소화기 형상/배치 불일치 | 중 | `Kevin5KitchenCourse.ts:82-92, 137-139` |
| 16 | 재료·요리 모델 | `15-ingredients`: 소고기 스테이크, 파란 생선, 주황 새우, 잎 달린 당근 4종 | 동쪽 아일랜드 4개 상자 위에 소고기·파란 생선·새우·당근 소형 3D 아이콘 모두 노출 확인. 손질·조리 완료 3D 모델은 초기 정지 캡처에서 미확인 | 상자 아이콘 4종은 식별 일치, 스케일 소형. 손질/조리 상태 3D 모델은 `미캡처/확인 불가` | 하 | `Kevin5KitchenCourse.ts:120-131`, `ingredients.glb` |
| 17 | 벽·외곽·건물 | `16-wall-window-awning-parts`: 회색 벽돌 저벽+적갈색 캡, 버건디 커튼 창문, 빨간 곡면 차양, 화분 액자 | 단색 회색 직육면체+적갈색 캡 박스만 구현(`buildLowStoneTrims`). 창문·커튼·차양·액자 전무 | 벽체 디테일 및 건축 장식 파츠 4종 중 3종 전무, 벽돌 텍스처 없음 | 중 | `Kevin5KitchenVisual.ts:372-397` |
| 18 | 바닥 | `17-floor-material-samples`: 얼룩 입자 아스팔트, 줄눈·배수구 원형 마크 보도석, 질감 있는 보라 2톤 체커 타일 | 보라 2톤 체커 타일(`#6c628a`/`#5b5277`)은 `PlaneGeometry` 타일 배열로 구현됨. 아스팔트·보도는 단색 플랫 셰이딩 | 보라 체커 패턴은 유사하나 아스팔트·보도 표면 텍스처 및 타일 줄눈 부재 | 하 | `Kevin5KitchenVisual.ts:194-288` |
| 19 | 바닥 | `18-curb-and-lane-parts`: 직선·90도 곡선 연석+이중 노란선, 크림 점선, 6줄 횡단보도+정지선 | 직선 연석, 이중 노란선, 중앙 점선, 6줄 횡단보도+상하 정지선 구현. 곡선 코너 연석 미구현 | 직선 차선·횡단보도는 근접 일치, 곡선 코너 연석만 누락 | 하 | `Kevin5KitchenVisual.ts:225-369` |
| 20 | 카메라·구도 | `00-stage-clean-plate`: 정북향 틸트 탑다운 풀프레임(양쪽 식당과 도로가 16:9 화면을 꽉 채움) | 대각선 쿼터뷰(약 45° 회전)로 어두운 남색 허공 중앙에 섬처럼 떠 있는 구도 | 시점 방향·프레이밍 밀도가 완전히 다름 | 중 | `Kevin5KitchenLayout.ts` (`KEVIN5_VIEW_BOUNDS_DEV`) |
| 21 | 조명·색감·FX | `00-stage-clean-plate`: 밝고 따뜻한 낮 햇살, 부드러운 접촉 그림자, 생기 있는 우드·보라·노랑 대비 | 어두운 배경(`#1a2233`)과 어두운 외곽 바닥(`#2e2b2a`) 위 저채도·어두운 아스팔트, 약한 실내 포인트광 2개 | 전반적으로 야간·저조도 분위기라 원작 주간 거리 분위기와 괴리 | 중 | `Kevin5KitchenVisual.ts:31-41, 399-420` |

---

## 2. W01 07/08 · 외계 행성 스테이지 및 키트 대조

- **대조 근거**: `오버쿡2_확장_01차_16장/png/07-alien-platform-stage.png`, `08-alien-kit.png` ↔ `captures/story-5-1.png` ~ `story-5-6.png`, `story-6-1.png` ~ `story-6-6.png`, `kevin-1.png` ~ `kevin-8.png` 전수 확인.
- **판정**: **`해당 맵 없음`** — 우리 게임의 World 5 (`story-5-1`~`5-6`), World 6 (`story-6-1`~`6-6`), Kevin (`kevin-1`~`8`) 전 맵을 확인한 결과 외계 행성·보라 분화구·녹색 슬라임·SF 리벳 격벽 테마를 사용하는 맵이 단 1개도 존재하지 않음. (원작 오버쿡2 World 5-4/5-5/5-6은 외계 행성 테마이나, 우리 게임은 `5-4` 일본식 파티션 팬케이크 주방, `5-5` 늪지 판자 주방, `5-6` 성채 배경 종합 주방으로 대체됨.)

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 배경·환경 | `07-alien-platform-stage.png`: 녹색 외계 지면, 붉은 암반, 보라 분화구 돔, 외눈 촉수 생물, 어두운 타일 바닥, 베이지 SF 리벳 벽체+보라 스탠드 믹서 2대·싱크·빨간 화구 3구 | **`해당 맵 없음`** (`story-5-4/5-5/5-6` 포함 전 맵에 외계 행성 테마 미존재) | 원작 World 5 후반 외계 행성 스테이지 테마 전체 누락 | 상 | 해당 코스/비주얼 없음 (`Story54~56KitchenVisual.ts`는 타 테마 사용) |
| 2 | 소품·장식 | `08-alien-kit.png`: 보라 분화구 돔, 보라 외눈 촉수 식물, SF 베이지 리벳 카운터/싱크 벽체 모듈, 적색 암반+녹색 통로 지형 타일 | **`해당 맵 없음`** (`public/assets/` 내 외계 행성 GLB·텍스처 없음) | 외계 행성 키트 4종 에셋 전면 미제작/미반입 | 상 | 해당 에셋 없음 |

---

## 3. W01 11 공용 조리기구 & 12 기본 재료 대조

- **대조 근거**: `오버쿡2_확장_01차_16장/png/11-shared-cookware.png`, `12-base-food-starters.png`, `side-by-side/w01-11-shared-cookware.png`, `w01-12-base-food.png` ↔ `captures/story-1-1.png`, `story-1-2.png`, `story-1-5.png`, `story-2-6.png`, `story-5-1.png`, `story-5-2.png`, `kevin-5.png`, `kevin-7.png` + `src/visual/fx/Kitchen34AssetLibrary.ts`, `src/visual/story16/Story16StationGlbLibrary.ts`

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 조리대·스테이션 | `11-shared-cookware` — **냄비**: 밝은 브러시드 스테인리스 원통 몸체, 양쪽 굵은 곡선 루프 손잡이+리벳 | `story-1-2`, `story-1-5`, `story-6-3` 등: 어두운 짙은 회색 금속 원통 냄비(`equipment.glb`의 `pot`), 작은 측면 손잡이 | 실루엣·기능은 대응되나 금속 명도·손잡이 두께가 시안 대비 어둡고 단순 | 하 | `Kitchen34AssetLibrary.ts`, `equipment.glb` |
| 2 | 조리대·스테이션 | `11-shared-cookware` — **프라이팬**: 무광 다크 팬 몸체 + 걸이 구멍이 있는 두툼한 주황 원목 손잡이 | `story-1-5`, `story-2-6`, `story-5-2` 등: 은회색/어두운 팬에 얇은 금속 회색 직선 손잡이 | 주황 원목 손잡이 포인트 부재, 금속 단색 처리 | 하 | `Kitchen34AssetLibrary.ts`, `equipment.glb` |
| 3 | 조리대·스테이션 | `11-shared-cookware` — **화구/버너**: 빨간 2구 탁상 가스레인지, 파란 불꽃 링, 은색 전면 패널+검은 다이얼 2개+빨간 램프 | `story-1-5`, `story-2-6`, `story-5-1` 등: 단구 청록 카운터 위 어두운 슬레이트 상판 + 검은 원형 화구 링만 표현 | 빨간 본체·전면 다이얼·파란 불꽃 시각 특징 부재(조리 중 발광은 정지 캡처 `미캡처/확인 불가`) | 중 | `Kitchen34AssetLibrary.ts`, `Story16StationGlbLibrary.ts` (`anchor_station_hob`) |
| 4 | 조리대·스테이션 | `11-shared-cookware` — **접시**: 부드러운 크림/아이보리 원형 도자기 접시(넓은 테두리) | `story-1-1`, `story-1-2`, `story-2-6`, `kevin-5` 등: 깔끔한 흰색 원형 접시 노출 | **일치** (형태·시인성 일치, 미세 크림 톤 차이만 존재) | 일치 | `Kitchen34AssetLibrary.ts`, `equipment.glb` |
| 5 | 조리대·스테이션 | `11-shared-cookware` — **재료상자**: 따뜻한 꿀색 원목 낮은 상자, 측면 손잡이 홈, 상단 중앙 대형 3D 재료 엠블럼 | 전 맵 공통 `oc2-story11-seafood-crate-shell-v01.glb`(청록 하단 캐비닛+갈색 나무 상단 테두리+내부 소형 3D 아이콘). 단 `story-1-1`만 전용 원형 픽토그램 뚜껑 GLB 장착 | 일반 맵은 원목 상자 대비 청록 캐비닛 비중이 크고 아이콘이 작음 | 중 | `Story16StationGlbLibrary.ts:32`, `oc2-story11-seafood-crate-shell-v01.glb` |
| 6 | 조리대·스테이션 | `11-shared-cookware` — **작업대**: 따뜻한 꿀색 원목 상판 + 짙은 브라운 서랍장 + 은색 가로 손잡이 + 네 발 | 전 맵 공통 `oc2-story11-counter-plate-v01.glb`: 어두운 슬레이트 회색 상판 + 짙은 청록색 캐비닛 몸체 | 원작 따뜻한 원목 주방 톤과 반대되는 차가운 다크 슬레이트·청록 팔레트로 전 맵 고정 | 중 | `Story16StationGlbLibrary.ts:31`, `oc2-story11-counter-plate-v01.glb` |
| 7 | 재료·요리 모델 | `12-base-food-starters` — **밥**: 윤기 나는 흰 쌀알들이 뭉친 돔형 밥 더미 | `story-1-2`, `story-5-1` 쌀 상자 내부에 작은 흰 덩어리 아이콘 확인. HUD 주문서에는 2D PNG(`public/assets/frontend/ingredients/`) 표시 | 상자 아이콘은 저폴리곤 단순 덩어리이며 조리·접시 위 3D 밥 모델은 정지 캡처 `미캡처/확인 불가` | 하 | `Kitchen34AssetLibrary.ts`, `ingredients.glb` |
| 8 | 재료·요리 모델 | `12-base-food-starters` — **연어/생선**: 흰 지방 줄무늬가 있는 주황 연어 회 4점 슬라이스 | `story-1-1`, `story-1-2`, `kevin-5` 상자 아이콘은 파란 통생선 모델로 표시(HUD도 파란 생선) | 시안의 주황 연어 슬라이스와 모델/색상 상이(손질 후 회 3D 모델은 정지 캡처 `미캡처/확인 불가`) | 중 | `Kitchen34AssetLibrary.ts`, `ingredients.glb` |
| 9 | 재료·요리 모델 | `12-base-food-starters` — **김**: 짙은 녹색 모자이크 질감의 얇은 사각 김 | `story-1-2`, `story-5-1` 김 상자 내부 짙은 녹색 사각 평면 시트 확인 | **일치** (형태·색상 일치, 텍스처 밀도만 단순) | 일치 | `Kitchen34AssetLibrary.ts`, `ingredients.glb` |
| 10 | 재료·요리 모델 | `12-base-food-starters` — **오이**: 진녹색 껍질 통오이 + 연두 단면 씨앗 무늬 슬라이스 2조각 | `story-5-1`, `kevin-7` 상자 내부 녹색 원통 아이콘 확인 | 통오이 형태는 식별되나 밝은 단면 슬라이스 표현 부재(손질 후 모델 `미캡처/확인 불가`) | 하 | `Kitchen34AssetLibrary.ts`, `ingredients.glb` |
| 11 | 재료·요리 모델 | `12-base-food-starters` — **양상추**: 밝은 연두빛 겹겹이 각진 잎 뭉치 | `story-5-2`, `kevin-7` 상자 내부 밝은 녹색 구형 잎 덩어리 확인 | 색감·식별 가능하나 시안 대비 저폴리곤 단순형(손질 후 모델 `미캡처/확인 불가`) | 하 | `Kitchen34AssetLibrary.ts`, `ingredients.glb` |
| 12 | 재료·요리 모델 | `12-base-food-starters` — **토마토**: 광택 있는 선홍색 구형 몸체 + 녹색 5갈래 별 꼭지 | `story-1-5`, `story-5-2`, `kevin-7` 상자 내부 빨간 구형+녹색 꼭지 3D 아이콘 확인 | **일치** (실루엣·색상·꼭지 포인트 일치; 손질 상태는 `미캡처/확인 불가`) | 일치 | `Kitchen34AssetLibrary.ts`, `ingredients.glb` |

---

## 4. Part B-1 · Astra 5종 개별 GLB Preview 대조

- **대조 근거**: `side-by-side/b-astra-15.png`, `b-astra-22.png`, `b-astra-24.png`, `b-astra-31.png`, `b-astra-32.png` + `public/assets/astra/story*.glb`

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 배경·환경 | `astra-story15-gondola-v1-r3/preview.png`: 목재 판자 곤돌라 2척, 코너 빨간 깃발 기둥, 전면 빨간 X 엠블럼, 바닥 레일 홈 | `[보임 · GLB]` `story-1-5.png`에서 목재 판자 곤돌라·레일 홈·코너 깃발·전면 빨간 X 모두 정확히 노출(프리뷰의 임시 갈색 4카운터 블록은 실기 스테이션으로 대체) | **일치** | 일치 | `public/assets/astra/story15-gondola-v1.glb` |
| 2 | 배경·환경 | `astra-story22-sky-gondolas-v1-r2/preview.png`: L자형 목재 하늘 곤돌라 덱, 로프 감긴 난간, 측면 적백 구명환 2개, 우측 삼각 가랜드(적/백/녹) | `[보임 · GLB]` `story-2-2.png`에서 목재 판자·로프 난간·적백 구명환·삼각 가랜드 모두 정확히 노출 | **일치** (단, 주변 배경의 `s22-roof-steam-vent` 공중 부유 이슈는 B-2 #5에 별도 기록) | 일치 | `public/assets/astra/story22-sky-gondolas-v1.glb` |
| 3 | 배경·환경 | `astra-story24-mine-shell-v1-r2/preview.png`: 좌우 광산 암반 단상 2개, 다면체 절벽, 하단 목재 다리, 북측 목재 레일, 서측 랜턴·이끼 단 | `[보임 · GLB]` `story-2-4.png`에서 좌우 단상·다면체 암반·목재 다리·북측 레일·서측 랜턴·이끼 단 모두 정확히 정렬 노출 | **일치** | 일치 | `public/assets/astra/story24-mine-shell-v1.glb` |
| 4 | 벽·외곽·건물 | `Astra_Story31_Castle_Backdrop_v1_r2/preview.png`: 석조 성채 외벽, 아치 창문 2개, 녹색 불꽃 배너, 벽 횃불, 우측 상승 원목 식탁+촛대 3개 | `[보임 · GLB]` `story-3-1.png`에서 성채 외벽·아치 창문·배너·횃불·우측 식탁 공간 모두 정확히 맞물려 노출 | **일치** | 일치 | `public/assets/astra/story31-castle-backdrop-v1.glb` |
| 5 | 벽·외곽·건물 | `Astra_Story32_Castle_Library_v1_r2/preview.png`: 3분리 성채 석조 기단, 중앙 상부 서재(책장·식탁·촛대·목재 보), 좌/우 아치 창문·책·횃불 | `[보임 · GLB]` `story-3-2.png`에서 3개 섬 기단·중앙 서재·좌우 아치 창문·촛불 모두 정확히 정합 노출 | **일치** | 일치 | `public/assets/astra/story32-castle-library-v1.glb` |

---

## 5. Part B-2 · GLB Checkpoint W1~W5 / Surf / Horde + Reopened Story 5-3~6-6 & Horde 1-2 (34개 전체)

- **대조 근거**: `side-by-side/b-s11-fish.png` ~ `b-horde12-oven.png` (34장 전체 직접 확인), `src/visual/levels/Oc2Glb25AssetLoader.ts`, `handoff/fubuki/오버쿡2_GLB_25개_적용표_2026-11-21_최종.md`
- **표기 규칙**: `우리 맵 현재`에 `[노출 여부 · GLB vs 절차 폴백]`을 명시.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 조리대·스테이션 | `s11-crate-fish-display-v01-preview.png`: 나무 크레이트 안 크림 원판 위 파란 생선 픽토그램 뚜껑 | `[보임 · GLB]` `story-1-1.png` 서쪽 상자 뚜껑에 크림 원판+파란 생선 픽토그램 노출 | **일치** (조명 차이로 하단 캐비닛이 프리뷰보다 어두운 청록) | 일치 | `Story11KitchenVisual.ts:349`, `s11-crate-fish-display-v01.glb` |
| 2 | 조리대·스테이션 | `s11-crate-shrimp-display-v01-preview.png`: 나무 크레이트 안 크림 원판 위 주황 새우 픽토그램 뚜껑 | `[보임 · GLB]` `story-1-1.png` 동쪽 상자 뚜껑에 크림 원판+주황 새우 픽토그램 노출 | **일치** | 일치 | `Story11KitchenVisual.ts:349`, `s11-crate-shrimp-display-v01.glb` |
| 3 | 배경·환경 | `s16-airborne-study-v02-preview.png`: 굵은 크림색 대각선 로프(44.2mm), 밝은 원목 카운터, 4개 야채 상자 열기구 갑판 | `[안 보임 · 구 GLB 폴백(balloon.glb)]` `story-1-6-balloon.png`는 여전히 구 `balloon.glb`의 얇은 갈색 줄 로프+v1 청록 카운터 렌더링 | `Story16StagePack.ts:14`에 URL 상수만 선언되고 `:17` 기본 `story16AssetUrls.balloon`이 구 `balloon.glb`를 가리켜 미적용 | 상 | `Story16StagePack.ts:14-17`, `s16-airborne-study-v02.glb` |
| 4 | 배경·환경 | `s21-river-bank-layered-v01-preview.png`: 3단 층상 주황 암석 + 상단 분리 잎사귀 2뭉치 강둑 모듈 | `[보임 · GLB]` `story-2-1.png` 서·북·동 3면에 층상 주황 암석+녹색 잎 모듈이 연속 배치되어 구 녹색 박스 완전 대체 | 에셋 노출은 정상이나 90도 직선 일렬 반복 배치로 인공적이며 채도가 높음(어두운 물색은 별도 렌더 이슈) | 하 | `Story21RiverVisual.ts:247`, `s21-river-bank-layered-v01.glb` |
| 5 | 벽·외곽·건물 | `s22-roof-steam-vent-v01-preview.png`: 30장 주황 기와 지붕 + 황동 테두리 금속 증기 배기관(`fx_steam_outlet`) | `[보임 · GLB]` `story-2-2.png` 우측 하늘 영역(`[6.8, 0.2, -3.6]`)에 기와 지붕+배기관이 노출됨 | 지지 건물/외벽 없이 파란 하늘 허공에 지붕만 단독 부유하며 `fx_steam_outlet` 증기 FX 미연결 | 상 | `Story22SkyVisual.ts:499-510`, `s22-roof-steam-vent-v01.glb` |
| 6 | 소품·장식 | `s23-dining-checkered-v01-preview.png`: 빨간 체크 식탁보 사각 테이블 + 코랄 원형 스툴 4개 | `[보임 · GLB]` `story-2-3.png` 두 덱 사이 북측 구름 위에 극도로 축소된 미니어처 크기로 노출 | 스케일이 비정상적으로 작고 식당 테라스 바닥 없이 구름/허공 위에 떠 있음 | 상 | `Story23SkyVisual.ts:614`, `s23-dining-checkered-v01.glb` |
| 7 | 소품·장식 | `s25-crystal-cluster-blue-v01-preview.png`: 7조각 파란 육각 수정 군집 | `[보임 · GLB]` `story-2-5.png` 서쪽·남쪽 협곡 가장자리에 다수의 파란 수정 군집 선명하게 노출 | **일치** | 일치 | `Story25MineVisual.ts:620`, `s25-crystal-cluster-blue-v01.glb` |
| 8 | 소품·장식 | `s25-crystal-cluster-green-v01-preview.png`: 7조각 연두 육각 수정 군집 | `[보임 · GLB]` `story-2-5.png` 중앙 협곡·동쪽 절벽에 밝은 녹색 수정 군집 선명하게 노출 | **일치** | 일치 | `Story25MineVisual.ts:621`, `s25-crystal-cluster-green-v01.glb` |
| 9 | 기믹 | `s26-turntable-rail-trim-v01-preview.png`: 목재 판자 원판 + 원형 철제 레일 링 + 24개 고정구 | `[보임 · GLB]` `story-2-6.png` 중앙 회전판에 판자 이음선·원형 철제 레일·고정구 모두 선명하게 노출 | **일치** | 일치 | `Story26MineVisual.ts:387-400`, `s26-turntable-rail-trim-v01.glb` |
| 10 | 기믹 | `s34-portal-brass-frame-v01-preview.png`: 상단 스터드 3개·하단 캡 2개의 금장 아치 포털 문틀 | `[보임 · GLB]` `story-3-4.png` 청록 2개·보라 2개 포털 4곳 모두에 금장 아치 문틀 장착 노출 | **일치** (일부 내측 포털이 성채 창틀 인접하나 문틀 시인성 양호) | 일치 | `Story34CastleVisual.ts:439`, `s34-portal-brass-frame-v01.glb` |
| 11 | 바닥 | `s35-raft-deck-seam-v01-preview.png`: 원통 대나무 판자 + 흰 삼끈 결속 + 중앙 이음매 뗏목 2척 | `[보임 · GLB]` `story-3-5.png` 양쪽 뗏목 모두 원통 대나무·결속 끈·중앙 이음매 정확히 노출 | **일치** | 일치 | `Story35RaftAsset.ts`, `s35-raft-deck-seam-v01.glb` |
| 12 | 벽·외곽·건물 | `s36-timber-lattice-v01-preview.png`: X자 가새·밧줄 결속이 있는 2단 목재 비계 프레임 | `[부분 · GLB]` `story-3-6.png` 북서·북동 갈색 대형 직육면체 벽 안에 GLB가 파묻혀 상단 얇은 주황 막대 일부만 돌출 | 기존 절차 갈색 박스 절벽을 제거하지 않아 목재 비계 본체가 벽 내부에 완전 차폐/클리핑됨 | 상 | `Story36RiverMineVisual.ts:422`, `s36-timber-lattice-v01.glb` |
| 13 | 바닥 | `s41-street-edge-v01-preview.png`: 회색 분할 연석 6블록 + 황색 이중선 3m 도로 경계 모듈 | `[보임 · GLB]` `story-4-1.png` 도로 좌우 전 구간에 회색 연석+황색 이중선 정합 노출 | **일치** (아스팔트 명도·보도 줄눈 차이는 바닥 자체 영역) | 일치 | `Story41StreetVisual.ts:396-405`, `s41-street-edge-v01.glb` |
| 14 | 배경·환경 | `s42-swamp-bank-stakes-v01-preview.png`: 진흙·민트 이끼 상단 + 18개 목재 말뚝 + 노출 나무뿌리/그루터기 둑 | `[보임 · GLB]` `story-4-2.png` 북측 수변을 따라 3개 모듈 연속 배치·노출 | 형태·배치 양호하나 3개 반복 모듈 사이 이음 틈이 미세하게 노출 | 하 | `Story42SwampRaftVisual.ts:719`, `s42-swamp-bank-stakes-v01.glb` |
| 15 | 벽·외곽·건물 | `s43-moss-wall-v01-preview.png`: 2단 석축 블록 + 상단 이끼 7패치 담장 모듈 | `[보임 · GLB]` `story-4-3.png` 북측 경계 외곽 2곳(`x=±4.2, z=-3.45`)에 석축+이끼 벽 2개 노출 | 모듈 자체는 선명하나 전체 사원 외곽이 아닌 북쪽 2조각만 덩그러니 배치됨 | 중 | `Story43FloorVisual.ts:130-137`, `s43-moss-wall-v01.glb` |
| 16 | 바닥 | `s44-two-crossings-study-v01-preview.png`: 좌우 석재 단상 + 밧줄 통나무 다리 2개 + 수로 양안 석재 연석 6블록 스터디 | `[부분 · GLB(다리)+절차 바닥]` `story-4-4.png`에서 `story44-rope-bridge-v02.glb` 다리 2개는 일치 노출, 단 수로 양안 석재 연석 6블록은 없음 | 스터디 전용(신규 GLB 없음); 다리는 일치하나 양안 석재 연석 누락 | 중 | `story44-rope-bridge-v02.glb` |
| 17 | 바닥 | `s45-lavender-mosaic-v01-preview.png`: 파란 테두리 + 연보라 모자이크 타일 매트 | `[보임 · GLB]` `story-4-5.png` 중앙 상/하 2개 구역에 파란 테두리+연보라 모자이크 바닥 선명히 노출 | **일치** | 일치 | `Story45KitchenVisual.ts:440`, `s45-lavender-mosaic-v01.glb` |
| 18 | 소품·장식 | `s46-chasm-rope-v01-preview.png`: 협곡을 가로지르는 3가닥 늘어진 밧줄 + 청/녹 수정 군집 | `[부분 · GLB]` `story-4-6.png` 검은 중앙 수로 속에 극소형 점처럼 청/녹 수정과 희미한 선만 간신히 보임 | `s46-chasm-rope`와 `s25` 수정이 로드됐으나 어두운 검은 수로 대비 크기·조명이 너무 약해 육안 식별 곤란 | 중 | `Story46MineKitchenVisual.ts:445-447`, `s46-chasm-rope-v01.glb` |
| 19 | 바닥 | `s51-plank-lanes-v01-preview.png`: 중앙 카운터 좌우 2개 목재 판자 레인+고정 리벳 | `[보임 · GLB]` `story-5-1.png` 중앙 운하 뗏목의 카운터 양옆으로 2개 판자 레인+리벳 정확히 노출 | **일치** (에셋 자체 일치; 5-1 좌우 둑 바닥 누락은 섹션 7-B #1 참조) | 일치 | `Story51RaftSceneAdapter.ts:142-150`, `s51-plank-lanes-v01.glb` |
| 20 | 기믹 | `s52-burner-housing-v01-preview.png`: 목재 갑판 중앙의 볼트 고정 사각 목재/금속 버너 구덩이 하우징 | `[부분 · GLB]` `story-5-2.png` 중앙 화염과 밀착된 4개 재료상자 사이에 어두운 사각 테두리만 간신히 겹쳐 보이며 주변 목재 갑판이 아예 없음 | `scale 0.8` 하우징이 화염·상자에 가려 식별성 극저 + 주변 열기구 갑판 바닥 전면 누락 | 상 | `Story52FireSceneAdapter.ts:404-417`, `s52-burner-housing-v01.glb` |
| 21 | 바닥 | `s53-mine-crossing-deck-v01-preview.png`: 좌우 플랫폼을 잇는 북/남 목재 판자 도하 데크 2개 | `[보임 · GLB]` `story-5-3.png` 북측·남측 통로 2곳 모두 목재 판자·볼트 디테일 정확히 노출 | **일치** | 일치 | `Story53KitchenVisual.ts:127`, `s53-mine-crossing-deck-v01.glb` |
| 22 | 바닥 | `s54-join-seam-swatch-v01-preview.png`: 중앙 바닥에 깔리는 7블록 현무암 석재 이음매 띠(`4.89×0.61m`) | `[안 보임 · GLB 차폐]` `story-5-4.png`의 `z=0` 중앙 위치에 7칸 카운터 아일랜드가 그대로 얹혀 있어 이음매 띠가 완전히 가려짐 | GLB는 로드되나 카운터 바로 아래 바닥에 배치되어 실기 화면에서 0% 노출 | 상 | `Story54KitchenVisual.ts:121`, `s54-join-seam-swatch-v01.glb` |
| 23 | 바닥 | `s55-pinned-reuse-study-v01-preview.png`: 녹색 수로 위 `s53` 목재 판자 도하 데크 2개 재사용 스터디 | `[안 보임 · 절차 폴백]` `story-5-5.png` 중앙 녹색 수로의 다리 2개가 무텍스처 단색 갈색 평면 박스로 렌더링 | 스터디에서 제안한 `s53-mine-crossing-deck` 재사용 미적용 | 중 | `Story55KitchenVisual.ts` (신규 GLB 없음) |
| 24 | 벽·외곽·건물 | `s56-pinned-reuse-study-v01-preview.png`: `story31-castle-backdrop` 배경 재사용 + 중앙 `s54` 이음매 스터디 | `[부분 · GLB]` `story-5-6.png` 북동쪽에 `story31-castle-backdrop`이 노출되나 주방 바닥과 동떨어져 허공에 부유, 중앙 이음매는 카운터 아래 차폐 | 배경 성채가 주방 외곽과 전혀 이어지지 않고 분리 부유 + 이음매 비가시 | 중 | `Story56KitchenVisual.ts`, `story31-castle-backdrop-v1.glb` |
| 25 | 벽·외곽·건물 | `s61-development-placement-v01-preview.png`: 2색 구역 분할 개발 배치 스터디 | `[부분 · 기존 GLB 재사용]` `story-6-1.png` 바닥은 `story33` 팔각석타일로 개선됐으나, `story32-castle-library`가 주방 북동쪽 허공에 단절 부유 | 성채 배경과 주방 바닥의 좌표·스케일 단절로 허공 부유 발생 | 중 | `Story61KitchenVisual.ts`, `story32-castle-library-v1.glb` |
| 26 | 벽·외곽·건물 | `s62-development-placement-v01-preview.png`: 중앙 경계 띠 포함 개발 배치 스터디 | `[부분 · 기존 GLB 재사용]` `story-6-2.png`는 `story33` 팔각석타일 사용, `story31-castle-backdrop`이 북동쪽 허공에 단절 부유 | 중앙 경계 띠 미반영 + 성채 배경 단절 부유 | 중 | `Story62KitchenVisual.ts`, `story31-castle-backdrop-v1.glb` |
| 27 | 벽·외곽·건물 | `s63-development-placement-v01-preview.png`: 중앙 통로 띠 포함 개발 배치 스터디 | `[부분 · 기존 GLB 재사용]` `story-6-3.png`는 `story33` 팔각석타일 사용, `story34-castle-backdrop`이 북동쪽 허공에 단절 부유 | 중앙 통로 구분 미반영 + 성채 배경 단절 부유 | 중 | `Story63KitchenVisual.ts`, `story34-castle-backdrop-v1.glb` |
| 28 | 바닥 | `s64-development-placement-v01-preview.png`: 2개 플랫폼 + 목재 판자 다리 2개 개발 배치 스터디 | `[안 보임 · 절차 폴백(다리)]` `story-6-4.png`의 두 석재 플랫폼 사이 다리 2개가 무텍스처 회색 평면 박스 + `story31` 성채 북동 부유 | 스터디의 목재 판자 다리 미적용(단색 회색 폴백) + 성채 단절 부유 | 중 | `Story64KitchenVisual.ts`, `story31-castle-backdrop-v1.glb` |
| 29 | 바닥 | `s65-development-placement-v01-preview.png` (`s65-shared-hall-runner-v01.glb`): 테두리 있는 연속 붉은 홀 러너 카펫 | `[보임 · GLB]` `story-6-5.png` 중앙에 `s65-shared-hall-runner-v01.glb`가 11×3 격자로 타일링되어 노출 + `story34` 북동 부유 | 4면 테두리가 있는 1.0×0.91m 단위 타일을 그대로 반복해 연속 카펫이 아닌 격자 와플 무늬로 깨져 보임 | 중 | `Story65KitchenVisual.ts:164`, `s65-shared-hall-runner-v01.glb` |
| 30 | 바닥 | `s66-development-placement-v01-preview.png` (`s65-shared-hall-runner-v01.glb`): 왕실 홀 연속 붉은 러너 카펫 | `[보임 · GLB]` `story-6-6.png` 중앙에 `s65-shared-hall-runner-v01.glb`가 12×4 격자로 타일링되어 노출 + `story31` 북동 부유 | 6-5와 동일하게 격자 와플 패턴 노출 + 성채 배경 단절 부유 | 중 | `Story66KitchenVisual.ts:180`, `s65-shared-hall-runner-v01.glb` |
| 31 | 벽·외곽·건물 | `surf34-boardwalk-trim-v01-preview.png`: 민트색 2단 가로 판자 + 테라코타 기둥 3개 + 흰 밧줄 감김 보드워크 트림 | `[보임 · GLB]` `surf-3-4.png` 북측 해변 경계에 4개 모듈(`x=-3.87,-1.29,1.29,3.87`)이 선명히 노출 | 북측 1면만 GLB 적용되고 서·남·동 3면은 기존 절차 갈색 밧줄 말뚝 유지 | 하 | `SurfStory34WaveVisual.ts:488-496`, `surf34-boardwalk-trim-v01.glb` |
| 32 | 바닥 | `surf-kevin1-existing-platform-study-v01-preview.png` (`kevin-platform-v1.glb`): 싱크+양방향 컨베이어 2줄+도마 2개 일체형 목재 부두 발판 | `[안 보임 · 절차 폴백]` `surf-kevin-1.png`에 `kevin-platform-v1.glb` 전혀 미장착(단색 갈색 평면+고정 다리 4개+일반 카운터). 반면 무관한 `kevin-3`, `kevin-6`, `kevin-8` 북동 배경에 장착됨 | 대상 맵(`surf-kevin-1`)에 미적용되고 타 케빈 맵 배경 장식으로만 잘못 쓰임 | 상 | `SurfKevin1KitchenVisual.ts`, `kevin-platform-v1.glb` |
| 33 | 바닥 | `horde11-moss-cobbles-v01-preview.png`: 둥근 회청색 조약돌 + 녹색 이끼 줄눈 바닥 패치(`2.1×1.4m`) | `[안 보임 · GLB 미노출/실질 폴백]` `horde-1-1.png` 바닥이 완전 단색 보라 평면(`#6a5f7a`)으로만 보이며 조약돌·이끼 전혀 미식별 | 코드상 `loadOc2Glb25Asset('horde11-moss-cobbles-v01.glb')`를 `y=0.032`에 호출하나 실기 캡처에서 바닥에 노출되지 않음 | 상 | `HangryHorde11KitchenVisual.ts:368-400`, `horde11-moss-cobbles-v01.glb` |
| 34 | 조리대·스테이션 | `horde12-oven-cabinet-visual-v01-preview.png`: 베이지 상판·어두운 전면 창·가로/세로 격자 바가 있는 오븐 캐비닛(`0.686³m`) | `[보임 · GLB]` `horde-1-2.png` 북측 오븐 2기(`h12_oven_1/2`)와 중앙 화덕 1기(`h12_core_hearth_counter`)에 베이지 캐비닛 3개 노출 | GLB는 정상 장착됐으나 `scale 1.0`으로 인접 카운터 대비 작고 내부 화염/발광 표현이 없는 불투명 박스로 보임 | 중 | `HangryHorde12KitchenVisual.ts:110-130`, `horde12-oven-cabinet-visual-v01.glb` |

---

## 6. Part B-3 · 단독 Blender 에셋 13개 + Story12 랜턴 (총 14개)

- **대조 근거**: `side-by-side/b-s12-lantern.png`, `b-s23-basket-v02.png`, `b-s26-floor-v02.png`, `b-s33-floor-8x4.png`, `b-s41-signal-v01.png`, `b-s43-belt-v01.png`, `b-s44-bridge-v01.png` + 개별 v01/QA 프리뷰 7장(`Story23_v01`, `Story26_v01`, `Story33_Fit_15x8`, `Story33_Swatch`, `Story41_Signal_Lens_QA`, `Story43_4Runs_QA`, `Story43_Placement_QA`) 직접 확인.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 소품·장식 | `Story12_Waterside_Lantern_v01/lantern-render.png`: 갈색 목재 틀 + 따뜻한 크림색 발광 창지 사각 등불 | `[보임 · GLB]` `story-1-2.png` 좌/우 난간 코너(및 `story-5-3`, `5-5`, `kevin-1~8`, `horde-1-1` 외곽)에 선명히 노출 | **일치** | 일치 | `story12-waterside-lantern-v01.glb` |
| 2 | 기믹 | `Story23_Shuttle_Basket_Blender_v01/story23-basket-preview.png`: v01 전달 바구니(구버전) | `[안 보임 · v02 GLB로 대체]` `story-2-3.png`는 개선본 v02 적용 | **일치** (v02로 정상 승격 대체) | 일치 | `story23-shuttle-basket-skin-v02.glb` |
| 3 | 기믹 | `Story23_Shuttle_Basket_Blender_v02/story23-basket-preview.png`: 측면 격자 바구니 + 튜브 난간 + 진입 개구부 v02 | `[보임 · GLB]` `story-2-3.png` 하단 중앙 왕복 전달 바구니에 정확히 노출 | **일치** | 일치 | `story23-shuttle-basket-skin-v02.glb` |
| 4 | 바닥 | `Story26_MineFloor_Blender_v01/story26-floor-preview.png`: 무늬 없는 단색 갈색 광산 바닥(구버전) | `[안 보임 · v02 GLB로 대체]` `story-2-6.png`는 자갈 패치 포함 v02 적용 | **일치** (v02로 정상 승격 대체) | 일치 | `story26-mine-floor-v02.glb` |
| 5 | 바닥 | `Story26_MineFloor_Blender_v02/story26-floor-preview.png`: 황토색 광산 바닥 + 어두운 자갈 패치 + 전면 계단식 홈 | `[보임 · GLB]` `story-2-6.png` 광산 바닥 전체에 자갈 패치·외곽 형상까지 정확히 노출 | **일치** | 일치 | `story26-mine-floor-v02.glb` |
| 6 | 바닥 | `Story33_Floor_Fit_15x8_Blender/fit-preview.png`: 15×8 성채 팔각 석재 타일 전체 맞춤 프리뷰 | `[보임 · GLB]` `story-3-3.png` 실내 15×8 영역에 8×4 모듈 타일링으로 빈틈없이 정합 노출 | **일치** | 일치 | `story33-floor-seam-8x4.glb` |
| 7 | 바닥 | `Story33_StoneFloorSwatch_v01/story33-floor-preview.png`: 4×4 팔각 석재 타일 스워치(초기 견본) | `[안 보임 · 8x4 GLB로 통합]` `story-3-3`, `3-4`, `6-1~6-6`에 8×4 확장본으로 적용 | **일치** (상위 8×4 에셋으로 통합 적용) | 일치 | `story33-floor-seam-8x4.glb` |
| 8 | 바닥 | `Story33_StoneFloor_8x4_Blender/preview.png`: 청회색 팔각 석판 + 다이아몬드 코너 타일 8×4 모듈 | `[보임 · GLB]` `story-3-3.png`(및 `3-4`, `6-1~6-6`) 바닥에 정확히 노출 | **일치** | 일치 | `story33-floor-seam-8x4.glb` |
| 9 | 기믹 | `Story41_Signal_Lens_Blender_QA/lens-state-preview.png`: 적색 점등 / 녹색 점등 2상태 렌즈 발광 QA | `[보임 · GLB]` `story-4-1.png`·`kevin-5.png`에서 적색·녹색 렌즈 발광 상태 정상 확인(황색 과도 상태는 정지 캡처 `미캡처/확인 불가`) | **일치** | 일치 | `story41-traffic-signal.glb`, `Story41TrafficSignalAssetLoader.ts` |
| 10 | 소품·장식 | `Story41_TrafficSignal_Blender_v01/story41-traffic-signal-preview.png`: 짙은 회색 3구 수직 신호등 기둥+받침 | `[보임 · GLB]` `story-4-1.png` 횡단보도 양측(및 `kevin-5.png` 2곳)에 선명히 노출 | **일치** | 일치 | `story41-traffic-signal.glb` |
| 11 | 기믹 | `Story43_ConveyorTile_Blender_v01/story43-belt-preview.png`: 회청색 사각 벨트 타일 + 이중 쉐브론 화살표 + 4코너 리벳 | `[보임 · GLB]` `story-4-3.png` 외곽 순환 컨베이어 전 타일에 정확히 노출 | **일치** | 일치 | `story43-belt-tile.glb` |
| 12 | 기믹 | `Story43_Conveyor_4Runs_Blender_QA/preview.png`: 4변 시계방향 순환(상→, 우↓, 하←, 좌↑) 배열 QA | `[보임 · GLB]` `story-4-3.png` 외곽 4변 쉐브론 화살표 방향과 시계방향 루프 정확히 일치 | **일치** | 일치 | `story43-belt-tile.glb`, `Kitchen34InteractiveScene.ts` |
| 13 | 기믹 | `Story43_Conveyor_Placement_QA/preview.png`: 코너 타일 밀착·방향 전환 정렬 QA | `[부분 · GLB]` `story-4-3.png` 4변 직선 벨트 정렬은 양호하나 **4개 모서리 코너 칸에 벨트 타일이 누락**되어 올리브색 바닥이 그대로 노출됨(S4 교차 검증 일치) | 직선 구간 정렬은 일치하나 4코너 타일 배치 결손(`STORY43_CONVEYOR_SEGMENTS_DEV`) | 중 | `story43-belt-tile.glb`, `Story43KitchenLayout.ts` |
| 14 | 바닥 | `Story44_RopeBridge_Blender_v01/story44-bridge-preview.png`: 원통 목재 통나무 12개 + 양끝 삼끈 매듭 밧줄 다리 | `[보임 · GLB]` `story-4-4.png` 북/남 2개 다리에 원통 통나무·삼끈 매듭 선명히 노출 | **일치** | 일치 | `story44-rope-bridge-v02.glb` |

---

## 7. Part B-4 · Surf / Horde Wave 22~25 맵 시안 4종 및 Story 5-1~6-6 전체 맵 구성 점검

### 7-A. Surf / Horde Wave 22~25 맵 시안 4종 대조

- **대조 근거**: `side-by-side/b-surf34-wave22.png`, `b-surf-kevin1-wave23.png`, `b-horde11-wave24.png`, `b-horde12-wave25.png` + `captures/surf-3-4.png`, `surf-3-4-t30.png`, `surf-kevin-1.png`, `surf-kevin-1-t30.png`, `horde-1-1.png`, `horde-1-2.png`

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 기믹 | **Surf 3-4 (`wave22-v2`)**: 파도마다 4단계 배치 전환(①분단 ②폐기구행 컨베이어 ③레일 위 이동 도마 ④S자 미로) | `surf-3-4.png`(03:57) 및 `surf-3-4-t30.png`(03:42) 모두 ①분단 배치 유지(15초 경과 시점, 파도 웨이브 전환 미발생) | ①단계 분단 골격은 유사하나 2~4단계 전환 연출은 `30초 캡처 내 미캡처/확인 불가` | 중 | `SurfStory34WaveKitchen.ts`, `SurfStory34WaveVisual.ts` |
| 2 | 배경·환경 | **Surf 3-4 (`wave22-v2`)**: 코너 초가 지붕 2동, 붉은 히비스커스, 풍성한 야자수, 하얀 파도 포말·투명 에메랄드 바다 | 어두운 남색 허공 속 단색 청록 사각 수면 + 평면 베이지 모래 + 저폴리 야자수 4그루·바위 소수 | 초가 지붕·파도 포말·열대 꽃·바다 그라데이션 전무 | 상 | `SurfStory34WaveVisual.ts` |
| 3 | 벽·외곽·건물 | **Surf 3-4 (`wave22-v2`)**: 4면 통일된 목재 말뚝+가로 보드워크 난간 | `[부분 · GLB]` 북측만 `surf34-boardwalk-trim-v01.glb` 4개 적용, 서·남·동 3면은 기존 갈색 밧줄 말뚝 | 4면 외곽 스타일 불통일(북측 민트 판자 vs 3면 갈색 밧줄) | 하 | `SurfStory34WaveVisual.ts:488`, `surf34-boardwalk-trim-v01.glb` |
| 4 | 조리대·스테이션 | **Surf 3-4 (`wave22-v2`)**: 해변 석재 카운터, 파인애플·바나나·망고 오픈 나무 상자, 민트 믹서, 둥근 숯불 그릴+풀무 | 공용 청록 카운터, 소형 갈색 상자, 붉은 받침 믹서, 소형 숯불 그릴 배치(풀무/부채 미식별) | 해변 석재 카운터·과일 상자 풍성함·풀무 소품 불일치 | 중 | `SurfStory34WaveKitchen.ts`, `Kitchen34AssetLibrary.ts` |
| 5 | 기믹 | **Surf Kevin 1 (`wave23`)**: 북/남 부두 빨간 레버로 중앙 뗏목(싱크+양방향 컨베이어 2줄+도마 2개)을 남북 왕복 이동 | `surf-kevin-1.png`·`t30.png` 모두 중앙 섬 고정 정박 + 넓은 고정 다리 4개 연결, 레버·컨베이어 전무(하단 HUD에도 `고정 정박 · 발판 이동 미측정` 명시) | 핵심 이동 뗏목·레버·양방향 컨베이어 기믹 전면 미구현 | 상 | `SurfKevin1KitchenCourse.ts`, `SurfKevin1KitchenVisual.ts` |
| 6 | 바닥 | **Surf Kevin 1 (`wave23`)**: 밧줄 묶인 목재 판자 부두(북/남) + 중앙 이동 목재 뗏목 + 넓은 에메랄드 물결 수영장 | `[안 보임 · 절차 폴백]` `kevin-platform-v1.glb` 미장착; 단색 갈색 평면 발판 + 좁은 단색 청록 물줄기 + 단색 베이지 외곽 | 부두 판자 질감·넓은 수면·`kevin-platform-v1` GLB 전면 누락 | 상 | `SurfKevin1KitchenVisual.ts`, `kevin-platform-v1.glb` |
| 7 | 배경·환경 | **Surf Kevin 1 (`wave23`)**: 사방 열대 야자 잎, 붉은 히비스커스 꽃, 해변 바위, 반짝이는 물결 카우스틱 | 어두운 남색 허공 속 단색 베이지 사각형 테두리뿐, 식물·바위·꽃·수면 반사 전무 | 열대 수영장 환경 연출 전면 누락 | 상 | `SurfKevin1KitchenVisual.ts` |
| 8 | 조리대·스테이션 | **Surf Kevin 1 (`wave23`)**: 흰색 스탠드 믹서 2대, 밀가루 포대, 오픈 채소/고기/생선 나무 상자, 레버 2개 | 빨간 스탠드 믹서 2대, 공용 청록 카운터/상자, 레버 없음, 중앙 컨베이어 대신 일반 카운터 2개 | 믹서 색상·밀가루 포대·중앙 컨베이어·레버 불일치 | 중 | `SurfKevin1KitchenCourse.ts` |
| 9 | 벽·외곽·건물 | **Horde 1-1 (`wave24`)**: 웅장한 고딕 석조 성벽, 보라 발광 아치 창문 5개, 수프 엠블럼 청록 배너, 벽 랜턴 6개, 보라 수국 화분 4개 | 어두운 보라 허공에 `story12-waterside-lantern` 4개만 떠 있고 성벽·창문·배너·화분 전무 | 고딕 성채 건축물·배경 전면 누락 | 상 | `HangryHorde11KitchenVisual.ts` |
| 10 | 바닥 | **Horde 1-1 (`wave24`)**: 보라빛 야간 조명을 받는 입체 석재 조약돌 바닥 | `[안 보임 · GLB 미노출/실질 폴백]` `horde11-moss-cobbles-v01.glb`가 실기 캡처에서 전혀 노출되지 않고 단색 보라 평면만 표시 | 조약돌 바닥 질감 완전 미노출 | 상 | `HangryHorde11KitchenVisual.ts:368`, `horde11-moss-cobbles-v01.glb` |
| 11 | 조리대·스테이션 | **Horde 1-1 (`wave24`)**: 아치형 목재 자동 손질 부스+빨간 버튼, 불타는 석조 화덕 위 대형 가마솥 2기, 청록 드레이프 싱크/접시대, 대형 오픈 채소 상자 4개 | 자동 손질대가 무텍스처 소형 갈색 직육면체 박스(`HangryHorde11PrepStation`), 가마솥→공용 청록 냄비 화구 2개, 일반 청록 싱크·카운터·상자 | 핵심 고유 기구(버튼 손질 부스·가마솥 화덕) 외형 전면 불일치 | 상 | `HangryHorde11PrepStation.ts`, `HangryHorde11KitchenVisual.ts` |
| 12 | 기믹 | **Horde 1-1 (`wave24`)**: 배고픈 무리의 밤 테마(성문 방어·웨이브 압박 분위기) | 일반 수프 주방 모드와 동일한 UI/무대, 호드 웨이브·성문·방어선 시각 요소 전무 | DLC 고유 호드 방어 시각/기믹 요소 부재 | 상 | `HangryHorde11SoupKitchen.ts` |
| 13 | 벽·외곽·건물 | **Horde 1-2 (`wave25`)**: 보라 석조 성채 흉벽, 북측 3개+서/동 각 1개(총 5개) 벽매립 발광 아치 오븐, 빨간 로스트 배너, 벽 촛대 | 성벽·흉벽·배너·촛대·서/동 벽 오븐 전무. 어두운 남색 허공 위 단색 보라 평면 사각형만 존재 | 고딕 로스트 성채 외벽·벽매립 오븐 건축 전면 누락 | 상 | `HangryHorde12KitchenVisual.ts` |
| 14 | 조리대·스테이션 | **Horde 1-2 (`wave25`)**: 둥근 석조 카운터 링 + 내부 도마 2·석조 싱크·발광 석탄 화덕 + 대형 오픈 닭/소고기/감자/당근 상자 + 석탄함 | `[보임 · GLB]` `horde12-oven-cabinet-visual-v01.glb` 3기(북측 오븐2+중앙 화덕1) 장착됐으나 무발광 소형 베이지 박스, 중앙 링은 직선 청록 카운터 2열, 석탄함 없음 | 둥근 석조 링·발광 석탄 화덕·대형 상자·석탄함 불일치 | 상 | `HangryHorde12KitchenLayout.ts`, `horde12-oven-cabinet-visual-v01.glb` |
| 15 | 기믹 | **Horde 1-2 (`wave25`)**: 석탄 운반 화덕 가열 기믹 + 호드 웨이브 방어 | HUD 하단 명시(`석탄 운반 미구현`), 석탄 상자/화덕 연료 상호작용 및 호드 웨이브 시각 없음 | 스테이지 핵심 석탄 연료 기믹 미구현 | 상 | `HangryHorde12KitchenCourse.ts` |
| 16 | 조명·색감·FX | **Horde 1-2 (`wave25`)**: 5개 오븐+화덕에서 퍼지는 강렬한 주황 불빛과 보라 야간 석재의 강한 명암 대비 | 균일하고 어두운 플랫 조명, 오븐/화덕 발광 글로우 미약 | 야간 화덕 분위기·조명 대비 크게 부족 | 중 | `HangryHorde12KitchenVisual.ts` |

### 7-B. Story 5-1 ~ 6-6 전체 맵 구성 · 바닥 · 벽 · 스테이션 · GLB 장착 점검

- **대조 근거**: `captures/story-5-1.png` ~ `story-5-6.png`, `story-6-1.png` ~ `story-6-6.png`

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 바닥 | **Story 5-1 (운하 뗏목 주방)**: 좌/우 석조 둑 + 중앙 이동 판자 뗏목 + 밝은 운하 수면·수련·붉은 난간 | `[부분 · GLB]` 중앙 뗏목에 `s51-plank-lanes-v01.glb`는 정상 노출되나, **좌·우 고정 둑 바닥 자체가 렌더링되지 않아 스테이션들이 어두운 남색 허공에 부유**. 붉은/갈색 난간은 무텍스처 직선 막대, 수련 없음 | 양안 바닥 전면 누락으로 심각한 시각 결함 | 상 | `Story51RaftSceneAdapter.ts`, `s51-plank-lanes-v01.glb` |
| 2 | 바닥 | **Story 5-2 (열기구 화염 버거 주방)**: 하늘 위 목재 열기구 갑판 + 중앙 버너 하우징 + 로프 둘레 + 측면 플랫폼 | `[부분 · GLB]` **열기구 갑판 바닥·로프·풍선·하늘 배경이 전면 누락되어 전 스테이션이 어두운 남색 허공에 부유**. 중앙 `s52-burner-housing`은 화염/상자에 가려 거의 미식별, 하단 HUD `화염 런타임 미연결` 명시 | 갑판 바닥·열기구 배경 전체 누락 + 핵심 화염 런타임 미연결 | 상 | `Story52FireSceneAdapter.ts`, `s52-burner-housing-v01.glb` |
| 3 | 배경·환경 | **Story 5-3 (증기 만두 주방)**: 광산/승강 데크 주방 + 중앙 목재 도하 통로 2개 | `[보임 · GLB]` `s53-mine-crossing-deck-v01.glb` 2개 정상 노출. 단 본체 바닥은 단색 갈색 평면 2장 + 코너 `story12-waterside-lantern` 4개뿐이며 광산 벽/난간/승강 기믹 없음 | 도하 다리는 일치하나 광산 외곽 벽·환경 전면 빈약 | 중 | `Story53KitchenVisual.ts`, `s53-mine-crossing-deck-v01.glb` |
| 4 | 배경·환경 | **Story 5-4 (팬케이크 주방)**: 원작 5-4 외계 행성 / 개발 스터디 중앙 석재 이음매(`s54`) | `[안 보임 · GLB 차폐]` `s54-join-seam-swatch-v01.glb`가 중앙 7카운터 아래 완전 차폐. 단색 베이지 바닥 주위에 일본식 쇼지 파티션+화분 4개만 남색 허공에 부유 | 원작 테마(외계 행성) 전면 불일치 + 전용 GLB 완전 차폐 | 상 | `Story54KitchenVisual.ts`, `s54-join-seam-swatch-v01.glb` |
| 5 | 배경·환경 | **Story 5-5 (파스타 & 초밥 주방)**: 원작 5-5 외계 행성 / 스터디 `s53` 판자 다리 2개 재사용 | `[안 보임 · 절차 폴백]` 단색 갈색 2플랫폼 + 단색 녹색 수로 + 무텍스처 갈색 박스 다리 2개 + 코너 랜턴 4개 | 원작 테마 전면 불일치 + 스터디 판자 다리 미적용 | 상 | `Story55KitchenVisual.ts` |
| 6 | 벽·외곽·건물 | **Story 5-6 (월드 5 종합 주방)**: 원작 5-6 외계 행성 / 스터디 성채 배경+이음매 | `[부분 · GLB]` 단색 베이지 평면 주방과 무관하게 북동쪽 허공에 `story31-castle-backdrop-v1.glb`가 단절 부유, 중앙 이음매는 7카운터 아래 차폐 | 원작 테마 전면 불일치 + 성채 배경 단절 부유 | 상 | `Story56KitchenVisual.ts`, `story31-castle-backdrop-v1.glb` |
| 7 | 벽·외곽·건물 | **Story 6-1 (케이크 베이커리)**: 마법 성채 베이커리 | `[부분 · 기존 GLB 재사용]` 바닥 `story33-floor-seam-8x4.glb` 양호, 그러나 `story32-castle-library-v1.glb`가 주방 외곽에 맞물리지 않고 북동 허공에 단절 부유 | 성채 배경 좌표 이탈·단절 부유 | 중 | `Story61KitchenVisual.ts`, `story32-castle-library-v1.glb` |
| 8 | 벽·외곽·건물 | **Story 6-2 (케이크 & 팬케이크 주방)**: 마법 성채 주방 | `[부분 · 기존 GLB 재사용]` 바닥 `story33` 팔각석타일 양호, `story31-castle-backdrop-v1.glb` 북동 허공 단절 부유 | 성채 배경 좌표 이탈·단절 부유 | 중 | `Story62KitchenVisual.ts`, `story31-castle-backdrop-v1.glb` |
| 9 | 벽·외곽·건물 | **Story 6-3 (마법성 버거 & 파스타 주방)**: 마법 성채 주방 | `[부분 · 기존 GLB 재사용]` 바닥 `story33` 팔각석타일 양호, `story34-castle-backdrop-v1.glb` 북동 허공 단절 부유 | 성채 배경 좌표 이탈·단절 부유 | 중 | `Story63KitchenVisual.ts`, `story34-castle-backdrop-v1.glb` |
| 10 | 바닥 | **Story 6-4 (만두 & 피자 마법 주방)**: 두 플랫폼 + 돌/판자 다리 2개 | `[부분 · 기존 GLB + 절차 폴백]` 양쪽 바닥은 `story33` 석타일이나 중앙 다리 2개가 무텍스처 회색 평면 박스 + `story31` 북동 부유 | 중앙 다리 2개 절차 폴백 + 성채 단절 부유 | 중 | `Story64KitchenVisual.ts`, `story31-castle-backdrop-v1.glb` |
| 11 | 바닥 | **Story 6-5 (부리토 & 케이크 마법 회랑)**: 어두운 마법 회랑 / 연속 붉은 러너 | `[보임 · GLB]` `s65-shared-hall-runner-v01.glb` 11×3 격자 와플 타일링 + 어두운 보라 외벽 + `story34` 북동 부유 | 카펫 격자 와플 깨짐 + 성채 단절 부유 + 원작 마법 수로 부재 | 중 | `Story65KitchenVisual.ts`, `s65-shared-hall-runner-v01.glb` |
| 12 | 바닥 | **Story 6-6 (언브레드 최종 결전 주방)**: 왕실 대연회장 최종 결전 | `[보임 · GLB]` `s65-shared-hall-runner-v01.glb` 12×4 격자 와플 타일링 + 황금색 외벽 + `story31` 북동 부유, 언브레드 보스/최종전 연출 없음 | 카펫 격자 와플 깨짐 + 성채 단절 부유 + 최종전 연출 부재 | 중 | `Story66KitchenVisual.ts`, `s65-shared-hall-runner-v01.glb` |

---

## S5 영역별 요약 집계

| 맵/에셋군 | 상 | 중 | 하 | 일치 | 미확인 |
|---|---:|---:|---:|---:|---:|
| 1. Kevin 5 도로주방 19장 (+카메라/조명) | 7 | 9 | 5 | 0 | 0 |
| 2. W01 07/08 외계 행성 (해당 맵 없음) | 2 | 0 | 0 | 0 | 0 |
| 3. W01 11 공용 조리기구 & 12 기본 재료 | 0 | 4 | 5 | 3 | 0 |
| 4. Part B-1 Astra 5종 | 0 | 0 | 0 | 5 | 0 |
| 5. Part B-2 GLB Checkpoint 34종 | 8 | 12 | 3 | 11 | 0 |
| 6. Part B-3 단독 Blender 13종 + Story12 랜턴 | 0 | 1 | 0 | 13 | 0 |
| 7-A. Part B-4 Surf / Horde Wave 22~25 (4맵) | 11 | 4 | 1 | 0 | 0 |
| 7-B. Part B-4 Story 5-1~6-6 전체 맵 구성 (12맵) | 5 | 7 | 0 | 0 | 0 |
| **합계 (총 116항목)** | **33** | **37** | **14** | **32** | **0** |

> 참고: 정지 초기 프레임 캡처 한계로 확인 불가능한 세부 동적 상태(재료 손질/조리 후 3D 모델, 화구 조리 중 불꽃, `story-4-1` 황색 신호, `surf-3-4` 30초 이후 파도 2~4단계 배치 전환)는 해당 행의 `차이` 열에 `미캡처/확인 불가`로 병기하였다.

---

## S5 우선 수정 Top 5

1. **바닥·배경 전면 누락 및 허공 부유 결함 복구 (`Story 5-1`, `Story 5-2`, `Story 5-6`, `Story 6-1~6-6`)**
   - `story-5-1` 좌우 고정 둑 바닥 누락, `story-5-2` 열기구 갑판 바닥·배경 전체 누락으로 스테이션이 남색 허공에 부유 중이다. 또한 `story-5-6` 및 `story-6-1~6-6`에서 재사용된 성채 배경 GLB(`story31`/`32`/`34`)가 주방 외곽에 맞물리지 않고 북동쪽 허공에 단절 부유하고 있다.
2. **장착 오류·비가시·클리핑 GLB 6종 즉시 교정 (`s16`, `s22`, `s23`, `s36`, `s54`, `horde11`)**
   - `s16-airborne-study-v02.glb`는 `Story16StagePack.ts:17` 기본 URL 미전환으로 구 `balloon.glb`가 로드 중이다.
   - `s36-timber-lattice`는 기존 갈색 대형 박스 벽 내부에 파묻혀 있고, `s54-join-seam-swatch`는 중앙 7카운터 바로 아래 차폐되어 보이지 않으며, `horde11-moss-cobbles`는 로드 호출에도 단색 보라 평면만 노출된다. `s22-roof-steam-vent`와 `s23-dining-checkered`는 지지 바닥 없이 허공에 부유(특히 `s23`은 극소 스케일)한다.
3. **Kevin 5 도로주방 레이아웃·동측 배식창·차량/이동 아일랜드·오배치 소품 교정**
   - 좌/우 식당과 보도를 분리하고 동측 배식창 추가, 오배치된 Story 4-5 스시 네온 2개 및 Story 4-1 신호등 2기 제거, 차량 통행(`03-cyan-car`, `04-green-car`) 및 작업대 교체 이동 기믹·식당 객석 가구 반영이 필요하다.
4. **Surf Kevin 1 & Hangry Horde 1-1/1-2 핵심 고유 에셋·기믹 구현**
   - `surf-kevin-1`에 이미 존재하는 `kevin-platform-v1.glb` 장착(현재 타 케빈 맵 배경에 오용 중) 및 이동 발판·레버·양방향 컨베이어 연결, `horde-1-1`/`1-2` 고딕 성벽·조약돌 바닥 노출·버튼 손질 부스·발광 아치 오븐·석탄 운반 기믹 반영이 시급하다.
5. **World 5 후반 외계 행성 테마(`W01 07/08`) 및 공용 카운터/러너 타일링(`s65`) 정리**
   - 원작 World 5-4/5-5/5-6에 해당하는 외계 행성 테마가 전무(`해당 맵 없음`)하므로 단계적 복원 여부를 확정하고, `story-6-5`/`6-6`의 `s65-shared-hall-runner` 격자 와플 깨짐과 전 맵 공용 작업대·화구의 다크 청록 팔레트를 원작 원목/화구 시안과 조율한다.

---

**최종 판정 상태**: `분석 완료 / 검증 대기`
