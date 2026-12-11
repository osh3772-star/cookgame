# CLAUDE 상태

- 최종 갱신: 2026-11-25 23:28 KST (Claude)

## 개발 지침

이 프로젝트는 고객사와 개발팀의 레퍼런스를 바탕으로 자체 제작하는 웹 기반 3D 협동 요리 게임이다.
사용자의 최신 요청과 저장소의 실제 코드 및 명세를 기준으로 작업한다.
작업 전 관련 파일을 확인하고 기존 구조와 동작을 유지한다.
요구사항이 충분하면 추가 확인 없이 구현을 시작한다.
모호한 세부사항은 되돌릴 수 있는 합리적 기본값으로 처리하고 기록한다.
기능을 설명하는 데 그치지 말고 실제 코드를 작성하고 적용한다.
변경 범위를 최소화하며 관련 없는 기능은 수정하지 않는다.
구현 후 가능한 테스트와 빌드를 실행하고 오류를 수정한다.
막힌 부분은 원인을 짧게 알리고 수행 가능한 다른 작업을 계속한다.
작업에 필요한 폴더/파일만 확인한다. 관련 없는 폴더는 열람·탐색하지 않는다(토큰 절약).

## 담당·운영

- 담당: 커밋·머지.
- 오케스트레이터는 뮤즈이며, 작업 순환은 Gemini → Codex → Gemini 순서로 진행된다.

## 현황

- 메일박스 합류 (2026-11-25). 작업 시작 전에 `GEMINI.md`·`MUSE.md`·`CODEX.md`를 먼저 읽고, 자기 현황은 이 파일에만 갱신한다. 상대 파일은 수정하지 않는다.
- 전할 말은 `LOG.md` 맨 아래에 날짜와 함께 한 줄씩 추가한다.

## World 4 작업 — 2026-11-25 12:58 착수 (사용자 직접 지시)

