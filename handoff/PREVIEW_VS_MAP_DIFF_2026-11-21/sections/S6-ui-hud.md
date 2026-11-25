# S6 분석 보고서 — Part C: 원작 UI 컴포넌트 16패널 + Wave 26 + oc2-ui/oc2-hud 21종 ↔ 프런트엔드 5화면 & 인게임 HUD

- **작성일**: 2026-11-21 (보완 완료: 2026-11-22)
- **상태**: `분석 완료 / 검증 대기`
- **분석 범위**:
  1. 원작 UI 컴포넌트 미리보기 16패널 ([Overcooked2_원작_UI_컴포넌트_미리보기_01.jpg](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/handoff/fubuki/Overcooked2_원작_UI_컴포넌트_미리보기_01.jpg), [crop-index.tsv](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/handoff/fubuki/Overcooked2_원작_UI_레퍼런스_01/crop-index.tsv)) + Side-by-Side 7종(`c-ui-title`, `c-ui-menu`, `c-ui-menu-w26`, `c-ui-slots`, `c-ui-chef`, `c-ui-map`, `c-ui-level-card`) ↔ 프런트엔드 5화면(`ui-title`, `ui-menu`, `ui-slots`, `ui-chef`, `ui-map`)
  2. 개별 UI/HUD 에셋 preview 21종(`oc2-hud-*` 4종, `oc2-ui-*` 15종, `map-preview-focus-frame.png`, Wave 26 `main-menu-preview.png/.svg`) ↔ `public/assets/frontend/**` 반입 현황 및 프런트엔드/인게임 HUD 코드
  3. 인게임 실화면 5종(`story-1-1`, `story-1-6-balloon`, `story-2-6-t30`, `horde-1-1`, `horde-1-2`) HUD 교차 점검
- **검증 원칙**: 모든 원작 미리보기·에셋 프리뷰·실화면 캡처를 직접 육안 확인하고, 관련 TS/CSS/PNG 파일 존재 여부를 대조함. 실화면 미캡처 항목은 `미캡처/확인 불가`, 일치 항목은 `일치`로 표기함.

---

## 1. 원작 UI 컴포넌트 미리보기 16패널 전수 대조

### 1-1. 타이틀 화면 (`ui-title.png`, `c-ui-title.png`)

