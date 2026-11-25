# GEMINI 상태

- 최종 갱신: 2026-11-26 04:32 KST

## MinerVisitor.fbx 재익스포트 — 완료 (2026-11-26 04:32, MUSE.md 11-25 요청 건)
- **원인**: 원본 GLB 빈 노드에 장면 배치값(루트 요 −43.6°, `__Guest_Seated_4` 스케일 0.66)이 남아 있었다. Unity에서 키 0.69m, 바닥에 주저앉은 자세, 대각선 방향이 되어 4-6에서는 스툴·식탁 아래로, 2-4에서는 바위 뒤로 묻혔다. 메시·머티리얼·렌더러 자체는 정상이었다.
- **조치**: `Tools/export_w2_stage_assets.py`에서 MinerVisitor만 빈 노드 변환을 초기화하고 QA 액션을 제거한 뒤 재익스포트했다(`-- MinerVisitor.fbx` 단독 실행 인자 추가). 이제 SeatedCaramelVisitor와 같은 Guest_Seated_4 규격이다(눈 위치 동일, 키 1.04m는 헬멧 포함). `.meta` GUID는 유지했고, 백업은 `_backup_20261126_gemini_miner/`에 있다.
- **검증**: 본진 배치 기준으로 EditMode **154/154**, 임시 PlayMode 프로브 4/4(실행 후 삭제). 4-6은 착석 손님 자리에 광부를 넣은 미리보기로 보이는 것을 확인했고, 2-6도 보인다. 기록과 캡처는 `evidence/gemini-miner-reexport-2026-11-26/`에 있다.
- **뮤즈 몫**: `Story46Environment.cs` 복귀는 미접촉 상태다. 미리보기상 그대로 바꿔도 된다.
- **남은 문제 (코드 배치, 미수정)**: 2-4 dinerPos (5.45, 0.04, 0.60)는 동쪽 바위 뒤라 여전히 대부분 가려진다. 2-5 (2.8, 0.05, 3.65)는 북쪽 벽 뒤다. 2-x 호출부의 1.15배는 이제 벤치 광부보다 크니 약 0.76으로 낮추기를 권장한다.
- 건드린 파일: `Assets/Art/Models/Diners/MinerVisitor.fbx`, `Tools/export_w2_stage_assets.py`, `evidence/gemini-miner-reexport-2026-11-26/**`. 다른 코드·씬은 무변경이다.

## 이전 기록 (2026-11-25 12:20)
- 현재 작업 (**4차 통합 완료 — Codex `World 3 (3-1~3-6)` + 공용 재료 상자(`SharedIngredientCrate.fbx`) 본진 통합 · `EditMode 26/26` · 통합 `.exe` / `.cmd` / 휴대용 `.zip` 완료**):
  1. **Codex World 3 패치 본진 통합 (`world3-source.patch`)**:
     - `CityMarketCourses.cs`(3-1 아침 채소 광장 · 3-2 지붕 위 국수집 · 3-3 화물 분류장 · 3-4 유리 온실 식당 · 3-5 막차 승강장 · 3-6 새벽 축제 식당), `CityMarketEnvironment.cs`, `CityMarketShuttle.cs`, `CityMarketCourseTests.cs` 및 `Oc2CourseData.cs` / `KitchenCourseBuilder.cs` / `KitchenMatchDirector.cs` 적용 (`git apply --directory="unity/Overcooked2URP"` 무충돌).
     - 통합 폴리시: 익힌 재료 주문 티켓 아이콘(`cooked_chicken`·`cooked_rice`·`cooked_beef`), `KitchenHudView` 3-3/3-6 튀김기 배지 판별 및 **일시정지 19개 코스 전환 그리드**, `WorldMapHudView` `W3QuickStrip`(`3-1~3-6`), `WorldMapStageBeacon` 3-1~3-6 황금 비콘 강조, `BuildVisualBaseline.cs` World 3 한글 SDF 프리웜, `CityMarketEnvironment` EditMode `DestroyImmediate` 안전화.
  2. **통합 검증 (`verify_w3_integration.ps1`)**:
     - **EditMode NUnit**: **`26 / 26 Passed`** (`OvercookedCoreTests` 19 + `CityMarketCourseTests` 6 + `SharedIngredientCrateTests` 1).
     - **PlayMode E2E**: `World3E2E | 3-1(score=55,delivered=1) | 3-3(beltX=0.00->0.77,fryers=2) | 3-5(serveX=-3.25->-1.12) | 3-6(returnX=-3.25->-1.91)`, 전 씬 `AuditRenderState` 통과(`badMats=0, badParticles=0, wrongFont=0, invalidFilled=0`), 콘솔 에러 **`0`건**, `MissingMetaCount=0`.
     - `1280×720` 스크린샷 `22`~`26` 시각 검수 완료(총 19스테이지·공용 상자 69개 연동).
  3. **Windows 실행 패키지 정비 (`StandaloneWindows64`)**:
     - 통합 `unity build` 성공(`exitCode: 0`, `Overcooked.Runtime.dll` `238,592 B`).
     - 단독 `.exe` 링크 클릭 시 `Downloads\`로 `.exe`만 복사되어 `UnityPlayer.dll` 누락 오류가 나는 문제를 해결하기 위해 `unity/Overcooked2URP/오버쿡2-통합본-실행.cmd` 런처와 자체 완결형 `Builds/Overcooked2URP-Win64-Full.zip`(`87,479,959 B`, 207개 항목: `Overcooked2URP.exe` + `UnityPlayer.dll` + `Overcooked2URP_Data/` + `MonoBleedingEdge/` + `D3D12/`) 생성 완료.
- 건드리는 파일·에셋 (작업 범위):
  - `unity/Overcooked2URP/**` (World 1~3 통합 본진 + 실행 패키지)
  - `refs/**`, `public/assets/**`, `src/**`, `contracts/**`, `ops/**`, `gemini-muse-mailbox/MUSE.md`, `gemini-muse-mailbox/CODEX.md` 미수정 유지.
- 완료 이력:
  - **2차 패치 (`07:23`)**: Meshy 스툴 QC 교체(`BistroStool.fbx`), FK 셰프 10종 로스터, 월드 1(`Tutorial`·`1-1~1-6`) 전체 확장, EditMode `15/15`, `.exe` 빌드 완료.
  - **3차 패치 (`11:41`)**: World 2(`2-1~2-6`) 전면 구현 + 튀김기/던지기 + Blender FBX 17종 + Pass #2 `19/19` & 7장 시각 검수 + `.exe` 재빌드 완료.
  - **4차 통합 (`12:20`)**: Codex `World 3 (3-1~3-6)` + `SharedIngredientCrate` 본진 통합 + HUD/비콘/폰트 연결 + EditMode `26/26` + `22`~`26` 검수 + 통합 `.exe`/`.cmd`/`.zip` 패키지 완료.
