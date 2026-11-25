# S1 분석 보고서: Tutorial · World 1 (Story 1-1 ~ 1-6) · Wave 01 공통 테마

- **담당 범위**: S1 (Tutorial, Story 1-1~1-6, Wave 01 공용 테마/모듈 시트 01/02/10/13~16)
- **상태**: `분석 완료 / 검증 대기`
- **기준 일자**: 2026-11-21 ~ 2026-11-22
- **근거 기준**:
  - 모든 미리보기 PNG(`handoff/fubuki/오버쿡2_확장_01차_16장/png/`, `오버쿡2_확장_02차_7장/png/`) 및 현재 게임 캡처(`handoff/PREVIEW_VS_MAP_DIFF_2026-11-21/captures/`) 직접 육안 대조.
  - 원작 확정 근거 구분: `wave-01-source-index.csv`(`confirmed`/`limits`) 및 `wave-02-source-index.csv`(`reference_observations`/`needs_more_evidence`) 반영 (`[원작 확정 근거 있음]` vs `[컨셉 해석]`).
  - 코드·에셋 검증: `src/visual/` 및 `public/assets/` 실코드 직접 확인하여 **GLB 적용 여부 vs Three.js 절차 폴백 여부**를 명시.
- **공통 아키텍처 관찰 (전 맵 횡단)**:
  - **카메라**: `src/visual/camera/KitchenCameraRig.ts`가 전 코스 공통으로 `OrthographicCamera(Pitch 50°, Yaw 35°)` 대각선 아이소메트릭 시점을 사용하여, 직교 정면 부감 구도인 미리보기와 구도·배경 여백(네이비 빈 공간 노출) 괴리가 전 맵에서 반복됨.
  - **공용 스테이션 외형**: `Kitchen34AssetLibrary.ts` / `Story16StationGlbLibrary.ts`가 `public/assets/astra/oc2-story11-counter-plate-v01.glb`, `oc2-chopping-board-knife-v01.glb`, `oc2-story11-seafood-crate-shell-v01.glb` 및 `public/assets/sets/w12-salad-equipment-v0.1/equipment.glb`·`appliances.glb`를 공용 장착. 이로 인해 원작의 따뜻한 황금빛/갈색 목재 카운터·붉은 화구 하우징·붉은 2구 램프 배식대 후드 대신, 전 맵에 **짙은 차콜 상판 + 청록색 캐비닛 + 금속 롤러 배식대**가 일괄 노출됨.

---

## 1. Tutorial

- **비교 이미지**:
  - 미리보기: `handoff/fubuki/오버쿡2_확장_02차_7장/png/story-tutorial-clean.png`
  - 게임 캡처: `handoff/PREVIEW_VS_MAP_DIFF_2026-11-21/captures/tutorial.png` (`side-by-side/w02-tutorial.png`)
- **원작 출처 인덱스(`wave-02-source-index.csv`)**: `[원작 확정 근거 있음]` `blue-green cemetery masonry and split bars with glowing green gate` / 미확인: `original staging animation and unseen edges`.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | `[원작 확정 근거 있음]` 외곽 U자형 링 카운터 + 중앙 가로 분리대(중앙 1칸 통로)로 상·하 2구역 구획. 좌/우 각 도마 2개(총 4), 중앙 좌측 폐기구, 하단 일렬(양상추·토마토·접시·보라반납·2구배식·접시·오이). | 북측 6칸 직선열(양상추·토마토·빈대2·도마2), 중앙 3칸 독립 아일랜드, 남측 5칸 직선열(접시·배식·반납), 동측 벽 분리 배치(폐기구·싱크대). | 원작 묘지 중앙분리형 레이아웃과 전혀 다른 간이 성 주방 배치. 오이 상자 누락, 도마 4→2개 축소, 원작에 없는 싱크대 추가. | 상 | `src/visual/levels/TutorialKitchenCourse.ts`, `TutorialKitchenLayout.ts` |
| 2 | 바닥 | `[원작 확정 근거 있음]` 청록빛 묘지 석조 안뜰 바닥, 균열진 판석과 산재한 사각 포석 타일. | 짙은 청회색 팔각/마름모 성 석재 바닥(`story33-floor-seam-8x4.glb`) 위에 남측 빨간 카펫 띠(`ROYAL_RUNNER_COLOR=#a3242e`). | 테마 자체가 묘지 석조 안뜰이 아닌 양파 왕의 성 연회장 바닥 + 빨간 러너 카펫으로 불일치. | 상 | `src/visual/levels/TutorialKitchenVisual.ts:311-328` (**GLB**: `public/assets/astra/story33-floor-seam-8x4.glb` + **절차 폴백**: 빨간 카펫 `PlaneGeometry`) |
| 3 | 벽·외곽·건물 | `[원작 확정 근거 있음]` 사방 석주+연철(wrought-iron) 묘지 울타리, 북측 아치형 석문 2개, 서측 지하묘소 아치문, 동측 철제 이중 대문. | 주방 외곽 울타리·벽 전무. 대신 `story31-castle-backdrop-v1.glb` 성 식당 방(석벽·아치창·목재 식탁·깃발)이 주방 북동쪽 바깥 허공에 분리 배치됨. | 주방 경계 벽/연철 울타리·묘지 석문 전무; 무관한 성 내부 방이 북동쪽에 떠 있는 구조. | 상 | `src/visual/levels/TutorialKitchenVisual.ts:162-184,323-328` (**GLB**: `public/assets/astra/story31-castle-backdrop-v1.glb` 차용) |
| 4 | 배경·환경 | `[원작 확정 근거 있음]` 어두운 안개 낀 묘지 숲 외곽, 좌측 고목(앙상한 나무), 남/북 외곽 묘비 및 식빵 모양 묘비(Unbread), 풀숲. | 주방 바닥판과 분리된 성 방 외 사방이 단색 짙은 네이비 허공. | 묘지 외곽 지형·고목·묘비 배경 전무. | 상 | `src/visual/levels/TutorialKitchenVisual.ts` (배경 스카이/지형 미구현) |
| 5 | 조리대·스테이션 | 어두운 목재 판자 카운터+서랍, 흰 도마+주황 손잡이 칼 4개, 초록 테두리 사각 폐기구, 붉은 2구 램프 후드+아래화살표 배식대, 보라 반납대, 3종 재료상자(양상추·토마토·오이). | 차콜 상판+청록 캐비닛 카운터, 갈색 도마 2개, 금속 롤러 배식대(후드 램프 없음), 보라 반납대, 2종 상자(양상추·토마토), 원통형 녹색 쓰레기통, 싱크대. | 목재 카운터 톤·배식대 램프 후드·폐기구 형상 상이, 도마 수량 절반, 오이 상자 누락, 싱크대 과잉 배치. | 상 | `Kitchen34AssetLibrary.ts`, `Kitchen34EquipmentAssetLoader.ts` (**GLB**: `oc2-story11-counter-plate-v01.glb`, `oc2-chopping-board-knife-v01.glb`, `oc2-story11-seafood-crate-shell-v01.glb`, `equipment.glb`, `appliances.glb`) |
| 6 | 기믹 | 정적 입문 스테이지(이동 기믹 없음; 원작 인트로 연출은 `wave-02` 미확인). | 정적 바닥, 이동/위험 기믹 없음. | 기본 정적 입문 구조 일치 (원작 연출 애니메이션은 미캡처/미확인). | 일치 | `TutorialKitchenCourse.ts`, `TutorialKitchenLayout.ts` (`TUTORIAL_OFF_FLOOR_HAZARD`) |
| 7 | 소품·장식 | `[원작 확정 근거 있음]` 초록 불꽃 석조 횃불 6기(북4·서2), 주황 랜턴 4기(동2·남배식대 좌우2), 북동쪽 왕관 쓴 잭오랜턴 호박 석상, 남측 식빵 묘비 4기. | 주방 내 묘지 소품 전무. 분리된 북동쪽 성 방 내부에 목재 테이블·촛불 3개·벽 횃불·성 깃발만 존재. | 초록 횃불·주황 랜턴·호박 왕관상·묘비 등 묘지 아이덴티티 소품 100% 누락. | 상 | `TutorialKitchenVisual.ts` (**GLB**: `story31-castle-backdrop-v1.glb` 내부 소품만 노출) |
| 8 | 재료·요리 모델 | 양상추·토마토·오이 상자 아이콘 및 하단 흰 접시 2개. | 북측 상자 위 3D 양상추·토마토, 남측 흰 접시(2개 시인+1개 겹침), 중앙 아일랜드 위 미확인 소형 흰 물체. 오이 없음. | 오이 재료 모델/레시피 누락 (`TUTORIAL_RECIPE_IDS` 양상추·토마토 2종만). | 중 | `Kitchen34AssetLibrary.ts` (**GLB**: `build/submissions/kitchen34/1/ingredients.glb`, `equipment.glb`) |
| 9 | 셰프 | clean 미리보기 컷에 셰프 미표시. | 청색 셰프(P1, 청색 선택링)·적색 셰프(P2) 2명 배치. | 미리보기에 셰프 부재로 직접 비교 불가. | 미확인 | `src/visual/chef/ChefVisual.ts` (**GLB**: `public/assets/sets/pilot-e-m-v0.1/chef.glb`) |
| 10 | 조명·색감·FX | `[원작 확정 근거 있음]` 청록빛 야간 묘지 환경광 + 북·서쪽 선명한 네온그린 횃불 발광 + 동·남쪽 붉은 주황 랜턴 발광의 강렬한 보색 대비. | 균일한 평면 밝기 조명 + 네이비 허공. 절차 `PointLight` 3개(샹들리에2·벽난로1)가 있으나 바닥 색감 대비 미약. | 묘지 야간 청록 톤 및 녹색/주황 포인트 광원 FX 완전 상이. | 상 | `TutorialKitchenVisual.ts:273-321` (**절차**: `PointLight` 3기, 불꽃 파티클 없음) |
| 11 | 카메라·구도 | 16:9 화면을 꽉 채우는 직교 정면 부감(약간 기울어진 탑다운) 구도. | 35° 요(Yaw)·50° 피치(Pitch) 대각선 아이소메트릭 `OrthographicCamera`, 화면 사방 절반 가까이 네이비 빈 여백. | 카메라 회전각·화면 충실도 대폭 괴리. | 상 | `src/visual/camera/KitchenCameraRig.ts:36-39` |
| 12 | HUD | clean 미리보기에 HUD 없음. | 좌상 주문카드 2장(`임시 제한시간`), 상단 중앙 **`튜토리얼 · 양파 왕의 성 주방`**, 하단 `접시 집기 (Space)` 및 DEV 안내문, 좌하 `개발 점수 0`, 우하 `03:58`. | clean 컷 대비 HUD 자체는 비교 불가이나, 상단 맵 명칭 자체가 묘지가 아닌 "양파 왕의 성 주방"으로 설정되었고 `임시`/`개발`/`_DEV` 개발 문구가 노출됨. | 중 | `src/visual/campaign/KitchenCampaignHud.ts`, `TutorialKitchenLayout.ts` |

---

## 2. Story 1-1 (+ Wave 01 #15 Urban Modules)

- **비교 이미지**:
  - 미리보기: `handoff/fubuki/오버쿡2_확장_01차_16장/png/13-story-1-1-clean.png`, `15-story-1-1-urban-modules.png`
  - 게임 캡처: `handoff/PREVIEW_VS_MAP_DIFF_2026-11-21/captures/story-1-1.png` (`side-by-side/w01-13-story-1-1.png`, `w01-15-story-1-1-modules.png`)
