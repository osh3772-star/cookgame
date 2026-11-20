# 후부키 검수 요청 · UI PNG·모바일·안경 셰프 완주·World 2/4 GLB 통합 (2026-11-20)

- **상태:** `구현 완료 / 검증 대기` (AGENTS.md 지침에 따라 오케스트레이터·구현 워커는 타입 검사·빌드·테스트·브라우저 실기 QA를 실행하지 않았습니다.)
- **작업 브랜치:** `osh3772-star/story16-playable-prototype`
- **작업 폴더:** `C:/Users/eric5/orca/workspaces/오버쿡/story16-playable-prototype`

## 1. 공통 빌드·정적 검수 (필수 선행)
1. `npm run typecheck`, `npm test`, `npm run build` 종료 코드 및 첫 실패 위치 기록.
2. `vite.config.ts`의 `manualChunks` 분리 후 프로덕션 빌드 대형 청크 경고·순환 의존 경고 여부 및 3개 엔트리(`main`, `story16`, `campaign`) 정상 로딩 확인.

## 2. 프론트엔드·모바일(390×844 세로 / 844×390 가로)·로딩 UI
1. **타이틀 (`title.ts`, `title.css`, `index.html`)**: 승인된 도로 주방 배경, 단일 `게임 시작` 4.8:1 UI Tab 크롭, `viewport-fit=cover` + `safe-area-inset`, 짧은 가로 화면(844×390) 잘림 없음, 터치 전용 기기 Enter 리본 숨김, 데스크톱 Enter/Space 및 모바일 탭 시작.
2. **셰프 선택 (`chef-select.ts`, `chef-select.css`)**: 내부 개발 문구·ID 미노출, 24×28 화살표(44×44 버튼)·4.8:1 확정 버튼, 390×844 세로 스크롤 및 잘림 없음(`base.css`).
3. **맵 선택 (`map-select.ts`, `map-select.css`, `frontend/main.ts`)**: 4.8:1 플레이 버튼, 나침반 바늘 `(-4,-4)` 정렬, `CampaignProgressStore` 실데이터가 있을 때만 총 별 배지 표시(`unavailable`/`invalid` 시 숨김), `chef` 및 `chef2~chef4` 쿼리 전달, `#map` 직접 복귀 후 뒤로가기·재확정 흐름.
4. **로딩 화면 (`fixtures/web/story-1-6/index.html`, `main.ts`)**: `loading-title-ribbon.png`, `loading-progress-track.png`, `loading-progress-fill.png` 좌측 클리핑 진행률 바(가짜 %·타이머 없음) 및 부트 단계별 전환·오류 복구 UI.
5. **캠페인 선택 (`CoopLaunchOptions.ts`, `CampaignSelectApp.ts`, `fixtures/web/campaign/index.html`)**: 우드/크림 톤·4.8:1 버튼·실데이터 별 0~3/미확정 표시, `/#map` 복귀 경로, `chef`/`chef2~chef4` 쿼리 유지, 390×844 1열·44px+ 타깃.

## 3. 인게임 HUD·오버레이·튜토리얼·터치/협동 입력
1. **Story 1-6 HUD (`Story16HudOverlay.ts`, `story16-hud.css`) & 캠페인 HUD (`KitchenCampaignHud.ts`, `kitchen-campaign-hud.css`)**: READY 패찰, 주문 티켓, 점수 패널+금화, 타이머 패널+모래시계, 캠페인 레시피 칠판 팝오버, `?fubuki=1` 미지정 시 개발 패널 기본 접힘, 640px/390×844 비겹침.
2. **일시정지·결과 오버레이 (`Story16PauseOverlay.ts`, `Story16RoundEndOverlay.ts`, `Story16PlayableApp.ts`)**: `results-paper.png`, `loading-title-ribbon.png`, 조건부 별(`stars === null` 시 숨김), 4.8:1 버튼, 키보드 포커스 트랩, 메뉴 복귀 시 `/#map` 이동 + `players`/`coop`/`quality`/`chef`/`chef2~4` 보존.
3. **튜토리얼 (`KitchenThrowTutorialOverlay.ts`)**: Story 2-1 칠판·새 조작 배지·4.8:1 버튼, Enter/Space 포커스 버튼 실행, 390×844 모달·포커스 복구.
4. **터치패드·협동·뷰포트 (`TouchPadOverlay.ts`, `LocalCoopJoinOverlay.ts`, `GamepadHelpOverlay.ts`, `ViewportLayout.ts`)**: 390×844 및 가로 회전 시 `visualViewport`/rAF 리사이즈 정합, 모든 터치 버튼 44px+, `safe-area-inset`, 출시 한국어 라벨, 상·하단 HUD 비충돌.

## 4. 안경 셰프(`glasses.glb`) 전 라운드 완주 & 협동 틴트
1. `?chef=glasses` 단독: READY → 이동·대시 → 양상추 집기·운반(`carry_socket`) → 썰기(오른손 칼) → 접시 담기·서빙 → 설거지 → 던지기 → 낙하·리스폰 → 2~4단계 → ENDED → 재시작·일시정지/재개·V 교대까지 외형·소켓·가시성 유지, `getChefAppearanceReport()` `applied=glasses`, `error=null`.
2. **GPU 리소스 안정성 (`Story16StageSceneBuilder.ts`)**: 집기/내려놓기 반복 시 프레임 끊김 감소 및 `renderer.info.memory.geometries` 안정.
3. **2~4P 협동 틴트 (`ChefVisual.ts`)**: 1P 단독은 원작 코발트 유지, `players=2~4&chef=glasses&chef2..4=glasses`에서 P2 빨강·P3 노랑·P4 초록 코트(셔츠·소매·소매단) 구분, 다른 부품 무변화, 실행 중 `default`↔`glasses` 교체 반복 시 잔상·누수 없음, GLB 차단 시 기본 셰프 폴백 정상.

## 5. Blender GLB 5종 장착 (World 2 / World 4)
1. **Story 2-3 (`story23-shuttle-basket-skin-v02.glb`)**: 셔틀 바구니 외피 교체·이동 추종·갑판/작업대 유지, 실패 시 절차 폴백 유지.
2. **Story 2-6 (`story26-mine-floor-v02.glb`)**: 회전판(`Y=0`) z-fighting 없음, 남북 바닥 경계 정렬, 실패 시 폴백 유지.
3. **Story 4-1 (`story41-traffic-signal.glb`)**: 북/남 신호등 2개 GLB 교체 및 독립 점등(적/황/녹), 차량·충돌 무변화, GLB 차단 시 절차 신호등 유지.
4. **Story 4-3 (`story43-belt-tile.glb`)**: 벨트 타일 44장 `InstancedMesh` 시계방향(북→동→남→서) 화살표 일치 및 프레임 안정.
5. **Story 4-4 (`story44-rope-bridge-v02.glb`)**: 북/남 통나무 다리 2개 강 위 rect 정렬, 건너기·슬라이딩 작업대 무변화.
6. 공통: 코스 전환 반복 시 중복 장착·누수·지연 부착 없음.
