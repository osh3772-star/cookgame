# 인수인계 — 실행 파일 최적화·버그 수정 (Claude → 뮤즈, 2026-11-28)

## 상태
- 브랜치: `claude/perf-cpu-ram` (repo 본진). 워크트리 `C:\Users\eric5\oc2_perf`. 커밋은 이 문서와 같은 커밋에 있다(`git log claude/perf-cpu-ram -1`).
- 병합과 검증은 뮤즈가 맡는다. main에는 직접 커밋하지 않았다.
- 설계와 전/후 수치: 같은 폴더의 `README.md`.

## 해 둔 것
- 수정 빌드: 컴파일 성공(Unity 6000.3.29f1, Win64). exe는 `C:\Users\eric5\oc2_perf\unity\Overcooked2URP\Builds\after\` (git 제외 폴더).
- 기준값 빌드(main + 측정 훅만): `...\Builds\baseline\`.
- EditMode: 241/241 통과. PlayMode 관련 묶음은 45/46 통과(실패 1개는 -nographics 환경 문제, README 6장)
- 측정: 11-28 11:25~11:45(기준값), 11:55~12:15(수정 후). 그 시간대는 메일박스 보드에 미리 알렸다.

## 남은 일 (뮤즈 검증 때)
1. PlayMode 전체 실행. 이번에 손댄 파일은 ChefController, KitchenMatchDirector, KitchenStation, EnvironmentFire, KitchenHudView, WorldMapHudView, Oc2UiFactory, WorldMapStageBeacon, Oc2PadInput, Story2WorldRigs, BeachProcessStations, BeachProcessRules, Oc2GameSession이다. 특히 다음을 확인해 달라.
   - World6 6-2/8-2(둑길에서 들고 있던 물건)
   - 비치 스무디 컵(틀린 음료를 냈을 때 컵 반납)
   - 일시정지 메뉴 버튼과 Enter/패드 A 동작(Navigation None 변경)
   - 2-5 광차가 무대 밖에 있을 때 가려지는지
2. 패드 UI 내비게이션: 버튼을 Navigation None으로 바꿨다. 코드 검색으로는 UI 선택을 쓰는 곳이 없었지만, 패드로 메뉴를 움직이는 흐름은 실제로 확인해 달라.
3. 화면 캡처 대조: 타이틀 문구 깜빡임(CanvasGroup), 비컨, 소화기 거품. 의도상 바뀐 것은 없다.
4. vSync 정책(`Oc2FramePacing`): 144Hz 모니터에서는 72fps가 된다. 60 고정을 원하면 `VSyncDivisor`를 바꾼다.
5. README 5장 "확인이 필요한 것"은 기획 판단이 필요하다(beach-07/08 소화기, 전체 해금 플래그 등).
6. README 4장 "다음 단계 설계": 월드별 카탈로그 분리가 RAM을 가장 크게 줄인다.

## 주의
- 워크트리를 Unity로 열면 sprite meta 3개, PC_RPAsset 등의 줄바꿈과 임포터 버전이 자동으로 바뀐다. 커밋에는 의도한 변경만 넣었다(`git diff main -- <파일>`로 확인).
- `Oc2BenchLaunch`는 `-oc2stage` 인자가 없으면 아무 일도 하지 않는다. 출시 빌드에 남아 있어도 영향이 없다.