- **원작 출처 인덱스(`wave-01-source-index.csv`)**: `[원작 확정 근거 있음]` `Story 1-1` — `perimeter counters/plating islands/drains` / 한계: `One sided view; hidden and off-screen geometry unconfirmed`.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | `[원작 확정 근거 있음]` 북측 중앙 출입구를 둔 외곽 U자형 카운터(북 좌/우 각 코너+4칸), 중앙 2칸 접시 아일랜드 2개(총 4접시), 남측 중앙 개방, 좌하/우하 도마 각 2개, 서측 폐기구+생선상자, 동측 배식+보라반납+새우상자. | 동일 U자 구조 + 중앙 2×2 접시 아일랜드(4접시) + 남측 개방 + SW/SE 도마 각 2 + W 폐기구·생선상자 + E 배식·보라반납·새우상자. 단 북측 좌/우 카운터가 코너+3칸으로 각 1칸씩 축소. | 핵심 동선·구역 배치 일치; 북측 카운터 폭만 좌우 1칸씩 좁음. | 하 | `src/visual/levels/Story11KitchenCourse.ts:85-160` |
| 2 | 바닥 | `[원작 확정 근거 있음]` 따뜻한 베이지 반점 석재 사각 타일(외부 광장까지 연속), 북측 출입구 빨간 카펫 매트, 카운터 모서리 초록 이끼 뭉치. | `RST_FloorPatch` 베이지/토프 약체커 타일을 직사각 판으로 확장 배치(외곽은 네이비 허공). 북측 빨간 출입구 매트·이끼 없음. | 바닥 타일 톤은 유사하나, 빨간 출입구 매트·이끼 누락 및 외곽 직사각 공중 부유감 존재. | 중 | `src/visual/levels/Story11KitchenVisual.ts:254-278` (**GLB**: `public/assets/astra/restaurant-environment-v1.glb` `RST_FloorPatch`; 실패 시 절차 `BoxGeometry` 폴백) |
| 3 | 바닥(배수구·W01-15 우하단 모듈) | `[원작 확정 근거 있음]` 석재 프레임 속 가로 슬롯 금속 배수구 2개(북중앙·남서쪽). `15-urban-modules`에 석재 테두리+슬롯 그릴 단독 모듈 제시. | 코드상 `RST_Drain` 2개(`STORY11_FLOOR_DRAINS_DEV: [0.68,-1.65], [-1.36,2.04]`) 배치. 캡처상 남서쪽 1개(`[-1.36,2.04]`) 명확히 시인, 북중앙 1개는 레드 셰프 후방/시야 겹침으로 미시인. | 2개 GLB 배치 완료; 단 GLB 배수구가 원작/모듈시트 15보다 어둡고 석재 프레임 단차가 약함. | 일치 | `Story11KitchenVisual.ts:280-288` (**GLB**: `restaurant-environment-v1.glb` `RST_Drain`) |
| 4 | 벽·외곽·건물 (W01-15 좌상단 모듈) | `[원작 확정 근거 있음]` 회색 석조 벽돌 + 붉은 벽돌 두겁(coping) 외벽(북·서), 짙은 남색 경사 차양 4기 + 중앙 출입구 차양(`15-urban-modules` 좌상단 모듈). | 외벽·붉은 두겁·남색 차양 전무. 북측 뒤쪽(`z=-4.6`)에 낮은 목재 난간(`RST_LowRail` 6.2배 신장) 1줄만 배치. | 석벽·적벽돌 두겁·남색 차양·출입구 구조물 100% 누락. | 상 | `Story11KitchenVisual.ts:318-325` (**GLB**: `restaurant-environment-v1.glb` `RST_LowRail`만 사용, `RST_WallPanel` 미사용) |
| 5 | 배경·환경 | 야간 도시 스시 거리: 서측 핑크 네온 야외 좌석, 동측 벚꽃나무 2그루+광장 원형 문양+모던 스툴, 남측 노란 이중 차선 도로+4색(파랑·노랑·초록·하늘) 파라솔/천막. | 타일 직사각 판 사방이 단색 네이비 허공. 서/동 각 2개 소형 원형 목재 식탁+빨간 스툴(`RST_DiningSet`), 북서/북동 녹색 대나무 화분 2개(`RST_BambooPot`). | 도시 도로·차선·파라솔·벚꽃나무·네온 거리 배경 전무. | 상 | `Story11KitchenVisual.ts:290-316` (**GLB**: `restaurant-environment-v1.glb` `RST_DiningSet`, `RST_BambooPot`) |
| 6 | 조리대·스테이션 (카운터·도마·배식대·폐기구 / W01-15 우상·좌하) | 따뜻한 황금빛 목재 상판 + 어두운 서랍/다리(`15-urban-modules`), 크림색 도마+빨간 손잡이 식칼 4개, 붉은 2구 램프 후드+우측 화살표 배식대, 보라 반납대, 초록 테두리 사각 폐기구. | 차콜 상판+청록 몸통 카운터, 갈색 도마+갈색 칼(SW/SE 각 2), 금속 롤러 배식대(후드 램프 없음), 보라 링 반납대(`RingGeometry`/`CircleGeometry` 오버레이), 북서쪽 폐기구(`equipmentKey:'counter'` 어두운 사각함). | 카운터 상판·캐비닛 색감 괴리(황금 우드 vs 차콜/청록), 배식대 붉은 램프 후드 누락, 폐기구 초록 테두리 없음. | 중 | `Kitchen34AssetLibrary.ts`, `Story11KitchenVisual.ts:143-235` (**GLB**: `oc2-story11-counter-plate-v01.glb`, `oc2-chopping-board-knife-v01.glb`, `equipment.glb`; **절차**: `Story11StationPlinth`, 보라 반납 링) |
| 7 | 조리대·스테이션 (생선·새우 상자 GLB 25종 재검증) | 서측 생선 상자(목재 틀 안 크림색 타원 판 위 파란 생선), 동측 새우 상자(크림색 타원 판 위 주황 새우). | **신규 GLB 25종 중 2종 실제 적용 확인**: 서측 `s11-crate-fish-display-v01.glb`(파란 생선 원형 픽토그램 뚜껑), 동측 `s11-crate-shrimp-display-v01.glb`(주황 새우 원형 픽토그램 뚜껑) 정상 시인. | GLB 2종 실기 적용 확인 완료. 원작(크림색 타원 라벨) 대비 어두운 목재 뚜껑 위 원형 배지 색감·형태만 미세 차이. | 하 | `Story11KitchenVisual.ts:334-387`, `Oc2Glb25AssetLoader.ts:22-39` (**GLB**: `public/assets/astra/s11-crate-fish-display-v01.glb`, `s11-crate-shrimp-display-v01.glb`) |
| 8 | 기믹 | 정적 사시미 입문 스테이지(이동 기믹·화구·싱크 없음). | 정적 스테이지(화구·싱크 없음). | 기믹 구성 일치. | 일치 | `Story11KitchenCourse.ts` |
| 9 | 소품·장식 | 서/동 테이블 위 사각 발광 랜턴, 분홍 벚꽃나무, 북측 대나무 화분, 이끼 뭉치, 남측 시장 천막, 벽 네온. | `RST_DiningSet` 4개(랜턴 없음), `RST_BambooPot` 2개, `RST_LowRail` 1개뿐. | 벚꽃나무·발광 테이블 랜턴·네온·이끼·남측 천막 누락. | 상 | `Story11KitchenVisual.ts:290-325` (**GLB**: `restaurant-environment-v1.glb`) |
| 10 | 재료·요리 모델 | 중앙 아일랜드 흰 접시 4개, 생선·새우 크레이트 표시. | 중앙 아일랜드 흰 접시 4개, 생선·새우 크레이트 뚜껑 표시. (조리 중 사시미 모델은 시작 캡처라 미등장) | 시작 상태 접시·재료 상자 표시 일치 (썬 사시미는 미캡처/확인 불가). | 일치 | `equipment.glb`, `s11-crate-*-display-v01.glb`, `ingredients.glb` |
| 11 | 셰프 | clean 미리보기 컷에 셰프 미표시. | 청색·적색 셰프 2명 배치(`chef.glb`). | 미리보기 셰프 부재로 비교 불가. | 미확인 | `ChefVisual.ts` (**GLB**: `pilot-e-m-v0.1/chef.glb`) |
| 12 | 조명·색감·FX | 따뜻한 황금빛 실내 조명 + 외곽 보라/분홍 네온 야간 조명 대비. | 균일한 중립-한색 실내광 + 어두운 네이비 허공, 네온/랜턴 발광 없음. | 실내 난색감 및 야간 네온 대비 부족. | 중 | `Kitchen34InteractiveScene.ts` (기본 라이팅) |
| 13 | 카메라·구도 | 직교 정면 부감 구도(외부 거리 포함 16:9 풀프레임). | 35° 요·50° 피치 대각선 아이소메트릭 `OrthographicCamera`, 사방 네이비 여백. | 시점 각도·여백 괴리. | 상 | `KitchenCameraRig.ts:36-39` |
| 14 | HUD | clean 미리보기에 HUD 없음. | 상단 `스토리 1-1 · 사시미 주방`, 주문카드 2(`생선 사시미`/`새우 사시미`), `임시 제한시간`, `개발 점수 0`, `02:29`, 하단 DEV 안내문. | 미리보기 HUD 없음(참고: 개발 문구 노출). | 미확인 | `KitchenCampaignHud.ts` |

---

## 3. Story 1-2 (+ Wave 01 #16 Pond Modules + #10 Tiled Restaurant)

- **비교 이미지**:
  - 미리보기: `handoff/fubuki/오버쿡2_확장_01차_16장/png/14-story-1-2-clean.png`, `16-story-1-2-pond-modules.png`, `10-tiled-restaurant-stage.png`
  - 게임 캡처: `handoff/PREVIEW_VS_MAP_DIFF_2026-11-21/captures/story-1-2.png` (`side-by-side/w01-14-story-1-2.png`, `w01-16-story-1-2-modules.png`, `w01-10-tiled-restaurant.png`)
