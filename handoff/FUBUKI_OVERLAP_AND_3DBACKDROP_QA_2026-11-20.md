# 후부키 검수 요청 · 3D 푸드트럭 배경 교체 및 전 맵 재료/오브젝트 겹침 수정 (2026-11-20)

- **상태:** `구현 완료 / 검증 대기` (AGENTS.md 지침에 따라 오케스트레이터·구현 워커는 타입 검사·테스트·빌드·브라우저 실기 QA를 실행하지 않았습니다.)
- **작업 브랜치:** `osh3772-star/story16-playable-prototype`
- **포함 커밋:** `d334463` (3D 푸드트럭 배경 + Story 1-6/공용 주방 겹침 수정) 및 본 커밋 (월드 1~4·DLC 비주얼 14파일 겹침/z-fighting 수정)

## 1. 프론트엔드 원작 캡처 제거 & 실제 3D 푸드트럭 배경 (`d334463`)
1. `src/` 내 `original-capture-road-kitchen.jpg` 참조 0건 확인.
2. **타이틀 (`title.ts`, `title.css`) & 메인 메뉴 (`main-menu.ts`, `main-menu.css`)**:
   - `food-truck-backdrop.ts`가 우리 실제 GLB(`chef.glb`, `glasses.glb`, `props.glb`)로 푸드트럭 3D 주방 + 1~4인 좌석 색 셰프 idle 애니메이션을 렌더링하는지 확인.
   - 메인 메뉴 우하단 파티 칠판에서 `+` / 좌석 클릭으로 인원 증감 시 창 안 3D 셰프 수·색상이 즉시 바뀌는지 확인.
   - `prefers-reduced-motion` 및 WebGL 불가 환경에서 CSS 페인트 주방 폴백이 정상 표시되고, 타이틀↔메뉴 반복 전환 시 WebGL 컨텍스트 누수가 없는지 확인.
3. **세이브 슬롯 (`save-slots.css`)**: CSS 일러스트 배경만 사용(캡처 이미지 0), 3슬롯 동작 정상.

## 2. Story 1-6 & 캠페인 공용 주방 재료/오브젝트 겹침 수정 (`d334463`)
1. **Story 1-6 (`Story16StageSceneBuilder.ts`, `Story16StagePack.ts`, `Story16ExternalAdapter.ts`)**:
   - 상자(crate) 위 GLB 내장 재료 분리 및 실제 아이템 놓일 때 상자 아이콘 숨김(재료 2개 겹침 제거).
   - 접시 스택·냄비의 고정(baked) 내용물 제거(실제 상태만 표시), 도마·싱크·접시·초밥·냄비 접촉 높이 정합.
   - 외부 GLB 배경과 절차 폴백이 한 번에 하나만 표시되고 4단계 전환/재시작·1~4P 동시 소지 시 고스트·중복 증기 없음.
2. **캠페인 공용 주방 (`Kitchen34InteractiveScene.ts`)**:
   - 재료 상자에 실제 엔티티가 놓이면 상자 윗면 색 블록 배지 자동 숨김, 집으면 재표시.
   - 위치 미상·소켓 미등록 엔티티의 주방 중앙 공중 `(0,1.05,0)` 고스트 렌더링 차단.
   - DLC 컵 다중 액체/고형물 층별 적층 및 그릴 4개 이상 2줄 분리.
   - 4-3·4-4·5-1·5-2에서 일반 주방 바닥 `-0.02` 하강 및 그리드 숨김으로 뗏목 갑판/코스 바닥 z-fighting 제거.

## 3. 전 월드(1~4) · DLC 비주얼 겹침 / z-fighting / 비동기 잔류 수정 (14파일)
1. **월드 1**:
   - `Story12KitchenVisual.ts`: 주방 바닥·석재 스커트 `y=0` 전면 z-fighting 제거(스커트 윗면 `-0.004`).
   - `Story13KitchenVisual.ts`: 바닥 패치 `y=0.004` 분리(배수구 `0.006` 하단 유지).
   - `Story14KitchenVisual.ts`: `fallbackGroup`/`planterGroup` 화분 2중 생성 제거(Node `document` 가드 보존).
   - `Story15GondolaVisual.ts`: `onGlbStatusChange` 예외 격리 및 부분 실패 시 GLB 데크 분리·dispose로 데크 2중 잔류 방지.
2. **월드 2**:
   - `Story21RiverVisual.ts`: 폴백 뗏목 상판 Y0 정합.
   - `Story22SkyVisual.ts`: 폴백을 각 이동 갑판에 연결해 고정 잔상 제거 및 단일 해제.
   - `Story24MineVisual.ts`: 폴백 바닥·다리 Y0 정합 및 폐기 참조 해제.
   - `Story25MineVisual.ts`: 고정 다리 상판 및 선로 위 카트 상판 z-fighting 분리.
3. **월드 3**:
   - `Story33CastleVisual.ts`: 좌우 오븐 알코브 grout/plinth 메인 바닥 공면 겹침 트리밍 + 회전 링/캐리어 패드 높이·`polygonOffset`·`renderOrder` 분리.
   - `Story34CastleVisual.ts`: 중앙 벽 모서리 공면 겹침 클리핑 + 폴백 벽체 포탈 간섭 해소 + 창문 유리·포탈 `polygonOffset` 적용.
   - `Story35RiverStageVisual.ts`: 물결 스트릭 28개 `polygonOffset` + 미세 Y 스태거.
   - `Story36RiverMineVisual.ts`: 뗏목 거품 칼라 4모서리 중첩 트리밍 + 물결/폭포 `polygonOffset`·Y 스태거.
4. **월드 4 · DLC**:
   - `Story46MineKitchenVisual.ts`: 은행 데크 모서리 트림 0.03u 인셋 및 상면 `0.004` 하강으로 z-fighting·발 파고듦 제거.
   - `HangryHorde11KitchenVisual.ts`: 바닥 평면을 하드코딩 `14×8`에서 authored `12.6×7`로 일치 + `polygonOffset` 적용.