| # | 분류 | 미리보기(컨셉/원작) | 우리 UI·HUD 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 1 | HUD | `title-logo`: 붉은 외곽선 `OVERCOOKED!` 입체 워드마크 + 불꽃·물보라·거품기·토마토·문어 촉수 일러스트 + 대형 주황 입체 숫자 `2` | 흰색+붉은 stroke CSS 텍스트 `OVERCOOKED!`, 하단 회색 부제 `오버쿡드 2`, 우측 둥근 주황 사각 배지 안에 숫자 `2` | 전용 로고 PNG 없이 CSS 타이포·사각 배지로 대체되어 원작의 음식/불꽃/문어 일러스트 및 큼직한 입체 `2` 실루엣 부재 | 중 | [title.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/title.ts#L96-L107), [title.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/title.css#L277-L337) (CSS 폴백, 로고 PNG 없음) |
| 2 | HUD | `title-continue`: 셔터 하단에 흰 볼드 문구 `PRESS [L] [R] BUTTONS TO CONTINUE` + 검은 숄더 키캡만 간결 배치 | 중앙 파란 `게임 시작` 버튼(`ui-tab-default.png`) 추가, 하단 검은 `L`/`R` 키캡(`title-shoulder-{left,right}-blank.png`) 위 어두운 글자(`#3c3228`) + `버튼으로 시작`, 좌하단 `Enter 시작` 리본(`main-controls-hint-ribbon.png`) | 원작에 없는 파란 CTA 버튼이 추가되었고, 검은 숄더 키캡 PNG 위에 어두운 글자색(`#3c3228`)을 얹어 `L`/`R` 글자 시인성이 현저히 떨어짐 | 중 | [title.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/title.ts#L109-L159), [title.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/title.css#L347-L478), `public/assets/frontend/ui-tab-*.png`, `title-shoulder-{left,right}-blank.png`, `main-controls-hint-ribbon.png` (PNG 연결) |
| 3 | 배경·환경 | `title-metal-and-frame`: 화면을 가득 채우는 3D 푸드트럭 주황 입체 창틀 + 리벳 회색 셔터 + 하단 굵은 밧줄 가랜드 + 우하단 빨간 칠판 모서리 | 하늘·초록 덤불·회색 아스팔트 2D CSS 배경 중앙에 둥근 주황 CSS 박스 창틀 + CSS 그라디언트 셔터·리벳 + 직선 얇은 CSS 삼각 깃발 | 푸드트럭 전체 차체·3D 창틀 깊이감·실제 밧줄 가랜드·전경 칠판 없이 2D CSS 박스 일러스트로 축소 표현됨(셔터 뒤 3D 주방은 열릴 때만 노출) | 중 | [title.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/title.ts#L85-L149), [title.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/title.css#L18-L256), [food-truck-backdrop.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/food-truck-backdrop.ts) (CSS 폴백 + 3D 캔버스) |

### 1-2. 메인 메뉴 화면 (`ui-menu.png`, `c-ui-menu.png`)

| # | 분류 | 미리보기(컨셉/원작) | 우리 UI·HUD 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 4 | HUD | `main-tabs-normal-focused`: 5개 사다리꼴 탭(`STORY` 주황 포커스, `ARCADE`·`VERSUS`·`CHEF`·`SETTINGS` 파랑 기본, 흰 외곽선·기울어진 손그림 스타일) | 4개 탭(`스토리`·`온라인 2인`·`셰프`·`설정`), `ui-tab-default.png` 4.8:1 PNG 사용 + `--mm-tab-tone: brightness(0.65)`; 초기 캡처(`ui-menu.png`)에서 4개 탭 모두 어두운 파랑으로만 보임 | `ARCADE`·`VERSUS` 미구현 제외(4탭), `:focus-visible` 조건부 전환이라 초기 진입 캡처에서 선택 탭(`스토리`) 주황 강조가 표시되지 않고, 원작의 사다리꼴 기울기·흰 외곽선 대비 평평한 직사각 탭 | 중 | [main-menu.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.ts#L115-L145), [main-menu.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.css#L137-L246), `public/assets/frontend/ui-tab-{default,focused,pressed,disabled}.png` (PNG 연결) |
| 5 | HUD | `main-story-submenu`: `STORY` 아래 종이 메모 스타일 하늘색 드롭다운(`CONTINUE` 주황 선택, `NEW GAME`·`LOAD GAME`·`EXTRAS`, 우측 노란 `!` 배지, 하단 `01`) | **`ui-menu.png` 실화면에서 스토리 서브메뉴가 접힌 상태라 화면 검증 불가(`미캡처/확인 불가`)**; 코드 확인 시 PNG 없이 CSS 남색(`#163a51`) 드롭다운에 3개 항목(`이어하기/새로 시작`·`세이브 슬롯 선택`·`스테이지 전체 목록`) + 하단 `01` 표시 | 실화면 펼침 상태 미캡처. 코드 기준 원작의 하늘색 종이 질감·`EXTRAS`·`!` 배지 없이 순수 CSS 남색 박스로 구현되어 시각 톤 상이 | 미캡처/확인 불가 | [main-menu.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.ts#L147-L206), [main-menu.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.css#L250-L337) (CSS 폴백) |
| 6 | HUD | `main-invite-panel`: 우하단 빨간 나무틀 칠판 `PLAY WITH FRIENDS` + 우상단 스파이크 배지(컨트롤러 4버튼) + 4행(초상화+이름, 빈 체크박스), 전경 케빈(강아지)·비둘기 3D | 우하단 빨간 칠판(`main-invite-chalkboard.png`) `함께 요리하기` + 우상단 스파이크 배지(`main-invite-prompt-burst.png` `+`) + `P1 · 나`(`results-portrait-blue.png`) + 빈 3행(`main-invite-empty-slot.png` + `main-invite-plus.png`) + 하단 `온라인 2인 방 열기 →` 주황 pill | 칠판·버스트·빈슬롯·플러스·초상화 5종 PNG가 정확히 연결되어 기본 골격은 근접. 다만 하단 안내문+온라인 링크가 추가되어 칠판 내부가 조밀하고 원작 전경의 3D 케빈·비둘기 소품 부재 | 하 | [main-menu.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.ts#L249-L321), [main-menu.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.css#L392-L609), `public/assets/frontend/main-invite-*.png`, `results-portrait-{blue,red}.png` (PNG 연결, P3/P4는 CSS 원형 배지 폴백) |
| 7 | HUD | `main-bottom-hints`: 화면 좌측 끝에 밀착된 긴 파란 리본 + 패드 버튼 아이콘 + `ACCEPT` / `PLAY WITH FRIENDS` | 좌하단(`left: 3vw`) 짧은 리본(`main-controls-hint-ribbon.png`) 안에 `← → 메뉴`, `Enter 선택`, `Esc 뒤로` + `title-shoulder-{left,right}-blank.png` 키캡 표시 | 리본·키캡 PNG는 정상 연결되었으나, 원작처럼 좌측 끝에서 길게 뻗는 리본이 아니라 좌우 여백이 있는 작은 배지형으로 렌더링됨 | 하 | [main-menu.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.ts#L334-L349), [main-menu.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.css#L613-L676), `public/assets/frontend/main-controls-hint-ribbon.png`, `title-shoulder-*.png` (PNG 연결) |

### 1-3. 셰프 선택 화면 (`ui-chef.png`, `c-ui-chef.png`)

| # | 분류 | 미리보기(컨셉/원작) | 우리 UI·HUD 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 8 | 셰프 | `chef-candidates-and-arrows`: 푸드트럭 카운터 뒤에 2명 셰프(악어 등)가 나란히 서 있고 각 셰프 하단 창틀에 파랑/빨강 좌우 삼각 화살표 직접 배치 | 상단 1인 전용 3D 캔버스(`1P` 배지 + `시점 재설정`), 중단 11종 텍스트 버튼 그리드(2줄), 하단 금색 레일(`.cs-rail`, `chef-player-rail.png`) 양 끝에 파랑 화살표 PNG(`chef-arrow-{prev,next}.png`) 배치 | 다인 선택 시에도 3D 셰프를 나란히 동시에 보여주지 못하고 활성 좌석 1명만 단독 표시하며, 원작의 직관적 화살표 캐러셀 대신 웹 폼형 11버튼 목록 + 별도 하단 레일로 분리됨 | 상 | [chef-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/chef-select.ts#L65-L74), [chef-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/chef-select.css#L337-L449), `public/assets/frontend/chef-arrow-*.png`, `chef-player-rail.png`, `results-portrait-{blue,red}.png` (P1/P2 화살표·레일 PNG 연결, P3/P4 화살표는 CSS `clip-path` 폴백; `chef/*.svg` 미사용, `placeholder-portrait.svg`만 폴백) |
| 9 | HUD | `chef-accept-cancel`: 좌하단 파란 리본 위에 패드 아이콘 + `ACCEPT` / `CANCEL` 간결 안내 | 하단 바(`.cs-footer`, `chef-action-strip.png`) 좌측에 `main-controls-hint-ribbon.png` 텍스트(`←/→ 셰프 변경 · Enter 확정 · Esc 뒤로`), 우측에 CSS `뒤로` 버튼 + `ui-tab-default.png` `이 셰프로 진행` 버튼 | `chef-action-strip.png`·`main-controls-hint-ribbon.png`·`ui-tab-*.png` PNG는 연결되었으나, 좌측 힌트에 키캡 그래픽이 없고 우측 액션 바 구조가 원작 하단 리본 단독 구성과 다름 | 하 | [chef-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/chef-select.ts#L227-L234), [chef-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/chef-select.css#L451-L549), `public/assets/frontend/chef-action-strip.png`, `main-controls-hint-ribbon.png`, `ui-tab-*.png` (PNG 연결, `뒤로` 버튼은 CSS) |
| 10 | 배경·환경 | `chef-truck-materials`: 메인 메뉴와 동일한 3D 푸드트럭 황금 창틀·파란 반사 측면 유리·냉장고·후드·조리대·실내 명암 유지 | 짙은 청록 2D 그라디언트(`#39564b → #182d2b`) 화면에 베이지-민트 그라디언트 직사각 박스(`.cs-stage`) 안에 3D 셰프만 단독 렌더링 | 메인 메뉴의 푸드트럭 3D 창틀·유리창·주방 실내 환경과 완전히 단절된 별개 웹 다이얼로그 배경으로 전환되어 시각적 연속성과 트럭 질감 전무 | 상 | [chef-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/chef-select.ts#L294-L341), [chef-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/chef-select.css#L41), [chef-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/chef-select.css#L213-L233) (CSS 그라디언트 폴백, 3D 트럭 실내 없음) |

### 1-4. 월드 맵 / 레벨 선택 화면 (`ui-map.png`, `c-ui-map.png`, `c-ui-level-card.png`)

| # | 분류 | 미리보기(컨셉/원작) | 우리 UI·HUD 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 11 | 레이아웃/동선 | `map-nodes-and-flags`: 3D 오버월드 지형(강·초원·사막·도로·선인장·건물) 위 레벨 숫자(`4-1`~`4-6`)와 3D 초록 깃발, 도로 연결선 | 2D 청록 CSS 그라디언트 바탕에 월드 필터 pill 10개 + 녹색 보드(`.stage-map__board`) 안 3×2 버튼 그리드(CSS 초록 깃발 + `stage-number-badge.png` + 한글 제목 + `stage-rank-star*.png` 3별) | 3D 오버월드 지형·도로 동선·공간 탐색 구조가 전무하며, 2D 탭+그리드 목록 선택 UI로 대체됨(깃발도 PNG/3D가 아닌 CSS 박스) | 상 | [map-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.ts#L330-L521), [map-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.css#L232-L423), `public/assets/frontend/stage-number-badge.png`, `stage-rank-star*.png` (노드 배지·별 PNG 연결, 보드·깃발은 CSS) |
| 12 | HUD | `map-star-counter`: 우상단 파란 `STORY` 리본(좌측 패드 아이콘) 바로 아래 겹쳐 배치된 큰 노란 별 + 굵은 흰 숫자 `095` | 우상단에 `스토리` 리본(`main-controls-hint-ribbon.png`)과 `000` 누적 별 배지(`map-total-stars-backing.png` + `stage-rank-star.png`)가 **가로 나란히** 배치 | 3종 PNG는 모두 정상 연결되었으나, 원작의 2단 수직 중첩 레이아웃 대신 수평 정렬되었고 별 아이콘 크기가 원작 대비 작음 | 하 | [map-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.ts#L307-L326), [map-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.css#L120-L187), `public/assets/frontend/main-controls-hint-ribbon.png`, `map-total-stars-backing.png`, `stage-rank-star.png` (PNG 연결) |
| 13 | HUD | `map-selected-level-card`: 선택 노드 위 카드에 **실제 주방 3D 탑뷰 썸네일** + 좌상단 `2-2` 배지 + 4개 별 기준 점수(`260/360/480/900`) + 플레이어 기록 행 | 우측 고정 카드(`campaign-card-default.png`)에 `1-6` 배지(`stage-number-badge.png`) + `열기구 주방` + `대표 재료` 스프라이트 5개 + 파란 점수판(`stage-info-panel.png`, 별 3개·`최고 점수 기록 없음`) + `요리 시작`/`온라인 2인`(`ui-tab-default.png`) | 카드·배지·점수판·버튼 PNG는 잘 연결되었으나, **스테이지 주방 썸네일 프리뷰 이미지가 없고**, 1/2/3/4성 목표 점수 기준치가 표시되지 않음 | 중 | [map-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.ts#L377-L437), [map-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.css#L426-L611), `public/assets/frontend/campaign-card-default.png`, `stage-number-badge.png`, `stage-info-panel.png`, `ui-tab-*.png`, `ingredients/*.png` (PNG 연결) |
| 14 | HUD | `map-compass`: 좌상단 금색 나침반 베이스 + 빨강/검정 바늘 | 좌상단에 `map-compass-base.png` + `map-compass-needle.png` 정밀 허브 정렬(`(-4,-4)/1254`) 및 선택 노드 방향 회전 구현 | 디자인·비율·배치·PNG 연결이 원작 나침반과 일치(선택 노드에 따라 바늘 회전 기능 포함) | 일치 | [map-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.ts#L291-L296), [map-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.ts#L443-L466), [map-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.css#L52-L77), `public/assets/frontend/map-compass-{base,needle}.png` (PNG 연결) |
| 15 | 소품·장식 | `official-map-truck-and-node`: 공식 3D 월드맵 도로 위 주행 주황 푸드트럭 + 원형 단상 위 선택 노드·붉은 깃발(`1-5`) | 3D 월드맵 주행 푸드트럭·도로·원형 단상·붉은 선택 깃발 미구현 | 2D 보드 그리드 방식이라 3D 트럭 주행 및 지형 위 선택 노드 연출 자체가 부재 | 상 | [map-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.ts), [map-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.css) (3D 오버월드 미구현) |

### 1-5. 세이브 슬롯 화면 (`ui-slots.png`, `c-ui-slots.png`) — 레이아웃 깨짐 원인 실측 포함

| # | 분류 | 미리보기(컨셉/원작) | 우리 UI·HUD 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 16 | 레이아웃/동선 | `save-slot-states`: 어두워진 메인 메뉴 배경 위에 중앙 하늘색 띠 + 상단 청록 `NEW GAME` 리본 + 3개 슬롯 카드(`SLOT 01` 저장됨+주황 `+`+별`095` / `SLOT 02` 주황 포커스 `EMPTY` / `SLOT 03` 파랑 `EMPTY`) 중앙 나란히 배치 + 하단 `ACCEPT/CANCEL` 리본 | **`ui-slots.png`에서 `SLOT 01` 카드 1장만 화면 우측 끝에 치우쳐 보이고 `SLOT 02`·`SLOT 03`과 우하단 `뒤로` 버튼이 화면 밖으로 완전히 잘림**; 상단 청록 리본(`loading-title-ribbon.png`)도 우상단 끝부분만 잘려 보임. 좌측 70%가 빈 하늘색 띠로 비어 있음 | **치명적 CSS Grid 열 팽창 버그(Chromium 실측 확인)**: `save-slots.ts`는 `SLOT_INDEXES = [1, 2, 3]` 3장을 정상 DOM 생성하나, `save-slots.css:3-10` `.oc2-slots`가 `display: grid; grid-template-rows: auto minmax(min-content, 1fr) auto;`만 지정하고 **`grid-template-columns: minmax(0, 1fr)`를 누락**함. 그 결과 암묵적 `auto` 열 트랙이 `2792.34px`로 팽창(1680×945 뷰포트 기준 `#game-menu` `max-width: 1440px`), `.oc2-slots-head`·`.oc2-slots-band`·`.oc2-slots-footer`가 모두 `2792px` 폭으로 늘어나 중앙 정렬된 `.oc2-slots-grid`(`1080px`)가 `x=961..2041px`로 밀리고 `#game-menu { overflow-x: hidden; }`에 의해 `SLOT 02`(`x=1331`)·`SLOT 03`(`x=1701`)·`뒤로` 버튼(`x=2637`)·리본 우측이 잘림(`.oc2-slots`에 `grid-template-columns: minmax(0, 1fr)` 추가 시 `slotsCols=1440px`, `card1..3=285..1365px`로 즉시 정상화 확인). 또한 배경도 메인 메뉴 오버레이가 아닌 별도 CSS 하늘·도로 배경 사용 | 상 | [save-slots.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/save-slots.ts#L29), [save-slots.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/save-slots.ts#L252-L254), [save-slots.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/save-slots.css#L3-L10), [save-slots.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/save-slots.css#L124-L166), [base.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/base.css#L29), `public/assets/frontend/loading-title-ribbon.png`, `campaign-card-default.png`, `stage-rank-star.png`, `ui-tab-*.png`, `main-controls-hint-ribbon.png` (PNG 연결, CSS 레이아웃 결함) |

---

## 2. UI/HUD 개별 에셋 preview 21개 전수 대조

> `public/assets/` 전수 조사 결과, 아래 21개 대상 중 **`public/assets/frontend/`에 실제 반입·연결된 에셋은 `map-preview-focus-frame.png` 1건뿐**이며, `oc2-hud-*-v01`(4종) 및 `oc2-ui-*-v01`(15종) 총 **19종은 `public/assets/`에 미반입** 상태임.

### 2-1. 인게임 주문 단계 & 스테이션 화재 경고 HUD 아이콘 (4종)

| # | 분류 | 미리보기(컨셉/원작) | 우리 UI·HUD 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 17 | HUD | `oc2-hud-order-oven-step-icon-v01` (`HUD-size-preview.jpg`): 흑백 고대비 오븐 실루엣 아이콘(상단 다이얼 4개+문+손잡이), 주문 티켓 재료 칸 하단 배치 | `CAP\horde-1-2.png` 확인: 로스트 주문 티켓 우상단에 `03-baking-appliances.png`의 3D풍 컬러 `oven` 스프라이트를 18×18px로 축소 표시 | 전용 단색 HUD 아이콘 미반입. 3D풍 일러스트를 18px로 축소해 작은 크기에서 오븐 형태 판독성이 떨어지며 배치도 재료 하단이 아닌 티켓 헤더 우상단임 | 중 | [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts#L499-L502), [KitchenRecipeTicketGuide.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenRecipeTicketGuide.ts#L67), [ingredient-icon-atlas.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/ingredient-icon-atlas.ts#L506-L515) (`03-baking-appliances.png` 스프라이트 대체, `oc2-hud-order-oven-step-icon-v01` 미반입) |
| 18 | HUD | `oc2-hud-order-pot-step-icon-v01` (`HUD-size-preview.jpg`): 흑색 단색 양손잡이 냄비 실루엣 아이콘 | `CAP\horde-1-1.png` 확인: 수프 주문 티켓 우상단에 `02-stovetop-prep-tools.png`의 3D풍 `pot` 스프라이트 18×18px 표시(`Story16HudOverlay.ts`도 스시 티켓 하단에 동일 `pot` 16px 사용) | 전용 단색 냄비 HUD 아이콘 미반입. 3D풍 냄비 스프라이트 축소 대체로 소형 시인성·원작 실루엣 톤과 차이 | 중 | [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts#L499-L502), [Story16HudOverlay.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/story16/Story16HudOverlay.ts#L582-L590), [ingredient-icon-atlas.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/ingredient-icon-atlas.ts#L111-L120) (`02-stovetop-prep-tools.png` 대체, `oc2-hud-order-pot-step-icon-v01` 미반입) |
| 19 | HUD | `oc2-hud-order-skillet-step-icon-v01` (`HUD-size-preview.jpg`): 흑색 프라이팬 + 3줄 김 실루엣 아이콘(버거 패티 칸 하단) | `CAP\story-2-6-t30.png` 확인: 기본버거·치즈버거 티켓 우상단에 `02-stovetop-prep-tools.png`의 3D풍 `pan` 스프라이트 18×18px 표시 | 전용 단색 프라이팬+김 HUD 아이콘 미반입. 3D풍 팬 스프라이트 축소 대체이며 재료(패티)별 매핑이 아닌 티켓 상단 도구 나열 | 중 | [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts#L499-L502), [KitchenRecipeTicketGuide.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenRecipeTicketGuide.ts#L64), [ingredient-icon-atlas.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/ingredient-icon-atlas.ts#L100-L109) (`02-stovetop-prep-tools.png` 대체, `oc2-hud-order-skillet-step-icon-v01` 미반입) |
| 20 | HUD | `oc2-hud-station-fire-warning-tile-v01` (`HUD-size-preview.jpg`): 붉은 사각 타일 + 검은 외곽선 + 검은 불꽃 실루엣(과열/화재 냄비 위 월드 경고) | `public/assets/` 미반입, 2D 화재 경고 타일 HUD/빌보드 **미구현** (`KitchenApplianceFx.ts` 3D 불꽃 파티클 `StationFireLoop`만 존재) | 과열·화재 직전/진행 중 플레이어 시선을 끄는 2D 원작 경고 타일 HUD 자체가 없어 화재 인지성 부족 | 상 | [KitchenApplianceFx.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/fx/KitchenApplianceFx.ts#L148-L293) (3D 파티클만 존재, `oc2-hud-station-fire-warning-tile-v01` 미반입·미구현) |

### 2-2. 메뉴·모드·DLC 프레임 및 확인 버튼 (5종)

| # | 분류 | 미리보기(컨셉/원작) | 우리 UI·HUD 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 21 | HUD | `oc2-ui-confirm-action-button-focused-v01` (`State-Comparison-Preview.jpg`): 종이 찢김 노치(우상/우하 흠집)가 있는 흰 테두리 주황/파랑 확인 버튼(`QUIT` 등) | 전 화면(`ui-title`, `ui-slots`, `ui-chef`, `ui-map`, 일시정지/결과)이 기존 `ui-tab-{default,focused,pressed,disabled}.png`(매끈한 4.8:1 둥근 사각 탭) 공용 사용 | 노치 디테일·손그림 비대칭 외곽선이 반영된 v01 확인 버튼 PNG 미반입(기능적 대체는 기존 `ui-tab-*.png`로 동작) | 하 | [title.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/title.css#L365-L406), [save-slots.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/save-slots.css#L298-L328), [Story16PauseOverlay.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/story16/Story16PauseOverlay.ts#L191-L222) (`ui-tab-*.png` 대체, v01 PNG 미반입) |
| 22 | HUD | `oc2-ui-dlc-thumbnail-default-frame-v01` (`State-Comparison-Preview.jpg`): 살짝 휜 흰 테두리 투명 창 프레임(DLC 썸네일 기본 상태) | `CAP\ui-map.png`: DLC(`서프 앤 터프`, `배고픈 무리의 밤`)가 썸네일 카드가 아닌 상단 텍스트 pill 탭(`.stage-map__world-tab`)으로만 표시 | DLC 썸네일 카드 UI 미구현 및 프레임 PNG 미반입 | 중 | [map-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.ts#L355-L375), [map-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.css#L190-L221) (CSS pill 탭, v01 PNG 미반입) |
| 23 | HUD | `oc2-ui-dlc-thumbnail-focus-frame-v01` (`Alpha-Window-Preview.jpg`): 주황 테두리 투명 창 포커스 프레임(`Night of the Hangry Horde` 등 선택 상태) | `CAP\ui-map.png`: 선택 탭이 연노랑 CSS pill(`#fff4d1` + `#f5c518` 테두리)로만 강조 | 주황 DLC 포커스 프레임 PNG 미반입 및 썸네일 그리드 UI 미구현 | 중 | [map-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.css#L216-L221) (CSS pill 탭, v01 PNG 미반입) |
| 24 | HUD | `oc2-ui-game-mode-card-default-v01` (`State-Comparison-Preview.jpg`): 사변이 오목하게 휘어진 흰 테두리 파란 카드(`SURVIVAL` 등 모드 선택 기본 카드) | `CAP\ui-menu.png`: Survival/Practice/Arcade 모드 선택 화면 자체가 미구현(`스토리`·`온라인 2인`·`셰프`·`설정` 4탭만 존재) | 모드 선택 카드 UI 및 파란 카드 PNG 미반입·미구현 | 중 | [main-menu.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.ts#L119-L124) (모드 선택 화면 없음, v01 PNG 미반입) |
| 25 | HUD | `oc2-ui-game-mode-card-focused-v01` (`size-preview.jpg`): 사변이 오목한 흰 테두리 주황 포커스 카드(`PRACTICE` 선택 상태) | `CAP\ui-menu.png`: 모드 선택 카드 화면 미구현 | 주황 포커스 모드 카드 PNG 미반입·미구현 | 중 | [main-menu.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.ts#L119-L124) (모드 선택 화면 없음, v01 PNG 미반입) |

### 2-3. 호드 모드(`배고픈 무리의 밤`) 전용 HUD (5종)

| # | 분류 | 미리보기(컨셉/원작) | 우리 UI·HUD 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 26 | HUD | `oc2-ui-horde-fortress-health-tower-v01` (`HUD-size-preview.jpg`): 기울어진 회색 석조 성탑 아이콘(호드 성벽 체력 게이지 HUD) | `CAP\horde-1-1.png`, `CAP\horde-1-2.png` 확인: 일반 캠페인과 동일한 `KitchenCampaignHud`(좌하단 금화 점수 + 우하단 모래시계 타이머)만 표시, 성벽 체력 탑/게이지 전무 | 호드 모드 핵심 HUD인 성벽 내구도 탑 아이콘·체력바 미반입·미구현 | 상 | [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts) (일반 HUD 공용, 호드 체력 HUD·v01 PNG 미반입) |
| 27 | HUD | `oc2-ui-horde-gate-warning-v01` (`HUD-size-preview.jpg`): 흰 테두리 노란 삼각형 경고 배킹(호드 게이트 침입/공격 경고) | `CAP\horde-1-1.png`, `CAP\horde-1-2.png` 확인: 게이트 경고 UI 없음 | 호드 게이트 방어 경고 표시 미반입·미구현 | 상 | [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts), [HangryHorde11KitchenVisual.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/levels/HangryHorde11KitchenVisual.ts) (미반입·미구현) |
| 28 | HUD | `oc2-ui-horde-pan-slot-marker-ring-v01` (`HUD-size-preview.jpg`): 반투명 흰 원형 링 + 중앙 `+` 마커(화구/프라이팬 슬롯 상단 표시) | `CAP\horde-1-1.png`, `CAP\horde-1-2.png` 확인: 화구·냄비·오븐 위 `+` 원형 마커 링 미표시 | 조리 슬롯 가이드 마커 링 미반입·미구현 | 중 | [HangryHorde11KitchenVisual.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/levels/HangryHorde11KitchenVisual.ts), [HangryHorde12KitchenVisual.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/levels/HangryHorde12KitchenVisual.ts) (미반입·미구현) |
| 29 | HUD | `oc2-ui-horde-wave-start-panel-v01` (`HUD-size-preview.jpg`): 좌우 안쪽으로 꺾인 흰 테두리 청록 배너 패널(호드 웨이브 시작 알림) | `CAP\horde-1-1.png`, `CAP\horde-1-2.png` 및 코드 확인: 호드 웨이브 시작 전용 패널 없음(라운드 시작 시 일반 `round-ready-plaque.png`만 공용) | 호드 웨이브 진행/시작 배너 UI 및 청록 패널 PNG 미반입·미구현 | 상 | [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts#L106-L130), [kitchen-campaign-hud.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/kitchen-campaign-hud.css#L504-L513) (`round-ready-plaque.png` 공용, v01 PNG 미반입) |
| 30 | HUD | `oc2-ui-horde-wave-toast-v01` (`HUD-background-preview.jpg`): 붉은 눈·벌린 입의 언브레드 좀비 식빵 배지(호드 웨이브 토스트) | `CAP\horde-1-1.png`, `CAP\horde-1-2.png` 및 코드 확인: 호드 웨이브 토스트 알림·좀비 식빵 배지 미표시 | 호드 웨이브 토스트 HUD 및 배지 PNG 미반입·미구현 | 상 | [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts) (미반입·미구현) |

### 2-4. 해금·신규 콘텐츠·대전(Versus) 로비 UI (5종)

| # | 분류 | 미리보기(컨셉/원작) | 우리 UI·HUD 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 31 | 조명·색감·FX | `oc2-ui-new-chef-unlock-glint-v01` (`HUD-size-preview.jpg`): 4각 흰색 반짝임 글린트 효과(신규 셰프 해금 화면용) | `CAP\ui-chef.png`: 11종 셰프가 해금 단계 없이 처음부터 전원 선택 가능, 해금 연출 화면 없음 | 셰프 해금 보상 연출 및 글린트 FX PNG 미반입·미구현 | 하 | [chef-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/chef-select.ts) (해금 연출 없음, v01 PNG 미반입) |
| 32 | HUD | `oc2-ui-new-content-photo-title-strip-v01` (`HUD-size-preview.jpg`): 살짝 기울어진 연회색 띠형 타이틀 스트립(`PRACTICE MODE` 등 사진 상단 오버레이) | `CAP\ui-menu.png`, `CAP\ui-map.png`: 사진 썸네일+타이틀 스트립 형태 UI 없음 | 신규 콘텐츠/모드 사진 타이틀 띠 UI 및 PNG 미반입·미구현 | 하 | [main-menu.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.ts), [map-select.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.ts) (미반입·미구현) |
| 33 | HUD | `oc2-ui-versus-chef-portrait-neutral-v01` (`HUD-size-preview.jpg`): 흰 테두리 회색 구름/아령형 초상화 배킹(Versus 로비 1P/2P 셰프) | `CAP\ui-menu.png`, `CAP\ui-chef.png`: Versus 모드 탭·로비 자체가 미구현 | Versus 로비 화면 및 초상화 배킹 PNG 미반입·미구현 | 중 | [main-menu.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.ts#L119-L124) (Versus 미구현, v01 PNG 미반입) |
| 34 | HUD | `oc2-ui-versus-random-theme-icon-v01` (`HUD-size-preview.jpg`): 입체 노란 물음표 `?` 아이콘(Versus 랜덤 테마 타일) | `CAP\ui-menu.png`: Versus 테마 선택 화면 미구현 | 랜덤 테마 아이콘 PNG 및 Versus 로비 미반입·미구현 | 중 | [main-menu.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.ts#L119-L124) (Versus 미구현, v01 PNG 미반입) |
| 35 | HUD | `oc2-ui-versus-theme-focus-corner-top-left-v01` (`HUD-size-preview.jpg`): 주황 L자 좌상단 코너 포커스 마커(Versus 테마 타일 선택 강조) | `CAP\ui-menu.png`: Versus 테마 선택 화면 미구현 | 주황 코너 포커스 마커 PNG 및 Versus 로비 미반입·미구현 | 중 | [main-menu.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.ts#L119-L124) (Versus 미구현, v01 PNG 미반입) |

### 2-5. UI Assets 04 포커스 프레임 & Wave 26 메인 메뉴 프리뷰 (2종)

| # | 분류 | 미리보기(컨셉/원작) | 우리 UI·HUD 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 36 | HUD | `Overcooked_Web3D_UI_Assets_04\production\map-preview-focus-frame.png`: 모서리가 45° 깎인 시안(`#00ffff`) 네온 사각 포커스 프레임 | `CAP\ui-map.png`: **`public/assets/frontend/map-preview-focus-frame.png` 반입 및 `map-select.css:317-326` 연결 완료!** 선택된 `1-6 열기구 주방` 노드에 시안 네온 프레임 정상 출력 | 21종 중 유일하게 PNG 반입·렌더링이 연결됨. 단 원작의 지도 프리뷰 썸네일 프레임이 아닌 2D 텍스트 노드 카드에 적용되어 카드 `border-radius: 0.85rem`과 45° 모서리가 미세하게 겹침 | 하 | [map-select.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/map-select.css#L310-L326), `public/assets/frontend/map-preview-focus-frame.png` (**PNG 연결 완료**) |
| 37 | 배경·환경 | `oc2-main-menu-ui-wave26\wave-26\main-menu-preview.png` (+ `.svg`): 푸드트럭 **실내** 노란 타일벽·둥근 창문·조리도구 3종 일러스트 + 상단 5탭(`STORY` 주황 선택) + 좌측 다크 서브메뉴 + 우하단 가로 4슬롯 `INVITE FRIENDS` + 하단 키캡 3종(`CONCEPT / NOT ORIGINAL ART`) | `CAP\ui-menu.png`, `SBS\c-ui-menu-w26.png`: Wave 26 2D 실내 목업 대신 원작 푸드트럭 외관 프레임 + 실시간 3D 주방(`food-truck-backdrop.ts`) + 빨간 칠판 세로 4행(`main-invite-chalkboard.png`) 구조 채택 | 원작 방향(트럭 외관+빨간 칠판)을 따른 것은 적절하나, Wave 26 대비 5탭→4탭 축소, `STORY` 초기 주황 포커스 미노출, 3D 주방 내부 창문·소품 디테일(카운터 위 냄비 2개·접시 1개, 셰프 모자만 겨우 보임)이 단조로움(`public/assets/frontend/main/truck-background.svg` 잔존하나 미사용) | 중 | [main-menu.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.ts), [main-menu.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/main-menu.css), [food-truck-backdrop.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/food-truck-backdrop.ts#L197-L277), `public/assets/frontend/main/truck-background.svg` (미사용) |

---

## 3. 인게임 HUD 실화면 교차 점검 (`story-1-1`, `story-1-6-balloon`, `story-2-6-t30`, `horde-1-1`, `horde-1-2`)

| # | 분류 | 미리보기(컨셉/원작) | 우리 UI·HUD 현재 | 차이 | 심각도(상/중/하) | 관련 코드·에셋 |
|---:|---|---|---|---|---|---|
| 38 | HUD | 인게임 핵심 4대 HUD(좌상단 주문 티켓 종이, 좌하단 금화+파란 점수판, 우하단 파란 타이머+모래시계, 우상단 탭 버튼) | 5장 실화면 모두 `hud-order-ticket-paper.png`, `hud-score-panel.png`, `hud-score-gold-coin.png`, `hud-timer-panel.png`, `hud-timer-hourglass.png`, `ui-tab-default.png` 6종 투명 PNG가 가시 사각형 비율(`aspect-ratio`) 유지 상태로 정상 렌더링 | 핵심 6종 PNG 에셋 연결·배치·비율·가독성이 전 실화면에서 안정적으로 일치 | 일치 | [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts), [kitchen-campaign-hud.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/kitchen-campaign-hud.css), [Story16HudOverlay.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/story16/Story16HudOverlay.ts), [story16-hud.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/story16/story16-hud.css), `public/assets/frontend/hud-*.png`, `ui-tab-*.png` (**PNG 연결**) |
| 39 | HUD | 전 스테이지 단일 통일 인게임 HUD 및 개발자 디버그 문구 비노출 | `story-1-6-balloon.png`(`Story16HudOverlay.ts`)는 `ord_test_1 TEST ○`·`TEST 점수(산식 UNMEASURED)`·`개발 도구 ▾`·`진행 중 (첫 배식 전 감소)` 표시; 나머지 4장(`KitchenCampaignHud.ts`)은 `임시 제한시간`·`개발 점수`·하단 긴 검은 개발자 주석 바(`코스 전환: ... _DEV`) 노출 | 인게임 HUD가 두 구현체로 이원화되어 티켓 레이아웃·상태 표시가 불일치하며, 일반 플레이 화면에 개발/테스트 메타 문구(`TEST`, `UNMEASURED`, `_DEV`, `임시 제한시간`)가 상시 노출됨 | 중 | [Story16HudOverlay.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/story16/Story16HudOverlay.ts#L541-L551), [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts#L144-L146), [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts#L240-L246) |
| 40 | HUD | 모든 주문 재료가 통일된 아이콘 스프라이트로 표시 | `CAP\horde-1-1.png`(수프)에서 `양파`·`감자`·`리크`가 남색 텍스트 칩으로, `당근`만 스프라이트로 혼재; `CAP\horde-1-2.png`(로스트)에서 `감자`가 텍스트 칩으로, 닭고기·소고기·당근은 스프라이트로 혼재 | `ingredient-icon-atlas.ts`에 `onion`·`potato`·`leek` 스프라이트 항목이 빠져 있어 일부 재료가 텍스트 배지 폴백으로 떨어져 시각 통일성 저하 | 중 | [ingredient-icon-atlas.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/ingredient-icon-atlas.ts#L29-L606), [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts#L473-L497) (일부 재료 CSS 텍스트 칩 폴백) |
| 41 | HUD | 원작 주문 티켓(`HUD-size-preview.jpg` 참고): 좌측 완성 요리 큰 그림 + 우측 재료 아이콘 열 + 재료별 하단 조리 도구 실루엣 | `CAP\story-1-1.png`, `story-2-6-t30.png`, `horde-1-1.png`, `horde-1-2.png`: 세로 종이 티켓(`112px`)에 한글 요리명 + 재료 스프라이트 + `조리법` 버튼 + 우상단 소형 3D 도구 스프라이트 | 완성 요리 썸네일이 없고 세로 텍스트 중심 티켓으로 재구성됨(대신 `조리법` 칠판 팝오버 `recipe-chalkboard.png`로 보완) | 하 | [KitchenCampaignHud.ts](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/KitchenCampaignHud.ts#L357-L420), [kitchen-campaign-hud.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/campaign/kitchen-campaign-hud.css#L138-L260) |

---

## S6 화면/컴포넌트별 요약 집계

| 영역 | 상 | 중 | 하 | 일치 | 미확인 |
|---|---:|---:|---:|---:|---:|
| 1. 타이틀 (`ui-title`, 3패널) | 0 | 3 | 0 | 0 | 0 |
| 2. 메인 메뉴 (`ui-menu` + Wave 26, 4패널+1) | 0 | 2 | 2 | 0 | 1 |
| 3. 셰프 선택 (`ui-chef`, 3패널) | 2 | 0 | 1 | 0 | 0 |
| 4. 월드 맵 / 레벨 선택 (`ui-map` + focus-frame, 5패널+1) | 2 | 1 | 2 | 1 | 0 |
| 5. 세이브 슬롯 (`ui-slots`, 1패널) | 1 | 0 | 0 | 0 | 0 |
| 6. 인게임 HUD 실화면 & 단계/화재 아이콘 (에셋 4 + 실화면 4) | 1 | 5 | 1 | 1 | 0 |
| 7. 미반입 DLC·모드·호드·대전·해금 UI 에셋 (15종) | 4 | 8 | 3 | 0 | 0 |
| **합계 (총 41항목)** | **10** | **19** | **9** | **2** | **1** |

---

## S6 우선 수정 Top 5

1. **[최우선 / 상] 세이브 슬롯 화면(`ui-slots`) 우측 치우침 및 SLOT 02·03·뒤로 버튼 잘림 수정 (#16)**
   - **원인**: [save-slots.css](file:///C:/Users/eric5/OneDrive/Desktop/오버쿡/src/visual/frontend/save-slots.css#L3-L10) `.oc2-slots`에 `display: grid`만 있고 `grid-template-columns: minmax(0, 1fr)`가 빠져 암묵적 `auto` 열이 `2792.34px`로 팽창 → `#game-menu { overflow-x: hidden; }`에 의해 `SLOT 02`·`SLOT 03`·`뒤로` 버튼·상단 리본 우측이 잘림.
   - **조치**: `.oc2-slots` 및 `.oc2-slots-band`에 `grid-template-columns: minmax(0, 1fr);` 추가(1줄 수정으로 3슬롯 중앙 복원).
2. **[상] 호드 모드(`배고픈 무리의 밤`) 전용 HUD 4종 반입·구현 (#26, #27, #29, #30)**
   - **원인**: `horde-1-1`·`horde-1-2`가 일반 `KitchenCampaignHud`만 사용해 성벽 체력 탑(`fortress-health-tower`), 게이트 경고(`gate-warning`), 웨이브 시작 패널(`wave-start-panel`), 좀비 식빵 웨이브 토스트(`wave-toast`)가 전무함.
   - **조치**: `handoff/fubuki/oc2-ui-horde-*` 생산 PNG를 `public/assets/frontend/horde/`로 반입하고 호드 전용 HUD 오버레이 레이어 연결.
3. **[상] 인게임 과열·화재 경고 타일 HUD(`oc2-hud-station-fire-warning-tile-v01`) 반입·연결 (#20)**
   - **원인**: 3D 불꽃 파티클만 존재하고 원작의 고시인성 붉은 사각 불꽃 경고 타일 HUD가 미반입·미구현.
   - **조치**: 생산 PNG 반입 후 화재/과열 스테이션 상단 2D 오버레이 또는 3D 빌보드 스프라이트로 표시.
4. **[상] 셰프 선택 화면(`ui-chef`) 푸드트럭 3D 창틀 연속성 및 다인 셰프 동시 표시 개선 (#8, #10)**
   - **원인**: 메인 메뉴의 푸드트럭 3D 주방(`food-truck-backdrop.ts`)과 단절된 청록 2D 모달 형태이며 1명만 프리뷰 가능.
   - **조치**: 메인 메뉴와 공유하는 `FoodTruckBackdrop` 창문 뷰로 통합하고 선택 인원(1~4P) 셰프를 카운터 뒤에 나란히 배치 + 각 셰프 하단 좌우 화살표 배치.
5. **[상→중] 월드 맵 선택 카드 주방 썸네일·목표 별 점수 표기 + 인게임 주문 티켓 단계 실루엣 아이콘(`oven`/`pot`/`skillet`) 및 누락 재료(`양파`·`감자`·`리크`) 보강 (#13, #17~#19, #39, #40)**
   - **조치**: ① `oc2-hud-order-{oven,pot,skillet}-step-icon-v01` PNG를 `public/assets/frontend/`로 반입해 18px 3D 축소 스프라이트 대체, ② `onion`·`potato`·`leek` 아이콘 추가 및 `Story16HudOverlay`/`KitchenCampaignHud` 개발자 문구(`TEST`, `_DEV`, `임시 제한시간`) 정리, ③ 맵 상세 카드에 스테이지 프리뷰 이미지·별 기준 점수 추가(장기적으로 3D 오버월드 #11/#15 검토).

---

**최종 판정 상태**: `분석 완료 / 검증 대기`