- **원작 출처 인덱스(`wave-01-source-index.csv`)**:
  - `14/16`: `[원작 확정 근거 있음]` `Story 1-2` — `ponds/lilies/bridges/central bins/bottom pot row`.
  - `10`: `[컨셉 해석]` `Composite theme not a map-ID reference` (`warm counters and tile restaurant motif` — `10`은 진회색/크림 고대비 체커 바닥과 중앙 2상자·도마 2개의 공용 테마 시트이며, 실제 1-2 레이아웃 기준은 `14`임).

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | `[원작 확정 근거 있음]` (`14`) 중앙 3상자 아일랜드(쌀→생선→김), 상단열(소화기+빈대+도마3+접시2+보라반납+배식+빈대), 하단열(빈대4+폐기구+접시+냄비화구3+접시+빈대). (`10` 컨셉은 중앙 2상자·도마2) | (`Story12KitchenCourse.ts`) 중앙 3상자(쌀→생선→김), 상단열(소화기+빈대+도마3+접시2+보라반납+배식+빈대), 하단열(빈대3+폐기구+접시+냄비화구3+접시+빈대). | `14` 기준 핵심 동선·전 스테이션 순서 일치 (좌하단 빈 작업대만 4→3칸으로 1칸 차이). | 일치 | `src/visual/levels/Story12KitchenCourse.ts:72-144` |
| 2 | 바닥 | (`14`) 따뜻한 베이지 석재 타일(미세 명암)+슬롯 배수구 2개(남서·동쪽)+이끼; (`10` 컨셉) 회색/크림 고대비 체커 바닥+배수구 2개. | 절차적 베이지/토프 체커 평면(`PlaneGeometry`) + 절차적 배수구 **1개**(남서쪽 `[-2.38,1.36]`)만 존재. 동쪽 배수구 누락. | `10` 체커 모티프는 유사하나 질감 없는 단색 평면 절차 폴백이며, `14`·`10` 모두에 있는 동쪽 배수구 1개 누락. | 중 | `src/visual/levels/Story12KitchenVisual.ts:182-223` (**절차 폴백**: `PlaneGeometry`/`BoxGeometry`, 바닥 GLB 미사용) |
| 3 | 벽·외곽·건물 (기와지붕·석벽·다리 / W01-16 좌상·우상) | `[원작 확정 근거 있음]` (`14`·`16`) 회색 석조 2층 식당 외벽(내부 손님·창문 시인), 입체 주황 반원통 기와지붕(북측 처마+배식대 아치 지붕+남측 전경 처마+좌우 수로 상단 지붕), 석조 아치 하부+목재 판자+적갈색 벽돌 난간 다리 2개. | 절차적 `BoxGeometry` 평판 조합: 민짜 회색 벽+주황 평판 처마(기와 요철·창문·2층 없음), 민짜 갈색 판자 박스 다리+박스 난간(아치 하부·판자 홈·리벳 없음), 남측은 얇은 갈색 연석만(남측 기와 처마 없음). | 2층 식당 파사드·입체 기와·창문·아치형 석교 하부·남측 기와 처마가 전부 단순 박스로 축소/누락. | 상 | `Story12KitchenVisual.ts:270-309,327-328` (**절차 폴백**: `BoxGeometry` 전면 사용, GLB 미사용) |
| 4 | 배경·환경 (연못·수련 / W01-16 우하단) | `[원작 확정 근거 있음]` (`14`·`16`) 물결·코스틱 무늬가 있는 밝은 청록 연못, 부채꼴 홈이 패인 연두 수련잎 + 다중 꽃잎 보라·노랑 연꽃, 북측 석조 수로 아치. | 단색 청록 `PlaneGeometry(20,16)`(화면 네 귀퉁이 밖은 네이비 허공 노출), 직사각 반투명 포말 띠, 홈 없는 민짜 원판(`CircleGeometry`)+작은 보라 원뿔(`ConeGeometry`) 수련. | 물결 셰이더/텍스처 없음, 수련·연꽃이 저폴리 원판/원뿔 폴백, 북측 수로 아치 누락, 네이비 허공 노출. | 상 | `Story12KitchenVisual.ts:149-180` (**절차 폴백**: `PlaneGeometry`/`CircleGeometry`/`ConeGeometry`, GLB 미사용) |
| 5 | 조리대·스테이션 (카운터·3구 화구·배식대 / W01-16 좌하단) | `[원작 확정 근거 있음]` (`14`·`16`·`10`) 황금빛 목재 카운터, 선명한 **빨간색 3구 가스화구 본체**+손잡이+은색 냄비 3개, 붉은 2구 램프 후드 배식대, 초록 사각 폐기구. | 차콜 상판+청록 캐비닛 카운터, 어두운 회색 상판 화구(빨간 본체 아님)+회색 냄비 3개, 금속 롤러 배식대(램프 후드 없음), 원통 녹색 쓰레기통. | 화구 본체 빨간색·황금 목재 카운터·배식대 램프 후드·사각 폐기구 외형 전반 불일치. | 중 | `Kitchen34AssetLibrary.ts`, `Kitchen34EquipmentAssetLoader.ts` (**GLB**: `oc2-*.glb`, `equipment.glb`, `appliances.glb`; **절차**: `buildPlateReturnIndicator`, `buildCenterIslandPlinth`) |
| 6 | 기믹 | 정적 물가 초밥 스테이지(이동/위험 기믹 없음). | 정적 스테이지(이동/위험 기믹 없음). | 기믹 구성 일치. | 일치 | `Story12KitchenCourse.ts` |
| 7 | 소품·장식 (랜턴·벚꽃·소화기·현수막) | (`14`) 목재 수변 랜턴 2기(북동·남서 난간), 남측 풍성한 분홍 벚꽃덤불 2개, 북서 빨간 소화기, 검정 세로 현수막(문양) 2기, 이끼. | **수변 랜턴 2기 GLB 실제 적용 확인**(`w12-waterside-lantern.glb`), 북서 빨간 소화기(절차 메시) 배치. 단 남측 벚꽃 2개는 **매끈한 분홍 구체(`SphereGeometry`)** 폴백이며, 검정 현수막·이끼 누락. | 랜턴 GLB 적용은 양호하나, 벚꽃이 단순 핑크 구체 폴백이고 검정 현수막·창문 장식 누락. | 중 | `Story12KitchenVisual.ts:225-249,311-402`, `Story12WatersideLanternAssetLoader.ts` (**GLB**: `w12-waterside-lantern.glb` / `story12-waterside-lantern-v01.glb`; **절차 폴백**: 벚꽃 `SphereGeometry`, 소화기 `CylinderGeometry`/`SphereGeometry`) |
| 8 | 재료·요리 모델 | (`14`) 중앙 3상자 쌀·생선·김 아이콘, 흰 접시 4개, 빈 냄비 3개. | 중앙 3상자 위 3D 쌀·생선·김, 흰 접시 4개, 냄비 3개 배치. | 시작 상태 재료·식기·냄비 구성 일치. | 일치 | `Kitchen34AssetLibrary.ts` (**GLB**: `ingredients.glb`, `equipment.glb`) |
| 9 | 셰프 | clean 미리보기 컷에 셰프 미표시. | 청색·적색 셰프 2명 배치(`chef.glb`). | 미리보기 셰프 부재로 비교 불가. | 미확인 | `ChefVisual.ts` (**GLB**: `pilot-e-m-v0.1/chef.glb`) |
| 10 | 조명·색감·FX | 화사한 주간 자연광, 선명한 주황 기와·청록 수면 반사, 따뜻한 랜턴 발광 풀. | `tuneAmbientLight()`(×0.82)로 약간 어둡고 평면적인 조명, 수면 반사·랜턴 주변광 미약. | 수변 특유의 청량감·난색 대비 부족. | 중 | `Story12KitchenVisual.ts:73-89` |
| 11 | 카메라·구도 | 직교 정면 부감 구도(좌우 다리와 연못이 화면을 가득 채움). | 35° 요·50° 피치 대각선 아이소메트릭 `OrthographicCamera`, 네 모서리 네이비 허공 노출. | 구도·여백 괴리. | 상 | `KitchenCameraRig.ts:36-39` |
| 12 | HUD | clean 미리보기에 HUD 없음. | 상단 `스토리 1-2 · 물가의 초밥 주방`, 주문카드 2(`생선 초밥`), `개발 점수 0`, `02:28`, 하단 DEV 안내문. | 미리보기 HUD 없음(참고: 개발 문구 노출). | 미확인 | `KitchenCampaignHud.ts` |

---

## 4. Story 1-3

- **비교 이미지**:
  - 미리보기: `handoff/fubuki/오버쿡2_확장_02차_7장/png/story-1-3-clean.png`
  - 게임 캡처: `handoff/PREVIEW_VS_MAP_DIFF_2026-11-21/captures/story-1-3.png` (`side-by-side/w02-story-1-3.png`)
