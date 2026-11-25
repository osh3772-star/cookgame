# Unity World 4 (4-1~4-6) — 구현·검증 기록 (2026-11-25, Claude)

사용자 직접 지시로 Unity 본진(`unity/Overcooked2URP`)에 World 4 스테이지 6개를 제작했다. 레퍼런스(`refs/hires/story-4-1`~`4-6`, `refs/SOURCES.md`)는 배치·동선·기믹·점수 기준 확인에만 썼고, 게임 안의 모델·스프라이트는 모두 프로젝트 기본 도형과 기존 에셋(BistroStool.fbx, 착석 손님 FBX, 공용 머티리얼)이다. 셰프는 기존 FK 10종 그대로다.

## 스테이지

| 스테이지 | 기믹 | 메뉴 | 시간 | 별 (1/2/3/4) |
|---|---|---|---|---|
| 4-1 도심 스시 거리 | 도로·횡단보도가 주방을 좌우로 분리, 16초 신호 주기 중 차량 단계엔 도로 진입 불가 | 연어 오이 마키·연어 마키·새우 사시미 | 180초 | 140/180/240/620 |
| 4-2 늪지 뗏목 | 뗏목 2대 합체/분리 반복(26초 주기) + 뗏목별 포털 | 치킨 앤 칩스·감자튀김·토마토 샐러드 | 240초 | 240/300/400/790 |
| 4-3 늪지 캠프 | 외곽 폐루프 컨베이어(0.7초/칸) | 치즈버거·치즈 양상추 버거 | 240초 | 180/220/300/600 |
| 4-4 늪 강 | 목조 다리 2개 + 12초 주기 돌풍(동·서 교대)이 재료·요리사를 밂 | 치킨 앤 칩스·닭튀김·감자튀김 | 210초 | 220/280/380/800 |
| 4-5 스시 레스토랑 | 빨강/초록 발판으로 이동하는 십자 플랫폼, 수조 2개 | 연어 마키·연어 오이 마키·생선 사시미 | 240초 | 200/260/360/650 |
| 4-6 광산 식당 | 중앙 협곡 + 협곡 횡단 광차·서쪽 보급 광차, 손님 테이블 3개 착석 서빙 | 소고기 부리또·치킨 부리또 | 210초 | 180/240/320/800 |

## 파일

- 신규: `Assets/Scripts/Core/World4/` (코스·순수 기하/타이밍), `Assets/Scripts/Kitchen/World4/` (리그·환경·공용 킷), `Assets/Tests/EditMode/World4CourseTests.cs`, `Assets/Tests/EditMode/World4/`, `Assets/Tests/PlayMode/World4PlayModeTests.cs`, `Assets/Tests/PlayMode/World4GimmickProbe.cs`, `Tools/compile_check.sh`, `Tools/compile_check_focus.py`
- 공용 연결(앵커 삽입만): `Oc2CourseData.cs`(테마 enum 40~45·라우팅·제목), `KitchenMatchDirector.cs`(리그 생성·시작 팁), `KitchenCourseBuilder.cs`(환경), `KitchenModelFactory.cs`(조리대 색), `KitchenHudView.cs`(일시정지 World 4 전환 띠), `WorldMapHudView.cs`(W4 퀵 스트립), `WorldMapStageBeacon.cs`(4-x 황금 비콘)

## 검증

- EditMode 전체: **132/132 통과** (World4CourseTests: 라우팅·별 기준·레시피 제작 가능·정지 자세 도달성 × 6 스테이지, 4-1·4-2·4-4 기믹 테스트 포함)
- PlayMode `World4PlayModeTests`: **6/6 통과** — 월드맵 비콘 진입 → 라운드 시작 → 45초 시뮬레이션 동안 요리사가 항상 바닥 위, 기믹 실제 동작 확인(도로 폐쇄, 뗏목 합체/분리, 벨트 운반, 돌풍에 재료 밀림, 발판으로 플랫폼 이동, 광차 이동)
- 1280×720 캡처: `captures/story-4-N-start.png`, `story-4-N-mid.png` — 레퍼런스 layout-start/gameplay-mid와 구성 대조
- 캡처 대조로 찾아 고친 것: 4-5 바닥 기초가 수조·홈을 덮던 문제, 4-6 테이블 손님이 보이지 않던 문제(아래 참고)

## 알려진 사항

- `Assets/Art/Models/Diners/MinerVisitor.fbx`가 게임 화면에 보이지 않는다(기존 2-4 손님 위치에서도 비어 있음). 4-6 테이블은 착석 손님(SeatedCaramelVisitor)으로 대체했고, 광부 에셋 재익스포트 후 `Story46Environment.cs` 한 줄로 되돌릴 수 있다.
- 4-3·4-5·4-6 전용 기믹 단위 테스트는 작성하지 않았다(공용 EditMode 테스트와 PlayMode 기믹 확인으로 검증).
- 4-6 손님 대체 후 최종 PlayMode 재실행 6/6 통과, 캡처에서 테이블 3개 착석 확인.

## 빌드

- StandaloneWindows64 `unity build` 종료코드 0, provenance `success` (에디터 로그의 라이선스 클라이언트 검증 경고는 무시됨, 빌드 영향 없음).
- 산출물: [Overcooked2URP.exe](../../unity/Overcooked2URP/Builds/World4/Overcooked2URP.exe) + `UnityPlayer.dll`(36,891,568 B) + `Overcooked2URP_Data/` 등, 폴더 약 251 MB. 통합본 `Builds/Overcooked2URP.exe`는 덮어쓰지 않았다. 실행은 폴더째(UnityPlayer.dll 동봉) 필요.
