# CLAUDE.md — 프로젝트 개발 지침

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

## World 3 진행 현황 — 2026-11-25

- 구현 및 World 3 검증 완료. Unity 코스·기믹·HUD를 연결했고 CityMarket 파일은 보존했다.
- 3-1~3-6 레퍼런스 30장과 SOURCES.md를 확인했다. 요청한 기믹·메뉴·별 기준을 바탕으로 독자적인 주방과 선박을 구성한다.
- EditMode World 3 6/6, CityMarket 6/6 통과. 전체 39/51로 World 4 관련 12건 실패. Play Mode 6/6, 오류 0건. 1280×720 캡처 24장 및 layout-start 대조 6쌍은 evidence/unity-world3-2026-11-25에 기록했다. StandaloneWindows64 빌드 성공. 실행 파일은 unity/Overcooked2URP/Builds/World3Reference/Overcooked2URP.exe.

## World 5 진행 현황 — 2026-11-25

- 별도 Unity 사본에서 5-1~5-6 제작 착수. 본진 Unity 공용 파일에는 적용하지 않고 소스 패치로 인계한다.
- 시작 전 레퍼런스 30장 및 SOURCES.md 확인. 5-6 전환 방식은 evidence/unity-world5-2026-11-25/5-6-phase-design.md에 기록했다.

- 2026-11-25 16:18 KST 완료. 5-1~5-6을 별도 사본에서 연결하고 world5-source.patch를 인계용으로 작성했다. 본진은 적용 검사만 했다.
- World 5 EditMode 6/6, Play Mode 6/6(오류 0). 전체 EditMode 53/57와 작업 전 기준 47/51의 실패는 동일한 World 4 테스트 4건이다.
- 1280×720 캡처 27장, layout-start 대조 6쌍, 5-6 전환 증거 및 패치는 evidence/unity-world5-2026-11-25에 있다. 사본의 Builds/World5/Overcooked2URP.exe는 StandaloneWindows64 빌드 성공, x64 시작 확인.

## World 6 진행 현황 — 2026-11-25

- 2026-11-25 16:28 KST 별도 Unity 사본에서 6-1~6-6 착수. 본진은 직접 수정하지 않고 World 5 후속 패치로 인계한다.
- 27장과 SOURCES.md를 확인했다. 6-6의 25분 단일 라운드·메뉴 전환·안개 설계는 evidence/unity-world6-2026-11-25/6-6-finale-design.md에 기록했다.

- 2026-11-25 16:41 KST 구현·검증 완료. World 6 소스 패치는 검증된 World 5 패치 다음에 적용한다. 본진 파일에는 적용하지 않았다.
- World 6 EditMode 6/6, Play Mode 7/7(오류 0). 전체 EditMode 59/63이며 실패 4건은 이전 World 4 검사와 동일하다.
- 캡처 33장과 시작 화면 비교 6쌍은 evidence/unity-world6-2026-11-25에 있다. 별도 사본 Builds/World6/Overcooked2URP.exe StandaloneWindows64 빌드 성공.

## World 5·6 검수본 통합 인계 — 2026-11-25 21:22 KST

- 현재 디스크의 뮤즈 검수 사본 2개를 전체 백업한 뒤 별도 통합 사본에 반영했다. 기존 본진 ID와 World 4 파일은 유지했다.
- 재번호는 5-1~5-6 → 7-1~7-6, 6-1~6-6 → 8-1~8-6이다. 총 12개 비콘을 검수용으로 즉시 진입 가능하게 열었다.
- Unity batchmode 컴파일 오류 0건. EditMode 전체 121/123(기존 바람 물리 2건 제외), 최종 PlayMode 전체 37/38(4-5 교차 발판 1건 실패), 검수본 PlayMode 13/13. 12개 실제 비콘 진입, 첫 주문 배식, 라운드 종료 확인.
- 검수 수정 9개 항목은 백업 소스와 항목별로 대조했다. 통합 사본은 C:/Users/eric5/Documents/Codex/2026-11-25/world56-integration, 증빙은 IntegrationEvidence/README.md 및 changed-files.txt(50개)다.
- 최종 본진 적용은 뮤즈 담당이다.