- **원작 출처 인덱스(`wave-02-source-index.csv`)**: `[원작 확정 근거 있음]` `city dual work zones and center passage plates and sink locations` / 미확인: `per-mode variation and title text omitted`.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | `[원작 확정 근거 있음]` 좌측 역U자 구역(도마3·쌀/새우/김·배식대 + 중앙 2접시 좁은 아일랜드), 중앙 세로 칸막이(하단 폐기구), 우측 구역(소화기+냄비화구3·오이/접시2·남쪽 싱크대+보라반납), 하단 좌우 연결 통로 개방. | 동일 2구역 구조 + 좌측 2접시 아일랜드 + 중앙 세로 칸막이·하단 폐기구 + 우측 화구3·오이·접시2·남쪽 싱크대·보라반납 + 하단 통로 개방. | 원작 확정 2구역 동선·스테이션 토폴로지 일치. | 일치 | `src/visual/levels/Story13KitchenCourse.ts:37-74` |
| 2 | 바닥 | 따뜻한 베이지 석재 타일(외부 보도까지 연속), 북측 출입구 양파 문양 자주색 카펫, 우측 구역 슬롯 배수구 1개, 이끼 뭉치. | `RST_FloorPatch` 3×3(7.8×7.0 실내만) + `RST_Drain` 1개(`[1.89,-0.1]`). 북측 자주색 양파 카펫·외부 보도 연속 바닥·이끼 없음. | 배수구 1개 위치 일치; 북측 출입구 카펫·외부 보도 타일 누락. | 중 | `src/visual/levels/Story13KitchenVisual.ts:444-478` (**GLB**: `restaurant-environment-v1.glb` `RST_FloorPatch`, `RST_Drain`) |
| 3 | 벽·외곽·건물 (**Z축 반전 버그 확인**) | 북측 회색 석벽+적벽돌 두겁+조명 창문+양파왕 문양 검정 차양, 서측 흰 원통 바+붉은 네온, 동측 검은 경사 지붕 캐노피. | **`Story13KitchenVisual.ts:350-374` 좌표 부호 반전 버그**: `_createNorthBackground()`가 거대한 검은 벽/차양 박스(`7.8×1.8×1.2`)를 북측(`z=-4.6`)이 아닌 **남측 전경(`z=+4.6`)**에 배치하여 화면 좌하단 시야를 거대한 검은 덩어리가 막고 있음! 반대로 `_createLowerCurb()`의 얇은 연석이 북측(`z=-4.0`)에 놓임. 동측 캐노피·석벽·창문·문양 차양 전무. | 치명적 전경 가림 버그(북/남 벽 Z좌표 뒤바뀜) + 원작 석벽/차양/캐노피 전무. | 상 | `Story13KitchenVisual.ts:350-374` (**절차 폴백**: `BoxGeometry`, Z부호 오류 `+4.6` ↔ `-4.0`) |
| 4 | 배경·환경 | 야간 도시 거리: 북측 붉은 네온 바·황금 용/문양 홀, 서측 벚꽃나무·벤치·주황 라바콘, 남측 이중 황선 도로+4색 천막, 동측 빨간 소화전·라바콘 2개. | 단색 네이비 허공 위 검은 직사각 복도 박스 6개(`LeftRightCorridors`), 절차적 갈색 사각 탁자 2개, 녹색 원통+구체 간이 화분 6개만 떠 있음. | 야간 도시 거리·도로·천막·네온 식당 홀·벚꽃나무 배경 전무. | 상 | `Story13KitchenVisual.ts:376-422` (**절차 폴백**: `BoxGeometry`/`CylinderGeometry`/`SphereGeometry`) |
| 5 | 조리대·스테이션 | 황금빛 목재 카운터, 빨간 3구 가스화구 본체+냄비 3, 흰 도마+빨간 칼 3, 붉은 2구 램프 후드 배식대(서남측), 스테인리스 2조 싱크대, 보라 반납대, 초록 사각 폐기구. | `Story13KitchenVisual.ts:195-238`이 모든 스테이션 위(`y=0.79`)에 **밝은 흰색/크림/하늘색 절차 평판(`Story13StationTop_*`)**을 덮어씌워 전 카운터가 하얀 상판+청록 몸통으로 보임. 화구 본체 어두움, 배식대 램프 후드 없음, 폐기구 구분 약함. | 원작의 따뜻한 황금 우드 카운터·빨간 화구·배식 램프 후드 대신 인위적 흰색 덮개 상판으로 이질감 발생. | 중 | `Story13KitchenVisual.ts:195-238` (**절차 덮개** `BoxGeometry` + **GLB**: `oc2-*.glb`, `equipment.glb`) |
| 6 | 기믹 | 정적 2구역 설거지 초밥 스테이지(이동 기믹 없음). | 정적 스테이지(싱크 세척·반환·소화기만 존재). | 기믹 구성 일치. | 일치 | `Story13KitchenCourse.ts` |
| 7 | 소품·장식 | 실내 사각 대나무 화분 2개(좌 아일랜드 하단·싱크 하단) + 북측 입구 대나무 1개, 빨간 소화기, 벚꽃나무, 빨간 소화전, 주황 라바콘 3개, 벽 네온. | 실내 `RST_BambooPot` GLB 2개(`STORY13_PLANTERS_DEV`) + 절차 빨간 소화기 1개. (`_createFallbackSignage` SUSHI 간판은 코드 `:319`에서 `visible=false`). 벚꽃·소화전·라바콘·네온·입구 대나무 없음. | 실내 화분 2개·소화기만 존재; 외부 도시 소품 일체 누락. | 상 | `Story13KitchenVisual.ts:294-348,480-489` (**GLB**: `restaurant-environment-v1.glb` `RST_BambooPot`; **절차**: `FallbackExtinguisher`, 미표시 `CanvasTexture`) |
| 8 | 재료·요리 모델 | 서측 쌀·새우·김 상자, 동측 오이 상자, 흰 접시 4개(좌 아일랜드2·동측2), 냄비 3개. | 동일 4종 재료상자(`ingredients.glb`), 흰 접시 4개, 냄비 3개(`equipment.glb`). | 시작 상태 재료·식기·냄비 일치. | 일치 | `Kitchen34AssetLibrary.ts` (**GLB**: `ingredients.glb`, `equipment.glb`) |
| 9 | 셰프 | clean 미리보기 컷에 셰프 미표시. | 좌측·우측 구역에 청색·적색 셰프 각 1명 배치(`chef.glb`). | 미리보기 셰프 부재로 비교 불가. | 미확인 | `ChefVisual.ts` (**GLB**: `pilot-e-m-v0.1/chef.glb`) |
| 10 | 조명·색감·FX | 따뜻한 황금빛 실내 조명 + 북·서쪽 강렬한 붉은/분홍 네온 반사광. | `tuneAmbientLight()`(×0.82) 평면 조명; 붉은 조명 박스(`redLightMesh`)마저 남측 검은 벽 뒤(`z=4.24`)로 잘못 배치되어 야간 네온 분위기 전무. | 야간 네온·난색 조명 연출 전면 부재. | 상 | `Story13KitchenVisual.ts:105-121,361-365` |
| 11 | 카메라·구도 | 직교 정면 부감 구도(외곽 거리 포함). | 35° 요·50° 피치 대각선 아이소메트릭 `OrthographicCamera` + 좌하단 오배치 검은 벽 덩어리. | 구도 괴리 + 전경 가림. | 상 | `KitchenCameraRig.ts:36-39`, `Story13KitchenVisual.ts:356` |
| 12 | HUD | clean 미리보기에 HUD 없음. | 상단 `스토리 1-3 · 두 구역의 초밥 주방`, 주문카드 2(`새우 사시미`/`오이 초밥`), `개발 점수 0`, `02:58`, 하단 DEV 안내문. | 미리보기 HUD 없음(참고: 개발 문구 노출). | 미확인 | `KitchenCampaignHud.ts` |

---

## 5. Story 1-4

- **비교 이미지**:
  - 미리보기: `handoff/fubuki/오버쿡2_확장_02차_7장/png/story-1-4-clean.png`
  - 게임 캡처: `handoff/PREVIEW_VS_MAP_DIFF_2026-11-21/captures/story-1-4.png` (`side-by-side/w02-story-1-4.png`)
- **원작 출처 인덱스(`wave-02-source-index.csv`)**: `[원작 확정 근거 있음]` `night city central twin fire stations and light blue-gray checks` / 미확인: `heat effects and doors are not 3D validated`.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | `[원작 확정 근거 있음]` 중앙 4×4 카운터 링 2개(중앙 사각 화덕, 내측 통로 각 접시 2=총 4), 상/하 가로 바닥 컨베이어 2줄, 외곽을 감싸는 연속 U자 카운터(NW 김·쌀, N중앙 생선·오이·대나무·도마, NE 도마, W 폐기구·싱크, E 냄비3, S 보라반납·배식). | 중앙 4×4 카운터 링 2개(접시 4) + 상/하 벨트 2줄 + 기능 스테이션 위치 동일. 단 **외곽 연속 카운터 링이 제거되어** NW/N중앙/NE/W/E/S 스테이션들이 바닥 위에 듬성듬성 고립 배치됨. | 핵심 2링·벨트·스테이션 위치는 일치하나, 외곽 연결 카운터가 끊겨 공간 폐쇄감·작업대 여유 칸 상이. | 중 | `src/visual/levels/Story14KitchenCourse.ts:139-195`, `Story14KitchenLayout.ts` |
| 2 | 바닥 | `[원작 확정 근거 있음]` **연한 청회색/라벤더-블루 소형 체크무늬 바닥 타일**. | `RST_FloorPatch` 3×3(베이지/토프 석재 타일 — 1-1/1-3과 동일 재사용) + `RST_Drain` 2개(원작 컷에 없는 배수구 추가). | 원작 확정 근거인 "연한 청회색 체크 바닥"이 전혀 반영되지 않고 일반 베이지 타일로 대체됨. | 상 | `src/visual/levels/Story14KitchenVisual.ts:294-325` (**GLB**: `restaurant-environment-v1.glb` `RST_FloorPatch`, `RST_Drain`) |
| 3 | 벽·외곽·건물 | 적갈색 실내 외벽(벽등 6개, 향신료 선반, 조리기구 걸이, 액자), 남측 대나무 칸막이 벽 + 외부 식당 카운터/접시. | 외벽·칸막이 전무. 북측 뒤 허공(`z=-4.75`)에 평면 `CanvasTexture` 간판 **`SUSHI / NIGHT`**(`PlaneGeometry 4.8×2.4`) 1장만 떠 있음. | 원작 적갈색 식당 외벽·남측 칸막이 전무; 원작에 없는 평면 영문 간판이 허공에 부유. | 상 | `Story14KitchenVisual.ts:478-499` (**절차 폴백**: `PlaneGeometry` + `CanvasTexture`, 벽 GLB 없음) |
| 4 | 배경·환경 | `[원작 확정 근거 있음]` 야간 도시 교차로: 북·서·동 아스팔트 도로, 횡단보도, 노란 격자 금지구역, 맨홀, 초록 신호등 4기, 북측 하늘색 트럭 1대, 핑크 벚꽃나무 6그루. | 단색 네이비 허공. 좌/우 바깥에 절차적 갈색 사각 탁자 2개만 떠 있음. | 야간 도시 도로·신호등·트럭·벚꽃나무 배경 100% 누락. | 상 | `Story14KitchenVisual.ts:503-532` (**절차 폴백**: 탁자 `BoxGeometry`) |
| 5 | 조리대·스테이션 | 황금빛 목재 카운터, 동측 빨간 3구 가스화구 본체+냄비3, 서측 스테인리스 2조 싱크+초록 사각 폐기구, 남측 붉은 2구 램프 후드 배식대. | 차콜 상판+청록 캐비닛 카운터(`oc2-*.glb`), 어두운 상판 화구 3(`equipment.glb`), 금속 롤러 배식대(램프 후드 없음), 원통 녹색 쓰레기통(`appliances.glb`). | 카운터 색감·빨간 화구·배식대 램프 후드·폐기구 형상 불일치. | 중 | `Kitchen34AssetLibrary.ts`, `Kitchen34EquipmentAssetLoader.ts` (**GLB**: `oc2-*.glb`, `equipment.glb`, `appliances.glb`; **절차**: `Story14StationPlinth`) |
| 6 | 기믹 (바닥 컨베이어 벨트 + 중앙 쌍둥이 화덕) | `[원작 확정 근거 있음]` ① 중앙 2개 사각 적갈색 벽돌 화덕 속 장작+타오르는 주황·노랑 불꽃. ② 링 상/하단 짙은 회색 갈매기(chevron) 화살표 문양 컨베이어 벨트 타일. | ① `_createRingDecorations()`: 회색 원기둥(`CylinderGeometry`) 위 **단색 빨간 8각 원뿔(`ConeGeometry`)** 정적 메시(불꽃이라기보다 빨간 피라미드 형태). ② `_createBeltStrips()`: 짙은 회색 민짜 띠(`BoxGeometry`, 32×32 미세 2색 체커 `CanvasTexture` 스크롤, **화살표 방향 표시 없음**). | 중앙 화덕이 저폴리 빨간 원뿔 폴백이고, 바닥 컨베이어에 진행 방향 갈매기(chevron) 표시가 전혀 없어 가독성·비주얼 모두 저하. | 상 | `Story14KitchenVisual.ts:374-474` (**절차 폴백**: `CylinderGeometry`/`ConeGeometry` + `BoxGeometry`/`CanvasTexture`, GLB 미사용) |
| 7 | 소품·장식 | 벽등 6기, 향신료/조리기구 벽걸이, 남측 대나무 일렬 화분(10여 개), 북중앙 대나무+빨간 화분, 벚꽃나무 6, 신호등 4, 트럭 1. | 북중앙 `RST_BambooPot` 1개 + 절차 빨간 소화기 1개 + 좌우 절차 갈색 탁자 2개 + 북측 `SUSHI NIGHT` 평면판. | 남측 대나무 열·벽등·주방 걸이·신호등·트럭·벚꽃 등 소품 전반 누락. | 상 | `Story14KitchenVisual.ts:245-270,327-336,478-532` (**GLB**: `RST_BambooPot`; **절차**: 소화기·탁자·간판) |
| 8 | 재료·요리 모델 | NW 김·쌀 상자, N중앙 생선·오이 상자, 중앙 2링 내측 흰 접시 4개, 동측 냄비 3개. | 동일 4종 재료상자(`ingredients.glb`), 흰 접시 4개, 냄비 3개(`equipment.glb`). | 시작 상태 재료·접시·냄비 구성 일치. | 일치 | `Kitchen34AssetLibrary.ts` (**GLB**: `ingredients.glb`, `equipment.glb`) |
| 9 | 셰프 | clean 미리보기 컷에 셰프 미표시. | 청색·적색 셰프 2명 배치(`chef.glb`). | 미리보기 셰프 부재로 비교 불가. | 미확인 | `ChefVisual.ts` (**GLB**: `pilot-e-m-v0.1/chef.glb`) |
| 10 | 조명·색감·FX | `[원작 확정 근거 있음]` 야간 도시 청보라 환경광 + 중앙 쌍둥이 화덕 주황빛 + 벽등 6기 온백빛 + 신호등 녹색광의 입체적 야간 대비. | 균일 평면 주간 톤 조명, 화덕 발광/점광원 전무, 야간 분위기 없음. | 야간 조명 대비·화덕 광원 FX 전면 부재. | 상 | `Story14KitchenVisual.ts` (전용 광원·화염 FX 없음) |
| 11 | 카메라·구도 | 직교 정면 부감 구도(교차로·도로 포함). | 35° 요·50° 피치 대각선 아이소메트릭 `OrthographicCamera`, 네이비 여백. | 구도·여백 괴리. | 상 | `KitchenCameraRig.ts:36-39` |
| 12 | HUD | clean 미리보기에 HUD 없음. | 상단 `스토리 1-4 · 컨베이어 초밥 주방`, 주문카드 2(`생선 초밥`/`오이 초밥`), `개발 점수 0`, `03:28`, 하단 DEV 안내문(`치수/벨트속도 _DEV`). | 미리보기 HUD 없음(참고: 개발 문구 노출). | 미확인 | `KitchenCampaignHud.ts` |

