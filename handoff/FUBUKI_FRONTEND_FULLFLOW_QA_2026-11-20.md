# 후부키 검수 요청 · 원작 레퍼런스 기반 오버쿡드! 2 풀 프론트엔드 흐름 (2026-11-20)

- **상태:** `구현 완료 / 검증 대기` (AGENTS.md 지침에 따라 오케스트레이터·구현 워커는 타입 검사·테스트·빌드·브라우저 실기 QA를 실행하지 않았습니다.)
- **작업 브랜치:** `osh3772-star/story16-playable-prototype`
- **참조 레퍼런스:** `Overcooked2_원작_UI_레퍼런스_01/originals/` (`press-buttons-to-continue.jpg`, `main-menu.jpg`, `new-game.jpg`, `select-character.jpg`, `map.jpg`, `level-selection.jpg`), `Overcooked_Story11_UI_Video_Analysis.md`, `Overcooked_Web3D_UI_Assets_01..20`

## 1. 정적·단위 테스트 검수 (필수 선행)
1. `npm run typecheck`, `npm test`, `npm run build` 종료 코드 및 첫 실패 위치 기록.
2. 신규 테스트 `src/visual/frontend/__tests__/frontend-prefs-settings.test.ts` (6케이스: 슬롯 키·기본값/스토리지 예외 폴백·클램핑 영속성·품질/인원/협동/음량/음소거·1인 협동 비활성·닫기 멱등성) 통과 확인.

## 2. 화면별 실기 검수 (데스크톱 1280×720+ / 모바일 390×844 / 짧은 가로 844×390)
1. **타이틀 셔터 (`#title` — `title.ts`, `title.css`)**:
   - 승인된 도로 주방 배경 위 오렌지 트럭 창틀·골판 롤업 셔터·리벳·하단 삼각 깃발 7장·`OVERCOOKED! 2` 워드마크·4.8:1 `ui-tab` 게임 시작 버튼·L/R 숄더 키캡.
   - 클릭/Enter/Space/L/R 시 셔터 260ms 상승(`prefers-reduced-motion`은 0ms) 후 `#menu` 진입(중복 클릭 시 1회만 전환), 터치 기기 하단 키캡/리본 숨김.
2. **푸드트럭 메인 메뉴 (`#menu` — `main-menu.ts`, `main-menu.css`, `main.ts`)**:
   - 실제 동작 4탭(`스토리` 드롭다운 · `온라인 2인` · `셰프` · `설정`) 및 좌/우 탭·상/하 드롭다운·Enter·Esc 키보드 탐색.
   - `스토리` 드롭다운: 활성 슬롯 기록 유무에 따라 `이어하기`(#map) / `새로 시작`(#chef), `세이브 슬롯 선택`(#slots), `스테이지 전체 목록`(/fixtures/web/campaign/).
   - 우하단 파티 칠판(`main-invite-chalkboard/empty-slot/plus/prompt-burst`): `+` 클릭으로 로컬 1P→4P 추가, P2~P4 클릭 제거, URL `players` 및 새로고침 후 유지, `온라인 2인 방` 링크(`/fixtures/web/online-1-6/?chef=...&quality=...`).
3. **3슬롯 세이브 선택 (`#slots` — `save-slots.ts`, `save-slots.css`)**:
   - `SLOT 01~03` (`oc2.campaign.progress.v1`, `.slot2`, `.slot3`) 독립 저장·실데이터 별 합계/최고 스테이지 표시, 빈 슬롯/스토리지 차단 시 `비어 있음`(가짜 별 없음), 2단계 인라인 초기화 시 해당 슬롯 키만 제거.
4. **설정 모달 (`frontend-prefs.ts`, `settings-modal.ts`, `settings-modal.css`)**:
   - 그래픽 품질(저/고), 로컬 인원(1~4인), 협동 입력 방식(1인 시 비활성), 음량(0~100% ↔ 0~1), 음소거 즉시 저장 및 메인 메뉴 칠판·URL 반영, 닫기 버튼·배경·Esc 멱등 정리.
5. **멀티 좌석 셰프 선택 (`#chef` — `chef-select.ts`, `chef-select.css`)**:
   - 1~4인 전환 및 좌석별 `기본/안경 셰프` 선택, P1 파랑·P2 빨강(Pack 09) 24×28 화살표(44px 터치 영역), 단일 WebGL 미리보기 좌석 코트 색 반영, 확정 시 URL(`players`, `chef`, `chef2~4`) 전달, 반복 진입/뒤로가기 시 WebGL 해제.
6. **월드맵 & 스테이지 카드 (`#map` — `map-select.ts`, `map-select.css`)**:
   - 좌상 `(-4,-4)` 나침반·메인 메뉴·셰프 변경 버튼, 우상 스토리 리본·활성 슬롯 실데이터 누적 별, 월드/케빈/DLC 탭 및 깃발 노드, 상세 카드(`campaign-card-default`·`stage-info-panel`·실데이터 별/점수), Story 1-6 선택 시 `온라인 2인` 4.8:1 보조 버튼 노출·진입 확인.
7. **스테이지 로딩 카드 (`fixtures/web/story-1-6/index.html`, `main.ts`)**:
   - 상단 리본 실제 스테이지명, 중앙 `results-paper` + `stage-number-badge` + 활성 슬롯 실데이터 별/최고 점수, 하단 키보드/터치 조작 안내 패널, 4단계 실부트 좌측 클리핑 진행률 바.
8. **이력·복귀 (`main.ts`)**:
   - `#map` 직접 딥링크 또는 게임 중 `/#map` 복귀 후 브라우저 뒤로가기가 `map → chef → menu → title` 순서로 동작하고 `chef`/`chef2~4`/`players`/`coop`/`quality`/`slot` 쿼리가 유지됨을 확인.