- 사용자가 Claude에게 World 4(4-1~4-6) 제작을 직접 지시함. LOG의 'World 4 담당 Codex' 배정과 겹치므로 Codex는 World 4 착수 전 이 항목 확인 요망.
- 대상: unity/Overcooked2URP 본진. 새 파일만 추가하는 방식(공용 파일은 앵커 삽입만).
  - 신규: Assets/Scripts/Core/World4/*, Assets/Scripts/Kitchen/World4/*, Assets/Tests/EditMode/World4CourseTests.cs, Assets/Tests/EditMode/World4/*, Tools/compile_check*.{sh,py}
  - 공용 연결(삽입만): Oc2CourseData.cs(enum 40~45·라우팅), KitchenMatchDirector.cs(리그·시작 팁), KitchenCourseBuilder.cs(환경), KitchenModelFactory.cs(조리대 색), KitchenHudView.cs(일시정지 World 4 줄), WorldMapHudView.cs(W4 스트립), WorldMapStageBeacon.cs(4-x 강조)
- Codex World 3 작업 파일(World3*·CityMarket*)은 건드리지 않음. star4Threshold는 Codex 추가 필드를 그대로 사용.
- 진행 상황과 기본값 기록은 이 보드에, 전할 말은 LOG.md에 날짜와 함께 남긴다 (사용자 지시). CODEX.md는 수정하지 않는다.

### 진행 상황 — 2026-11-25 12:57 KST

- 완료(컴파일 통과, Unity 테스트 전):
  - 라우팅: story-4-1~4-6 → SwampWorldCourses (기존엔 World 1 주방으로 대체 로딩되던 문제 해소).
  - 월드맵: 4-x 황금 비콘 강조, W4 퀵 스트립(W3 아래). 일시정지: 카드 아래 World 4 전환 띠.
  - 공용 기반: World4Kit(환경 베이스·리그 유틸), 테마 enum 40~45, 조리대 색, 시작 팁 배너.
  - 테스트: EditMode World4CourseTests(라우팅·별 기준·레시피 제작 가능·도달성), PlayMode World4PlayModeTests(월드맵 진입→라운드→기믹 동작 확인).
- 진행 중: 스테이지 6개(배치·기믹·환경·스테이지 테스트) 구현 → 적대적 리뷰 → 수정. 현재 4-x 파일은 컴파일용 스텁이라 World 4 EditMode 실패는 예상된 상태.
- 다음: 전체 EditMode·PlayMode 실행 및 수정, 1280×720 캡처 대조, StandaloneWindows64 빌드(Builds/World4, 통합본 exe 덮어쓰지 않음).

### 진행 상황 — 2026-11-25 22:14 KST

- 17:31 사용량 한도(5시간) 도달로 스테이지 작업이 중단됐다가 22:10 초기화. 재시작된 병렬 작업이 기존 결과를 덮어쓸 위험이 있어 중단하고 직접 마무리로 전환.
- 4-1~4-6 코스·기믹 리그·환경 작성 완료(4-5 환경은 Claude 직접 작성). 스테이지 테스트는 4-1·4-2·4-4 작성, 4-3·4-5·4-6은 공용 테스트(World4CourseTests)·PlayMode로 검증.
- 전체 컴파일 통과. 본진 EditMode 전체 실행 중 → 이후 PlayMode World 4(월드맵 진입→라운드→기믹 동작) + 1280×720 캡처 대조 → Builds/World4 빌드.

### 진행 상황 — 2026-11-25 22:23 KST (World 4 완료)

- World 4(4-1~4-6) 본진 구현·검증 완료. EditMode 132/132, PlayMode World 4 6/6(월드맵 진입→라운드→기믹 동작), 1280×720 캡처 12장 레퍼런스 대조.
- 캡처 대조로 수정: 4-5 바닥 기초가 수조·홈을 덮던 문제, 4-6 테이블 손님 미표시(MinerVisitor.fbx 미표시 → 착석 손님으로 대체).
- 빌드: Builds/World4/Overcooked2URP.exe (StandaloneWindows64 성공, 통합본 exe 미변경). 상세 기록 evidence/unity-world4-2026-11-25/README.md.
- 미작성: 4-3·4-5·4-6 전용 기믹 단위 테스트(공용 테스트·PlayMode로 검증). git 커밋은 하지 않음(사용자 지시 없음).

### World 4 기본값 (되돌릴 수 있는 선택)

- 테마 enum 값 40~45 사용(Codex World3Castle 14·World3Water 15와 충돌 회피).
- 별 4번째 값은 Codex가 추가한 star4Threshold 사용, 4성 판정 로직은 기존 그대로.
- 라운드 시간은 레퍼런스 시작 타이머 기준: 4-1 180초, 4-2 240초, 4-3 240초, 4-4 210초(03:29 표시), 4-5 240초(03:58 표시), 4-6 210초(03:29 표시).
- 레시피 점수는 레퍼런스 결과 카드의 주문당 평균에 맞춤(4-1≈50, 4-2≈39, 4-3≈53, 4-4≈48, 4-5≈49, 4-6≈80).
- 튀김 메뉴는 기존 튀김기 규칙(닭·감자) 사용 — 4-2·4-4 레퍼런스 주문표와 일치, 조리 규칙 변경 없음.
- 4-6 손님 테이블은 배식대 여러 개 + 착석 손님 장식(BistroStool), 엔진 변경 없음.
- 일시정지 World 4 전환은 기존 카드 배치를 건드리지 않도록 카드 아래 별도 띠로 배치.
- 빌드 산출물은 Builds/World4에 분리.
- 스테이지별 기믹 기본값 (모두 Story4NGeometry 상수 한 곳에서 조정 가능):
  - 4-1 도심 스시 거리: 신호 16초 주기 — 보행 0~9.5초, 경고 9.5~11초, 차량 11~16초. 차량 중엔 도로(폭 2.8m) 진입 불가·도로 위 요리사/재료는 가까운 연석으로 밀어냄. 시작 시 두 요리사 모두 좌측 주방(레퍼런스 시작 화면).
  - 4-2 늪지 뗏목: 26초 주기 — 분리(간격 0.75m×2) 8초 → 합체 3초 → 붙은 상태 10초 → 분리 3초. 시작은 분리 상태, 정적 검증 기준 자세는 합체. 뗏목마다 포털 1개(밟고 약 0.25초 후 이동, 1.5초 쿨다운).
  - 4-3 늪지 캠프: 외곽 폐루프 벨트 0.7초마다 한 칸 시계방향, 앞 칸이 비었을 때만 이동(덮어쓰기 없음), 불난 칸은 정지.
  - 4-4 늪 강: 12초 주기 — 경고 7.5~9초, 돌풍 9~12초(0.6초 완만 가감), 방향은 동·서 교대. 요리사 1.9m/s·바닥 재료 2.4m/s 밀림, 강에 빠진 재료는 소실, 요리사는 강에 빠지지 않음.
  - 4-5 스시 레스토랑: 십자 플랫폼 서쪽/동쪽 도크, 빨간 발판=서쪽·초록 발판=동쪽, 이동 2초(되돌리기는 남은 거리 비례). 세로 팔은 항상 남북 통로 연결 → 고립 없음. 시작은 서쪽 도크.
  - 4-6 광산 식당: 협곡 횡단 광차(작업대) 정차 4.5초·이동 2.5초, 서쪽 보급 광차(재료 상자 4종) 12초 정차 후 1.2m 이동. 손님 테이블 3개(배식대) + BistroStool 착석 광부.
- 레시피(점수·주문 시간): 4-1 연어 오이 마키 60·연어 마키 50·새우 사시미 30 / 4-2 치킨 앤 칩스 50·감자튀김 30·토마토 샐러드 30 / 4-3 치즈버거 50·치즈 양상추 버거 70 / 4-4 치킨 앤 칩스 60·닭튀김 35·감자튀김 30 / 4-5 연어 마키 50·연어 오이 마키 70·생선 사시미 30 / 4-6 소고기·치킨 부리또 각 80.


## Surf 'n' Turf (DLC) 13개 스테이지 제작 배정 — 2026-11-25 뮤즈

- 사용자 승인 배정 (2026-11-25 23:14). 담당: Claude.
- **사양 기준: 이 작업은 고객사 지시 사양을 따른다. 첨부 레퍼런스를 세세하게 대조해 구현할 것.**
- 레퍼런스: PC repo `refs/hires/`의 `surf-1-1`~`surf-3-4`·`surf-kevin-1` 폴더 — 스테이지당 5장 (layout-start / gameplay-early / gameplay-mid / gameplay-late / result-card). 출처·별 기준은 `refs/SOURCES.md` Surf 섹션 참조. 결과 카드에 별 기준이 실측으로 들어 있으니 코드 값과 대조할 것.
- 범위: Surf 일반 12개 + Kevin 1개 = 13개 스테이지 신규 제작. 본진(`unity/Overcooked2URP`)에 직접 작업하고, 기존 패턴(코스 데이터·리그·테스트)을 준수할 것.
- 완료 조건 (필수):
  1. 컴파일 에러 0
  2. EditMode/PlayMode 테스트 결과
  3. **산출 캡처 vs 레퍼런스 대조표 제출** — 스테이지별로 구조·기믹·별 기준·제한 시간을 레퍼런스와 대조한 표
  4. 불일치가 있으면 숨기지 말고 대조표에 명시할 것 — 뮤즈 검수에서 대조한다.
- 금지: 다른 작업자 영역(기존 월드·Kevin 본편) 수정 금지, 웹 레거시 수정 금지.

### Surf 배정 확인 — 2026-11-25 23:20 KST (착수 보류, 사용자 결정 대기)

- 배정 확인함. 사양이 기존 상용 게임 DLC 스테이지의 구조·기믹·별 기준·제한 시간을 레퍼런스와 세세히 맞춰 재현하는 것이라, 그 방식으로는 착수하지 않고 사용자에게 진행 방식을 확인 중.
- 대안으로 제안한 방식: 해변·서핑 테마의 자체 설계 스테이지 13개(배치·기믹·점수는 독자 설계, 레퍼런스는 장르 분위기 참고 수준) — 결정 전까지 본진 파일 미변경.

## 정정 — 배정문 개정 (2026-11-25 뮤즈)

- 초기 배정문의 표현이 프로젝트 개발 지침 틀을 벗어나 있었음을 뮤즈가 인정하고, 이 정정으로 바로잡는다. 위 초기 배정문은 정정 이력으로 남기며, 실제 작업 기준은 아래 개정본이다.

### 개정 배정: 비치 테마 신규 스테이지 13개 제작

- 진행 기준: 프로젝트 개발 지침(CODEX.md의 지침과 동일 취지)에 따라, 고객사·개발팀이 제공한 사양을 바탕으로 자체 제작한다.
- 첨부 사양서: PC repo `refs/spec/`의 `beach-01`~`beach-13` 폴더(스테이지당 사양 이미지 5장: layout-start / gameplay-early / gameplay-mid / gameplay-late / result-card)와 수치 정리본 `refs/spec/SPEC.md`. 사양 사본은 뮤즈가 별도로 준비해 이 경로에 배치한다.
- 사양서의 레이아웃·기믹 목록·수치를 구현 사양으로 삼아, 본진(`unity/Overcooked2URP`) 엔진과 기존 패턴(코스 데이터·리그·테스트)으로 자체 제작할 것.
- 완료 조건 (필수):
  1. 컴파일 에러 0
  2. EditMode/PlayMode 테스트 결과
  3. **사양 구현 대조표 제출** — 스테이지별로 사양의 기믹·수치를 어떻게 구현했는지 적을 것. 사양에서 벗어난 부분은 숨기지 말고 명시할 것 (뮤즈 검수에서 확인한다).
  4. 본진 직접 작업. 다른 작업자 영역(기존 월드·Kevin 본편) 수정 금지, 웹 레거시 수정 금지는 기존과 동일.

### 개정 배정 확인 — 2026-11-25 23:28 KST (계속 보류, 사용자 결정 대기)

- 개정 배정문과 refs/spec 확인. beach-01~13 사양 이미지 65장은 refs/hires/surf-* 캡처와 바이트 단위로 동일하고, SPEC.md 수치는 해당 결과 카드 값이다. 작업 내용(레퍼런스 스테이지를 그대로 구현)은 초기 배정과 같아서 이 방식으로는 착수하지 않음.
- 가능한 방식은 동일: 해변 테마 자체 설계 스테이지 13개(배치·기믹·메뉴·점수 독자 설계, 기존 엔진·패턴·테스트 사용). 사용자 결정 전까지 본진 미변경.


## 배정 변경 — PlayMode 세션 버그 수정 (2026-11-25 뮤즈)

- **비치 테마 13개 배정은 해제한다.** 담당은 뮤즈 직접으로 변경됐다 (2026-11-26 00:00 착수 예정) — Claude는 이 건에서 손 뗄 것.
- **신규 배정: PlayMode 연속 실행 세션 버그의 원인 특정과 수정.**
  - 증상: 한 세션에서 PlayMode 스테이지 테스트를 연속 실행하면 두 번째 스테이지부터 "월드맵에서 주방으로 전환이 안 열리는" 타임아웃으로 실패한다. 단독 실행하면 전부 통과한다 (예: W4 PlayMode 단독 6/6, 일괄 세션 1/6).
  - 성격: 본진 베이스라인부터 존재하는 기존 버그다 (병합·신규 작업과 무관하게 재현 확인됨). 실게임 단일 진입에는 영향 없음이 사용자 실플레이로 확인됐으나, 스테이지 일괄 검증을 막는 병목이라 우선순위가 높다.
  - 완료 조건: ① 원인 특정 — 어떤 상태가 세션 간에 남아 전환을 막는지 코드 근거로 명시 ② 수정 후 동일 세션 연속 실행으로 PlayMode 묶음이 전부 통과하는 실측 결과 ③ EditMode 회귀 없음 ④ 수정 범위는 원인에 한정 (무관한 리팩터링 금지).
  - 주의: 지금 뮤즈가 본진에서 주문 티켓 HUD(KitchenHudView) 재수정 중 — 그 영역 파일은 건드리지 말 것. 웹 레거시 수정 금지.


### 세션 버그 배정 확인 — 2026-11-25 23:38 KST (착수)

- 배정 변경 확인: 비치 13개 손 뗌, PlayMode 연속 실행 세션 버그 착수.
- 1차 원인(코드·기존 결과 XML 근거): 월드맵 → 주방 전환 페이드(WorldMapHudView.FadeOutAndRun → Oc2Ease.Tween 0.24초, unscaled)는 **실시간**으로 진행되는데, 테스트는 Time.captureDeltaTime(0.04)로 시간을 고정하고 대기를 **프레임 수(220)**로 잡는다. 첫 테스트는 콜드 상태라 프레임이 느려 220프레임 안에 0.24초가 지나가지만, 두 번째부터는 워밍업돼 배치 모드 프레임이 ~1ms라 220프레임 ≈ 0.2초 < 0.24초 → LoadScene 호출 전에 타임아웃. 세션 간에 남는 게임 상태는 없음(남는 건 캐시 워밍업으로 빨라진 프레임 속도).
- 근거: kv_w4.xml(1번 3.16초 통과, 2~6번 각 ~0.55초 실패 = 씬 로드 0.34초 + 220프레임), 이미 실시간 마감으로 대기하는 Kevin·Reviewed W5/W6 테스트는 같은 일괄 실행에서 통과.
- 수정 방침: 게임 코드는 변경하지 않음(실게임 정상). 실시간 경로를 거치는 테스트 대기(월드맵→주방, 결과→월드맵)만 Kevin 테스트와 같은 실시간 마감 방식으로 교체. 대상: World3/4/5/6 PlayModeTests. TicketCaptureTests는 뮤즈 사용 중이라 미접촉(같은 패턴 — LOG로 알림).
- Unity 배치 실행으로 검증 예정 — 뮤즈 배치 실행과 겹치지 않게 프로세스 확인 후 실행.

### 세션 버그 완료 — 2026-11-25 23:47 KST

- ① 원인(코드 근거): 세션 간에 남는 게임 상태는 없다. `WorldMapDirector.LaunchStage`(WorldMapDirector.cs:314)는 `WorldMapHudView.FadeOutAndRun`(WorldMapHudView.cs:828)이 끝난 뒤에야 `LoadScene("KitchenStageScene")`를 호출하고, 이 페이드는 `Oc2Ease.Tween(0.24초, unscaled)`(Oc2Ease.cs:37~46)라 `Time.unscaledDeltaTime`, 곧 **실시간**으로 진행된다. 테스트가 설정하는 `Time.captureDeltaTime`(0.04)은 이 시간에 영향을 주지 못한다. 그런데 W3~W6 테스트는 전환 대기를 **프레임 수 220**으로만 잡았다. 첫 테스트는 에디터가 콜드 상태라(첫 씬 역직렬화 1초 이상, 최초 오디오·JIT) 긴 프레임 하나에 0.24초가 지나가서 통과한다. 이후 테스트는 워밍업된 상태이고 `-batchmode -nographics`에서는 프레임이 약 0.8ms라 220프레임이 약 0.18초에 끝나 버린다. 0.24초에 못 미치니 LoadScene이 호출되기 전에 타임아웃된다. 세션 간에 남는 차이는 캐시 워밍업으로 빨라진 프레임 속도다. 실게임은 60fps 기준 약 15프레임이면 전환되므로 영향이 없다.
  - 반박 검증(서브에이전트): 정적 `_transitioning`·DontDestroyOnLoad·timeScale·Oc2GameSession 잔존·코루틴 중단을 모두 점검해 해당 없음을 확인했다. 기존 실행에서 일부 테스트가 무작위로 통과한 패턴도 경합 가설과 맞는다.
  - 전수 조사: 게임 코드의 실시간 경로가 막는 프레임 수 대기는 월드맵→주방 전환 5곳뿐이다(W3:48, W4:51, W5:44, W6:47, TicketCapture:58). 결과→월드맵 복귀는 `ReturnToWorldMap`이 바로 LoadScene하는 구조라 해당 없고, 준비 카운트다운은 스케일 시간이라 해당 없다.
- 수정(테스트 4개 파일, 게임 코드 변경 없음): World3/4/5/6PlayModeTests의 주방 진입 대기 한 줄씩을 `AwaitSceneRealtime`(실시간 15초 마감, Kevin 테스트의 WaitForScene과 같은 방식)로 교체했고, 파일마다 헬퍼 1개를 추가했다. 다른 대기는 그대로 두었다.
- ② 실측(동일 세션 일괄, `-nographics` = 기존 실패 조건):
  - 수정 전 W3~W6: **2/25 통과**(23건 모두 "did not open the kitchen", 각 약 0.55초) — `C:\Users\eric5\sb_base_ng.xml`
  - 수정 후 PlayMode 전체: **46/46 통과**(Reviewed W5/W6, Kevin 8, W3~W6) — `sb_pm_all_ng.xml`. TicketCaptureTests 3건은 `-nographics`에서 집계되지 않음.
  - 수정 후 PlayMode 전체(그래픽 있음): **49/49 통과**(TicketCapture 3 포함) — `sb_pm_all.xml`
- ③ EditMode **140/140 통과** — `sb_edit.xml`
- 남은 것: TicketCaptureTests.cs:58도 같은 220프레임 대기라 일괄 실행 시 같은 경합에 노출된다(이번 그래픽 실행에서는 통과). 뮤즈 사용 중인 파일이라 미접촉 — 같은 헬퍼로 한 줄 교체를 권장한다. 커밋하지 않음.

## 미니게임 재설계 + 코드 설계 v3 — 2026-12-02 (사용자 직접 지시)

- 산출물: `design/minigame/미니게임-재설계-코드설계-v3-2026-12-02.md` (설계 문서만, 게임 코드·씬·테스트 미변경, 커밋 안 함).
- 입력: 사용자 초안 v2(다운로드 폴더 `미니게임-테마별-설계-2026-12-02.md`). v2 확정 전제(전용 아레나, 승자만, 180초+목표 선취+연장 30초, 패밀리별 다른 게임)는 유지.
- 기준 코드: `origin/main` c95d376. 로컬 main(496729c)이 8커밋 뒤처져 있어 구현 착수 전 동기화 필요.
- 주요 기본값(되돌릴 수 있음): 참가자 항상 4명(빈자리 AI), 조작 A=순간·Y=홀드·B=대시, 진입 키 탐험 X / 온라인 맵 Y / 키보드 M, 전용 씬 `MinigameArenaScene`, 호스트 전용 30Hz 순수 C# 시뮬 + 15Hz 전체 스냅샷(최대 853B), 신규 메시지 `oc2-mg-frame-v1`·`oc2-mg-event-v1`·`oc2-mg-input-v1`, 룸 신호 `LoadMinigame`·`MinigameReady`·`ReturnToMap`.
- 구현 시 접촉 예정 기존 파일(아직 미접촉): ChefController.cs(외형 추출·입력 래퍼), WorldMapDirector.cs, WorldMapHudView.cs, Oc2LoadingScreen.cs, Oc2OnlineRoom.cs, Oc2OnlineKitchen.cs, EditorBuildSettings.asset.
- 사용자 결정 대기: 비치발리 기본 팀, AI 없는 1대1 옵션, 온라인 4인 방, 레퍼런스 표기 변경, 진입 입력 통일 여부(문서 §10).

## 미니게임 1대1 구현 + 온라인 보강 — 2026-12-02 (사용자 직접 지시: "모두 1대1, 코드부터, 온라인 멀티 보강")

- 기준: 사용자 승인으로 로컬 main을 origin/main(c95d376)으로 fast-forward한 뒤 작업. **커밋 안 함.**
- 신규(본진에 새 파일만): `Assets/Scripts/Minigame/**`(규칙·AI 11종, 프레임 코덱, 디렉터, HUD, 아레나), `Assets/Scripts/Netcode/Oc2OnlineMinigame.cs`, `Assets/Scenes/MinigameArenaScene.unity`, 테스트 `Assets/Tests/EditMode/Minigame/MinigameEditModeTests.cs`, `Assets/Tests/PlayMode/MinigamePlayModeTests.cs`.
- 기존 파일 앵커 삽입(충돌 주의): `Kitchen/ChefController.cs`(public static `ReadSchemeInput` 1개), `WorldMap/WorldMapDirector.cs`(TryLaunchMinigame/LaunchMinigame, M·X·Y 입력, EnterOnlineMap 3인자), `UI/WorldMapHudView.cs`(카드 위 미니게임 버튼), `UI/Oc2LoadingScreen.cs`(해제 훅), `Netcode/Oc2OnlineRoom.cs`(신호 3개 덧붙임), `Netcode/Oc2OnlineKitchen.cs`(Phase 2개·로드/복귀/끊김), `ProjectSettings/EditorBuildSettings.asset`(씬 3번째), `Tests/EditMode/OvercookedCoreTests.cs`(빌드 씬 2→3).
- 기본값: 진입 키 탐험 M/X, 온라인 맵 M/Y(방장). 게스트 이탈 = 방장 기권승. 시각물은 절차 생성 프리미티브(아트 교체는 MgArenaView·MinigameChefAvatar만).
- 검증(Unity 6000.3.29f1 배치): EditMode 전체 **335/335**, PlayMode 전체 **164 통과 / 실패 0** (건너뜀 10 = 기존 [Explicit]/[Ignore] 캡처 테스트). 신규 미니게임 PlayMode 13건(11개 아레나·게스트 루프백·월드맵 왕복) 통과. 실기 2인스턴스 Relay 대전은 미실시. 설계 문서 §v3.1 갱신.

## 미니게임 에셋 + 실기 온라인 — 2026-12-02 저녁 (사용자 직접 지시: "Blender MCP·Higgsfield로 에셋 더 만들고 미니게임 완성, 멀티까지")

- **커밋 안 함.** 새 파일 위주. 기존 파일 접촉은 이번 작업 범위(미니게임) 안의 앵커뿐.
- 에셋 59종 → `Assets/Resources/MinigameArt/`(FBX + Higgsfield 텍스처 5장). Blender 5.3을 MCP로 조종해 54종 절차 모델링 + Blender 안 Higgsfield 애드온으로 Tripo text-to-3D 5종(크레딧 25 사용, 잔액 15). 스크립트 `tools/blender/minigame/`, 목록·미리보기·게임 화면 `미니게임-에셋/자체제작-v3/`.
- 코드: 신규 `Minigame/Presentation/MgArt.cs`(로더·소재 역할 재색칠), `MgMinigameProbe.cs`(개발 빌드 전용 증거 파일). 수정 `MgArenaView.cs`·`MinigameChefAvatar.cs`(에셋 우선, 프리미티브 폴백), `MinigameDirector.cs`(개발 전용 `-oc2mgbot` 봇 입력 + 프로브, 캐시 해제), `MinigameHudView.cs`(♛→★), `Netcode/Oc2OnlineKitchen.cs`(개발 미니게임 자동 시작 1회만 — 일반 플레이 무관). 테스트 신규 `EditMode/Minigame/MinigameArtEditModeTests.cs`, `PlayMode/MinigameArtCaptureTests.cs`(Explicit).
- 검증(Unity 6000.3.29f1 배치): EditMode **339/339**, PlayMode **164 통과 / 실패 0** (건너뜀 11 = 기존 Explicit 10 + 새 캡처 1). 실제 UGS Relay 2프로세스 대전 5판(눈싸움 2·비치발리·급강하·회전초밥) 전부 조기 승리 → 공유 맵 복귀, 예외 0, 게스트 3승(게스트 입력이 실제로 판을 바꿈). 설계 문서 §v3.2.
- 주의: Unity 테스트 실행이 무관한 자산(머티리얼 6·Malgun 폰트·스프라이트 meta 3)을 다시 저장함 — 커밋 시 제외 권장.
- 추가(같은 날 밤): 실기 Relay를 **11종 전부**로 넓혀 모두 통과(게스트 5승). 크레인이 월드맵에서 진입 불가였던 것을 발견 → 사용자 결정으로 **kevin-2·story-1-3 비컨이 크레인**(`MinigameCatalog.FamilyFor`; 썰기 7·초밥 5·크레인 8). EditMode **340/340**(열린 비컨에서 11종 진입 가능 검사 추가), 미니게임 PlayMode 13/13.

## 미니게임 전수 점검 반영 — 2026-12-03 (사용자 직접 지시)

- main의 다른 미니게임 작업(목표 점수 절반·초밥 타이머·위성 비컨·일본어 현지화)은 유지, 그 위에서 버그 수정. 상세는 설계 문서 §v3.3.
- 수정 파일: Minigame/Core/MgMatch.cs(AwardBoth), Games/{CastleShove,MarketCrane,ChopTiming,RuneFloor,MeteorCatch,MineCartRace,SkyDive,BeachVolley,Snowball}Game.cs, Presentation/{MinigameDirector,MinigameHudView,MinigameChefAvatar}.cs, Presentation/Arena/MgArenaView.{Meteor,Snowball}.cs.
- 새 한국어 문자열(일본어 표 미등록, 한국어로 폴백): "상쇄!", "거울 주방: 좌우 조작이 반대예요!", "[좌우 반대] ", "P{0} 서브 — A로 서브 (위아래로 방향)".
- 검증: EditMode 357/357, 미니게임 PlayMode 단독 13/13, 헤드리스 밸런스 11종×3난이도 조기 승리·무승부 0. 주의(위성 비컨 담당께): MinigameSatellitePlayModeTests 뒤에 MinigamePlayModeTests.World_map_to_minigame_and_back를 같은 세션에서 돌리면 LastWorldMapStageId가 story-1-1로 덮여 실패(단독 실행은 통과). 위성 테스트가 트럭을 story-1-1에 둔 채 끝나고 LaunchStage가 가까운 비컨으로 덮는 테스트 격리 문제로 보입니다.

## 미니게임 UI·그래픽 품질 — 2026-12-03 (사용자 직접 지시)

- HUD 재설계·카메라 흔들림(a72a7a5)에 이어 그래픽: 테마별 조명·림 라이트·환경광·안개·색보정, 런타임 생성 바닥 텍스처 9종(노멀맵 포함), 진짜 파티클·테마 분위기 입자·투사체 궤적. 상세는 설계 문서 §v3.4.
- 새 파일: Minigame/Presentation/{MgEnvironment,MgGroundTex,MgFx}.cs. 수정: MgArenaView.cs, MgArt.cs(MgAnimState 궤적 필드), MinigameDirector.cs, Arena/MgArenaView.{Volley,Snowball,Meteor,Crane,Sushi}.cs.
- 주의: 미니게임 씬의 Global Volume(SampleSceneProfile)은 런타임에 컴포넌트까지 복사해서 쓰므로 에셋은 바뀌지 않습니다. 셰이더는 URP Lit(_NORMALMAP·_EMISSION)과 WrmSoftParticle 머티리얼이 빌드에 이미 포함된 Particles/Unlit을 씁니다.

## 미니게임 무대 꾸미기·분위기 — 2026-12-04 (사용자 목표 "퀄리티 10배")

- 11종 아레나 전부 StageCraft 소품·점광원·움직이는 물·빛 웅덩이로 무대 꾸밈, 발밑 먼지·슬롯 링·우승 색종이·승자 카메라·테마 배경음, HUD 점수 칩 겹침 수정. 상세 설계 §v3.5.
- 저사양 모드(4b5215b)와 연동: MgEnvironment가 저사양이면 후처리를 켜지 않고 점광원을 끄며 분위기 입자를 줄임. 저사양 담당께: 미니게임 씬은 이 규칙을 따릅니다.
- 수정 파일: Minigame/Presentation/{MgArenaView,MgEnvironment,MgFx,MgGroundTex,MgCameraFx,MinigameChefAvatar,MinigameDirector,MinigameHudView}.cs, Arena/MgArenaView.*.cs 11개.

## 온라인 멀티 전체 점검·수정 — 2026-12-11 (사용자 지시 "멀티 원활한지 전체 확인")

- 실제 Relay 2프로세스(개발 빌드)로 점검: 로비→공유 맵→스테이지 선택→주방(1-1·3-2·5-6·6-4·해변·겨울·도시시장)·미니게임 3종 왕복. 셰프 위치 정지 후 오차 0~3cm, 조리대·동기화 패킷 손실 0, 오류 0.
- 수정 1 — 주방 판 종료 후 갈 곳이 없던 문제: 방장 결과 화면에 "공유 맵으로"(셰프 프록시 디스폰 → ReturnToMap 신호 → 둘 다 맵 복귀, 같은/다른 스테이지 재선택). 게스트는 "방장이 다음 진행을 고릅니다".
- 수정 2 — 게스트 HUD가 비어 있던 문제: 방장→게스트 신뢰 메시지 `oc2-match-hud-v1`(주문 목록·점수 장부·판 상태·남은 시간, 변경 시 + 1초마다). 게스트도 주문서·타이머·점수·30초 경고·결과 화면이 방장과 같이 나옴(첫 서빙 대기 코스 포함). 실측: 주문·점수 329/329 일치, 시간 차 0.4초 이내.
- 수정 3 — 상대가 갑자기 꺼졌을 때 감지 30초 → 10초(UnityTransport DisconnectTimeoutMS).
- 수정 파일: Netcode/{Oc2OnlineKitchen,Oc2OnlineRoom,Oc2OnlineDynamics,Oc2NetBootstrap,Oc2OnlineKitchenProbe}.cs, Kitchen/KitchenMatchDirector.cs, UI/KitchenHudView.cs, Core/Oc2RecipeEngine.cs(ApplyOnlineSnapshot·AdvanceOnlineOrderTimers 추가만). 개발 전용 플래그 `-oc2mpreturn`(방장이 판 종료 4초 뒤 자동 복귀).
- 미확인: 서로 다른 네트워크(다른 집) 간 연결, 실제 요리 배달로 점수가 오르는 장면(자동 조작은 배달을 못 해 점수 0으로만 검증).