---

## 6. Story 1-5 (+ Wave 01 #01 Balloon Stage)

- **비교 이미지**:
  - 미리보기: `handoff/fubuki/오버쿡2_확장_02차_7장/png/story-1-5-clean.png`, `handoff/fubuki/오버쿡2_확장_01차_16장/png/01-balloon-stage.png`
  - 게임 캡처: `handoff/PREVIEW_VS_MAP_DIFF_2026-11-21/captures/story-1-5.png` (02:59), `story-1-5-t30.png` (02:51) (`side-by-side/w02-story-1-5.png`, `w01-01-balloon-stage.png`)
- **원작 출처 인덱스**:
  - `wave-02` (`story-1-5-clean`): `[원작 확정 근거 있음]` `split suspended wood platforms and rope` / 미확인: `other platform states and visible shapes at later moments`.
  - `wave-01` (`01-balloon-stage`): `[컨셉 해석]` `base-theme` (`shot012 12.1s`), `split wood decks and ropes over blue sky` / 한계: `Exact level and lower deck/balloon structure unconfirmed` (3개 데크·체크 식탁·고기/버섯은 공용 열기구 테마 시트이며, 실제 1-5 레이아웃 기준은 `story-1-5-clean.png`).

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | `[원작 확정 근거 있음]` (`1-5-clean`) 좌측 큰 곤돌라: 북측 **프라이팬 2구**+중앙대, 남측 **냄비 2구**+소화기, 중앙 가로 일렬(폐기구+도마3+화로+접시+빈대2+접시). 우측 작은 곤돌라: 북측 싱크대+카운터, 동측 토마토·보라반납·파스타, 남측 배식대. | 좌측 곤돌라: 북측 **냄비1+팬1**, 남측 **냄비1+팬1**(소화기 없음), 좌측 절반은 이동 도마벤치(폐기구+도마3), 중앙 우측은 고정 빈대 3칸(접시 없음). 우측 곤돌라: 북측 접시+싱크+보라반납, 동측 토마토+접시+파스타, 남측 배식대. | 2곤돌라 분리 구조는 일치하나, 북=팬2/남=냄비2 구역화가 혼재되었고 소화기 누락, 접시·보라반납 위치가 원작과 다름. | 중 | `src/visual/levels/Story15KitchenCourse.ts:98-255` |
| 2 | 바닥 | `[원작 확정 근거 있음]` (`1-5-clean`·`01`) 따뜻한 꿀빛 목재 판자 데크(엇갈린 판자 이음매·못 디테일). | `story15-gondola-v1.glb` (`S15_MainDeck`, `S15_ServingDeck`) 따뜻한 목재 판자 데크 적용 + 좌측 이동 레일 2줄 내장. | 목재 판자 GLB 적용 완료(판자 엇갈림·나뭇결 디테일은 원작 대비 단순). | 일치 | `src/visual/levels/Story15GondolaVisual.ts:181-203`, `Story15GondolaAsset.ts` (**GLB**: `public/assets/astra/story15-gondola-v1.glb`) |
| 3 | 벽·외곽·건물 (곤돌라 바구니·로프·기구) | `[원작 확정 근거 있음]` (`1-5-clean`·`01`) 굵게 엮은 등나무 바구니 외벽, 굵은 노란 밧줄로 감은 베이지 튜브 난간, 상단 화면을 압도하는 **거대한 파랑/자주 열기구 풍선 본체 + 굵은 꼬임 현수 로프**, 남측 대형 4엽 붉은 천 풍차 프로펠러. | `story15-gondola-v1.glb` 목재 난간·가는 모서리 말뚝+작은 빨간 삼각 깃발·남측 하단 소형 빨간 X자 프로펠러만 존재. **상단 열기구 풍선 본체·상향 현수 로프·굵은 밧줄 매듭·등나무 바구니 전무**. | 열기구 스테이지의 핵심 실루엣인 상부 기구·현수 로프·굵은 로프 결속 누락. | 상 | `Story15GondolaVisual.ts`, `Story15GondolaAsset.ts` (**GLB**: `story15-gondola-v1.glb` 사용; 상부 기구·로프 미포함) |
| 4 | 배경·환경 | `[원작 확정 근거 있음]` (`1-5-clean`·`01`) 선명한 푸른 하늘 그라데이션 + 입체적인 솜구름 층 + 하단 원경 초록 열기구. | 단색 하늘색 사각 평면(`PlaneGeometry 24×22`, 화면 4모서리 밖으로 **짙은 네이비 허공 삼각형이 노출됨!**) + 매끈한 다면체 흰 알 모양 구름 8개(`IcosahedronGeometry(0.65,1)`). 원경 열기구 없음. | 하늘 평면 크기 부족으로 네이비 여백 노출, 구름이 저폴리 구체 폴백, 원경 풍선 부재. | 상 | `Story15GondolaVisual.ts:280-306` (**절차 폴백**: `PlaneGeometry` + `IcosahedronGeometry` 8개) |
| 5 | 조리대·스테이션 | 따뜻한 갈색 목재 카운터, 빨간 화구 본체(북 팬2·남 냄비2), 붉은 2구 램프 후드 배식대, 목재 틀 재료상자. | 차콜 상판+청록 캐비닛 카운터(`oc2-*.glb`), 어두운 회색 화구(`equipment.glb`), 금속 롤러 배식대(램프 후드 없음). | 카운터·화구·배식대 색감 및 후드 외형 불일치. | 중 | `Kitchen34AssetLibrary.ts`, `Kitchen34EquipmentAssetLoader.ts` (**GLB**: `oc2-*.glb`, `equipment.glb`, `appliances.glb`) |
| 6 | 기믹 (이동 도마 벤치 + 이동 배식 곤돌라 + 중앙 화로) | (`1-5-clean`) 중앙 가로바 내 타오르는 나무 화로(불꽃), 분할 곤돌라(후속 페이즈 이동 상태는 `wave-02` 미확인). | `story-1-5.png`(02:59) ↔ `story-1-5-t30.png`(02:51) 대조 결과, **좌측 이동 도마 벤치(`S15_PrepBench`)가 레일을 따라 북→남으로, 우측 배식 곤돌라(`S15_ServingDeck`)가 Z축으로 실제 이동 확인!** 단 중앙 화로(`buildMainDeckBrazier`)는 절차적 회색 박스+갈색 막대2+작은 주황 원뿔2로 카운터 뒤에 묻혀 시인성 극저. | 2축 동적 이동 기믹 동작 확인; 단 중앙 화로가 저폴리 절차 메시이고 원작 화로 화염 연출 대비 크게 미흡. | 중 | `Story15GondolaVisual.ts:139-149,449-466`, `Story15KitchenCourse.ts:50-68` (**GLB**: 이동 데크 3파트; **절차 폴백**: 중앙 화로 `BoxGeometry`/`CylinderGeometry`/`ConeGeometry`) |
| 7 | 소품·장식 | (`1-5-clean`) 좌/우 당근 문양 깃발, 남측 빨간-흰 구명튜브·마대 모래주머니 3+, 대형 붉은 천 풍차, 소화기. (`01` 컨셉: 빨간 체크 식탁·삼각 가랜드 추가) | GLB에 소형 빨간 모서리 깃발 4개·소형 X자 프로펠러만 존재. (절차 폴백의 구명튜브·모래주머니는 GLB 로드 시 숨김 처리됨). 당근 깃발·구명튜브·모래주머니·소화기 누락. | 열기구 소품(당근 깃발·구명튜브·모래주머니·소화기) 전반 누락. | 상 | `Story15GondolaVisual.ts:197-199,468-490` (**GLB**: `story15-gondola-v1.glb`가 절차 폴백 튜브/모래주머니를 숨김) |
| 8 | 재료·요리 모델 | (`1-5-clean`) 토마토·파스타 상자, 프라이팬 2, 냄비 2, 접시 2. (`01` 컨셉: 고기·버섯·양배추 — 공용 테마) | 토마토·파스타 상자(`ingredients.glb`), 냄비 2, 팬 2, 접시 2(`equipment.glb`). | 1-5 파스타 재료·조리도구 6종 구비 일치 (`01`의 고기·버섯은 컨셉 테마). | 일치 | `Kitchen34AssetLibrary.ts` (**GLB**: `ingredients.glb`, `equipment.glb`) |
| 9 | 셰프 | clean 미리보기 컷에 셰프 미표시. | 좌측 데크 청색 셰프, 우측 데크 적색 셰프 배치(`chef.glb`). | 미리보기 셰프 부재로 비교 불가. | 미확인 | `ChefVisual.ts` (**GLB**: `pilot-e-m-v0.1/chef.glb`) |
| 10 | 조명·색감·FX | 맑은 청공 햇살, 따뜻한 목재 하이라이트, 활활 타는 화로 불꽃·불티. | 평면 주간광, 하늘 평면 위 짙은 투영 그림자, 정적 주황 원뿔 화로(파티클·발광 풀 없음). | 화로 불꽃 FX 및 하늘빛 대기감 부족. | 중 | `Story15GondolaVisual.ts:453-465` (정적 emissive `ConeGeometry`) |
| 11 | 카메라·구도 | 직교 정면 약간 기울어진 부감 구도(상부 풍선+하부 구름 하늘 풀프레임). | 35° 요·50° 피치 대각선 아이소메트릭 `OrthographicCamera`, 사방 모서리 네이비 허공 노출. | 구도 괴리 및 배경 평면 클리핑 노출. | 상 | `KitchenCameraRig.ts:36-39`, `Story15GondolaVisual.ts:284` |
| 12 | HUD | clean 미리보기에 HUD 없음. | 상단 `스토리 1-5 · 곤돌라 파스타`, 주문카드 `토마토 파스타` 내 **`파스타 면`이 아이콘 없이 검은 텍스트 박스로 출력됨**, `개발 점수 0`, `02:59`→`02:51`, 하단 DEV 안내문. | 주문 카드 내 `파스타 면` 재료 아이콘 누락(검은 텍스트 배지 폴백) 확인. | 중 | `src/visual/campaign/KitchenCampaignHud.ts`, `src/visual/frontend/ingredient-icon-atlas.ts` |

---

## 7. Story 1-6 (3상태 + Descent + Wave 01 #02 Balloon Kit)

> **코드 재검증 핵심 발견 (`s16-airborne-study-v02.glb`)**:
> `src/visual/fx/Story16StagePack.ts:14,28`에 `STORY16_AIRBORNE_STUDY_V02_GLB_URL = '/assets/astra/s16-airborne-study-v02.glb'` 상수와 `flattenWrappedStageRoot()`가 구현되어 있으나, 기본 URL 테이블 `story16AssetUrls.balloon`(:17)은 여전히 구버전 `build/submissions/story-1-6/1/balloon.glb`를 가리키며 `fixtures/web/story-1-6/main.ts:276` 및 `src/online/Story16OnlineClientApp.ts:363`도 인자 없이 `loadStory16StagePack()`을 호출함. 따라서 **`s16-airborne-study-v02.glb`는 런타임에 아직 미적용 상태**임이 캡처와 코드 양쪽에서 확인됨.

### 7-1. Story 1-6 Balloon (`story-1-6-clean.png` + `02-balloon-kit.png` ↔ `story-1-6-balloon.png`)

- **비교 이미지**: `story-1-6-clean.png`, `02-balloon-kit.png` ↔ `captures/story-1-6-balloon.png` (`side-by-side/w02-story-1-6-clean.png`, `w01-02-balloon-kit.png`)
- **원작 출처 인덱스**:
  - `wave-02` (`story-1-6-clean`): `[원작 확정 근거 있음]` `one suspended square gondola with bunting and ring counter`.
  - `wave-01` (`02-balloon-kit`): `[컨셉 해석]` 공용 열기구 키트(굵은 로프 결속 기둥·모래주머니·구명튜브·가랜드·카운터).

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | `[원작 확정 근거 있음]` 정사각 곤돌라 링 배치: 북측 배식대+보라반납(+좌측 연결 카운터 2), 서측 도마·접시·도마, 중앙 버너, 동측 양상추·토마토·오이 상자+남동 코너 카운터, 남측 폐기구·싱크·접시2. | 북측 배식대+반납대, 서측 도마·접시·도마, 중앙 버너, 동측 양상추·토마토·오이 상자, 남측 폐기구·싱크·접시2. 단 NW·SE 코너 연결 카운터 생략되어 4열이 분리됨. | 기능 스테이션 배치는 거의 일치; 코너 연결 카운터만 생략. | 하 | `src/visual/story16/story-1-6-config.ts:97-236` (`BALLOON_STATIONS`) |
| 2 | 바닥 | 밝은 꿀빛 엇갈린 목재 판자 데크(중앙 버너 주변 따뜻한 반사광). | `balloon.glb`(`balloon_scenery`)의 갈색 판자 바닥. | GLB 목재 판자 바닥 적용 일치(원작 대비 다소 어두운 갈색 톤). | 일치 | `src/visual/fx/Story16StagePack.ts:17,76` (**GLB**: `build/submissions/story-1-6/1/balloon.glb`; `s16-airborne-study-v02.glb` 미연결) |
| 3 | 벽·외곽·건물 (로프·가랜드·풍선 / W01-02 키트) | `[원작 확정 근거 있음]` (`clean`·`02-kit`) 베이지 튜브 테두리+굵은 꼬임 로프 결속, 네 모서리에서 상단 **거대 파랑 기구 본체**로 뻗는 **매우 굵은 꼬임 로프 4줄**, 사방 **빨강·노랑·초록 삼각 가랜드**, 등나무 바구니. | 4모서리 **가는 막대기+실처럼 얇은 노란 줄**이 중앙 버너 바로 위 **초소형 줄무늬 비치볼 모양 미니 풍선**에 모임. 북측에 원작에 없는 **청록/크림 줄무늬 시장 천막** 존재. 거대 상부 기구·굵은 로프·삼각 가랜드·튜브 난간 전무. | 원작 핵심 랜드마크(굵은 로프·가랜드·상부 기구) 전면 불일치 + 비원작 미니 풍선/줄무늬 천막 잔존 (`s16-airborne-study-v02.glb` 미연결). | 상 | `Story16StagePack.ts:14-20` (**GLB**: 구 `balloon.glb` 사용 중, `public/assets/astra/s16-airborne-study-v02.glb` 미연결) |
| 4 | 배경·환경 | 선명한 푸른 하늘 + 풍부한 흰 구름층 + 좌하단 원경 초록 열기구. | 단색 하늘색 `scene.background = '#58a6ff'`만 설정. **구름 0개, 원경 풍선 0개**. | 구름·원경 기구 전무한 단색 배경. | 상 | `src/visual/story16/Story16StageSceneBuilder.ts:585-587` (단색 `THREE.Color` + `Fog`) |
| 5 | 조리대·스테이션 | 전 스테이션 통일된 갈색 목재 서랍 카운터, 붉은 2구 램프 후드+양방향 화살표 배식대, 2조 스테인리스 싱크, 초록 테두리 사각 폐기구, 크림 접시형 재료상자. | **2종 스타일 혼재**: `balloon.glb` 팩 노드(배식대·반납대·폐기구·싱크)는 갈색 목재인데, `v1` 오버라이드(`oc2-*.glb`, `overridesPack:true`)가 적용된 접시대·도마·재료상자는 **청록색 캐비닛**! 배식대는 금속 롤러(후드 램프 없음). | 한 데크 안에서 갈색 팩 스테이션과 청록 v1 스테이션이 이질적으로 섞임 + 배식대 후드 누락. | 중 | `src/visual/story16/Story16StationGlbLibrary.ts:89-160`, `Story16StageSceneBuilder.ts:789-805` (**GLB 혼용**: `balloon.glb` + `oc2-*.glb`) |
| 6 | 기믹 (중앙 열기구 버너) | 사각 금속/벽돌 매립 화구 속 3구 버너관 + 높고 선명한 주황/노랑 불꽃. | 둥근 갈색 화분형 받침 위 절차 `LatheGeometry` 불꽃 꽃잎 5장(주황/노랑/파랑) + 바로 위 소형 줄무늬 풍선. | 버너 외형(사각 매립형 vs 둥근 받침)·화염 품질 및 바로 위 미니 풍선 간섭 문제. | 중 | `src/visual/fx/Story16StageFx.ts:8-54` (**절차 FX**: `LatheGeometry` 불꽃 + `InstancedMesh` 불티) |
| 7 | 소품·장식 (W01-02 키트) | (`clean`·`02-kit`) 삼각 가랜드 깃발, 북동 모서리 및 남측 하단 매달린 마대 모래주머니, 굵은 로프 매듭, (키트: 구명튜브). | 가랜드·모래주머니·구명튜브 전무; 원작에 없는 북측 줄무늬 천막만 존재. | 열기구 키트 소품 100% 누락. | 상 | `Story16StagePack.ts` (구 `balloon.glb`) |
| 8 | 재료·요리 모델 | 동측 상자 양상추·토마토·오이 아이콘, 흰 접시 3개(서1·남2). | 동측 상자 위 3D 양상추·토마토·오이(`w12-salad-props.glb`/`props.glb`), 흰 접시 3개. | 시작 상태 재료·접시 일치. | 일치 | `Story16StageSceneBuilder.ts:80-105`, `Story16SaladPropsAssetLoader.ts` (**GLB**: `public/assets/story-1-6/w12-salad-props.glb`, `build/submissions/story-1-6/1/props.glb`) |
| 9 | 셰프 | clean 미리보기 컷에 셰프 미표시. | 청색·적색 셰프 2명 배치(`chef.glb`). | 미리보기 셰프 부재로 비교 불가. | 미확인 | `ChefVisual.ts` (**GLB**: `pilot-e-m-v0.1/chef.glb`) |
| 10 | 조명·색감·FX | 밝은 태양광 + 중앙 버너에서 바닥으로 퍼지는 강한 주황빛 발광 풀. | 균일 방향광(`#fffbeb` 0.65) + 소형 미니 풍선이 바닥에 떨어뜨리는 큰 원형 그림자; 중앙 버너 바닥 발광 풀 없음. | 중앙 버너 발광 부재 + 미니 풍선 그림자 이질감. | 중 | `Story16StageSceneBuilder.ts:601-605` |
| 11 | 카메라·구도 | 전경 굵은 로프가 좌우를 감싸는 직교 정면 광각 탑다운. | 35° 요·50° 피치 대각선 아이소메트릭 `OrthographicCamera`. | 원작 열기구 특유의 수직 하향 부감·로프 프레이밍 상실. | 상 | `KitchenCameraRig.ts:36-39` |
| 12 | HUD | clean 미리보기에 HUD 없음. | 좌상 주문카드 3장(`ord_test_1~3 TEST`), 우상 `개발 도구 ▾`, 좌하 `TEST 점수(산식 UNMEASURED)`, 우하 `04:09`. | 미리보기 HUD 없음이나 `ord_test_* TEST`·`UNMEASURED`·`개발 도구` 테스트 문구 노출. | 중 | `src/visual/story16/Story16HudOverlay.ts`, `story-1-6-config.ts` |

### 7-2. Story 1-6 Storm (`story-1-6-storm.png` ↔ `story-1-6-storm.png`)

- **비교 이미지**: `story-1-6-storm.png` ↔ `captures/story-1-6-storm.png` (`side-by-side/w02-story-1-6-storm.png`)
- **원작 출처 인덱스(`wave-02-source-index.csv`)**: `[원작 확정 근거 있음]` `PS4 163240 frame 02:11 on game timer single gondola dark sky and edge flames` / 미확인: `wind and loss of altitude timing not measured`.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | `[원작 확정 근거 있음]` 좌측 작업열이 중앙 버너 좌측으로 밀려 이동해 서쪽 바닥이 넓게 개방됨(중앙 1도마+상단 토마토 놓임, 남측 접시 1개 싱크로 이동). | `stormShiftPosition` 적용으로 좌측 3스테이션이 `x=-2.4 → -1.1`로 중앙 이동 확인! 단 **상단 이동 도마(`balloon_chop_top`, `[-1.1,-1.4]`)가 중앙 미니 풍선 구체에 완전히 가려져 시인 불가**. | 폭풍 이동 기믹은 동작하나, 중앙 미니 풍선 가림으로 상단 이동 도마 시인성 훼손. | 중 | `story-1-6-config.ts:128,140,152,544-548` |
| 2 | 바닥 | 빗물에 흥건히 젖어 물웅덩이·빗방울 파문·주황 불빛 반사가 선명한 고광택 목재 판자. | `tuneBackdropMaterials()`로 색을 어둡게(`×0.72`, `#334155` 혼합) 하고 `roughness×0.65`만 낮춘 무광에 가까운 어두운 갈색 판자. 물웅덩이·파문·불빛 반사 전무. | 젖은 나무 질감·물방울 파문·불빛 반사 표현 부재. | 상 | `Story16StagePack.ts:143-148` (**GLB** 재질 틴트 보정만 수행) |
| 3 | 벽·외곽·건물 | `[원작 확정 근거 있음]` 사방 난간 파이프가 부러져 뾰족하게 파손, 가랜드 유실, 끊어진 로프가 바람에 흩날림. | `balloon` 단계의 **멀쩡한 `balloon.glb` 난간·줄무늬 천막·미니 풍선을 그대로 재사용**. 파손 흔적 0%. | 폭풍 파손 난간·절단 로프 표현 전무. | 상 | `Story16StagePack.ts:17,76` (동일 `balloon.glb` 재사용) |
| 4 | 배경·환경 | `[원작 확정 근거 있음]` 짙고 소용돌이치는 먹구름 천둥 하늘 + 화면 전체를 뒤덮는 사선 폭우. | 단색 어두운 남회색 `scene.background = '#1e293b'` (먹구름 0개) + 드문드문 떨어지는 가는 빗줄기 선 72개(`LineSegments`). | 폭풍 먹구름 배경 전무, 빗줄기 밀도 매우 희박. | 상 | `Story16StageSceneBuilder.ts:589-590`, `Story16StageFx.ts:76-98` (**절차 FX**: `LineSegments` 72개) |
| 5 | 조리대·스테이션 | 갈색 목재 카운터(빗물 광택), 배식대 붉은 램프 후드, 보라 반납대. | 갈색 팩 스테이션 + 청록 `v1` 오버라이드 스테이션 혼재 유지. | 7-1과 동일한 스테이션 톤 불일치 지속. | 중 | `Story16StationGlbLibrary.ts` (**GLB 혼용**) |
| 6 | 기믹 (가장자리 화재 + 폭우 + 작업대 이동) | `[원작 확정 근거 있음]` 좌상·북서·북동 **3개 가장자리에서 치솟는 거센 화염** + 폭우 + 작업대 중앙 이동. | 북서·북동 모서리 기둥 **2곳**(`fx_storm_corner_fire_nw/ne`)에 소형 절차 `LatheGeometry` 불꽃 + 희박한 빗줄기 + 좌측열 이동. (서북측 3번째 화재 없음) | 모서리 화재 3→2곳, 불꽃 크기·광원 빈약, 폭우 약함. | 중 | `story-1-6-config.ts:465-490`, `Story16StageFx.ts:8-54,76-98` (**절차 FX**) |
| 7 | 소품·장식 | 찢어진 로프 가닥, 빗물 뚝뚝 떨어지는 모래주머니. | 멀쩡한 북측 줄무늬 천막 및 중앙 미니 풍선 그대로 유지. | 폭풍 파손 소품 전무. | 상 | `Story16StagePack.ts` (구 `balloon.glb`) |
| 8 | 재료·요리 모델 | 동측 3상자 + 중앙 북측 토마토(통/썬것) + 싱크 위 접시. | 동측 3상자 + 흰 접시 3개. | 기본 샐러드 재료·접시 일치(프리뷰의 조리 중 토마토는 진행 스냅샷 차이). | 일치 | `w12-salad-props.glb`, `props.glb` |
| 9 | 셰프 | clean 미리보기 컷에 셰프 미표시. | 중앙 통로에 청색·적색 셰프 2명 배치. | 미리보기 셰프 부재로 비교 불가. | 미확인 | `ChefVisual.ts` (**GLB**: `chef.glb`) |
| 10 | 조명·색감·FX | 어두운 폭풍우 하늘 vs 4곳 화염(중앙+가장자리3)이 젖은 바닥에 반사되는 극적 명암·난한색 대비. | 전체가 균일하게 어두운 회청색(`#93c5fd` 0.5)으로 침침하며, 불꽃 주변 바닥 반사광(PointLight) 전무. | 폭풍 화염 광원·젖은 반사 FX 전면 부재. | 상 | `Story16StageSceneBuilder.ts:606-610`, `Story16StageFx.ts` |
| 11 | 카메라·구도 | 직교 정면 광각 탑다운. | 35° 요·50° 피치 아이소메트릭 `OrthographicCamera`. | 구도 괴리. | 상 | `KitchenCameraRig.ts:36-39` |
| 12 | HUD | 미리보기 HUD 없음 (`wave-02` 원작 PS4 타이머 `02:11`). | `ord_test_1~3 TEST`, `TEST 점수(산식 UNMEASURED)`, `04:09`, `개발 도구 ▾`. | 개발/테스트 라벨 노출 및 폭풍 구간 타이머 고정(`04:09`). | 중 | `Story16HudOverlay.ts`, `story-1-6-config.ts` |

### 7-3. Story 1-6 After-Crash (`story-1-6-after-crash.png` ↔ `story-1-6-after-crash.png`)

- **비교 이미지**: `story-1-6-after-crash.png` ↔ `captures/story-1-6-after-crash.png` (`side-by-side/w02-story-1-6-after-crash.png`)
- **원작 출처 인덱스(`wave-02-source-index.csv`)**: `[원작 확정 근거 있음]` `PS4 163303 frame 02:03 on game timer angled multizone restaurant after landing` / 미확인: `brief transition and exact 3D rig not measured`.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | `[원작 확정 근거 있음]` 다각/계단형 멀티존 스시 식당: 외곽을 감싸는 **L/U자형 컨베이어 벨트 링**, 북측 배식대+접시2+폐기구2, 중앙 추락 열기구 잔해(도마·버너·샐러드3상자·남쪽 싱크/폐기구/카운터), 남측 벽 도마2+폐기구2+제2싱크, 동측 밥솥 2구. | 단순 **평면 직사각 방(8.6×7.4)** 안에 **외곽 컨베이어 벨트 전무**. 북측(접시·배식·반납), NW 김 상자, NE 쌀 상자, 중앙 좌 도마1·우 샐러드3상자+접시, 서남 폐기구+싱크, 남 도마2, 동남 밥솥2가 연결 카운터 없이 섬처럼 고립 배치됨. | 원작의 계단형 멀티존·외곽 컨베이어·제2싱크/추가 폐기구가 빠지고 단순 직사각 방 내 고립 스테이션 배치로 축소. | 상 | `src/visual/story16/story-1-6-config.ts:243-427` (`RESTAURANT_STATIONS`) |
| 2 | 바닥 | `[원작 확정 근거 있음]` 연보라-하늘색 소형 격자 타일(파란 테두리) 위 **중앙·좌·우 전역에 부서져 흩어진 목재 판자 잔해**. | `restaurant.glb`(`restaurant_scenery`)의 **중회색 대형 사각 타일** + 서측 한구석에 **짧은 나무 막대 4조각**만 모여 있음. | 타일 색상·격자 크기 상이, 추락 목재 잔해가 바닥 전역이 아닌 서쪽 한 점에만 극소량 존재. | 상 | `Story16StagePack.ts:18,76` (**GLB**: `build/submissions/story-1-6/1/restaurant.glb`) |
| 3 | 벽·외곽·건물 | 계단형 붉은 외벽 + 굵은 흰색 두겁(coping), 남측 전경 주황 기와지붕, 벽에 걸친 부서진 나무 사다리, 북동쪽 야외 화덕·북서쪽 식당 부스. | 북측 1면만 일본식 쇼지 격자창 + 주황 등불 2개 + 청록 네온 **`NEGI SUSHI`** 간판 벽 존재. 나머지 3면은 극저 갈색 테두리뿐, 계단형 외벽·흰 두겁·남측 기와지붕 전무. | 원작의 붉은 계단형 외벽·남측 기와지붕 전무 (단 `NEGI SUSHI` 간판 자체는 PS4 `163303.png` 원작 근거 반영). | 상 | `Story16StagePack.ts:18,156-167` (**GLB**: `restaurant.glb`) |
| 4 | 배경·환경 | `[원작 확정 근거 있음]` 야간 도시 거리(동측 아스팔트 도로·횡단보도·신호등·소화전·라바콘·벚꽃나무 3그루·도로 위 구명튜브·보도 위 부서진 사다리) + 서/북서측 등불 켜진 야외 테라스. | 직사각 방 바깥 사방이 **완전한 검정/남색 빈 허공**(`scene.background = '#0a0e17'`). | 외부 도시 도로·벚꽃·테라스 배경 100% 누락. | 상 | `Story16StageSceneBuilder.ts:594-597` (단색 `THREE.Color` + `Fog`) |
| 5 | 조리대·스테이션 | 중앙 갈색 추락 열기구 스테이션 vs 외곽 황금빛 식당 카운터(빨간 화구 2, 붉은 2구 램프 후드 배식대, 남측 도마2+싱크2) + 연속 회색 화살표 컨베이어. | 모든 스테이션이 **동일 청록색 캐비닛+회색/목재 상판**으로 통일. 컨베이어·제2싱크·빨간 화구·배식대 램프 후드 없음. | 추락 잔해(갈색)와 식당(황금)의 시각적 대비 소실 + 컨베이어/설비 누락. | 상 | `Story16StationGlbLibrary.ts`, `Story16StagePack.ts` (**GLB**: `restaurant.glb` + `oc2-*.glb`) |
| 6 | 기믹 (외곽 컨베이어 + 다발 추락 화재 + 밥솥 스팀) | 외곽 L/U자형 연속 컨베이어 벨트 + 실내·벽·외곽 **6~7곳 동시 화재** + 동측 밥솥 2구. | **외곽 컨베이어 벨트 0개**, 서측 목재 조각 옆 **소형 절차 화염 1개**(`fx_restaurant_crash_fire`)만 존재, 동측 밥솥 스팀 훅 2개(조리 시 작동). | 핵심 기믹인 외곽 컨베이어 완전 미구현, 추락 화재 6~7곳→1곳 축소. | 상 | `story-1-6-config.ts:501-526`, `Story16StageFx.ts` (**절차 FX**: 화염 1·스팀 2) |
| 7 | 소품·장식 | 벽·보도에 걸친 부서진 나무 사다리 3개, 북벽 매달린 밧줄, 대나무 뭉치, 등불, 벚꽃나무, 소화전, 라바콘, 도로 위 구명튜브, 꺼진 중앙 버너 잔해. | 서측 나무 막대 4개 + 북벽 등불 2개 + 쇼지 창틀뿐. | 추락 사다리·밧줄·구명튜브·도시/테라스 소품 거의 전무. | 상 | `Story16StagePack.ts` (**GLB**: `restaurant.glb`) |
| 8 | 재료·요리 모델 | 중앙 샐러드 3상자(양상추·토마토·오이), 중앙 카운터 생선/고기 토핑, 동측 밥솥 2, 접시 2. | 중앙 샐러드 3상자 + NW 김 상자 + NE 생쌀 상자 + 접시 2 + 밥솥 2. | 샐러드 3종 + 초밥(김·쌀·오이) 재료·식기·밥솥 구비 일치. | 일치 | `w12-salad-props.glb`, `props.glb` (**GLB**) |
| 9 | 셰프 | clean 미리보기 컷에 셰프 미표시. | 중앙에 청색·적색 셰프 2명 배치(`chef.glb`). | 미리보기 셰프 부재로 비교 불가. | 미확인 | `ChefVisual.ts` (**GLB**: `chef.glb`) |
| 10 | 조명·색감·FX | 어두운 밤 푸른 기조 + 6~7개 주황 불길 발광 풀 + 서측 야외 랜턴 온광 + 분홍 벚꽃 대비. | 평면 회색 실내광(`#ffedd5` 0.6) + 북측 `NEGI SUSHI` 청록 네온 발광만 존재; 서측 소형 화염 주변 바닥 반사광 없음. | 추락 현장 화재광·야간 도시 조명 대비 크게 부족. | 상 | `Story16StageSceneBuilder.ts:616-621`, `Story16StagePack.ts:156-167` |
| 11 | 카메라·구도 | 직교 정면 약간 기울어진 부감 구도(식당+야간 거리 풀프레임). | 35° 요·50° 피치 대각선 아이소메트릭 `OrthographicCamera`, 사방 검정 허공. | 구도·여백 괴리. | 상 | `KitchenCameraRig.ts:36-39` |
| 12 | HUD | 미리보기 HUD 없음 (`wave-02` 원작 PS4 타이머 `02:03`). | 주문카드 4장(샐러드 3 + 신규 `ord_test_11 TEST 김+익힌 밥+오이 초밥`), `TEST 점수(산식 UNMEASURED)`, `04:09`, `개발 도구 ▾`. | 초밥 주문 합류 기능은 정상 확인되나 `ord_test_* TEST`·`UNMEASURED` 테스트 문구 노출. | 중 | `Story16HudOverlay.ts`, `story-1-6-config.ts` |

### 7-4. Story 1-6 Descent 보충 확인 (`captures/story-1-6-descent.png`, 대응 미리보기 PNG 없음)

- **비교 근거**: `wave-02-source-index.csv`에 `descent` 전용 후부키 미리보기 이미지가 별도 존재하지 않음(`story-1-6-config.ts:498` 원작 참조 표기: `원본_PS4/163254.png`). 따라서 미리보기 직접 대조 항목은 `미확인`으로 두되, 캡처와 코드에서 명확히 확인되는 시각적·구조적 문제를 기록함.

| # | 분류 | 미리보기(컨셉) | 우리 맵 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | 레이아웃/동선 | 미캡처/확인 불가 (대응 미리보기 PNG 없음). | `balloon` 초기 위치로 복귀(`stormShiftPosition`이 `stage==='balloon_storm'`에만 적용되어, `descent`에서 좌측 3스테이션이 다시 외곽 `x=-2.4`로 되돌아감). | 폭풍 직후 낙하 단계에서 좌측 스테이션이 초기 위치로 튀어 돌아가는 전환 비일관성 확인. | 중 | `story-1-6-config.ts:544-548` |
| 2 | 바닥 | 미캡처/확인 불가. | `balloon.glb` 목재 판자 바닥에 붉은 노을 틴트(`#c2410c` lerp + `#7c2d12` emissive) 적용. | 미리보기 부재로 원작 바닥 대조 불가. | 미확인 | `Story16StagePack.ts:149-155` (**GLB** 틴트) |
| 3 | 벽·외곽·건물 | 미캡처/확인 불가 (`wave-02` 1-6 폭풍 직후 낙하). | 파손 없는 구 `balloon.glb`의 얇은 로프·북측 줄무늬 천막·중앙 미니 풍선 그대로 노출. | 폭풍 파손 없는 구 `balloon.glb` + 비원작 미니 풍선/천막 문제 지속 (`s16-airborne-study-v02.glb` 미연결). | 상 | `Story16StagePack.ts:14-20` (**GLB**: 구 `balloon.glb`) |
| 4 | 배경·환경 | 미캡처/확인 불가. | 단색 어두운 적갈색 `scene.background = '#4c1d0f'` + 데크 하단에 떠 있는 반투명 회갈색 다면체 구름 16개(`Story16StageFx.ts` `clouds()`, `IcosahedronGeometry(1,1)`). | 저폴리 다면체 구름이 적갈색 단색 배경 위 어색한 회갈색 돌덩이처럼 시인됨. | 중 | `Story16StageSceneBuilder.ts:591-593`, `Story16StageFx.ts:100-123` (**절차 FX**: `InstancedMesh` 16개) |
| 5 | 조리대·스테이션 | 미캡처/확인 불가. | 갈색 팩 스테이션 + 청록 `v1` 오버라이드 스테이션 혼재(적갈색 노을 틴트 적용). | 7-1과 동일한 스테이션 톤 불일치 지속. | 중 | `Story16StationGlbLibrary.ts`, `Story16StagePack.ts` (**GLB 혼용**) |
| 6 | 기믹 (낙하 구름·기구 화재 FX) | 미캡처/확인 불가 (`story-1-6-config.ts`: `descent_cloud_and_fire`). | `fx_descent_envelope_fire`가 중앙 미니 풍선 바로 아래(`y=1.4`)에서 절차 `LatheGeometry` 불꽃 + 하단 구름층 재생. | 미니 풍선과 불꽃이 겹쳐 시인성 혼잡. | 하 | `story-1-6-config.ts:491-500`, `Story16StageFx.ts:8-54,100-123` (**절차 FX**) |
| 7 | 소품·장식 | 미캡처/확인 불가. | 구 `balloon.glb`의 줄무늬 천막·미니 풍선 유지. | 대응 미리보기 없음. | 미확인 | `Story16StagePack.ts` |
| 8 | 재료·요리 모델 | 미캡처/확인 불가. | 동측 3상자(양상추·토마토·오이), 접시 3개 유지. | 대응 미리보기 없음. | 미확인 | `w12-salad-props.glb`, `props.glb` |
| 9 | 셰프 | 미캡처/확인 불가. | 청색·적색 셰프 2명 배치(`chef.glb`). | 대응 미리보기 없음. | 미확인 | `ChefVisual.ts` (**GLB**: `chef.glb`) |
| 10 | 조명·색감·FX | 미캡처/확인 불가. | 짙은 적갈색 배경 + `#f97316` 방향광 + 전체 메시 붉은 emissive(`0.25`)로 화면 전체가 단조로운 붉은 갈색 톤. | 대응 미리보기 없음(붉은 노을/화재 톤 의도는 확인되나 단색화 과함). | 미확인 | `Story16StageSceneBuilder.ts:611-615`, `Story16StagePack.ts:149-155` |
| 11 | 카메라·구도 | 미캡처/확인 불가. | 35° 요·50° 피치 대각선 아이소메트릭 `OrthographicCamera`. | 타 1-6 단계와 동일 대각선 구도 유지. | 미확인 | `KitchenCameraRig.ts:36-39` |
| 12 | HUD | 미캡처/확인 불가. | 주문카드 4장(샐러드 3 + 초밥 1 공존 확인), `ord_test_* TEST`, `TEST 점수(산식 UNMEASURED)`, `04:09`, `개발 도구 ▾`. | 샐러드+초밥 공존 주문 표시 동작; 개발/테스트 라벨 노출. | 중 | `Story16HudOverlay.ts`, `story-1-6-config.ts` |

---

## S1 맵별 요약 집계

| 맵/시트 | 상 | 중 | 하 | 일치 | 미확인 |
|---|---:|---:|---:|---:|---:|
| 1. Tutorial (`story-tutorial-clean`) | 8 | 2 | 0 | 1 | 1 |
| 2. Story 1-1 (+ W01 #15) | 4 | 3 | 2 | 3 | 2 |
| 3. Story 1-2 (+ W01 #16, #10) | 3 | 4 | 0 | 3 | 2 |
| 4. Story 1-3 (`story-1-3-clean`) | 5 | 2 | 0 | 3 | 2 |
| 5. Story 1-4 (`story-1-4-clean`) | 7 | 2 | 0 | 1 | 2 |
| 6. Story 1-5 (+ W01 #01, t30) | 4 | 5 | 0 | 2 | 1 |
| 7-1. Story 1-6 Balloon (+ W01 #02) | 4 | 4 | 1 | 2 | 1 |
| 7-2. Story 1-6 Storm | 6 | 4 | 0 | 1 | 1 |
| 7-3. Story 1-6 After-Crash | 9 | 1 | 0 | 1 | 1 |
| 7-4. Story 1-6 Descent (보충) | 1 | 4 | 1 | 0 | 6 |
| **S1 합계** | **51** | **31** | **4** | **17** | **19** |

---

## S1 우선 수정 Top 5

1. **Story 1-3 북/남 배경벽 Z축 부호 반전 버그 즉시 수정 (`Story13KitchenVisual.ts:350-374`)**
   - `_createNorthBackground()`의 대형 검은 벽·차양이 남측 전경(`z=+4.6`)에 배치되어 화면 좌하단을 통째로 가리고, `_createLowerCurb()`가 북측(`z=-4.0`)에 놓여 있음. 좌표 부호 정정만으로도 즉각적인 시야 복구 가능하며, 이후 원작 석벽/차양/동측 캐노피로 교체 필요.
2. **Tutorial 전면 테마·레이아웃 정합화 (`TutorialKitchenCourse.ts`, `TutorialKitchenVisual.ts`)**
   - 원작 튜토리얼은 "청록 석조 묘지 안뜰 + 연철 울타리 + 초록 횃불 + 중앙 분리대 + 3종 상자(양상추·토마토·오이)"이나, 현재는 "양파 왕의 성 주방" 간이 배치 + 북동쪽 공중 부유 `story31-castle-backdrop-v1.glb`로 테마·동선·오이 스테이션이 모두 괴리됨.
3. **Story 1-6 `s16-airborne-study-v02.glb` 런타임 연결 및 After-Crash 컨베이어·잔해·외곽 재구축 (`Story16StagePack.ts`, `story-1-6-config.ts`, `Story16StageSceneBuilder.ts`)**
   - `s16-airborne-study-v02.glb`가 이미 `public/assets/astra/`에 존재하고 `flattenWrappedStageRoot()`도 구현되어 있으나, `story16AssetUrls.balloon`이 구 `balloon.glb`(미니 비치볼 풍선+줄무늬 천막+얇은 실 로프)를 계속 로드 중. 또한 `storm`에서 미니 풍선이 이동 도마를 가리고, `after-crash`는 외곽 컨베이어 벨트·연보라 타일+전역 목재 잔해·다발 화재(6~7곳)·외부 도시 배경이 전면 누락됨.
4. **Story 1-4 바닥·화덕·벨트 가독성 및 외곽 복구 (`Story14KitchenVisual.ts`, `Story14KitchenCourse.ts`)**
   - 원작 확정 근거인 연한 청회색 체크 바닥 대신 1-1/1-3 베이지 타일을 재사용 중이며, 중앙 쌍둥이 화덕이 정적 빨간 원뿔(`ConeGeometry`) 폴백이고, 바닥 컨베이어 벨트에 방향 화살표(chevron)가 없음. 북측 허공 `SUSHI NIGHT` 평면판을 적갈색 외벽·벽등·야간 도시 도로 배경으로 교체 필요.
5. **전 맵 공통 카메라 구도/외곽 배경 허공(네이비 여백) 및 스테이션 톤 통일 (`KitchenCameraRig.ts`, `Kitchen34AssetLibrary.ts`, `Story16StationGlbLibrary.ts`)**
   - 35° 대각선 `OrthographicCamera`와 유한 바닥판 조합으로 전 맵 사방에 단색 네이비 허공(1-5는 하늘 평면 밖 네이비 삼각형)이 노출됨. 동시에 원작의 따뜻한 황금/갈색 목재 카운터·빨간 화구 본체·붉은 2구 램프 배식대 후드가 공용 `oc2-*.glb`/`equipment.glb` 차콜+청록 톤으로 덮여(1-6에서는 갈색 팩 노드와 청록 v1 노드가 한 데크에 혼재) 전체적인 원작 시각 일치도를 떨어뜨림. (부가: 1-5 HUD `파스타 면` 아이콘 누락 및 `TEST`/`개발` 문구 정리 병행)
